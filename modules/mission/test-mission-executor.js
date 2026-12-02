// Phase D step 2 tests: mission executor (dispatch + executeMission +
// executeSingle). The model is a stub: it returns canned evidence-bearing
// answers and counts calls, so the executor's wiring — not any provider —
// is what gets tested. Pool fixture: the real 9 persona JSONs.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ex = require("./mission-executor.js");
const router = require("./mission-router.js");

const POOL = fs
  .readdirSync(path.join(__dirname, "..", "..", "lib", "foundation", "personas"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "lib", "foundation", "personas", f), "utf8")));

let pass = 0;
function ok(cond, label) {
  assert.ok(cond, label);
  pass += 1;
  console.log("  PASS " + label);
}

// Stub agent: canned answer with file/path/line + test evidence, so the
// verifier passes; counts every call and records which agent was called.
function makeStub() {
  const calls = [];
  const runAgent = (agentId) => {
    calls.push(agentId);
    return (
      "In `src/app.js` line 42 the fix is verified: unit tests ran and the output " +
      "passed for agent " + agentId + ", based on the test result in `src/app.js`."
    );
  };
  runAgent.calls = calls;
  return runAgent;
}

const INPUT = "fix the slow checkout: it crashes, memory leak, security vulnerability, and needs tests";

// ── Dispatch: chat vs mission ─────────────────────────────────────────────
let stub = makeStub();
let out = ex.dispatchMessage({ type: "chat", input: "please refactor this function to follow SOLID design pattern" }, POOL, stub);
ok(out.ok && out.kind === "single", "chat dispatches to the single path");
ok(out.agentId === "code-guru", "chat routes to code-guru");
ok(stub.calls.length === 1, "single path makes exactly one agent call");
ok(out.verification && typeof out.verification.score === "number", "single answer is verified");
ok(out.verification.passed, "evidence-bearing single answer passes verification");

stub = makeStub();
out = ex.dispatchMessage({ type: "mission", input: INPUT }, POOL, stub);
ok(out.ok && out.kind === "mission", "mission dispatches to the multi-agent path");
ok(out.agents.length >= 2, "mission uses more than one agent (not the old single path)");
ok(out.agents.includes("qa-tyrant"), "mission includes the quality combiner");
ok(out.combiner === "qa-tyrant", "combiner is the quality-role agent");
ok(out.callsUsed <= out.maxCalls, "mission stays inside its call budget");
ok(out.callsUsed === out.agents.length * 3 + 1, "mission call count is phase1 N + debate N + challenge N + combine 1");
ok(out.phases.phase1.length === out.agents.length, "phase1 has one answer per agent");
ok(out.phases.phase1.every((p) => Array.isArray(p.codeIssues)), "phase1 answers carry their code-claim issues");
ok(out.phases.phase2.debateRounds === ex.MAX_DEBATE_ROUNDS, "debate runs its named round limit");
ok(out.phases.phase2.challengeRounds === ex.MAX_CHALLENGE_ROUNDS, "challenge runs its named round limit");
ok(typeof out.final === "string" && out.final.length > 0, "phase3 combiner produces a final answer");
ok(Array.isArray(out.finalIssues), "final answer carries its code-claim issues");
ok(out.calls.max === 5 * out.agents.length + 2, "budget ceiling is still the measured 5N+2");

// ── The dead multiAgent flag ──────────────────────────────────────────────
const stubA = makeStub();
const withFlag = ex.dispatchMessage({ type: "mission", input: INPUT, params: { multiAgent: true } }, POOL, stubA);
const stubB = makeStub();
const withoutFlag = ex.dispatchMessage({ type: "mission", input: INPUT }, POOL, stubB);
ok(JSON.stringify(withFlag.agents) === JSON.stringify(withoutFlag.agents), "multiAgent flag does not change agent selection");
ok(withFlag.callsUsed === withoutFlag.callsUsed, "multiAgent flag does not change call count");
ok(JSON.stringify(stubA.calls) === JSON.stringify(stubB.calls), "multiAgent flag does not change which agents are called");

const chatFlag = ex.dispatchMessage({ type: "chat", input: "refactor this function SOLID", params: { multiAgent: true } }, POOL, makeStub());
ok(chatFlag.ok && chatFlag.kind === "single" && chatFlag.callsUsed === 1, "multiAgent flag does not turn chat into a mission");

// ── Budget refusal happens before any call ────────────────────────────────
stub = makeStub();
out = ex.dispatchMessage(
  { type: "mission", input: INPUT },
  POOL,
  stub,
  { budget: { maxAgents: 2, maxCalls: 1 } }
);
ok(!out.ok && out.reason === "over-call-budget", "over-budget mission is refused");
ok(stub.calls.length === 0, "refused mission makes zero agent calls");

// ── Call ceiling holds even with a tiny budget ────────────────────────────
// The upfront check refuses a mission whose 5N+2 ceiling exceeds maxCalls,
// so a tiny budget is refused before any call. The mid-mission ceiling is
// defense-in-depth (actual cost 3N+1 is below the 5N+2 ceiling); test the
// guard directly through callAgent.
stub = makeStub();
out = ex.executeMission(INPUT, POOL, stub, { budget: { maxAgents: 4, maxCalls: 6 } });
ok(!out.ok && out.reason === "over-call-budget", "tiny budget is refused up front");
ok(out.callsUsed === 0 && stub.calls.length === 0, "refused mission makes zero agent calls");

const counter = { callsUsed: 0, maxCalls: 2 };
const guardStub = () => "answer";
ok(ex.callAgent(guardStub, "code-guru", [], counter).ok, "callAgent allows calls under the ceiling");
ok(ex.callAgent(guardStub, "code-guru", [], counter).ok, "callAgent allows the last call under the ceiling");
const blocked = ex.callAgent(guardStub, "code-guru", [], counter);
ok(!blocked.ok && blocked.reason === "call-budget-exceeded", "callAgent blocks the call past the ceiling");
ok(counter.callsUsed === 2, "calls used never exceed the ceiling");

// ── Empty agent answer fails closed ───────────────────────────────────────
const emptyStub = () => "";
out = ex.dispatchMessage({ type: "chat", input: "refactor this function SOLID" }, POOL, emptyStub);
ok(!out.ok && out.reason === "empty-agent-answer", "single path fails on an empty agent answer");
out = ex.dispatchMessage({ type: "mission", input: INPUT }, POOL, emptyStub);
ok(!out.ok && out.reason === "empty-agent-answer", "mission path fails on an empty agent answer");

// ── Unknown type and bad input ────────────────────────────────────────────
out = ex.dispatchMessage({ type: "voice", input: INPUT }, POOL, makeStub());
ok(!out.ok && out.reason === "unknown-message-type", "unknown message type fails instead of guessing");
assert.throws(() => ex.dispatchMessage(null, POOL, makeStub()), /msg must be an object/, "null message throws");
assert.throws(() => ex.dispatchMessage({ type: "chat", input: "hi" }, POOL, null), /runAgent must be a function/, "missing runAgent throws");
pass += 2;

// ── Named constants, not hardcoded rounds ─────────────────────────────────
ok(ex.MAX_DEBATE_ROUNDS === 1 && ex.MAX_CHALLENGE_ROUNDS === 1, "round limits are named constants");
ok(router.DEFAULT_BUDGET.maxCalls === 22, "default budget still caps at 22 calls");

console.log("\n" + pass + " PASS, 0 fail");
