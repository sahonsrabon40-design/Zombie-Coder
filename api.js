#!/usr/bin/env node
"use strict";
// =============================================================================
// ZombieCoder — thin api.js (the new entry).
//
// This REPLACES the old 19,053-line api.js monolith. The old file held
// everything inline: env, routing, providers, agents, tools, memory,
// syllabus, HTTP. This file holds almost nothing: it boots the modules
// (phase-a..k + provider/ + lib/) and serves HTTP. If a module is correct,
// it is imported here; nothing that lives in a module stays here.
//
// Flow (the main stream, nothing else):
//   user input -> routeSingle (phase-d) -> provider chat (provider/)
//   -> verifySingle (phase-d) -> user. Mission input takes the mission
//   path: selectMissionAgents -> parallel calls -> debate/challenge ->
//   combiner -> user. The Phase D executor itself is SYNCHRONOUS by
//   design (its runAgent seam returns a string); a live server cannot
//   call a network provider synchronously, so this entry drives the
//   same router/verifier pieces ASYNCHRONOUSLY. The executor stays the
//   reference for the sync path (tests); the entry is the async driver.
//
// Boot log: every boot step prints one line — step, ok/fail, milliseconds.
// A stuck boot stops at the step that failed, with the step name. That is
// the log function the join asked for: start it, read the log, fix where
// it sticks.
//
// [P0] NO AUTH in this version. /v1 serves without authentication,
// exactly like the old api.js did. DO NOT expose this port to the
// internet. Bind is loopback by default (BIND_HOST, lib/env.js).
//
// Env (single source of truth, lib/env.js DEFAULTS):
//   PORT, BIND_HOST, DATA_DIR — server + data.
//   <PROVIDER>_MODELS — models per provider, e.g. GROQ_MODELS,
//     GEMINI_MODELS, OLLAMA_MODELS (comma-separated, parsed by
//     phase-b/models-seed.js). No models in env = no models served,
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
const { boot } = require("./phase-b/boot-wiring");
const { parseModelsEnv } = require("./phase-b/models-seed");
const { listCustomNumbers } = require("./provider/custom");
const { resolveModel } = require("./phase-b/model-registry");
const { configForId, chat, setDatabase } = require("./provider/index");
const {
  routeSingle,
  selectMissionAgents,
  verifySingle,
  verifyCodeClaims,
} = require("./phase-d/mission-router");
const {
  MAX_DEBATE_ROUNDS,
  MAX_CHALLENGE_ROUNDS,
} = require("./phase-d/mission-executor");
const { initNoteStore } = require("./note-store");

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
    .prepare("SELECT provider, name, api_model FROM models WHERE name = ?")
    .get(resolved.model);
  if (!row) return { ok: false, reason: "model-not-in-db", agentId, model: resolved.model };
  return { ok: true, agentId, model: row.name, apiModel: row.api_model || row.name, provider: row.provider };
}

// One provider call. Counts against the caller's budget, fails closed on
// every missing piece (no model, no provider row, no config, empty answer).
async function callModel(agentId, messages, counter) {
  if (counter.callsUsed >= counter.maxCalls) {
    return { ok: false, reason: "call-budget-exceeded", callsUsed: counter.callsUsed };
  }
  const resolved = resolveAgentModel(agentId);
  if (!resolved.ok) return { ...resolved, callsUsed: counter.callsUsed };
  const config = configForId(resolved.provider);
  const systemPrompt = loadAgentPrompt(agentId);
  let res;
  try {
    res = await chat({
      config,
      model: resolved.model,
      apiModel: resolved.apiModel,
      messages: [{ role: "system", content: systemPrompt }, ...messages],
    });
  } catch (e) {
    return { ok: false, reason: e && e.message ? e.message : String(e), agentId, callsUsed: counter.callsUsed };
  }
  counter.callsUsed += 1;
  if (!res || !res.ok) {
    return { ok: false, reason: (res && res.error) || "provider-failed", agentId, callsUsed: counter.callsUsed };
  }
  const text = typeof res.content === "string" ? res.content : "";
  if (!text.trim()) {
    return { ok: false, reason: "empty-agent-answer", agentId, callsUsed: counter.callsUsed };
  }
  return { ok: true, answer: text, callsUsed: counter.callsUsed, provider: resolved.provider, model: resolved.model };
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
async function handleChat(body) {
  const messages = Array.isArray(body.messages) ? body.messages : null;
  if (!messages) return { status: 400, body: { error: "messages must be an array" } };
  const input = lastUserInput(messages);
  if (!input) return { status: 400, body: { error: "no user message" } };
  const route = routeSingle(input, state.pool, { agentId: body.agentId });
  if (!route.ok) return { status: 400, body: { error: route.reason, agentId: route.agentId } };
  const counter = { callsUsed: 0, maxCalls: 1 };
  const called = await callModel(route.agentId, [{ role: "user", content: input }], counter);
  if (!called.ok) {
    return { status: 503, body: { error: called.reason, agentId: route.agentId, callsUsed: called.callsUsed } };
  }
  const verification = verifySingle(called.answer, input);
  return {
    status: 200,
    body: {
      id: "chatcmpl-thin-" + Date.now().toString(36),
      object: "chat.completion",
      model: called.model,
      choices: [{ index: 0, message: { role: "assistant", content: called.answer }, finish_reason: "stop" }],
      agentId: route.agentId,
      domain: route.domain,
      verification,
      callsUsed: counter.callsUsed,
    },
  };
}

async function handleMission(body) {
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
  for (const agentId of selection.agents) {
    const called = await callModel(agentId, [{ role: "user", content: text }], counter);
    if (!called.ok) {
      return { status: 503, body: { error: called.reason, agentId, agents: selection.agents, callsUsed: counter.callsUsed } };
    }
    phase1.push({ agentId, answer: called.answer, codeIssues: verifyCodeClaims(called.answer) });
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
      ], counter);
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
        ], counter);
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
  ], counter);
  if (!combined.ok) {
    return { status: 503, body: { error: combined.reason, agentId: combinerId, agents: selection.agents, callsUsed: counter.callsUsed } };
  }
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
      final: combined.answer,
      finalIssues: verifyCodeClaims(combined.answer),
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
  res.writeHead(status, { "content-type": "application/json", "content-length": Buffer.byteLength(body) });
  res.end(body);
}

function createServer() {
  return http.createServer((req, res) => {
    (async () => {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      if (req.method === "GET" && url.pathname === "/health") {
        sendJson(res, 200, {
          ok: true, version: VERSION, port: state.port,
          servedModels: state.served.length, agents: state.pool.length,
        });
        return;
      }
      if (req.method === "GET" && url.pathname === "/") {
        sendJson(res, 200, {
          ok: true, server: "ZombieCoder", version: VERSION,
          endpoints: ["GET /health", "POST /v1/chat/completions", "POST /v1/mission"],
        });
        return;
      }
      if (req.method === "POST" && url.pathname === "/v1/chat/completions") {
        let body;
        try {
          body = await readBody(req);
        } catch (e) {
          sendJson(res, 400, { error: e.message });
          return;
        }
        const out = await handleChat(body || {});
        sendJson(res, out.status, out.body);
        return;
      }
      if (req.method === "POST" && url.pathname === "/v1/mission") {
        let body;
        try {
          body = await readBody(req);
        } catch (e) {
          sendJson(res, 400, { error: e.message });
          return;
        }
        const out = await handleMission(body || {});
        sendJson(res, out.status, out.body);
        return;
      }
      sendJson(res, 404, { error: "not-found", path: url.pathname });
    })().catch((e) => {
      try {
        sendJson(res, 500, { error: e && e.message ? e.message : String(e) });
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
    paths.schemaPath = path.join(APP_ROOT, "phase-a", "db-schema.sql");
    paths.agentsDir = path.join(APP_ROOT, "agent");
    paths.personasDir = path.join(APP_ROOT, "phase-a", "personas");
    paths.ethicsPath = path.join(APP_ROOT, "phase-a", "ethics-rules.json");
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
    return "models.db ready";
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

  bootStep("pool", () => {
    const loaded = loadPersonas(paths.personasDir);
    state.pool = loaded.pool;
    state.personas = loaded.byId;
    return state.pool.length + " personas";
  });

  state.host = process.env.BIND_HOST || DEFAULTS.BIND_HOST;
  state.port = Number(process.env.PORT || DEFAULTS.PORT);
  if (!Number.isFinite(state.port) || state.port <= 0) {
    throw new Error("invalid PORT: " + process.env.PORT);
  }
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(state.port, state.host, resolve);
  });
  bootLog("listen", "ok", "http://" + state.host + ":" + state.port +
    " — GET /health, POST /v1/chat/completions, POST /v1/mission", Date.now() - t0);
  console.warn("[BOOT] WARNING: no auth in this version — do not expose this port to the internet (P0).");
  return server;
}

if (require.main === module) {
  main().catch((e) => {
    console.error("[BOOT] stopped: " + (e && e.message ? e.message : String(e)));
    process.exit(1);
  });
}

module.exports = { main, createServer, handleChat, handleMission, callModel, state };
