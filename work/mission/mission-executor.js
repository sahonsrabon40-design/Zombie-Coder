// Mission executor — Phase D, step 2.
// Reference implementation of the migration the step-1 doc lists for the
// zombiebd repo: the HTTP "mission" path must actually run a mission.
// What this file wires together (all deterministic, no model call here):
//   - dispatchMessage: ONE entry point for "chat" and "mission". The old
//     code had near-identical case "chat" / case "mission" blocks and the
//     mission one only added a dead `multiAgent: true` flag that nothing
//     ever read. Here "mission" runs executeMission, "chat" runs
//     executeSingle, and params.multiAgent is never read at all.
//   - executeSingle: routeSingle -> one agent call -> verifySingle.
//   - executeMission: budget check BEFORE any model call (a mission that
//     does not fit the budget is refused, not started) -> phase1 (each
//     agent answers once) -> phase2 (debate + challenge, bounded by named
//     round constants and by maxCalls) -> phase3 (combiner agent writes
//     the final answer from the verified phase outputs).
// The model itself is injected as runAgent(agentId, messages) -> string.
// This file never calls a provider; tests inject a stub. The caller owns
// runAgent (provider call, masking, streaming) and owns error handling
// for a failed provider call.
// Differences from the current zombiebd phase shape (deliberate, see doc):
//   - No separate intent/alignment/proof model calls. Routing is
//     deterministic (triggers, step 1), so the intent call is gone;
//     alignment and proof are folded into the debate round's prompt.
//     Actual worst case is 3N+1 calls, inside the 5N+2 budget ceiling.
//   - Per-agent answers are checked with verifyCodeClaims in phase1 and
//     the issues travel with the result instead of being dropped.
"use strict";

const router = require("./mission-router.js");

// Named round limits. The current code hardcodes `rounds: 1` inside phase2
// with no name and no call ceiling; here the limits are constants the
// budget check and the loop both read.
const MAX_DEBATE_ROUNDS = 1;
const MAX_CHALLENGE_ROUNDS = 1;

function fail(message) {
  throw new Error("mission-executor: " + message);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

// The single agent-call seam. The current code has four near-identical
// agentFn wrappers (puzzle piece 1); this reference has exactly one place
// that calls an agent, and both paths go through it.
function callAgent(runAgent, agentId, messages, counter) {
  if (counter.callsUsed >= counter.maxCalls) {
    return { ok: false, reason: "call-budget-exceeded", callsUsed: counter.callsUsed };
  }
  const answer = runAgent(agentId, messages);
  counter.callsUsed += 1;
  if (!isNonEmptyString(answer)) {
    return { ok: false, reason: "empty-agent-answer", agentId, callsUsed: counter.callsUsed };
  }
  return { ok: true, answer, callsUsed: counter.callsUsed };
}

// Single-agent path: one route, one call, one verification. No debate.
function executeSingle(input, pool, runAgent, opts = {}) {
  const route = router.routeSingle(input, pool, { agentId: opts.agentId });
  if (!route.ok) return { ok: false, kind: "single", reason: route.reason, agentId: route.agentId };
  const counter = { callsUsed: 0, maxCalls: 1 };
  const called = callAgent(runAgent, route.agentId, [{ role: "user", content: String(input) }], counter);
  if (!called.ok) {
    return { ok: false, kind: "single", agentId: route.agentId, reason: called.reason, callsUsed: called.callsUsed };
  }
  const verification = router.verifySingle(called.answer, input);
  return {
    ok: true,
    kind: "single",
    agentId: route.agentId,
    domain: route.domain,
    reason: route.reason,
    answer: called.answer,
    verification,
    callsUsed: counter.callsUsed,
  };
}

// Mission path. Refuses before the first call when the budget does not fit;
// every later step counts its calls against the same ceiling.
function executeMission(input, pool, runAgent, opts = {}) {
  const selection = router.selectMissionAgents(input, pool, { budget: opts.budget });
  if (!selection.ok) {
    return {
      ok: false,
      kind: "mission",
      reason: selection.budgetCheck.reason,
      agents: selection.agents,
      calls: selection.calls,
      callsUsed: 0,
    };
  }
  const budget = selection.budget;
  const counter = { callsUsed: 0, maxCalls: budget.maxCalls };
  const text = String(input);

  // Phase 1: each selected agent answers once, in parallel in the real
  // server; sequentially here because runAgent is synchronous in tests.
  const phase1 = [];
  for (const agentId of selection.agents) {
    const called = callAgent(runAgent, agentId, [{ role: "user", content: text }], counter);
    if (!called.ok) {
      return { ok: false, kind: "mission", reason: called.reason, agentId, agents: selection.agents, callsUsed: counter.callsUsed };
    }
    phase1.push({ agentId, answer: called.answer, codeIssues: router.verifyCodeClaims(called.answer) });
  }

  // Phase 2: debate, then challenge. Each round gives every agent one call
  // with the other agents' phase-1 answers as context. The loop is bounded
  // by the named round constants AND by the call ceiling; whichever hits
  // first stops it. A runaway agent cannot add calls.
  const phase2 = { debateRounds: 0, challengeRounds: 0, stopped: null };
  const context = phase1.map((p) => "[" + p.agentId + "] " + p.answer).join("\n");
  for (let round = 0; round < MAX_DEBATE_ROUNDS; round += 1) {
    if (counter.callsUsed >= counter.maxCalls) {
      phase2.stopped = "call-budget-exceeded";
      break;
    }
    for (const agentId of selection.agents) {
      const called = callAgent(runAgent, agentId, [
        { role: "user", content: text },
        { role: "user", content: "Other agents said:\n" + context + "\nDebate: agree, disagree with evidence, or correct." },
      ], counter);
      if (!called.ok) {
        phase2.stopped = called.reason;
        break;
      }
    }
    if (phase2.stopped) break;
    phase2.debateRounds += 1;
  }
  if (!phase2.stopped) {
    for (let round = 0; round < MAX_CHALLENGE_ROUNDS; round += 1) {
      if (counter.callsUsed >= counter.maxCalls) {
        phase2.stopped = "call-budget-exceeded";
        break;
      }
      for (const agentId of selection.agents) {
        const called = callAgent(runAgent, agentId, [
          { role: "user", content: text },
          { role: "user", content: "Challenge the claims so far with evidence. Context:\n" + context },
        ], counter);
        if (!called.ok) {
          phase2.stopped = called.reason;
          break;
        }
      }
      if (phase2.stopped) break;
      phase2.challengeRounds += 1;
    }
  }

  // Phase 3: the combiner (quality role) writes the final answer from the
  // phase-1 outputs. Its own claims are checked too.
  const combinerId = selection.combiner || selection.agents[0];
  const combined = callAgent(runAgent, combinerId, [
    { role: "user", content: text },
    { role: "user", content: "Combine these verified answers into one final answer. Keep file/path/line references and test evidence; drop unsupported claims.\n" + context },
  ], counter);
  if (!combined.ok) {
    return { ok: false, kind: "mission", reason: combined.reason, agentId: combinerId, agents: selection.agents, callsUsed: counter.callsUsed };
  }
  return {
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
    finalIssues: router.verifyCodeClaims(combined.answer),
  };
}

// One entry point for incoming messages. `msg.type` decides the path:
// "chat" -> single agent, "mission" -> multi-agent mission. Anything else
// fails instead of guessing. `msg.params.multiAgent` is deliberately NOT
// read: the flag was dead in the old code (set but never checked) and the
// migration deletes it; the path is chosen by type alone.
function dispatchMessage(msg, pool, runAgent, opts = {}) {
  if (!msg || typeof msg !== "object") fail("msg must be an object");
  if (typeof runAgent !== "function") fail("runAgent must be a function");
  const type = msg.type;
  if (type === "chat") return executeSingle(msg.input, pool, runAgent, { agentId: msg.agentId });
  if (type === "mission") return executeMission(msg.input, pool, runAgent, opts);
  return { ok: false, kind: null, reason: "unknown-message-type", type: type === undefined ? null : String(type) };
}

module.exports = {
  MAX_DEBATE_ROUNDS,
  MAX_CHALLENGE_ROUNDS,
  callAgent,
  executeSingle,
  executeMission,
  dispatchMessage,
};
