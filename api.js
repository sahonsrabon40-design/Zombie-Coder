#!/usr/bin/env node
"use strict";
// =============================================================================
// ZombieCoder — thin api.js (the new entry).
//
// This REPLACES the old 19,053-line api.js monolith. The old file held
// everything inline: env, routing, providers, agents, tools, memory,
// syllabus, HTTP. This file holds almost nothing: it boots the modules
// (lib/ + modules/ + provider/) and serves HTTP. If a module is correct,
// it is imported here; nothing that lives in a module stays here.
//
// Flow (the main stream, nothing else):
//   user input -> routeSingle (modules/mission) -> provider chat (provider/)
//   -> tool loop (modules/tool-loop, when the model calls a tool) ->
//   verifySingle (modules/mission) -> user. Mission input takes the mission
//   path: selectMissionAgents -> parallel calls -> debate/challenge ->
//   combiner -> user. The Phase D executor itself is SYNCHRONOUS by
//   design (its runAgent seam returns a string); a live server cannot
//   call a network provider synchronously, so this entry drives the
//   same router/verifier pieces ASYNCHRONOUSLY. The executor stays the
//   reference for the sync path (tests); the entry is the async driver.
//   Provider calls fall back (provider/provider-health): every provider that serves
//   the model is tried in priority order, skipping unhealthy and
//   rate-limited ones.
//
// Boot log: every boot step prints one line — step, ok/fail, milliseconds.
// A stuck boot stops at the step that failed, with the step name. That is
// the log function the join asked for: start it, read the log, fix where
// it sticks.
//
// [P0] AUTH (Phase M, gaps #120-123). /health and / are public; every
// other route needs a Bearer session token or an x-api-key header.
// On first boot (no users yet) an admin user is created and its key is
// printed ONCE in the boot log — save it, it is never shown again.
// Do not expose this port to the internet without a reverse proxy
// (Caddy) in front of it. Bind is loopback by default (BIND_HOST).
//
// Env (single source of truth, lib/env.js DEFAULTS):
//   PORT, BIND_HOST, DATA_DIR — server + data.
//   <PROVIDER>_MODELS — models per provider, e.g. GROQ_MODELS,
//     GEMINI_MODELS, OLLAMA_MODELS (comma-separated, parsed by
//     provider/models/models-seed.js). No models in env = no models served,
//     and /v1 fails cleanly with model-not-found instead of guessing.
//   <PROVIDER>_BASE, <PROVIDER>_API_KEY — provider endpoint + key,
//     e.g. GROQ_BASE, GROQ_API_KEY (provider/defaults.js).
//   CUSTOM_PROVIDER_<N>_URL / _KEY / _MODELS — any OpenAI-compatible
//     endpoint (a llama.cpp server, vLLM, LM Studio, a self-hosted
//     gateway). Id is custom_<N>. The URL must include /v1. There is
//     NO builtin "llamacpp" or "openai" id — a llama.cpp endpoint is
//     a custom_N provider (the OpenAI adapter speaks its protocol).
//     The bridge id is the Local LLM Bridge (BRIDGE_BASE, default
//     http://localhost:11435/v1).
//   ZC_MODEL — deployment model override: when the routed agent's own
//     model (persona modelReal) is not served here, this model is used
//     instead, but only if it IS served. Still fails closed when
//     neither is served. This is how a deployment that serves one local
//     model (e.g. gemma4-coding-Q4_K_M) answers for agents whose
//     persona names a different model.
//   No model/agent/provider name is hardcoded here: names come from
//   the DB (seeded from env + agent files + persona JSONs) or fail.
// =============================================================================

const fs = require("fs");
const path = require("path");
const http = require("http");
const { DatabaseSync } = require("node:sqlite");

const { loadProcessEnv, DEFAULTS } = require("./lib/env");
const { boot } = require("./provider/models/boot-wiring");
const { parseModelsEnv } = require("./provider/models/models-seed");
const { listCustomNumbers } = require("./provider/custom");
const { resolveModel } = require("./provider/models/model-registry");
const { checkLeak, stripRealNames } = require("./provider/models/model-mask");
const { hasLeak } = require("./modules/client-trust/client-trust");
const { configForId, chat, chatStream, setDatabase } = require("./provider/index");
const {
  routeSingle,
  selectMissionAgents,
  verifySingle,
  verifyCodeClaims,
} = require("./modules/mission/mission-router");
const {
  MAX_DEBATE_ROUNDS,
  MAX_CHALLENGE_ROUNDS,
} = require("./modules/mission/mission-executor");
// Phase C: one dispatcher tool per session (the model never sees the catalog).
const { createSession, buildDispatcherTool, dispatch } = require("./modules/tool-dispatcher/tool-dispatcher");
// Phase L: the tool execution loop (P0 gap #23) + safe builtin tools.
const {
  createToolLoop,
  createBuiltinExecutor,
  BUILTIN_TOOLS,
} = require("./modules/tool-loop/tool-loop");
// Phase M: auth (P0 gaps #120-123) — users, api keys, sessions.
const { createAuth } = require("./modules/auth/auth");
// Phase N: provider fallback + health ledger + rate-limit state (P1 gaps
// #14, #15, #21, #77, #78, #127).
const { createProviderHealth, resolveAllProviders } = require("./provider/provider-health/provider-health");
const { initNoteStore } = require("./lib/note-store");
// Phase P: streaming SSE + POST routes. The modules already exist; these
// requires only wire them into the thin entry.
const { antiDoteMonitor } = require("./modules/anti-dote");
const { ensureServerWorkspace, registerWorkspace } = require("./modules/workspace-adapter");
const { ensureSyllabus } = require("./modules/syllabus");
const { interpret: interpretWebInput, WEB_CHANNEL, WebSurfaceError } = require("./modules/web/web-interpreter");
// Phase Q: usage tracking (P1 gap #22) + tool on/off store (#93) + admin
// observability (#92/#95/#127).
const { createUsageTracker } = require("./modules/usage-tracking/usage-tracking");
// Phase R: the context pack (the tray) — the 3-layer context loader
// (SSOT + syllabus + agent memory) + client list persistence (#29/#32/#33/#34).
const { createContextPack } = require("./modules/context-pack/context-pack");
// Phase S: real web search (P1 gap #46) — DuckDuckGo HTML, no API key.
const { createWebSearch } = require("./modules/web-search/web-search");
// Phase U: WebSocket transport (P1 gap #71) — RFC 6455, zero-dependency.
const { createWebSocketUpgradeHandler } = require("./transport/websocket");
const { compactSystemInfo } = require("./lib/system-info");
const { getIdentity } = require("./modules/system-identity");
const { getDomainConfig, detectDomain } = require("./lib/domain-config");
const { loadAgents } = require("./modules/agents");
const { loadAgentFiles } = require("./agent/index");
const { manifest: toolsManifest } = require("./tools/zombiebd/tools-manifest");
const createSessionRegistry = require("./lib/session-registry");
const { SessionStore } = require("./modules/sessions");
const { createWorkingDirManager } = require("./modules/web/working-dir");
const { createNodeFsSeam } = require("./modules/web/node-fs-seam");
const { createProjectMemory } = require("./modules/project-memory");
const { readSyllabus } = require("./modules/syllabus");
const { workspaceFingerprint, readTextCached, ensureWorkspacePaths } = require("./modules/workspace");
const { MCPClientManager } = require("./external-mcp/mcp-client");
const externalMcp = require("./external-mcp/external-mcp");
const { normalize, DIALECTS } = require("./normalizer/index");
const { resolveSetting, ConfigError, getRuntimeConfig, getRuntimeValue, setRuntimeConfigValue, MUTABLE_RUNTIME_KEYS } = require("./modules/config");

const VERSION = require("./package.json").version;
const APP_ROOT = __dirname;

// Providers boot reads models from. The list is the registry the old
// api.js built from env; the model NAMES come from env, never from here.
// Only ids configForId() can resolve belong here: the builtins in
// provider/defaults.js (BUILTINS) plus custom_N ids found in env.
// "llamacpp" and "openai" are NOT builtins — a llama.cpp endpoint is
// a custom_N provider; its config would otherwise resolve to an empty
// baseUrl and every call would fail with "Invalid URL".
const PROVIDER_IDS = ["opencode", "groq", "gemini", "ollama", "ollama_cloud", "bridge"];
const MAX_BODY_BYTES = 1024 * 1024;

// ─── Boot log ──────────────────────────────────────────────────────────
// One line per step. A failure prints FAIL with the step name and the
// process stops there — the next step never runs on a broken boot.
function bootLog(step, status, detail, ms) {
  const line = "[BOOT] " + step.padEnd(12) + " " + status +
    (ms != null ? " (" + ms + "ms)" : "") +
    (detail ? " — " + detail : "");
  if (status === "FAIL") console.error(line);
  else console.log(line);
}

function bootStep(step, fn) {
  const t0 = Date.now();
  try {
    const detail = fn();
    bootLog(step, "ok", detail, Date.now() - t0);
    return true;
  } catch (e) {
    bootLog(step, "FAIL", e && e.message ? e.message : String(e), Date.now() - t0);
    throw e;
  }
}

// ─── State (built once at boot, read by every request) ─────────────────
const state = {
  db: null,
  served: [],
  pool: [],
  personas: {},
  port: 0,
  host: "",
  auth: null,
  health: null,
  // Phase O (API integration): singletons created once at boot.
  sessions: null,      // session registry (GET /api/clients, /api/sessions)
  sessionStore: null,  // SessionStore (GET /api/sessions store stats)
  mcp: null,           // MCP client manager (GET /api/mcp-clients)
  workingDir: null,    // working-dir manager (GET /api/syllabus, /api/ssot, /api/memory)
  projectMemory: null, // project memory (GET /api/memory)
  contextPack: null, // context pack (Phase R: SSOT + syllabus + agent memory + clients)
  webSearch: null,   // web search adapter (Phase S: gap #46, DuckDuckGo HTML)
  identity: null,      // loaded identity.json (GET /identity; null = missing)
  startedAt: "",
};

function loadPersonas(personasDir) {
  const pool = [];
  const byId = {};
  for (const file of fs.readdirSync(personasDir).sort()) {
    if (!file.endsWith(".json")) continue;
    const p = JSON.parse(fs.readFileSync(path.join(personasDir, file), "utf8"));
    if (!p.id || !p.domain) throw new Error("persona without id/domain: " + file);
    pool.push(p);
    byId[p.id] = p;
  }
  if (pool.length === 0) throw new Error("no personas in: " + personasDir);
  return { pool, byId };
}

// ─── Masking helpers (Phase B: the alias is all any client may see) ───
// The real model name (modelReal / models.name / api_model) must never
// leave the server — H1 + H2 + M5 are three faces of that one rule.
// The alias lives in the persona (modelId); the real name in modelReal.
function agentAlias(agentId) {
  const p = state.personas && state.personas[agentId];
  return p && p.modelId ? p.modelId : null;
}
function modelAlias(realName) {
  if (!realName) return null;
  for (const p of Object.values(state.personas || {})) {
    if (p && p.modelReal === realName && p.modelId) return p.modelId;
  }
  return null;
}
// The distinct aliases for the served models, in served order. A served
// model with no alias is not listable (fail-closed: it is not requestable
// by alias, so listing it would only leak the real name).
function servedAliases() {
  const seen = new Set();
  const out = [];
  for (const name of state.served || []) {
    const alias = modelAlias(name);
    if (alias && !seen.has(alias)) { seen.add(alias); out.push(alias); }
  }
  return out;
}
// Public agent shape: the persona (system-prompt text) is large and
// server-side, so it is stripped from /api/agents. Admins get the full
// rows from /api/admin/agents-status. The model is the ALIAS, never the
// real name (gap: H2) — when no alias exists the field is omitted.
function stripAgent(a) {
  const alias = agentAlias(a.id);
  const out = {
    id: a.id, name: a.name, role: a.role,
    expertise: a.expertise, priority: a.priority, source: a.source,
  };
  if (alias) out.model = alias;
  return out;
}

// A provider error is provider-controlled text (it can hold a model name,
// a URL or a path), so it is never sent to a client. Only our own fixed
// codes are public; anything else becomes "provider-failed" (gap: M1).
// The raw error stays server-side (health ledger + boot log).
const SAFE_REASONS = new Set([
  "call-budget-exceeded", "model-not-found", "model-not-in-db",
  "model-not-served", "unknown-agent", "no-healthy-provider",
  "empty-agent-answer", "provider-failed",
]);
function publicReason(reason) {
  return SAFE_REASONS.has(reason) ? reason : "provider-failed";
}

// Public session shape (gap: H4): a session belongs to one client, but
// /api/sessions lists every client's sessions, so nothing identifying may
// leave — no IP, no metadata (working dir, user agent, device, OS,
// editor version). The allowlist keeps only what a client needs to see.
function stripSession(s) {
  if (!s || typeof s !== "object") return s;
  return {
    id: s.id, conversation_id: s.conversation_id, client_id: s.client_id,
    editor: s.editor, model: s.model, provider: s.provider,
    messages: s.messages, status: s.status,
    created_at: s.created_at, expires_at: s.expires_at,
  };
}

// The real model names the gateway serves (models table, enabled only),
// for the leak check + strip. A model answer is never sent verbatim:
// a real name in it is a leak (gap: M5).
function realModelNames() {
  try {
    const rows = state.db
      .prepare("SELECT name, api_model FROM models WHERE enabled = 1")
      .all();
    const seen = new Set();
    const out = [];
    for (const r of rows) {
      for (const n of [r.name, r.api_model]) {
        if (n && !seen.has(n)) { seen.add(n); out.push(n); }
      }
    }
    return out;
  } catch (_) {
    return (state.served || []).slice();
  }
}
// Real name -> alias (or "[model]" when no alias is known), for the strip.
function realToAliasMap() {
  const map = {};
  for (const real of realModelNames()) map[real] = modelAlias(real) || "[model]";
  return map;
}
// Strip the real model names from a model answer before it leaves the
// server. A leak found here is logged server-side (so we know the model
// said it) but never reaches the client.
function sanitizeAnswer(text) {
  const map = realToAliasMap();
  const found = checkLeak(text, Object.keys(map));
  if (!found.ok) {
    console.warn("[LEAK] model answer named a real model: " + found.leaked.join(", "));
  }
  return stripRealNames(text, map);
}

// Phase Q: record one model call in the usage tables (model/agent/provider
// stats + the request log). Usage tracking must never break a chat call, so
// a DB error here is swallowed (logged, not thrown). ctx is {route, userId}
// from the route handler (or undefined for internal calls).
function recordModelCall(agentId, model, provider, usage, ok, ms, ctx) {
  if (!state.usage) return;
  try {
    state.usage.trackModelUsage(model, {
      promptTokens: usage && usage.prompt_tokens,
      completionTokens: usage && usage.completion_tokens,
      ok,
    });
    state.usage.trackAgentUsage(agentId, { ok });
    state.usage.trackProviderUsage(provider, { ok });
    if (ctx && ctx.route) {
      state.usage.recordRequestLog({
        route: ctx.route,
        agentId,
        model,
        provider,
        status: ok ? "ok" : "error",
        ms,
        userId: ctx.userId || "",
      });
    }
  } catch (e) {
    console.warn("[USAGE] record failed: " + (e && e.message ? e.message : String(e)));
  }
}

// A config value is a secret when its key says so — never returned.
function redactSecret(key, value) {
  if (/KEY|TOKEN|SECRET|PASSWORD/i.test(String(key))) return "***";
  return value;
}

// Resolve a project slug to its working directory (Phase E manager).
// Returns the dir string, or null when the slug is missing/unknown.
async function resolveProjectDir(slug) {
  if (!slug || typeof slug !== "string") return null;
  try {
    const resolved = await state.workingDir.resolveProject(slug);
    return resolved.workingDir;
  } catch (_) {
    return null;
  }
}

// Load the merged agent list (DB + agent files). Returns { agents } or
// { error } — both /api/agents routes share this instead of duplicating
// the try/catch.
function loadAgentsSafe() {
  try {
    return { agents: loadAgents({ db: state.db, fileAgents: loadAgentFiles }) };
  } catch (e) {
    return { error: e && e.message ? e.message : String(e) };
  }
}

function loadAgentPrompt(agentId) {
  try {
    const mod = require("./agent/" + agentId + ".js");
    if (mod && typeof mod.persona === "string" && mod.persona.trim()) return mod.persona;
  } catch (e) {
    // No agent file: fall through to the minimal prompt below.
  }
  const p = state.personas[agentId];
  if (!p) throw new Error("unknown agent: " + agentId);
  return "You are " + p.name + " (" + p.id + "). Role: " + p.role +
    ". Domain: " + p.domain + ". Answer from evidence; say when unsure.";
}

// Phase R: resolve the context for a chat/mission call — which project's
// SSOT/syllabus/agent memory to load. The client passes `project` (a slug)
// in the body, or set a working dir earlier (POST /api/set-working-dir,
// which stores it on the user's session). No project: null (the system
// prompt is just the persona, as before).
async function resolveContextCtx(body, user) {
  if (!state.contextPack) return null;
  const userId = user && user.id ? user.id : "";
  let projectDir = null;
  let sessionId = "";
  let slug = "";
  if (body && typeof body.project === "string" && body.project) {
    slug = body.project;
    projectDir = await resolveProjectDir(slug);
  }
  if (!projectDir && userId && state.sessions) {
    // The user's most recent session with a working dir.
    const mine = state.sessions.readSessions()
      .filter((s) => s.client_id === userId && s.metadata && typeof s.metadata.working_dir === "string" && s.metadata.working_dir)
      .sort((a, b) => String(b.created_at || "") > String(a.created_at || "") ? 1 : -1);
    if (mine.length) {
      projectDir = mine[0].metadata.working_dir;
      sessionId = mine[0].id || "";
      slug = slug || path.basename(projectDir);
    }
  }
  if (!projectDir) return null;
  if (!sessionId) sessionId = (userId || "anonymous") + ":" + (slug || "default");
  return { projectDir, sessionId, slug };
}

// Phase U: the working dir bound to one WebSocket connection (the #132
// lesson — never a global working dir). The upgrade query `?project=<slug>`
// first, else the authed user's latest registry session with a working
// dir, else null (only get_working_dir needs it; chat runs without one).
async function resolveWsWorkingDir(user, slug) {
  if (slug) {
    const dir = await resolveProjectDir(slug);
    if (dir) return dir;
  }
  const userId = user && user.id ? user.id : "";
  if (userId && state.sessions) {
    const mine = state.sessions.readSessions()
      .filter((s) => s.client_id === userId && s.metadata && typeof s.metadata.working_dir === "string" && s.metadata.working_dir)
      .sort((a, b) => String(b.created_at || "") > String(a.created_at || "") ? 1 : -1);
    if (mine.length) return mine[0].metadata.working_dir;
  }
  return null;
}

// Phase R: the system prompt for a provider call — the persona, plus the
// context pack (SSOT + syllabus + agent memory) when a project is set.
// opts.systemPrompt === null still means "the caller built the messages".
function buildSystemPrompt(agentId, opts) {
  if (opts && opts.systemPrompt !== undefined) return opts.systemPrompt;
  const persona = loadAgentPrompt(agentId);
  if (!opts || !opts.context || !opts.context.projectDir || !state.contextPack) return persona;
  // Phase T: the context budgets are runtime knobs (context_budget_*).
  // A config read failure never breaks the call — defaults stand.
  let runtime = null;
  try { runtime = getRuntimeConfig(state.db); } catch (_) { runtime = null; }
  const pack = state.contextPack.injectContext({
    agentId,
    projectDir: opts.context.projectDir,
    sessionId: opts.context.sessionId || "",
    budget: runtime ? runtime.context_budget_total : undefined,
    ssotBudget: runtime ? runtime.context_budget_ssot : undefined,
    syllabusBudget: runtime ? runtime.context_budget_syllabus : undefined,
    memoryBudget: runtime ? runtime.context_budget_memory : undefined,
  });
  if (!pack.text) return persona;
  return persona + "\n\n" + pack.text;
}

// Phase R: save what an agent said in this session, so the next call in
// the same session can load it (layer 3 of the context pack). Never breaks
// the call (a DB error is logged, not thrown).
function saveAgentTurn(agentId, contextCtx, input, answer) {
  if (!state.contextPack || !contextCtx || !contextCtx.projectDir || !contextCtx.sessionId) return;
  if (typeof agentId !== "string" || !agentId) return;
  try {
    // Phase T: the memory cap is a runtime knob (agent_memory_max_entries).
    let maxEntries;
    try { maxEntries = getRuntimeValue(state.db, "agent_memory_max_entries"); } catch (_) { maxEntries = undefined; }
    state.contextPack.saveAgentMemory(agentId, contextCtx.sessionId, {
      input,
      answer,
      projectDir: contextCtx.projectDir,
    }, maxEntries === undefined ? undefined : { maxEntries });
  } catch (e) {
    console.warn("[CONTEXT] save agent memory failed: " + (e && e.message ? e.message : String(e)));
  }
}

function resolveAgentModel(agentId) {
  const persona = state.personas[agentId];
  if (!persona) return { ok: false, reason: "unknown-agent", agentId };
  const resolved = resolveModel({
    served: state.served,
    preferred: persona.modelReal,
    envModel: process.env.ZC_MODEL,
  });
  if (!resolved.ok) {
    return { ok: false, reason: "model-not-found", agentId, model: persona.modelReal };
  }
  const row = state.db
    .prepare("SELECT name, api_model FROM models WHERE name = ? AND enabled = 1")
    .get(resolved.model);
  if (!row) return { ok: false, reason: "model-not-in-db", agentId, model: resolved.model };
  // The provider is picked per attempt by callModel (provider-health fallback),
  // not here: several providers can serve the same model name.
  return { ok: true, agentId, model: row.name, apiModel: row.api_model || row.name };
}

// One provider attempt (a single HTTP call). Returns the thin shape
// {ok, answer, tool_calls, provider, model, rate_limited} or
// {ok:false, error, rate_limited}. A response with tool_calls and empty
// content is valid — the tool loop (tool-loop) runs it.
async function callProviderOnce(agentId, resolved, candidate, messages, tools, opts) {
  const config = configForId(candidate.provider);
  // opts.systemPrompt === null means "the caller built the messages
  // (system prompt included)" — do not prepend the agent persona
  // (Phase P: the web interpreter builds its own system prompt).
  // Phase R: otherwise the persona + the context pack (when a project is set).
  const systemPrompt = buildSystemPrompt(agentId, opts);
  const outMessages = systemPrompt === null
    ? messages
    : [{ role: "system", content: systemPrompt }, ...messages];
  let res;
  try {
    res = await chat({
      config,
      model: resolved.model,
      apiModel: candidate.apiModel || resolved.apiModel,
      messages: outMessages,
      tools: tools && tools.length ? tools : undefined,
      // The dispatcher tool is our own controlled schema, and the live
      // gate (2026-11-30) proved the served model returns tool_calls.
      // The DB supports_tools column is still NULL (unknown) for these
      // models, so the capability is passed explicitly here; recording
      // it from evidence per model is a follow-up (see PHASE-L doc).
      capabilities: tools && tools.length ? { tools: true } : undefined,
    });
  } catch (e) {
    return { ok: false, error: e && e.message ? e.message : String(e), rate_limited: false };
  }
  if (!res || !res.ok) {
    return {
      ok: false,
      error: (res && res.error) || "provider-failed",
      rate_limited: !!(res && res.rate_limited),
    };
  }
  const text = typeof res.content === "string" ? res.content : "";
  const toolCalls = Array.isArray(res.tool_calls) ? res.tool_calls : null;
  if (!text.trim() && !toolCalls) {
    return { ok: false, error: "empty-agent-answer", rate_limited: false };
  }
  return {
    ok: true,
    answer: text,
    tool_calls: toolCalls,
    provider: candidate.provider,
    model: resolved.model,
    usage: res.usage || null,
    rate_limited: !!(res && res.rate_limited),
  };
}

// One agent call, with provider fallback (provider-health). Tries every provider
// that serves the resolved model, in priority order, skipping unhealthy
// and rate-limited ones; a failure marks the provider down and moves on.
// Counts against the caller's budget, fails closed on every missing
// piece (no model, no provider row, no config, empty answer).
async function callModel(agentId, messages, counter, tools, opts) {
  if (counter.callsUsed >= counter.maxCalls) {
    return { ok: false, reason: "call-budget-exceeded", callsUsed: counter.callsUsed };
  }
  const resolved = resolveAgentModel(agentId);
  if (!resolved.ok) return { ...resolved, callsUsed: counter.callsUsed };
  const rows = state.db
    .prepare(
      "SELECT provider, name, api_model, priority FROM models WHERE name = ? AND enabled = 1"
    )
    .all(resolved.model);
  const candidates = resolveAllProviders(rows);
  if (candidates.length === 0) {
    return { ok: false, reason: "model-not-served", agentId, callsUsed: counter.callsUsed };
  }
  const started = Date.now();
  const tried = new Set();
  let lastError = "no-healthy-provider";
  while (counter.callsUsed < counter.maxCalls) {
    const cand = state.health.findNextProvider(candidates, tried);
    if (!cand) break;
    tried.add(cand.provider);
    counter.callsUsed += 1;
    const one = await callProviderOnce(agentId, resolved, cand, messages, tools, opts);
    if (one.ok) {
      state.health.markSuccess(cand.provider);
      // Phase Q: record the call (model/agent/provider stats + request log).
      recordModelCall(agentId, resolved.model, cand.provider, one.usage, true, Date.now() - started, opts && opts.usage);
      return {
        ok: true,
        answer: one.answer,
        tool_calls: one.tool_calls,
        provider: cand.provider,
        model: resolved.model,
        usage: one.usage || null,
        callsUsed: counter.callsUsed,
      };
    }
    lastError = one.error;
    state.health.markFailure(cand.provider, one.error);
    if (one.rate_limited) state.health.setRateLimited(cand.provider, 60000);
  }
  // Phase Q: record the failure too (the model/agent/provider were tried).
  recordModelCall(agentId, resolved.model, Array.from(tried)[0] || "", null, false, Date.now() - started, opts && opts.usage);
  return {
    ok: false,
    reason: publicReason(lastError),
    agentId,
    callsUsed: counter.callsUsed,
    tried: Array.from(tried),
  };
}

// One provider attempt, streaming (Phase P). Like callProviderOnce, but the
// provider's tokens are forwarded to onToken as they arrive. Returns the
// same thin shape, plus tokensSent (whether any token reached the client).
async function callProviderStreamOnce(agentId, resolved, candidate, messages, tools, onToken, opts) {
  const config = configForId(candidate.provider);
  // Same systemPrompt rule as callProviderOnce (Phase P): null means the
  // caller built the messages (web interpreter); otherwise the persona
  // + the context pack (Phase R, when a project is set).
  const systemPrompt = buildSystemPrompt(agentId, opts);
  const outMessages = systemPrompt === null
    ? messages
    : [{ role: "system", content: systemPrompt }, ...messages];
  let tokensSent = false;
  // Holdback for the leak strip (Step 3, M5): a real model name can span
  // tokens, so the last HOLD chars are never sent until the stream ends
  // (then the final strip runs). Without this, a name split across two
  // tokens would leak mid-stream. HOLD must exceed the longest real name.
  const HOLD = 80;
  let held = "";
  const map = realToAliasMap();
  const emit = (text) => {
    held += text;
    const cleaned = stripRealNames(held, map);
    const send = cleaned.slice(0, Math.max(0, cleaned.length - HOLD));
    held = cleaned.slice(Math.max(0, cleaned.length - HOLD));
    if (send) { tokensSent = true; onToken(send); }
  };
  const flush = () => {
    const cleaned = stripRealNames(held, map);
    if (cleaned) { tokensSent = true; onToken(cleaned); }
    held = "";
  };
  let res;
  try {
    res = await chatStream({
      config,
      model: resolved.model,
      apiModel: candidate.apiModel || resolved.apiModel,
      messages: outMessages,
      tools: tools && tools.length ? tools : undefined,
      capabilities: tools && tools.length ? { tools: true } : undefined,
    }, (chunk) => {
      const delta = chunk && chunk.choices && chunk.choices[0] && chunk.choices[0].delta;
      if (delta && typeof delta.content === "string" && delta.content) emit(delta.content);
      // Tool calls are not streamed as tokens (the loop runs them
      // server-side); they arrive in the terminal result.
    });
  } catch (e) {
    return { ok: false, error: e && e.message ? e.message : String(e), rate_limited: false, tokensSent };
  }
  if (!res || !res.ok) {
    return {
      ok: false,
      error: (res && res.error) || "provider-failed",
      rate_limited: !!(res && res.rate_limited),
      tokensSent,
    };
  }
  const text = typeof res.content === "string" ? res.content : "";
  const toolCalls = Array.isArray(res.tool_calls) ? res.tool_calls : null;
  if (!text.trim() && !toolCalls) {
    return { ok: false, error: "empty-agent-answer", rate_limited: false, tokensSent };
  }
  // The full answer is the accumulated content (sanitized); the streamed
  // tokens were the same text (held back + flushed). Flush the holdback.
  flush();
  return {
    ok: true,
    answer: stripRealNames(text, map),
    tool_calls: toolCalls,
    provider: candidate.provider,
    model: resolved.model,
    usage: res.usage || null,
    rate_limited: !!(res && res.rate_limited),
    tokensSent,
  };
}

// One agent call, streaming (Phase P). Like callModel, but the provider's
// tokens reach onToken as they arrive. Fallback only happens BEFORE any
// token is sent — once tokens flow, a failure ends the stream (the client
// already saw the tokens, so a second provider's tokens would mix in).
async function callModelStream(agentId, messages, counter, tools, onToken, opts) {
  if (counter.callsUsed >= counter.maxCalls) {
    return { ok: false, reason: "call-budget-exceeded", callsUsed: counter.callsUsed };
  }
  const resolved = resolveAgentModel(agentId);
  if (!resolved.ok) return { ...resolved, callsUsed: counter.callsUsed };
  const rows = state.db
    .prepare(
      "SELECT provider, name, api_model, priority FROM models WHERE name = ? AND enabled = 1"
    )
    .all(resolved.model);
  const candidates = resolveAllProviders(rows);
  if (candidates.length === 0) {
    return { ok: false, reason: "model-not-served", agentId, callsUsed: counter.callsUsed };
  }
  const started = Date.now();
  const tried = new Set();
  let lastError = "no-healthy-provider";
  while (counter.callsUsed < counter.maxCalls) {
    const cand = state.health.findNextProvider(candidates, tried);
    if (!cand) break;
    tried.add(cand.provider);
    counter.callsUsed += 1;
    const one = await callProviderStreamOnce(agentId, resolved, cand, messages, tools, onToken, opts);
    if (one.ok) {
      state.health.markSuccess(cand.provider);
      // Phase Q: record the call (model/agent/provider stats + request log).
      recordModelCall(agentId, resolved.model, cand.provider, one.usage, true, Date.now() - started, opts && opts.usage);
      return {
        ok: true,
        answer: one.answer,
        tool_calls: one.tool_calls,
        provider: cand.provider,
        model: resolved.model,
        usage: one.usage || null,
        callsUsed: counter.callsUsed,
      };
    }
    if (one.tokensSent) {
      // Phase Q: tokens already flowed, so this is a partial success for
      // usage (the provider did work) even though the stream errored.
      recordModelCall(agentId, resolved.model, cand.provider, one.usage, false, Date.now() - started, opts && opts.usage);
      return {
        ok: false,
        reason: publicReason(one.error),
        agentId,
        callsUsed: counter.callsUsed,
        tried: Array.from(tried),
        tokensSent: true,
      };
    }
    lastError = one.error;
    state.health.markFailure(cand.provider, one.error);
    if (one.rate_limited) state.health.setRateLimited(cand.provider, 60000);
  }
  recordModelCall(agentId, resolved.model, Array.from(tried)[0] || "", null, false, Date.now() - started, opts && opts.usage);
  return {
    ok: false,
    reason: publicReason(lastError),
    agentId,
    callsUsed: counter.callsUsed,
    tried: Array.from(tried),
  };
}

function lastUserInput(messages) {
  if (!Array.isArray(messages)) return null;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    if (m && m.role === "user" && typeof m.content === "string" && m.content.trim()) {
      return m.content;
    }
  }
  return null;
}

// ─── Async drivers (the sync executor's logic, driven asynchronously) ──
// The shared chat core (Phase P): route the input, run the tool loop with
// the given chat factory, return the loop result. Both the JSON path
// (handleChat) and the SSE path (handleChatStream) use it, so the routing
// and the loop are written once. makeChat(agentId, counter) returns the
// loop's chat function: async (msgs, tools) => {ok, content, tool_calls, error}.
async function runChatLoop(body, makeChat, usageCtx, contextCtx) {
  const messages = Array.isArray(body.messages) ? body.messages : null;
  if (!messages) return { ok: false, status: 400, error: "messages must be an array" };
  const input = lastUserInput(messages);
  if (!input) return { ok: false, status: 400, error: "no user message" };
  const route = routeSingle(input, state.pool, { agentId: body.agentId });
  if (!route.ok) return { ok: false, status: 400, error: route.reason, agentId: route.agentId };
  const counter = { callsUsed: 0, maxCalls: 6 };
  // The model sees ONE dispatcher tool (tool-dispatcher). When it calls a tool,
  // the loop (tool-loop) validates the call, runs it, and feeds the result
  // back; when it does not call a tool, this is exactly one provider
  // call, as before. Only safe builtins are offered here (get_time,
  // calculate) — no privileged tools, no file access. Phase Q: an admin
  // can disable a tool (POST /api/admin/tools); a disabled tool is not
  // offered, so the model cannot call it.
  const offeredTools = BUILTIN_TOOLS.filter((t) => !state.usage || state.usage.isToolEnabled(t.name));
  const session = createSession({ tools: offeredTools, surface: "web-chat" });
  const dispatcherTool = buildDispatcherTool(session);
  const chatFn = makeChat(route.agentId, counter);
  let called;
  if (dispatcherTool) {
    const loop = createToolLoop({
      chat: chatFn,
      dispatch: (call) => dispatch(session, call),
      execute: createBuiltinExecutor().execute,
      maxIterations: 5,
    });
    const looped = await loop.run([{ role: "user", content: input }], [dispatcherTool]);
    called = {
      ok: looped.ok,
      answer: looped.answer,
      callsUsed: looped.callsUsed,
      toolCalls: looped.toolCalls,
      reason: looped.reason,
    };
  } else {
    const one = await chatFn([{ role: "user", content: input }], undefined);
    called = {
      ok: one.ok,
      answer: one.content || "",
      callsUsed: counter.callsUsed,
      toolCalls: one.tool_calls || null,
      reason: one.error,
    };
  }
  // Phase Q: record the tool calls (name + ok) and the domain request.
  if (state.usage) {
    try {
      for (const tc of Array.isArray(called.toolCalls) ? called.toolCalls : []) {
        if (tc && typeof tc.name === "string") state.usage.trackToolUsage(tc.name, { ok: tc.ok !== false });
      }
      if (route.domain) state.usage.trackDomainRequest(route.domain, { ok: called.ok });
    } catch (e) {
      console.warn("[USAGE] record failed: " + (e && e.message ? e.message : String(e)));
    }
  }
  if (!called.ok) {
    return { ok: false, status: 503, error: called.reason, agentId: route.agentId, callsUsed: called.callsUsed };
  }
  return {
    ok: true,
    answer: called.answer,
    callsUsed: counter.callsUsed,
    toolCalls: called.toolCalls || undefined,
    agentId: route.agentId,
    domain: route.domain,
  };
}

async function handleChat(body, usageCtx, contextCtx) {
  const out = await runChatLoop(body, (agentId, counter) => async (msgs, tools) => {
    const r = await callModel(agentId, msgs, counter, tools, { usage: usageCtx, context: contextCtx });
    return {
      ok: r.ok,
      content: r.answer || "",
      tool_calls: r.tool_calls || null,
      error: r.reason,
    };
  }, usageCtx, contextCtx);
  if (!out.ok) {
    return { status: out.status, body: { error: out.error, agentId: out.agentId, callsUsed: out.callsUsed } };
  }
  const input = lastUserInput(body.messages);
  // The answer is stripped of real model names before it leaves (gap: M5),
  // and the model field is the alias, never the real name (gap: L4 — the
  // non-loop path returned called.model, which is the real name).
  const answer = sanitizeAnswer(out.answer);
  // Phase R: save what the agent said, so the next call in this session
  // can load it (layer 3 of the context pack). The SAVED answer is the
  // stripped one — the raw answer (with the real model name) must never
  // be stored, or the next call would send it back to the provider.
  saveAgentTurn(out.agentId, contextCtx, input, answer);
  const verification = verifySingle(answer, input, realModelNames());
  return {
    status: 200,
    body: {
      id: "chatcmpl-thin-" + Date.now().toString(36),
      object: "chat.completion",
      model: agentAlias(out.agentId),
      choices: [{ index: 0, message: { role: "assistant", content: answer }, finish_reason: "stop" }],
      agentId: out.agentId,
      domain: out.domain,
      verification,
      callsUsed: out.callsUsed,
      toolCalls: out.toolCalls || undefined,
    },
  };
}

// Streaming chat (Phase P, SSE). Writes OpenAI-compatible chunks as the
// tokens arrive, then a verification event, a final chunk and [DONE].
// The verification runs on the full answer (after the loop), so it is
// reported at the end — streaming cannot wait for it, but the client is
// told whether the answer passed. A provider failure ends the stream with
// an error event (no [DONE]).
async function handleChatStream(body, res, usageCtx, contextCtx) {
  res.writeHead(200, {
    "content-type": "text/event-stream",
    "cache-control": "no-cache",
    connection: "keep-alive",
    "x-accel-buffering": "no",
  });
  const id = "chatcmpl-thin-" + Date.now().toString(36);
  const created = Math.floor(Date.now() / 1000);
  let alias = null;
  let sentRole = false;
  const writeChunk = (content) => {
    const delta = sentRole ? { content } : { role: "assistant", content };
    sentRole = true;
    res.write("data: " + JSON.stringify({
      id, object: "chat.completion.chunk", created,
      model: alias,
      choices: [{ index: 0, delta, finish_reason: null }],
    }) + "\n\n");
  };
  const out = await runChatLoop(body, (agentId, counter) => {
    alias = agentAlias(agentId);
    return async (msgs, tools) => {
      const r = await callModelStream(agentId, msgs, counter, tools, writeChunk, { usage: usageCtx, context: contextCtx });
      return {
        ok: r.ok,
        content: r.answer || "",
        tool_calls: r.tool_calls || null,
        error: r.reason,
      };
    };
  }, usageCtx, contextCtx).catch((e) => {
    // A throw mid-stream must still end the response (never hang the
    // client on an open SSE connection).
    return { ok: false, error: "provider-failed", _thrown: e };
  });
  if (!out.ok) {
    res.write("event: error\ndata: " + JSON.stringify({ error: out.error }) + "\n\n");
    res.end();
    return;
  }
  const input = lastUserInput(body.messages);
  const answer = sanitizeAnswer(out.answer);
  // Phase R: save what the agent said, so the next call in this session
  // can load it (layer 3 of the context pack).
  saveAgentTurn(out.agentId, contextCtx, input, answer);
  const verification = verifySingle(answer, input, realModelNames());
  // The verification is a named event (not part of the OpenAI chunk
  // shape) — a client that does not understand it ignores it.
  res.write("event: verification\ndata: " + JSON.stringify(verification) + "\n\n");
  res.write("data: " + JSON.stringify({
    id, object: "chat.completion.chunk", created,
    model: alias,
    choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
  }) + "\n\n");
  res.write("data: [DONE]\n\n");
  res.end();
}

// Phase U: one MCP tool call over WebSocket. Only safe tools run here:
// the loop builtins (get_time, calculate), get_working_dir (the bound
// dir's basename, never an absolute path), and connected external MCP
// servers by name. Everything else — read_file, write_file, terminal,
// exec, db_query, env_get — is unknown-tool: fail-closed. A tool the
// admin disabled (Phase Q) is tool-disabled. Returns {content} or
// {error}; never throws.
async function executeWsMcpTool(workingDir, tool, args) {
  const a = args && typeof args === "object" && !Array.isArray(args) ? args : {};
  if (tool === "get_working_dir") {
    if (!workingDir) return { error: "no-working-dir" };
    return { content: [{ type: "text", text: path.basename(workingDir) }] };
  }
  const builtin = BUILTIN_TOOLS.find((t) => t.name === tool);
  if (builtin) {
    if (state.usage && !state.usage.isToolEnabled(tool)) return { error: "tool-disabled" };
    const session = createSession({ tools: [builtin], surface: "ws-mcp" });
    const checked = dispatch(session, { name: tool, args: a });
    if (!checked.ok) return { error: checked.reason || "tool-failed" };
    const executed = await createBuiltinExecutor().execute(checked.call);
    if (!executed.ok) return { error: executed.reason || "tool-failed" };
    const text =
      typeof executed.result === "string" ? executed.result : JSON.stringify(executed.result);
    return { content: [{ type: "text", text }] };
  }
  if (state.mcp) {
    const tools = state.mcp.getAllExternalTools();
    const hit = tools.find((t) => t.name === tool || t.fullName === tool);
    if (hit) {
      const r = await state.mcp.callExternalTool(hit.serverName, hit.name, a);
      if (r && Array.isArray(r.content)) return { content: r.content };
      return { error: "tool-failed" };
    }
  }
  return { error: "unknown-tool" };
}

// Phase U: one chat message over WebSocket. Mirrors handleChatStream:
// route + tool loop + callModelStream, deltas as they arrive (already
// holdback-sanitized by the provider layer), final answer sanitized.
// Returns {ok, answer, agentId, model, verification} or {ok:false, error}.
async function streamWsChat(msg, user, onDelta) {
  const text =
    typeof msg.message === "string"
      ? msg.message
      : typeof msg.content === "string"
        ? msg.content
        : "";
  const body = {
    messages: [{ role: "user", content: text }],
    agentId: typeof msg.agent_id === "string" ? msg.agent_id : undefined,
  };
  const contextCtx = await resolveContextCtx(
    { project: typeof msg.project === "string" ? msg.project : undefined },
    user,
  );
  const usageCtx = { route: "ws-chat", userId: user && user.id ? user.id : "" };
  if (state.usage) state.usage.recordSessionTouch(usageCtx.userId, "ws-chat");
  if (state.contextPack) state.contextPack.updateClientHeartbeat(usageCtx.userId, user ? user.name : "");
  let alias = null;
  const out = await runChatLoop(body, (agentId, counter) => {
    alias = agentAlias(agentId);
    return async (msgs, tools) => {
      const r = await callModelStream(agentId, msgs, counter, tools, (token) => {
        try {
          onDelta(token);
        } catch (_) {}
      }, { usage: usageCtx, context: contextCtx });
      return { ok: r.ok, content: r.answer || "", tool_calls: r.tool_calls || null, error: r.reason };
    };
  }, usageCtx, contextCtx).catch((e) => ({ ok: false, error: "provider-failed", _thrown: e }));
  if (!out.ok) return { ok: false, error: out.error || "chat-failed" };
  const input = lastUserInput(body.messages);
  const answer = sanitizeAnswer(out.answer);
  saveAgentTurn(out.agentId, contextCtx, input, answer);
  const verification = verifySingle(answer, input, realModelNames());
  return { ok: true, answer, agentId: out.agentId, model: alias, verification };
}

// The web interpreter's chat delegate (Phase P): one model call with the
// interpreter's messages (its system prompt is already built in, so no
// persona is prepended — opts.systemPrompt === null). Throws the
// provider's fixed reason on failure, so the route can map it to a 503.
async function webChatReply({ messages }, usageCtx, contextCtx) {
  const input = lastUserInput(messages);
  const route = routeSingle(input || "", state.pool, {});
  if (!route.ok) throw new Error(route.reason);
  const counter = { callsUsed: 0, maxCalls: 6 };
  const r = await callModel(route.agentId, messages, counter, undefined, { systemPrompt: null, usage: usageCtx, context: contextCtx });
  if (!r.ok) throw new Error(r.reason);
  return { reply: sanitizeAnswer(r.answer) };
}

// The web interpreter's streamChat delegate (Phase P): an async iterable
// of token strings, fed by callModelStream. A queue + poll bridges the
// callback (onToken) and the async iterator; the interpreter frames the
// tokens (frameStream) and the route writes them as SSE.
async function* streamWebTokens({ messages }, usageCtx, contextCtx) {
  const input = lastUserInput(messages);
  const route = routeSingle(input || "", state.pool, {});
  if (!route.ok) throw new Error(route.reason);
  const counter = { callsUsed: 0, maxCalls: 6 };
  const queue = [];
  let done = false;
  let failure = null;
  const run = (async () => {
    try {
      const r = await callModelStream(
        route.agentId, messages, counter, undefined,
        (token) => { queue.push(token); },
        { systemPrompt: null, usage: usageCtx, context: contextCtx },
      );
      if (!r.ok) failure = new Error(r.reason);
    } catch (e) { failure = e; }
    done = true;
  })();
  while (!done || queue.length > 0) {
    if (queue.length > 0) { yield queue.shift(); continue; }
    if (done) break;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  await run;
  if (failure) throw failure;
}

async function handleMission(body, usageCtx, contextCtx) {
  const input = typeof body.input === "string" ? body.input : lastUserInput(body.messages);
  if (!input || !input.trim()) return { status: 400, body: { error: "no mission input" } };
  const selection = selectMissionAgents(input, state.pool, { budget: body.budget });
  if (!selection.ok) {
    return { status: 400, body: { error: selection.budgetCheck.reason, agents: selection.agents, calls: selection.calls } };
  }
  const budget = selection.budget;
  const counter = { callsUsed: 0, maxCalls: budget.maxCalls };
  const text = String(input);

  // Phase 1: each selected agent answers once (parallel in the live server).
  const phase1 = [];
  const realNames = realModelNames();
  for (const agentId of selection.agents) {
    const called = await callModel(agentId, [{ role: "user", content: text }], counter, undefined, { usage: usageCtx, context: contextCtx });
    if (!called.ok) {
      return { status: 503, body: { error: called.reason, agentId, agents: selection.agents, callsUsed: counter.callsUsed } };
    }
    // Strip real model names before the answer is kept or returned (M5).
    const answer = sanitizeAnswer(called.answer);
    // Phase R: each agent remembers what it said (layer 3).
    saveAgentTurn(agentId, contextCtx, text, answer);
    phase1.push({ agentId, answer, codeIssues: verifyCodeClaims(answer, realNames) });
  }

  // Phase 2: debate, then challenge. Bounded by the round constants AND
  // by the call ceiling; whichever hits first stops it.
  const phase2 = { debateRounds: 0, challengeRounds: 0, stopped: null };
  const context = phase1.map((p) => "[" + p.agentId + "] " + p.answer).join("\n");
  for (let round = 0; round < MAX_DEBATE_ROUNDS; round += 1) {
    if (counter.callsUsed >= counter.maxCalls) { phase2.stopped = "call-budget-exceeded"; break; }
    let failed = null;
    for (const agentId of selection.agents) {
      const called = await callModel(agentId, [
        { role: "user", content: text },
        { role: "user", content: "Other agents said:\n" + context + "\nDebate: agree, disagree with evidence, or correct." },
      ], counter, undefined, { usage: usageCtx, context: contextCtx });
      if (!called.ok) { failed = called.reason; break; }
    }
    if (failed) { phase2.stopped = failed; break; }
    phase2.debateRounds += 1;
  }
  if (!phase2.stopped) {
    for (let round = 0; round < MAX_CHALLENGE_ROUNDS; round += 1) {
      if (counter.callsUsed >= counter.maxCalls) { phase2.stopped = "call-budget-exceeded"; break; }
      let failed = null;
      for (const agentId of selection.agents) {
        const called = await callModel(agentId, [
          { role: "user", content: text },
          { role: "user", content: "Challenge the claims so far with evidence. Context:\n" + context },
        ], counter, undefined, { usage: usageCtx, context: contextCtx });
        if (!called.ok) { failed = called.reason; break; }
      }
      if (failed) { phase2.stopped = failed; break; }
      phase2.challengeRounds += 1;
    }
  }

  // Phase 3: the combiner writes the final answer from phase-1 outputs.
  const combinerId = selection.combiner || selection.agents[0];
  const combined = await callModel(combinerId, [
    { role: "user", content: text },
    { role: "user", content: "Combine these verified answers into one final answer. Keep file/path/line references and test evidence; drop unsupported claims.\n" + context },
  ], counter, undefined, { usage: usageCtx, context: contextCtx });
  if (!combined.ok) {
    return { status: 503, body: { error: combined.reason, agentId: combinerId, agents: selection.agents, callsUsed: counter.callsUsed } };
  }
  // Strip real model names from the final answer too (M5).
  const final = sanitizeAnswer(combined.answer);
  return {
    status: 200,
    body: {
      ok: true,
      kind: "mission",
      agents: selection.agents,
      combiner: combinerId,
      reason: selection.reason,
      dropped: selection.dropped,
      calls: selection.calls,
      callsUsed: counter.callsUsed,
      maxCalls: budget.maxCalls,
      phases: { phase1, phase2 },
      final,
      finalIssues: verifyCodeClaims(final, realNames),
    },
  };
}

// ─── HTTP ──────────────────────────────────────────────────────────────
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("body-too-large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch (e) {
        reject(new Error("invalid-json"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  // Defense in depth (gap: L7): the client-trust leak check runs on every
  // error response. An error body must never hold an internal path, a bind
  // address or a DB filename; a hit here is logged server-side so the
  // leak is found even if a fixed-code fix above missed one.
  if (status >= 400) {
    const leak = hasLeak(body);
    if (leak) console.warn("[LEAK] error response matches " + leak + ": " + body.slice(0, 200));
  }
  res.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(body) });
  res.end(body);
}

function createServer() {
  return http.createServer((req, res) => {
    (async () => {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      // Public: liveness + discovery + the route that issues a session.
      // Everything else needs a Bearer session token or an x-api-key
      // header (Phase M). /api/admin/* additionally needs role "admin".
      const isPublic =
        (req.method === "GET" && (url.pathname === "/health" || url.pathname === "/")) ||
        (req.method === "POST" && url.pathname === "/api/auth/verify");
      let user = null;
      if (!isPublic) {
        const authed = state.auth.authenticate(req.headers);
        if (!authed.ok) {
          sendJson(res, 401, { error: "unauthorized", reason: authed.reason });
          return;
        }
        user = authed.user;
      }
      const requireAdmin = () => {
        if (!user || user.role !== "admin") {
          sendJson(res, 403, { error: "forbidden", reason: "admin-role-required" });
          return false;
        }
        return true;
      };
      const bodyOr400 = async () => {
        try {
          return await readBody(req);
        } catch (e) {
          sendJson(res, 400, { error: e.message });
          return null;
        }
      };

      if (req.method === "GET" && url.pathname === "/health") {
        // Public: the provider health report here is the PUBLIC form —
        // lastError is provider-controlled text and never leaves the
        // server (gap: H3). Admins see the full form at /api/admin/rate-limits.
        sendJson(res, 200, {
          ok: true, version: VERSION, port: state.port,
          servedModels: state.served.length, agents: state.pool.length,
          providers: state.health.publicHealthReport().providers,
        });
        return;
      }
      if (req.method === "GET" && url.pathname === "/") {
        sendJson(res, 200, {
          ok: true, server: "ZombieCoder", version: VERSION,
          endpoints: [
            "GET /health", "GET /api/version",
            "GET /v1/models", "GET /api/v0/models", "GET /api/v1/models",
            "POST /v1/chat/completions", "POST /v1/mission", "POST /api/mission",
            "POST /api/auth/verify", "POST /api/auth/session", "POST /api/auth/logout",
            "GET /api/admin/users", "POST /api/admin/users",
            "GET /api/rate-limit", "POST /api/rate-limit/reset", "GET /api/admin/rate-limits",
            "GET /api/admin/stats", "GET /api/admin/tools", "POST /api/admin/tools",
            "GET /api/system", "GET /identity", "GET /api/domain", "GET /status",
            "GET /api/agents", "GET /api/admin/agents-status",
            "GET /api/tools/manifest", "GET /api/normalize-list", "POST /api/normalize",
            "GET /api/sessions", "GET /api/sessions/{id}", "GET /api/clients",
            "GET /api/syllabus?project=<slug>", "GET /api/ssot?project=<slug>", "GET /api/memory?project=<slug>",
            "GET /api/mcp-clients", "GET /api/mcp-remote", "GET /api/mcp-external",
            "GET /api/admin/mcp-connections", "GET /api/config", "POST /api/config", "GET /api/verify-session",
            "POST /api/mcp-remote/add", "POST /api/mcp-remote/remove",
            "WebSocket / and /ws (upgrade, auth required)",
          ],
        });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/version") {
        sendJson(res, 200, { server: "ZombieCoder", version: VERSION, apiVersion: "v1" });
        return;
      }
      if (
        req.method === "GET" &&
        (url.pathname === "/v1/models" || url.pathname === "/api/v0/models" || url.pathname === "/api/v1/models")
      ) {
        // Clients see ALIASES only (gap: H1). The real name (models.name /
        // api_model) never leaves the server. A served model with no alias
        // is skipped (fail-closed: it is not requestable by alias).
        const rows = state.db
          .prepare("SELECT provider, name, api_model FROM models WHERE enabled = 1 ORDER BY priority ASC, provider ASC")
          .all();
        const seen = new Set();
        const data = [];
        for (const r of rows) {
          const alias = modelAlias(r.name) || modelAlias(r.api_model);
          if (!alias || seen.has(alias)) continue;
          seen.add(alias);
          data.push({ id: alias, object: "model", owned_by: r.provider });
        }
        sendJson(res, 200, { object: "list", data });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/auth/verify") {
        const body = await bodyOr400();
        if (body === null) return;
        const checked = state.auth.verifyApiKey(body.api_key);
        if (!checked.ok) {
          sendJson(res, 401, { error: "unauthorized", reason: checked.reason });
          return;
        }
        const sess = state.auth.issueSession(checked.user.id);
        if (!sess.ok) {
          sendJson(res, 401, { error: "unauthorized", reason: sess.reason });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          token: sess.token,
          expiresAt: sess.expiresAt,
          user: { id: checked.user.id, name: checked.user.name, role: checked.user.role },
        });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/auth/session") {
        sendJson(res, 200, {
          ok: true,
          user: { id: user.id, name: user.name, role: user.role },
        });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/auth/logout") {
        const creds = state.auth.readAuth(req.headers);
        if (creds.token) state.auth.revokeSession(creds.token);
        sendJson(res, 200, { ok: true });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/admin/users") {
        if (!requireAdmin()) return;
        sendJson(res, 200, { ok: true, users: state.auth.listUsers() });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/admin/users") {
        if (!requireAdmin()) return;
        const body = await bodyOr400();
        if (body === null) return;
        const created = state.auth.createUser({ name: body.name, role: body.role });
        if (!created.ok) {
          sendJson(res, 400, { error: created.reason });
          return;
        }
        sendJson(res, 201, { ok: true, user: created.user, apiKey: created.apiKey });
        return;
      }
      const userIdMatch = /^\/api\/admin\/users\/([^/]+)$/.exec(url.pathname);
      if (userIdMatch && (req.method === "PUT" || req.method === "DELETE")) {
        if (!requireAdmin()) return;
        const id = decodeURIComponent(userIdMatch[1]);
        if (req.method === "DELETE") {
          const deleted = state.auth.deleteUser(id);
          if (!deleted.ok) {
            sendJson(res, 404, { error: deleted.reason });
            return;
          }
          sendJson(res, 200, { ok: true });
          return;
        }
        const body = await bodyOr400();
        if (body === null) return;
        const updated = state.auth.updateUser(id, {
          name: body.name,
          role: body.role,
          enabled: body.enabled,
        });
        if (!updated.ok) {
          sendJson(res, 404, { error: updated.reason });
          return;
        }
        sendJson(res, 200, { ok: true, user: updated.user });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/rate-limit") {
        const report = state.health.publicHealthReport();
        sendJson(res, 200, {
          ok: true,
          at: report.at,
          providers: report.providers,
          rateLimits: state.health.rateLimitReport(),
        });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/rate-limit/reset") {
        if (!requireAdmin()) return;
        state.health.resetRateLimits();
        sendJson(res, 200, { ok: true });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/admin/rate-limits") {
        if (!requireAdmin()) return;
        const report = state.health.healthReport();
        sendJson(res, 200, {
          ok: true,
          at: report.at,
          providers: report.providers,
          rateLimits: state.health.rateLimitReport(),
        });
        return;
      }
      // ── Phase Q: usage tracking + admin observability (P1 gaps #22/#92/
      // #93/#95). #127 (GET /api/admin/rate-limits) was already wired in
      // Phase N — its gap row was stale, fixed in the gap check.
      if (req.method === "GET" && url.pathname === "/api/admin/stats") {
        if (!requireAdmin()) return;
        sendJson(res, 200, { ok: true, ...state.usage.getUsageStats() });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/admin/tools") {
        if (!requireAdmin()) return;
        const stats = state.usage.listToolStats();
        const byName = new Map(stats.map((s) => [s.tool, s]));
        const tools = BUILTIN_TOOLS.map((t) => {
          const s = byName.get(t.name) || { calls: 0, errors: 0, last_at: 0 };
          return {
            name: t.name,
            description: t.description,
            enabled: state.usage.isToolEnabled(t.name),
            calls: s.calls,
            errors: s.errors,
            last_at: s.last_at,
          };
        });
        // Tools that have stats but are not builtins (e.g. MCP tools).
        for (const s of stats) {
          if (!tools.some((t) => t.name === s.tool)) {
            tools.push({
              name: s.tool,
              description: "",
              enabled: state.usage.isToolEnabled(s.tool),
              calls: s.calls,
              errors: s.errors,
              last_at: s.last_at,
            });
          }
        }
        sendJson(res, 200, { ok: true, tools });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/admin/tools") {
        if (!requireAdmin()) return;
        const body = await bodyOr400();
        if (body === null) return;
        const tool = typeof body.tool === "string" ? body.tool.trim() : "";
        const enabled = body.enabled;
        if (!tool || typeof enabled !== "boolean") {
          sendJson(res, 400, { error: "tool and enabled (boolean) are required" });
          return;
        }
        // Only a known tool can be toggled (a typo would create a useless
        // override). Known = the builtins + the MCP tools the gateway sees.
        const known = new Set(BUILTIN_TOOLS.map((t) => t.name));
        for (const t of state.mcp.getAllExternalTools()) {
          const name = typeof t === "string" ? t : (t && t.name);
          if (typeof name === "string" && name) known.add(name);
        }
        if (!known.has(tool)) {
          sendJson(res, 400, { error: "unknown-tool", tool });
          return;
        }
        const out = state.usage.setToolEnabled(tool, enabled);
        sendJson(res, 200, { ok: true, ...out });
        return;
      }
      if (req.method === "POST" && url.pathname === "/v1/chat/completions") {
        const body = await bodyOr400();
        if (body === null) return;
        // Phase Q: usage context (route + user) for the request log.
        const usageCtx = { route: "chat", userId: user ? user.id : "" };
        if (state.usage) state.usage.recordSessionTouch(usageCtx.userId, "chat");
        // Phase R: the context pack (which project's SSOT/syllabus/memory)
        // + the client heartbeat (the client list survives a restart).
        const contextCtx = await resolveContextCtx(body, user);
        if (state.contextPack) state.contextPack.updateClientHeartbeat(usageCtx.userId, user ? user.name : "");
        // Phase P: stream:true gets an SSE stream (handleChatStream writes
        // it and ends the response); anything else gets the JSON reply.
        if (body && body.stream === true) {
          await handleChatStream(body, res, usageCtx, contextCtx);
          return;
        }
        const out = await handleChat(body || {}, usageCtx, contextCtx);
        sendJson(res, out.status, out.body);
        return;
      }
      if (
        req.method === "POST" &&
        (url.pathname === "/v1/mission" || url.pathname === "/api/mission")
      ) {
        const body = await bodyOr400();
        if (body === null) return;
        const usageCtx = { route: "mission", userId: user ? user.id : "" };
        if (state.usage) state.usage.recordSessionTouch(usageCtx.userId, "mission");
        const contextCtx = await resolveContextCtx(body, user);
        if (state.contextPack) state.contextPack.updateClientHeartbeat(usageCtx.userId, user ? user.name : "");
        const out = await handleMission(body || {}, usageCtx, contextCtx);
        sendJson(res, out.status, out.body);
        return;
      }
      // ── Phase O: API integration (read-only GET routes + POST /api/normalize).
      // Every route below calls a module that already exists (present-not-
      // wired, FEATURE-GAP-CHECK.md). All are behind Phase M auth; the
      // admin ones additionally need role "admin".
      if (req.method === "GET" && url.pathname === "/api/system") {
        if (!requireAdmin()) return;
        sendJson(res, 200, { ok: true, system: compactSystemInfo() });
        return;
      }
      if (req.method === "GET" && url.pathname === "/identity") {
        if (!state.identity) {
          sendJson(res, 503, { error: "identity-unavailable", reason: "identity.json is missing or invalid" });
          return;
        }
        // The owner's personal email is not for every authed user (M6):
        // only admins see the full identity. Others get it without
        // contact.email (the public website + the rest are fine).
        const identity = state.identity;
        if (user && user.role === "admin") {
          sendJson(res, 200, { ok: true, identity });
          return;
        }
        const { contact, ...rest } = identity;
        const publicContact = contact && typeof contact === "object"
          ? { ...contact, email: undefined }
          : contact;
        sendJson(res, 200, { ok: true, identity: { ...rest, contact: publicContact } });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/domain") {
        if (!requireAdmin()) return;
        sendJson(res, 200, { ok: true, domain: getDomainConfig(detectDomain(req.headers.host)) });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/agents") {
        const loaded = loadAgentsSafe();
        if (loaded.error) {
          console.error("[API] /api/agents load failed: " + loaded.error);
          sendJson(res, 500, { error: "agents-unavailable" });
          return;
        }
        sendJson(res, 200, { ok: true, agents: loaded.agents.map(stripAgent) });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/admin/agents-status") {
        if (!requireAdmin()) return;
        const loaded = loadAgentsSafe();
        if (loaded.error) {
          console.error("[API] /api/admin/agents-status load failed: " + loaded.error);
          sendJson(res, 500, { error: "agents-unavailable" });
          return;
        }
        sendJson(res, 200, { ok: true, agents: loaded.agents, note: "usage stats arrive with gap #22 (usage tracking)" });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/tools/manifest") {
        // BUILTIN_TOOLS are objects ({name, description, ...}); the
        // manifest takes name strings. External tools already carry
        // fullName (server__tool).
        const names = BUILTIN_TOOLS.map((t) => t.name).concat(externalMcp.getAllTools().map((t) => t.fullName));
        sendJson(res, 200, { ok: true, manifest: toolsManifest(names) });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/sessions") {
        // Sessions are stripped (gap: H4 — no IP, no metadata), and the
        // store stats drop archive_dir (gap: M4 — an absolute server path).
        const store = state.sessionStore.stats();
        sendJson(res, 200, {
          ok: true,
          sessions: state.sessions.readSessions().map(stripSession),
          store: {
            resident: store.resident, max_resident: store.max_resident,
            evictions: store.evictions, appends: store.appends,
          },
        });
        return;
      }
      const sessionIdMatch = req.method === "GET" && url.pathname.match(/^\/api\/sessions\/([^/]+)$/);
      if (sessionIdMatch) {
        const found = state.sessions.readSessions().find((s) => s.id === sessionIdMatch[1]);
        if (!found) {
          sendJson(res, 404, { error: "session-not-found", id: sessionIdMatch[1] });
          return;
        }
        sendJson(res, 200, { ok: true, session: stripSession(found) });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/syllabus") {
        const dir = await resolveProjectDir(url.searchParams.get("project"));
        if (!dir) {
          sendJson(res, 404, { error: "project-not-found", hint: "pass ?project=<slug> of an existing project" });
          return;
        }
        sendJson(res, 200, { ok: true, project: url.searchParams.get("project"), syllabus: readSyllabus(dir) });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/ssot") {
        const dir = await resolveProjectDir(url.searchParams.get("project"));
        if (!dir) {
          sendJson(res, 404, { error: "project-not-found", hint: "pass ?project=<slug> of an existing project" });
          return;
        }
        const wsPaths = ensureWorkspacePaths(dir);
        // The fingerprint's dir is the absolute project path on the server
        // (gap: M3). The client gets the slug instead — the path stays inside.
        const fingerprint = workspaceFingerprint(dir);
        fingerprint.dir = url.searchParams.get("project");
        sendJson(res, 200, {
          ok: true,
          project: url.searchParams.get("project"),
          fingerprint,
          ssot: readTextCached(wsPaths.ssot),
        });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/memory") {
        const dir = await resolveProjectDir(url.searchParams.get("project"));
        if (!dir) {
          sendJson(res, 404, { error: "project-not-found", hint: "pass ?project=<slug> of an existing project" });
          return;
        }
        // readState only: recent/search would trigger a legacy-file
        // migration (and delete the legacy files) on a GET.
        sendJson(res, 200, { ok: true, project: url.searchParams.get("project"), state: state.projectMemory.readState(dir) });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/mcp-clients") {
        sendJson(res, 200, {
          ok: true,
          servers: state.mcp.listServers(),
          tools: state.mcp.getAllExternalTools(),
        });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/clients") {
        // Phase R: the client list is the persisted clients (clients.json,
        // updated by every authenticated request's heartbeat) merged with
        // the live sessions — so a client survives a restart.
        const byClient = new Map();
        if (state.contextPack) {
          for (const c of state.contextPack.readClients()) {
            byClient.set(c.id, { client_id: c.id, editor: c.name || "unknown", last_seen: c.last_seen_at ? new Date(c.last_seen_at).toISOString() : "", sessions: Number.isInteger(c.sessions) ? c.sessions : 0 });
          }
        }
        for (const s of state.sessions.readSessions()) {
          const key = s.client_id || "anonymous";
          const prev = byClient.get(key);
          if (!prev) {
            byClient.set(key, { client_id: key, editor: s.editor || "unknown", last_seen: s.created_at || "", sessions: 1 });
          } else {
            prev.sessions += 1;
            if (String(s.created_at || "") > String(prev.last_seen || "")) {
              prev.last_seen = s.created_at;
              prev.editor = s.editor || prev.editor;
            }
          }
        }
        sendJson(res, 200, { ok: true, clients: Array.from(byClient.values()) });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/normalize-list") {
        // Aliases, not the served real names (same rule as /v1/models, H1).
        sendJson(res, 200, { ok: true, dialects: DIALECTS, models: servedAliases() });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/mcp-remote") {
        sendJson(res, 200, { ok: true, servers: externalMcp.getStatus() });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/mcp-external") {
        // The old dispatch split remote/external, but the module keeps one
        // registry — both routes read the same status.
        sendJson(res, 200, { ok: true, servers: externalMcp.getStatus() });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/admin/mcp-connections") {
        if (!requireAdmin()) return;
        sendJson(res, 200, {
          ok: true,
          external: externalMcp.getStatus(),
          clients: state.mcp.listServers(),
        });
        return;
      }
      if (req.method === "GET" && url.pathname === "/status") {
        sendJson(res, 200, {
          ok: true, server: "ZombieCoder", version: VERSION,
          port: state.port, startedAt: state.startedAt,
          uptimeSec: Math.floor(process.uptime()),
        });
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/config") {
        if (!requireAdmin()) return;
        const key = url.searchParams.get("key");
        if (key) {
          // Phase T: a runtime key is read from the merged runtime
          // config (stored under settings.runtime_config), not from a
          // top-level settings row.
          if (MUTABLE_RUNTIME_KEYS[key]) {
            const runtime = getRuntimeConfig(state.db);
            sendJson(res, 200, { ok: true, key, value: redactSecret(key, runtime[key]), source: "runtime" });
            return;
          }
          try {
            const resolved = resolveSetting(key, { db: state.db });
            sendJson(res, 200, { ok: true, key: resolved.key, value: redactSecret(resolved.key, resolved.value), source: resolved.source });
          } catch (e) {
            if (e instanceof ConfigError) {
              sendJson(res, e.code === "ZC_CONFIG_MISSING" ? 404 : 400, { error: e.message, code: e.code });
            } else {
              throw e;
            }
          }
          return;
        }
        const rows = state.db.prepare("SELECT key FROM settings ORDER BY key ASC").all();
        // Phase T: the merged runtime config rides along (redacted).
        const runtime = getRuntimeConfig(state.db);
        const redactedRuntime = {};
        for (const [k, v] of Object.entries(runtime)) redactedRuntime[k] = redactSecret(k, v);
        sendJson(res, 200, { ok: true, keys: rows.map((r) => r.key), runtime: redactedRuntime, note: "values: GET /api/config?key=<key> (secrets are redacted)" });
        return;
      }
      // Phase T: POST /api/config (admin-only, gap #8) — mutate one
      // runtime config key. Only the allowlist in modules/config.js can
      // change; secrets, keys, ports and provider credentials are
      // rejected with a fixed code, never stored.
      if (req.method === "POST" && url.pathname === "/api/config") {
        if (!requireAdmin()) return;
        const body = await bodyOr400();
        if (body === null) return;
        const key = typeof body.key === "string" ? body.key.trim() : "";
        if (!key || body.value === undefined) {
          sendJson(res, 400, { error: "key and value are required" });
          return;
        }
        try {
          const out = setRuntimeConfigValue(state.db, key, body.value);
          sendJson(res, 200, { ok: true, key: out.key, value: redactSecret(out.key, out.value), source: "db" });
        } catch (e) {
          if (e instanceof ConfigError) {
            sendJson(res, 400, { error: e.message, code: e.code });
          } else {
            throw e;
          }
        }
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/verify-session") {
        const token = url.searchParams.get("token") || "";
        const checked = state.auth.verifySession(token);
        sendJson(res, 200, { verified: checked.ok, user: checked.ok ? checked.user : null, reason: checked.ok ? undefined : checked.reason });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/normalize") {
        const body = await bodyOr400();
        if (body === null) return;
        if (body.raw === undefined || body.raw === null) {
          sendJson(res, 400, { error: "raw is required" });
          return;
        }
        sendJson(res, 200, normalize(body.raw, { dialect: body.dialect, provider: body.provider }));
        return;
      }
      // ── Phase P: POST routes (wiring — the modules already exist).
      if (req.method === "POST" && url.pathname === "/api/mcp-remote/sync") {
        // Re-read the external MCP sources (servers.json + URLs) and
        // reconnect. The same loadAll() boot calls when configured.
        const loaded = await externalMcp.loadAll();
        sendJson(res, 200, { ok: true, servers: Array.isArray(loaded) ? loaded : [] });
        return;
      }
      // ── Phase T: remote MCP mutations (gaps #116/#117, admin-only).
      // MCP_ALLOW_PRIVATE_URLS=1 exists for tests and local development
      // only: it lets an add point at a loopback address. It never
      // relaxes the scheme check, and it must never be set on an
      // internet-facing server.
      if (req.method === "POST" && url.pathname === "/api/mcp-remote/add") {
        if (!requireAdmin()) return;
        const body = await bodyOr400();
        if (body === null) return;
        const out = await externalMcp.addRemoteServer(
          { name: body.name, url: body.url },
          { allowPrivate: process.env.MCP_ALLOW_PRIVATE_URLS === "1" },
        );
        if (!out.ok) {
          sendJson(res, 400, { error: out.error });
          return;
        }
        sendJson(res, 200, { ok: true, servers: out.servers });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/mcp-remote/remove") {
        if (!requireAdmin()) return;
        const body = await bodyOr400();
        if (body === null) return;
        const out = await externalMcp.removeRemoteServer(body.name);
        if (!out.ok) {
          sendJson(res, out.error === "remote-not-found" ? 404 : 400, { error: out.error });
          return;
        }
        sendJson(res, 200, { ok: true, servers: out.servers });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/set-working-dir") {
        const body = await bodyOr400();
        if (body === null) return;
        // The dir comes from a project slug (resolved under the projects
        // root) or an absolute path — and an absolute path must stay under
        // the projects root (the origin gate: a client must not bind a
        // session to an arbitrary server folder).
        let dir = null;
        if (body.project) {
          dir = await resolveProjectDir(body.project);
          if (!dir) {
            sendJson(res, 404, { error: "project-not-found", hint: "pass project=<slug> of an existing project" });
            return;
          }
        } else if (body.workingDir) {
          const root = state.projectsRoot || "";
          const resolved = path.resolve(String(body.workingDir));
          if (!root || (resolved !== root && !resolved.startsWith(root + path.sep))) {
            sendJson(res, 403, { error: "working-dir-outside-projects" });
            return;
          }
          dir = resolved;
        } else {
          sendJson(res, 400, { error: "project or workingDir is required" });
          return;
        }
        const session = state.sessions.ensureSessionForDir({
          workingDir: dir,
          sessionId: body.sessionId || undefined,
          clientId: user.id,
          editor: "api",
          ip: req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : "",
        });
        sendJson(res, 200, { ok: true, session: stripSession(session) });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/v1/anti-dote") {
        const body = await bodyOr400();
        if (body === null) return;
        const input = typeof body.input === "string" ? body.input : lastUserInput(body.messages);
        if (!input || !input.trim()) {
          sendJson(res, 400, { error: "no mission input" });
          return;
        }
        // The monitor runs the mission and verifies it against the goal
        // contract (monitoring mode: it never blocks the mission).
        const result = await antiDoteMonitor(async (text, opts) => {
          const out = await handleMission({ input: text, budget: opts && opts.budget });
          return { ...out.body, success: out.status === 200 };
        }, input, { budget: body.budget });
        sendJson(res, 200, result);
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/workspace") {
        const body = await bodyOr400();
        if (body === null) return;
        const root = state.projectsRoot || "";
        const resolved = path.resolve(String(body.path || ""));
        if (!body.path || !root || (resolved !== root && !resolved.startsWith(root + path.sep))) {
          sendJson(res, 403, { error: "workspace-outside-projects" });
          return;
        }
        const ensured = ensureServerWorkspace(resolved);
        const id = registerWorkspace(resolved);
        // The returned paths are absolute server paths (a leak), so only
        // the workspace name + the created count leave the server.
        sendJson(res, 200, {
          ok: true,
          workspace: path.basename(resolved),
          id,
          created: Array.isArray(ensured.created) ? ensured.created.length : 0,
          seeded: ensured.seeded,
        });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/syllabus") {
        const body = await bodyOr400();
        if (body === null) return;
        const dir = await resolveProjectDir(body.project);
        if (!dir) {
          sendJson(res, 404, { error: "project-not-found", hint: "pass project=<slug> of an existing project" });
          return;
        }
        const ensured = ensureSyllabus(dir, { agents: state.pool });
        sendJson(res, 200, {
          ok: true,
          project: body.project,
          created: ensured.created,
          syllabus: readSyllabus(dir),
        });
        return;
      }
      if (req.method === "POST" && url.pathname === "/api/input") {
        const body = await bodyOr400();
        if (body === null) return;
        const input = typeof body.input === "string" ? body.input : "";
        if (!input.trim()) {
          sendJson(res, 400, { error: "input is required" });
          return;
        }
        // The web interpreter classifies the input and routes it to a
        // delegate (chat / project_create / stream). Phase S: web search
        // has a real adapter (gap #46, DuckDuckGo HTML) — a search
        // failure throws inside runWebSearch, which records it as
        // searchError, and the chat reply still arrives.
        // Phase R: the context pack (which project's SSOT/syllabus/memory)
        // + the client heartbeat.
        const contextCtx = await resolveContextCtx(body, user);
        if (state.contextPack) state.contextPack.updateClientHeartbeat(user ? user.id : "", user ? user.name : "");
        let out;
        try {
          out = await interpretWebInput({
            channel: WEB_CHANNEL,
            input,
            history: body.history,
            system: body.system,
            tools: body.tools,
            stream: body.stream === true,
            delegates: {
              createProject: (spec) => state.workingDir.createProject(spec),
              webSearch: async (query) => {
                if (!state.webSearch) throw new Error("no web search adapter");
                // Phase T: the result cap is a runtime knob (web_search_max_results).
                let maxResults;
                try { maxResults = getRuntimeValue(state.db, "web_search_max_results"); } catch (_) { maxResults = undefined; }
                const searched = await state.webSearch.search(query, maxResults === undefined ? undefined : { maxResults });
                if (searched.searchError) throw new Error(searched.searchError);
                return searched.results;
              },
              // Phase Q: the delegates get the usage context (route + user).
              // Phase R: and the context pack (which project's SSOT/syllabus/memory).
              chat: (args) => webChatReply(args, { route: "input", userId: user ? user.id : "" }, contextCtx),
              streamChat: (args) => streamWebTokens(args, { route: "input", userId: user ? user.id : "" }, contextCtx),
            },
          });
        } catch (e) {
          if (e instanceof WebSurfaceError) {
            sendJson(res, 400, { error: e.message });
            return;
          }
          const msg = e && e.message ? e.message : String(e);
          if (SAFE_REASONS.has(msg)) {
            sendJson(res, 503, { error: msg });
            return;
          }
          throw e;
        }
        if (out && out.stream && typeof out.stream[Symbol.asyncIterator] === "function") {
          res.writeHead(200, {
            "content-type": "text/event-stream",
            "cache-control": "no-cache",
            connection: "keep-alive",
            "x-accel-buffering": "no",
          });
          try {
            for await (const frame of out.stream) {
              if (frame && frame.type === "done") break;
              res.write("data: " + JSON.stringify(frame) + "\n\n");
            }
            res.write("data: [DONE]\n\n");
          } catch (e) {
            // A delegate failure mid-stream ends the stream with an error
            // event (never hangs the client on an open SSE connection).
            const msg = e && e.message ? e.message : String(e);
            res.write("event: error\ndata: " + JSON.stringify({ error: SAFE_REASONS.has(msg) ? msg : "provider-failed" }) + "\n\n");
          }
          res.end();
          return;
        }
        // A project_create result carries the working dir (an absolute
        // server path) — only the name + id leave the server.
        if (out && out.project && out.project.workingDir) {
          out = { ...out, project: { name: out.project.name, projectId: out.project.projectId } };
        }
        sendJson(res, 200, out);
        return;
      }
      sendJson(res, 404, { error: "not-found", path: url.pathname });
    })().catch((e) => {
      // The outer 500 never sends the error text (gap: L1 — e.message can
      // hold a file path). The detail is logged server-side; the client
      // gets a fixed code.
      console.error("[API] unhandled: " + (e && e.message ? e.message : String(e)));
      try {
        sendJson(res, 500, { error: "internal-error" });
      } catch (ignored) {
        // Response already gone; nothing left to send.
      }
    });
  });
}

// ─── Boot ──────────────────────────────────────────────────────────────
async function main() {
  const t0 = Date.now();
  console.log("[BOOT] ZombieCoder thin api.js v" + VERSION + " — starting");

  bootStep("env", () => {
    try {
      loadProcessEnv();
    } catch (e) {
      return ".env not loaded (" + (e && e.message ? e.message : String(e)) + ")";
    }
    return "PORT=" + (process.env.PORT || DEFAULTS.PORT);
  });

  const paths = {};
  bootStep("paths", () => {
    const dataDir = process.env.DATA_DIR
      ? path.resolve(process.env.DATA_DIR)
      : path.join(APP_ROOT, "data");
    paths.dataDir = dataDir;
    paths.dbPath = path.join(dataDir, "models.db");
    paths.schemaPath = path.join(APP_ROOT, "lib", "foundation", "db-schema.sql");
    paths.agentsDir = path.join(APP_ROOT, "agent");
    paths.personasDir = path.join(APP_ROOT, "lib", "foundation", "personas");
    paths.ethicsPath = path.join(APP_ROOT, "lib", "foundation", "ethics-rules.json");
    for (const p of [paths.schemaPath, paths.ethicsPath]) {
      if (!fs.existsSync(p)) throw new Error("missing file: " + p);
    }
    for (const d of [paths.agentsDir, paths.personasDir]) {
      if (!fs.existsSync(d)) throw new Error("missing dir: " + d);
    }
    return "data=" + dataDir;
  });

  bootStep("db", () => {
    fs.mkdirSync(paths.dataDir, { recursive: true });
    state.db = new DatabaseSync(paths.dbPath);
    // Schema BEFORE boot(): boot() reads the models/providers tables
    // before seedAgents() applies the schema, so a fresh DB would fail
    // there. CREATE TABLE IF NOT EXISTS makes this safe to repeat.
    state.db.exec(fs.readFileSync(paths.schemaPath, "utf8"));
    setDatabase(state.db);
    // Phase Q: usage tables (stats + request/session log + tool overrides).
    state.usage = createUsageTracker(state.db);
    // Phase R: the context pack (SSOT + syllabus + agent memory + clients).
    state.contextPack = createContextPack({ db: state.db, dataDir: paths.dataDir });
    // Phase S: the web search adapter (DuckDuckGo HTML; WEB_SEARCH_URL
    // overrides the endpoint, e.g. in tests — unset means DuckDuckGo).
    state.webSearch = createWebSearch({ baseUrl: process.env.WEB_SEARCH_URL || undefined });
    return "models.db ready + usage tables ready + context pack ready + web search ready";
  });

  bootStep("seed", () => {
    const providers = [];
    let priority = 1;
    for (const id of PROVIDER_IDS) {
      providers.push({
        id,
        models: parseModelsEnv(process.env[id.toUpperCase() + "_MODELS"] || ""),
        enabled: true,
        priority: priority,
      });
      priority += 1;
    }
    for (const n of listCustomNumbers(process.env)) {
      providers.push({
        id: "custom_" + n,
        models: parseModelsEnv(process.env["CUSTOM_PROVIDER_" + n + "_MODELS"] || ""),
        enabled: true,
        priority: priority,
      });
      priority += 1;
    }
    const result = boot({
      db: state.db,
      providers,
      agents: {
        schemaPath: paths.schemaPath,
        agentsDir: paths.agentsDir,
        personasDir: paths.personasDir,
        ethicsPath: paths.ethicsPath,
      },
    });
    state.served = result.servedModels;
    return "models=" + result.modelsSeeded + " stale=" + result.staleModelsDeleted +
      " agents=" + result.agentsSeeded +
      " rules=" + result.rulesSeeded + " served=" + state.served.length;
  });

  bootStep("notes", () => {
    initNoteStore();
    return "note-store ready";
  });

  bootStep("auth", () => {
    state.auth = createAuth({ db: state.db });
    const seeded = state.auth.seedAdminUser();
    if (seeded.created) {
      // First boot only: the admin key is shown once, here, and never
      // again. It is stored as a hash; the plaintext exists nowhere else.
      console.log("[BOOT] auth        admin user created — SAVE THIS KEY, it is shown once:");
      console.log("[BOOT] auth        ADMIN_API_KEY=" + seeded.apiKey);
      return "admin user created (key printed once above)";
    }
    return "users present";
  });

  bootStep("health", () => {
    state.health = createProviderHealth({});
    return "provider health ledger ready";
  });

  bootStep("pool", () => {
    const loaded = loadPersonas(paths.personasDir);
    state.pool = loaded.pool;
    state.personas = loaded.byId;
    return state.pool.length + " personas";
  });

  // Phase O (API integration): create the singletons the new routes read.
  // Nothing here touches the network or a provider — these are local
  // registries, stores and managers.
  bootStep("integrate", () => {
    state.sessions = createSessionRegistry({ dataDir: paths.dataDir });
    state.sessionStore = new SessionStore({ archiveDir: path.join(paths.dataDir, "sessions") });
    state.mcp = new MCPClientManager(() => {});
    const projectsRoot = path.join(paths.dataDir, "projects");
    fs.mkdirSync(projectsRoot, { recursive: true });
    state.projectsRoot = projectsRoot;
    state.workingDir = createWorkingDirManager({ root: projectsRoot, fs: createNodeFsSeam() });
    // Project memory uses the gateway DB. Only readState is wired (safe);
    // recent/search trigger a legacy-file migration and are NOT called
    // from a GET, so a read can never delete user files.
    state.projectMemory = createProjectMemory({ db: state.db });
    try {
      state.identity = getIdentity();
    } catch (e) {
      state.identity = null;
    }
    state.startedAt = new Date().toISOString();
    return "sessions + mcp + working-dir + project-memory + identity" +
      (state.identity ? "" : " (identity.json missing — /identity 503s)");
  });

  // External MCP servers: load only when configured (EXTERNAL_MCP_URLS
  // or external-mcp/servers.json). Otherwise the list is honestly empty
  // and no process is spawned. A load failure is soft — the gateway
  // still boots; the routes report the error.
  const mcpConfigured = !!process.env.EXTERNAL_MCP_URLS ||
    fs.existsSync(path.join(APP_ROOT, "external-mcp", "servers.json"));
  if (mcpConfigured) {
    const tMcp = Date.now();
    try {
      const loaded = await externalMcp.loadAll();
      bootLog("mcp", "ok", (loaded ? loaded.length : 0) + " servers", Date.now() - tMcp);
    } catch (e) {
      bootLog("mcp", "FAIL", (e && e.message ? e.message : String(e)) + " — continuing without external MCP", Date.now() - tMcp);
    }
  } else {
    bootLog("mcp", "ok", "none configured");
  }

  state.host = process.env.BIND_HOST || DEFAULTS.BIND_HOST;
  state.port = Number(process.env.PORT || DEFAULTS.PORT);
  if (!Number.isFinite(state.port) || state.port <= 0) {
    throw new Error("invalid PORT: " + process.env.PORT);
  }
  const server = createServer();
  // Phase U: WebSocket upgrade on the same HTTP server (auth first —
  // an unauthenticated upgrade is rejected, never an anonymous session).
  server.on("upgrade", createWebSocketUpgradeHandler({
    authenticate: (headers) => state.auth.authenticate(headers),
    resolveWorkingDir: (user, slug) => resolveWsWorkingDir(user, slug),
    executeMcpTool: (workingDir, tool, args) => executeWsMcpTool(workingDir, tool, args),
    streamChat: (msg, user, onDelta) => streamWsChat(msg, user, onDelta),
  }));
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(state.port, state.host, resolve);
  });
  bootLog("listen", "ok", "http://" + state.host + ":" + state.port +
    " — GET /health, POST /v1/chat/completions, POST /v1/mission", Date.now() - t0);
  console.log("[BOOT] auth: on — /health and / are public; all other routes need a Bearer session or x-api-key.");
  return server;
}

if (require.main === module) {
  main().catch((e) => {
    console.error("[BOOT] stopped: " + (e && e.message ? e.message : String(e)));
    process.exit(1);
  });
}

module.exports = { main, createServer, handleChat, handleChatStream, handleMission, callModel, callModelStream, runChatLoop, state };
