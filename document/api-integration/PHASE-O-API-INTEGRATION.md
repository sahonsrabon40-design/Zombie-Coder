# Phase O — API Integration (read-only routes + POST /api/normalize)

**Date:** 2026-12-02 · **Tests:** 46/46 (`work/api-integration/test-api-integration.js`) ·
**Total suite:** 1,036 tests, 0 failed · **api.js:** 827 → 1,136 lines

## What this phase is

The join's feature check found 58 PRESENT-NOT-WIRED items — code that exists
in the repo but no route or call reaches. Phase O wires the read-only ones
into the thin `api.js`: 20 GET routes + 1 POST route. No new feature is
invented; each route calls a module that already exists. Everything stays
behind Phase M auth; the admin routes additionally need role `admin`.

## Routes wired

| Route | Backing module | Notes |
|---|---|---|
| `GET /api/system` (admin) | `lib/system-info.js` `compactSystemInfo()` | Compact form only — the full form leaks MAC addresses, internal IPs, `cwd`/`root` and pid |
| `GET /identity` | `modules/system-identity.js` `getIdentity()` | 503 when `identity.json` is missing/invalid |
| `GET /api/domain` (admin) | `lib/domain-config.js` `getDomainConfig(detectDomain(host))` | Pure computation from env |
| `GET /api/agents` | `modules/agents.js` `loadAgents({db, fileAgents: loadAgentFiles})` | Persona stripped (large system-prompt text) |
| `GET /api/admin/agents-status` (admin) | same | Full rows incl. persona; usage stats arrive with gap #22 |
| `GET /api/tools/manifest` | `tools/zombiebd/tools-manifest.js` `manifest(names)` | Names = `BUILTIN_TOOLS` names + external-MCP `fullName`s |
| `GET /api/sessions` | `lib/session-registry.js` `readSessions()` + `SessionStore.stats()` | Pure read; `getSession()` is NOT used in a list path (it triggers the 7-day purge) |
| `GET /api/sessions/{id}` | same, `.find(id)` | 404 when missing; no purge side effect |
| `GET /api/syllabus?project=<slug>` | `modules/syllabus.js` `readSyllabus(dir)` | 404 without/unknown project; never `ensureSyllabus` from a GET |
| `GET /api/ssot?project=<slug>` | `modules/workspace.js` `workspaceFingerprint` + `readTextCached` | 404 without/unknown project |
| `GET /api/memory?project=<slug>` | `modules/project-memory.js` `readState(dir)` | `readState` only — `recent`/`search` trigger a legacy-file migration (and delete the legacy files) and are NOT called from a GET |
| `GET /api/mcp-clients` | `external-mcp/mcp-client.js` `listServers()` + `getAllExternalTools()` | Pure reads |
| `GET /api/clients` | session-registry `readSessions()`, grouped by `client_id` | Distinct clients with session counts |
| `GET /api/normalize-list` | `normalizer/index.js` `DIALECTS` (new export) + `state.served` | No list function existed; the dialect list now lives in the normalizer |
| `GET /api/mcp-remote` | `external-mcp/external-mcp.js` `getStatus()` | |
| `GET /api/mcp-external` | same | Old dispatch split remote/external; the module keeps one registry — both read the same status |
| `GET /api/admin/mcp-connections` (admin) | `getStatus()` + `listServers()` | |
| `GET /status` | — | Lightweight `{ok, server, version, port, startedAt, uptimeSec}` |
| `GET /api/config` (admin) | `modules/config.js` `resolveSetting` | `?key=` returns one value (secrets redacted); no key returns the settings-table keys only |
| `GET /api/verify-session` | `work/auth/auth.js` `verifySession(token)` | Local session verify. The remote verify (`lib/session-verify.js`) is NOT wired — it takes a caller-controlled URL (SSRF) and must derive the URL server-side first |
| `POST /api/normalize` | `normalizer/index.js` `normalize(raw, {dialect, provider})` | Body capped by the 1 MB `readBody` limit; `raw` is required; the raw input is never echoed back |

## Boot step: `integrate` (+ `mcp`)

After `pool`, before `listen`:

- `createSessionRegistry({dataDir})` — sessions for `/api/clients`, `/api/sessions`.
- `new SessionStore({archiveDir: data/sessions})` — store stats (constructor mkdirs).
- `new MCPClientManager(() => {})` — MCP client list.
- `createWorkingDirManager({root: data/projects, fs: createNodeFsSeam()})` — project resolution for syllabus/ssot/memory.
- `createProjectMemory({db})` — project memory on the gateway DB.
- `getIdentity()` — loaded once; `null` when the file is missing (route 503s).
- External MCP: `loadAll()` runs **only** when configured (`EXTERNAL_MCP_URLS`
  or `external-mcp/servers.json` exists). Otherwise the boot logs
  `mcp ok — none configured` and no process is spawned. A load failure is
  soft — the gateway still boots.

## identity.json (new file, repo root)

`modules/system-identity.js` requires 12 fields and the file did not exist
(not even in the staging copy). Created with grounded values only:

- name/product `ZombieCoder`, version `3.2.1` (package.json), tagline
  "Mission Barisal — a provider-neutral AI gateway".
- owner `Sahon Srabon` (GPU endpoint admin page), org `ZombieCoder`,
  address `Barisal, Bangladesh`, location `Bangladesh`.
- email `sahonsrabon40@gmail.com` (commit author email),
  website `https://github.com/sahonsrabon40-design/Zombie-Coder`,
  license `UNLICENSED`, anchor `zombiecoder-mission-barisal`.

Edit this file to correct any field — it is the single source of truth for
identity; `GET /identity` and the `X-System-Identity` headers read it.

## Fixes found while wiring (post-rename broken paths)

1. `external-mcp/external-mcp.js` — `FOLDER_DIR` was `path.resolve(__dirname,
   "external mcp")` (folder renamed in the join). Now `__dirname` (the
   module lives inside `external-mcp/`). `CONFIG_FILE` is now
   `external-mcp/servers.json`. No `servers.json` exists yet (only
   `servers.example.json`) — folder-based loading yields `[]` until one
   is created.
2. `normalizer/api-response.js` — required `"../external tools/tool.js"`
   (gone; silently fell back to a stub that returned no tool calls).
   Now `"../external-tools/tool.js"` — the real adapter loads
   (`parseToolCalls` / `extractText` / `detectApi` verified).
3. `external-mcp/mcp-client.js` — `getServerStatus` was defined **twice**
   (lines 473, 501); the second wins, the first was dead code returning
   a tool *count* instead of the tool list. Removed the first definition.
   No runtime change (the second was already the effective one).

## What was deliberately NOT wired

- `lib/admin-routes.js` `handle()` — mounting it as-is would throw: it
  needs a 17-field `ctx` (providerSummary, refreshAgents, testProvider…,
  DISABLED_MODELS) that the thin entry does not have, and its auth model
  (`ADMIN_TOKEN` + panel-session cookie) differs from Phase M.
  `/api/admin/agents-status` is served directly from `modules/agents.js`
  instead.
- `modules/project-memory.js` `recent` / `search` / `find` — they call
  `ensureMigrated()`, which imports legacy `ctx_*.json` + `memory.json`
  into SQLite and then **deletes** the legacy files. A GET must never be
  the thing that deletes user files. `readState` is wired instead.
- `lib/session-registry.js` `getSession()` in list paths — it calls
  `cleanExpired()`, which archives expired sessions and `rmSync`-deletes
  session dirs older than 7 days. Lists use `readSessions()` (pure).
- `lib/session-verify.js` remote verify — caller-controlled URL = SSRF.
  Needs a server-side URL from the domain config first.
- `modules/syllabus.js` `ensureSyllabus` / `recordLearning`,
  `modules/workspace.js` `ensureWorkspace` / `migrateLegacySyllabus`,
  `modules/sessions.js` `append`/`create`/`archive`,
  `external-mcp` `loadAll`/`call`, `mcp-client` `connectServer`/`callExternalTool`
  — all writes or network; POST-only, a later phase.
- `GET /api/normalize-list` has no backing list function in the module —
  the dialect list is now exported as `DIALECTS` from `normalizer/index.js`.

## Bug caught by the tests

`BUILTIN_TOOLS` (Phase L) is an array of **objects** (`{name, description,
...}`), not name strings. The first version of `/api/tools/manifest`
passed the objects straight to `manifest()`, and `classify()` called
`name.includes("__")` on an object → `TypeError` → 500. Fixed by mapping
to `.name` first. The test caught it (45/46 → 46/46 after the fix).

## Verification

- `node --check` OK on `api.js` + the 4 changed modules.
- All 20 test suites pass: 1,036 tests, 0 failed (was 990; +46 Phase O).
- Live boot (PORT 5050, fresh DB): boot log shows `integrate ok` +
  `mcp ok — none configured`; `/health` ok; `/identity`, `/api/system`,
  `/api/agents` return real data with an admin key; `/api/system`
  without auth → 401. Test DB + boot log deleted after.
- Hidden-chars: 405 files, 35 suspects — baseline unchanged.

## Remaining for API integration

- **Phase P (streaming + write routes):** SSE streaming for chat
  (`provider/index.js` `chatStream` exists — #19/#105), then the POST
  routes (`/api/normalize` is done; `/api/set-working-dir`,
  `/api/workspace`, `/api/syllabus`, `/api/input`, `/api/chat/upload`,
  `/api/mcp-remote/sync`, `/api/v1/anti-dote`, `/mcp`).
- **P1 gaps (14):** #8 runtime config mutation, #22 usage tracking
  (unblocks #92/#93/#95 + Phase N DB persistence), #29 SSOT auto-inject,
  #32 per-agent memory, #33 client list persistence, #34 `injectContext()`,
  #46 real web search, #71 WebSocket, #116/#117 mcp-remote add/remove,
  #132 `POST /api/connect` (auth design first).
- **P2 gaps (19):** see FEATURE-GAP-CHECK.md.
