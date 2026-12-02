// Boot wiring: the order in which the seed + mirror modules run at boot.
// The caller owns the DB handle and the env-built provider list; this module
// owns only the order. Any step throwing fails the boot directly.
"use strict";

const { seedModels } = require("./models-seed.js");
const { syncProviders, loadDbProviders } = require("./provider-mirror.js");
const { seed: seedAgents } = require("../../lib/foundation/bootstrap-seed.js");

function loadModels(db) {
  if (!db) throw new Error("boot-wiring: no db handle");
  const rows = db
    .prepare("SELECT provider, name, api_model FROM models ORDER BY id ASC")
    .all();
  const byProvider = {};
  for (const r of rows) {
    if (!byProvider[r.provider]) byProvider[r.provider] = [];
    byProvider[r.provider].push(
      r.name === r.api_model ? r.name : { name: r.name, apiModel: r.api_model }
    );
  }
  return { rows: rows.length, byProvider };
}

function loadDisabledState(db) {
  if (!db) throw new Error("boot-wiring: no db handle");
  let settingIds = [];
  try {
    const row = db
      .prepare("SELECT value FROM settings WHERE key = 'provider_disabled'")
      .get();
    settingIds = row && row.value ? JSON.parse(row.value) : [];
  } catch (_) {
    // settings table missing on an old DB — no durable disables.
  }
  let dbIds = [];
  try {
    dbIds = db.prepare("SELECT id FROM providers WHERE enabled = 0").all().map((r) => r.id);
  } catch (_) {
    // providers table missing on an old DB.
  }
  const disabledModels = new Set();
  try {
    for (const r of db.prepare("SELECT provider, name FROM models WHERE enabled = 0").all()) {
      disabledModels.add(r.provider + "::" + r.name);
    }
  } catch (_) {
    // models.enabled column missing on an old DB.
  }
  return {
    disabledProviders: [...new Set([...settingIds, ...dbIds])],
    disabledModels: [...disabledModels],
  };
}

function normalizePriorities(db, providers) {
  const entries = [...providers].sort(
    (a, b) =>
      (Number.isFinite(Number(a.priority)) ? Number(a.priority) : 99) -
        (Number.isFinite(Number(b.priority)) ? Number(b.priority) : 99) ||
      String(a.id).localeCompare(String(b.id))
  );
  let changed = 0;
  entries.forEach((p, index) => {
    const next = index + 1;
    if (Number(p.priority) !== next) changed++;
    p.priority = next;
  });
  if (db) {
    const updModel = db.prepare("UPDATE models SET priority = ? WHERE provider = ?");
    const updProvider = db.prepare(
      "UPDATE providers SET priority = ?, updated_at = ? WHERE id = ?"
    );
    const now = Date.now();
    for (const p of entries) {
      updModel.run(p.priority, p.id);
      updProvider.run(p.priority, now, p.id);
    }
  }
  return { count: entries.length, changed };
}

function servedModels(providers) {
  return providers
    .filter((p) => p.enabled !== false && Array.isArray(p.models) && p.models.length > 0)
    .flatMap((p) =>
      p.models.map((m) => (typeof m === "string" ? m : String(m.name || "")))
    )
    .filter(Boolean);
}

function boot({ db, providers, agents }) {
  if (!db) throw new Error("boot-wiring: no db handle");
  if (!Array.isArray(providers)) throw new Error("boot-wiring: providers must be an array");
  const loaded = loadModels(db);
  const disabled = loadDisabledState(db);
  for (const p of providers) {
    if (disabled.disabledProviders.includes(p.id)) p.enabled = false;
  }
  const normalized = normalizePriorities(db, providers);
  const seeded = seedModels({ db, providers });
  const mirrored = syncProviders({ db, providers });
  const dbProviders = loadDbProviders({ db });
  const served = servedModels(providers);
  let agentSeed = { agents: 0, rules: 0 };
  if (agents) {
    agentSeed = seedAgents({
      db,
      schemaPath: agents.schemaPath,
      agentsDir: agents.agentsDir,
      personasDir: agents.personasDir,
      ethicsPath: agents.ethicsPath,
    });
  }
  return {
    ok: true,
    modelsLoaded: loaded.rows,
    modelsSeeded: seeded.synced,
    staleModelsDeleted: seeded.staleDeleted,
    pinnedModelsKept: seeded.pinnedKept,
    providersInserted: mirrored.inserted,
    providersUpdatedEnv: mirrored.updatedEnv,
    providersUpdatedDb: mirrored.updatedDb,
    staleProvidersDeleted: mirrored.staleDeleted,
    dbProvidersLoaded: dbProviders.length,
    prioritiesNormalized: normalized.changed,
    servedModels: served,
    agentsSeeded: agentSeed.agents,
    rulesSeeded: agentSeed.rules,
  };
}

module.exports = { loadModels, loadDisabledState, normalizePriorities, servedModels, boot };
