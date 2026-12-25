#!/usr/bin/env node
/**
 * IDEMO — Package 2A.2a Isolated Verification Runner
 *
 * Strictly read-only against live workspace source files:
 *  1. Verifies exact untouched baseline SHA-256 of all 4 Edge Functions.
 *  2. Copies those 4 files (+ private_escapes/commercial.ts) to a disposable /tmp directory.
 *  3. Applies docs/recovery/2a2/package_2a2a_containment.patch via `git apply` ONLY to disposable copies.
 *  4. Verifies exact patched SHA-256 of all 4 disposable files and `git apply -R --check` reversibility.
 *  5. Compiles each disposable patched Edge Function via esbuild and executes positive & negative HTTP tests.
 *  6. Re-verifies workspace baseline SHA-256s are unchanged and deletes the disposable /tmp directory.
 */

import assert from "node:assert/strict";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const WORKSPACE_ROOT = process.cwd();
const PATCH_PATH = path.join(WORKSPACE_ROOT, "docs/recovery/2a2/package_2a2a_containment.patch");

const EXPECTED_FILES = {
  "supabase/functions/editorial_workflow_engine/index.ts": {
    baseline: "2bd3621e02a19b8cbfa1b7ab53e55bfc0ee636df42cf8ce83b85e91649691c6e",
    patched:  "f0987c6370c7c7c42388052a67b024db19ac3114f227be3ab7f5d309833cf8f5",
  },
  "supabase/functions/private_escapes/index.ts": {
    baseline: "58b5678408cdb604efbfbaced2c14b34ec6c2dbab3c35eb907f968855ae7f1cd",
    patched:  "e08f8d40ea1b07359b3ffce2da35801b341183e3efc565a211b6b10594303931",
  },
  "supabase/functions/partner_privileges/index.ts": {
    baseline: "5251e6e29d25bdd3e6b7f54523113eb1340b9c389a8c8ec30b9922fdecb4a5de",
    patched:  "3d878f29770d8f63dcac6fa541fea44ee185ece7872189bb70cc46f30bb1965d",
  },
  "supabase/functions/personal_requests/index.ts": {
    baseline: "63935353c12cf5aa5c42f077db6fdbeaf8a537264881514cb26be07dd2f5e1a0",
    patched:  "46c84d3df6cff93f52696cb56c72d0263fe77e14ca5722e5628984fc082c0f68",
  },
};

function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

// ============================================================================
// Mock Supabase + Deno Runtime Harness
// ============================================================================
const USERS_BY_TOKEN = {
  "tok-super-admin": {
    id: "11111111-1111-4111-8111-111111111111",
    email: "super@idemo.travel",
    role: "authenticated",
    app_metadata: { role: "super_admin" },
    user_metadata: {},
  },
  "tok-editorial-lead-rs": {
    id: "22222222-2222-4222-8222-222222222222",
    email: "lead.rs@idemo.travel",
    role: "authenticated",
    app_metadata: { role: "editorial_lead", country_scope: "RS" },
    user_metadata: {},
  },
  "tok-curator-rs": {
    id: "33333333-3333-4333-8333-333333333333",
    email: "curator.rs@idemo.travel",
    role: "authenticated",
    app_metadata: { role: "curator", country_scope: "RS" },
    user_metadata: {},
  },
  "tok-pm-unscoped": {
    id: "44444444-4444-4444-8444-444444444444",
    email: "pm.unscoped@idemo.travel",
    role: "authenticated",
    app_metadata: { role: "partner_manager" }, // NO country_scope!
    user_metadata: {},
  },
  "tok-pm-hu": {
    id: "55555555-5555-4555-8555-555555555555",
    email: "pm.hu@idemo.travel",
    role: "authenticated",
    app_metadata: { role: "partner_manager", country_scope: "HU" },
    user_metadata: {},
  },
  "tok-ordinary": {
    id: "66666666-6666-4666-8666-666666666666",
    email: "visitor@example.com",
    role: "authenticated",
    app_metadata: {},
    user_metadata: { role: "super_admin" }, // Spoofed user_metadata must be ignored
  },
  "tok-user-role-fallback": {
    id: "77777777-7777-4777-8777-777777777777",
    email: "fallback@example.com",
    role: "super_admin", // Only top-level user.role set; app_metadata.role empty -> must be rejected
    app_metadata: {},
    user_metadata: {},
  },
  "tok-legacy-admin": {
    id: "88888888-8888-4888-8888-888888888888",
    email: "legacy.admin@idemo.travel",
    role: "authenticated",
    app_metadata: { role: "admin", country_scope: "RS" },
    user_metadata: {},
  },
  "tok-legacy-concierge": {
    id: "99999999-9999-4999-8999-999999999999",
    email: "legacy.concierge@idemo.travel",
    role: "authenticated",
    app_metadata: { role: "concierge", country_scope: "RS" },
    user_metadata: {},
  },
  "tok-legacy-owner": {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    email: "legacy.owner@idemo.travel",
    role: "authenticated",
    app_metadata: { role: "owner" },
    user_metadata: {},
  },
  "tok-legacy-editor": {
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    email: "legacy.editor@idemo.travel",
    role: "authenticated",
    app_metadata: { role: "editor", country_scope: "RS" },
    user_metadata: {},
  },
  "tok-legacy-idemostudio": {
    id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    email: "legacy.studio@idemo.travel",
    role: "authenticated",
    app_metadata: { role: "idemostudio" },
    user_metadata: {},
  },
  "tok-legacy-studioadmin": {
    id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    email: "legacy.studioadmin@idemo.travel",
    role: "authenticated",
    app_metadata: { role: "studioadmin" },
    user_metadata: {},
  },
};

function createMockDbState() {
  return {
    rpcCalls: [],
    partners: [
      { id: "10000000-0000-4000-8000-000000000001", public_code: "PTR-RS-01", name: "Belgrade Villa", country_code: "RS", status: "ACTIVE", private_escapes_enabled: true, private_openings_enabled: true, can_publish_privileges: true },
      { id: "10000000-0000-4000-8000-000000000002", public_code: "PTR-HU-01", name: "Budapest Retreat", country_code: "HU", status: "ACTIVE", private_escapes_enabled: true, private_openings_enabled: true, can_publish_privileges: true },
    ],
    private_escape_offers: [
      { id: "20000000-0000-4000-8000-000000000001", partner_id: "10000000-0000-4000-8000-000000000001", country_code: "RS", status: "SUBMITTED", title: "Belgrade Loft", headline: "RS Escape", published_at: null, expires_at: new Date(Date.now() + 86400000).toISOString() },
      { id: "20000000-0000-4000-8000-000000000002", partner_id: "10000000-0000-4000-8000-000000000002", country_code: "HU", status: "SUBMITTED", title: "Danube Suite", headline: "HU Escape", published_at: null, expires_at: new Date(Date.now() + 86400000).toISOString() },
    ],
    partner_privileges: [
      { id: "30000000-0000-4000-8000-000000000001", partner_id: "10000000-0000-4000-8000-000000000001", country_code: "RS", status: "ACTIVE", title: "RS Opening", valid_until: new Date(Date.now() + 86400000).toISOString() },
      { id: "30000000-0000-4000-8000-000000000002", partner_id: "10000000-0000-4000-8000-000000000002", country_code: "HU", status: "ACTIVE", title: "HU Opening", valid_until: new Date(Date.now() + 86400000).toISOString() },
    ],
    personal_requests: [
      { id: "40000000-0000-4000-8000-000000000001", country_code: "RS", status: "pending", created_at: new Date().toISOString() },
      { id: "40000000-0000-4000-8000-000000000002", country_code: "HU", status: "pending", created_at: new Date().toISOString() },
    ],
    countries: [
      { code: "RS", name: "Serbia", is_active: true, private_escapes_enabled: true, private_escapes_beta_enabled: false, personal_requests_enabled: true },
      { code: "HU", name: "Hungary", is_active: true, private_escapes_enabled: true, private_escapes_beta_enabled: false, personal_requests_enabled: true },
    ],
    system_settings: [
      { key: "personal_requests_enabled_countries", value: "RS,HU" },
    ],
    audit_logs: [],
    studio_users: [], // Models absent/empty legacy table
    editorial_work_items: [],
  };
}

function createQueryBuilder(state, tableName) {
  let rows = Array.isArray(state[tableName]) ? [...state[tableName]] : [];
  let mode = "select";
  let payload = null;
  let singleMode = null;

  const filters = [];
  const applyFilters = (list) =>
    list.filter((row) =>
      filters.every(({ type, col, val }) => {
        if (type === "eq") return row?.[col] === val;
        if (type === "in") return Array.isArray(val) && val.includes(row?.[col]);
        if (type === "gt") return row?.[col] > val;
        if (type === "gte") return row?.[col] >= val;
        if (type === "lt") return row?.[col] < val;
        if (type === "lte") return row?.[col] <= val;
        if (type === "neq") return row?.[col] !== val;
        return true;
      })
    );

  const execute = () => {
    if (tableName === "studio_users") {
      return { data: null, error: { code: "42P01", message: 'relation "public.studio_users" does not exist' } };
    }
    if (mode === "insert" || mode === "upsert") {
      const inserted = Array.isArray(payload) ? payload : [payload];
      const out = inserted.map((item, idx) => ({ id: item.id || `gen-${idx}`, ...item }));
      if (Array.isArray(state[tableName])) state[tableName].push(...out);
      return singleMode ? { data: out[0] ?? null, error: null } : { data: out, error: null };
    }
    if (mode === "update") {
      const matched = applyFilters(rows);
      for (const r of matched) Object.assign(r, payload);
      return singleMode ? { data: matched[0] ?? null, error: null } : { data: matched, error: null };
    }
    const matched = applyFilters(rows);
    if (singleMode === "single") {
      return matched.length > 0 ? { data: matched[0], error: null } : { data: null, error: { code: "PGRST116", message: "No rows" } };
    }
    if (singleMode === "maybeSingle") {
      return { data: matched[0] ?? null, error: null };
    }
    return { data: matched, error: null };
  };

  const qb = {
    select() { return qb; },
    insert(v) { mode = "insert"; payload = v; return qb; },
    upsert(v) { mode = "upsert"; payload = v; return qb; },
    update(v) { mode = "update"; payload = v; return qb; },
    delete() { mode = "delete"; return qb; },
    eq(col, val) { filters.push({ type: "eq", col, val }); return qb; },
    neq(col, val) { filters.push({ type: "neq", col, val }); return qb; },
    in(col, val) { filters.push({ type: "in", col, val }); return qb; },
    gt(col, val) { filters.push({ type: "gt", col, val }); return qb; },
    gte(col, val) { filters.push({ type: "gte", col, val }); return qb; },
    lt(col, val) { filters.push({ type: "lt", col, val }); return qb; },
    lte(col, val) { filters.push({ type: "lte", col, val }); return qb; },
    ilike() { return qb; },
    is() { return qb; },
    not() { return qb; },
    or() { return qb; },
    order() { return qb; },
    limit() { return qb; },
    range() { return qb; },
    single() { singleMode = "single"; return Promise.resolve(execute()); },
    maybeSingle() { singleMode = "maybeSingle"; return Promise.resolve(execute()); },
    then(resolve, reject) { return Promise.resolve(execute()).then(resolve, reject); },
  };
  return qb;
}

function createMockSupabaseClient(state) {
  return {
    auth: {
      async getUser(token) {
        const u = USERS_BY_TOKEN[token];
        if (!u) return { data: { user: null }, error: { message: "Invalid JWT" } };
        return { data: { user: structuredClone(u) }, error: null };
      },
    },
    from(tableName) {
      return createQueryBuilder(state, tableName);
    },
    async rpc(fnName, args) {
      state.rpcCalls.push({ fnName, args });
      if (fnName === "submit_foundation_work_item_secure") {
        return { data: { success: true, work_item_id: "wi-foundation-1", actor_type: args.p_actor_type, actor_id: args.p_actor_id }, error: null };
      }
      if (fnName === "fetch_editorial_work_queue_secure") {
        return { data: { success: true, items: [] }, error: null };
      }
      if (fnName === "partner_submit_proposal_secure") {
        return { data: { success: true, proposal_id: "prop-1" }, error: null };
      }
      if (fnName === "set_partner_hospitality_verification_secure") {
        return { data: { success: true, verified: true }, error: null };
      }
      if (fnName === "admin_moderate_personal_request_secure") {
        return { data: { success: true, moderated: true }, error: null };
      }
      return { data: { success: true }, error: null };
    },
    storage: {
      from() {
        return {
          getPublicUrl(p) { return { data: { publicUrl: `https://mock.storage/${p}` } }; },
        };
      },
    },
  };
}

async function loadEdgeFunctionHandler(tempDir, relPath, state) {
  const srcPath = path.join(tempDir, relPath);
  const outPath = path.join(tempDir, `${relPath.replace(/[/.]/g, "_")}.mjs`);

  const shimPlugin = {
    name: "deno-edge-shim",
    setup(buildApi) {
      buildApi.onResolve({ filter: /^https:\/\/deno\.land\/std@.*\/http\/server\.ts$/ }, () => ({
        path: "deno-http-server",
        namespace: "shim",
      }));
      buildApi.onResolve({ filter: /^https:\/\/esm\.sh\/@supabase\/supabase-js/ }, () => ({
        path: "supabase-js",
        namespace: "shim",
      }));
      buildApi.onLoad({ filter: /^deno-http-server$/, namespace: "shim" }, () => ({
        contents: `export function serve(handler) { globalThis.__CAPTURED_EDGE_HANDLER__ = handler; }`,
        loader: "js",
      }));
      buildApi.onLoad({ filter: /^supabase-js$/, namespace: "shim" }, () => ({
        contents: `export function createClient() { return globalThis.__MOCK_SUPABASE_CLIENT__; }`,
        loader: "js",
      }));
    },
  };

  await build({
    entryPoints: [srcPath],
    outfile: outPath,
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node22",
    plugins: [shimPlugin],
    logLevel: "silent",
  });

  globalThis.Deno = {
    env: {
      get(key) {
        if (key === "SUPABASE_URL") return "https://mock.supabase.co";
        if (key === "SUPABASE_SERVICE_ROLE_KEY") return "mock-service-role-key";
        if (key === "SUPABASE_ANON_KEY") return "mock-anon-key";
        if (key === "PARTNER_SESSION_SECRET") return "mock-partner-secret";
        return undefined;
      },
    },
  };
  globalThis.__MOCK_SUPABASE_CLIENT__ = createMockSupabaseClient(state);
  globalThis.__CAPTURED_EDGE_HANDLER__ = null;

  await import(`${pathToFileURL(outPath).href}?t=${Date.now()}-${Math.random()}`);
  assert.equal(typeof globalThis.__CAPTURED_EDGE_HANDLER__, "function", `Handler not captured for ${relPath}`);
  return globalThis.__CAPTURED_EDGE_HANDLER__;
}

async function callHandler(handler, method, urlPath, { headers = {}, body = undefined } = {}) {
  const init = {
    method,
    headers: {
      "Origin": "https://studio.idemo.travel",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  };
  const res = await handler(new Request(`https://mock.supabase.co/functions/v1${urlPath}`, init));
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* ignore */ }
  return { status: res.status, json, text };
}

// ============================================================================
// Test Runner
// ============================================================================
const results = [];
async function runTest(id, description, fn) {
  try {
    await fn();
    results.push({ id, description, status: "PASS" });
    console.log(`[PASS] ${id}: ${description}`);
  } catch (err) {
    results.push({ id, description, status: "FAIL", error: err?.message || String(err) });
    console.error(`[FAIL] ${id}: ${description}\n       -> ${err?.message || err}`);
  }
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "idemo_2a2a_verify_"));

try {
  // --------------------------------------------------------------------------
  // Phase 0: Baseline SHA-256, Disposable Copy, Patch Apply & Reversibility
  // --------------------------------------------------------------------------
  await runTest("T0.1", "All 4 live workspace Edge Functions match untouched baseline SHA-256", async () => {
    for (const [relPath, hashes] of Object.entries(EXPECTED_FILES)) {
      const actual = sha256File(path.join(WORKSPACE_ROOT, relPath));
      assert.equal(actual, hashes.baseline, `Baseline mismatch for ${relPath}: ${actual}`);
    }
  });

  await runTest("T0.2", "Patch applies cleanly via git apply onto disposable copies with exact target SHA-256s & clean reverse check", async () => {
    for (const relPath of Object.keys(EXPECTED_FILES)) {
      const dst = path.join(tempDir, relPath);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(path.join(WORKSPACE_ROOT, relPath), dst);
    }
    // Copy local sibling import required by private_escapes/index.ts
    fs.copyFileSync(
      path.join(WORKSPACE_ROOT, "supabase/functions/private_escapes/commercial.ts"),
      path.join(tempDir, "supabase/functions/private_escapes/commercial.ts")
    );

    execFileSync("git", ["apply", "--check", PATCH_PATH], { cwd: tempDir, stdio: "pipe" });
    execFileSync("git", ["apply", PATCH_PATH], { cwd: tempDir, stdio: "pipe" });

    for (const [relPath, hashes] of Object.entries(EXPECTED_FILES)) {
      const actual = sha256File(path.join(tempDir, relPath));
      assert.equal(actual, hashes.patched, `Patched SHA mismatch for ${relPath}: ${actual}`);
    }

    // Verify clean reversibility for paired recovery instructions
    execFileSync("git", ["apply", "-R", "--check", PATCH_PATH], { cwd: tempDir, stdio: "pipe" });
  });

  // --------------------------------------------------------------------------
  // Phase 1: editorial_workflow_engine (D1 Option A)
  // --------------------------------------------------------------------------
  const eweState = createMockDbState();
  const eweHandler = await loadEdgeFunctionHandler(tempDir, "supabase/functions/editorial_workflow_engine/index.ts", eweState);

  await runTest("T1.1", "editorial_workflow_engine POST /foundation/submit rejects unauthenticated caller (401)", async () => {
    const r = await callHandler(eweHandler, "POST", "/editorial_workflow_engine/foundation/submit", { body: {} });
    assert.equal(r.status, 401);
  });

  await runTest("T1.2", "editorial_workflow_engine POST /foundation/submit rejects invalid Bearer token (401)", async () => {
    const r = await callHandler(eweHandler, "POST", "/editorial_workflow_engine/foundation/submit", {
      headers: { Authorization: "Bearer invalid-token" },
      body: {},
    });
    assert.equal(r.status, 401);
  });

  await runTest("T1.3", "editorial_workflow_engine POST /foundation/submit rejects x-partner-session even with Super Admin Bearer (403)", async () => {
    const r = await callHandler(eweHandler, "POST", "/editorial_workflow_engine/foundation/submit", {
      headers: { "x-partner-session": "partner-sess", Authorization: "Bearer tok-super-admin" },
      body: {},
    });
    assert.equal(r.status, 403);
  });

  await runTest("T1.4", "editorial_workflow_engine POST /foundation/submit rejects ordinary user, spoofed user_metadata, editorial_lead, partner_manager, and user.role fallback (403)", async () => {
    for (const tok of ["tok-ordinary", "tok-editorial-lead-rs", "tok-pm-hu", "tok-user-role-fallback"]) {
      const r = await callHandler(eweHandler, "POST", "/editorial_workflow_engine/foundation/submit", {
        headers: { Authorization: `Bearer ${tok}` },
        body: { actor_type: "system", actor_id: "00000000-0000-0000-0000-000000000000" },
      });
      assert.equal(r.status, 403, `Expected 403 for ${tok}, got ${r.status}`);
    }
  });

  await runTest("T1.5", "editorial_workflow_engine POST /foundation/submit allows verified super_admin (200) & enforces server-derived actor identity", async () => {
    eweState.rpcCalls.length = 0;
    const r = await callHandler(eweHandler, "POST", "/editorial_workflow_engine/foundation/submit", {
      headers: { Authorization: "Bearer tok-super-admin" },
      body: {
        actor_type: "system",
        actor_id: "00000000-0000-0000-0000-000000000000",
        scope_type: "country",
        scope_id: "RS",
        entity_type: "country",
        summary: "Test foundation submission",
      },
    });
    assert.equal(r.status, 200);
    assert.equal(eweState.rpcCalls.length, 1);
    assert.equal(eweState.rpcCalls[0].fnName, "submit_foundation_work_item_secure");
    assert.equal(eweState.rpcCalls[0].args.p_actor_type, "studio");
    assert.equal(eweState.rpcCalls[0].args.p_actor_id, "11111111-1111-4111-8111-111111111111");
  });

  await runTest("T1.6", "editorial_workflow_engine GET /admin/queue continuity preserved for super_admin (200)", async () => {
    const r = await callHandler(eweHandler, "GET", "/editorial_workflow_engine/admin/queue", {
      headers: { Authorization: "Bearer tok-super-admin" },
    });
    assert.equal(r.status, 200);
  });

  // --------------------------------------------------------------------------
  // Phase 2: private_escapes (D2 Commercial Containment + Fail-Closed Scope)
  // --------------------------------------------------------------------------
  const peState = createMockDbState();
  const peHandler = await loadEdgeFunctionHandler(tempDir, "supabase/functions/private_escapes/index.ts", peState);

  await runTest("T2.1", "private_escapes rejects editorial_lead, curator, user.role fallback, and dual x-partner-session + Bearer (403)", async () => {
    for (const tok of ["tok-editorial-lead-rs", "tok-curator-rs", "tok-user-role-fallback"]) {
      const r = await callHandler(peHandler, "GET", "/private_escapes/admin/offers?country_code=RS", {
        headers: { Authorization: `Bearer ${tok}` },
      });
      assert.equal(r.status, 403, `Expected 403 for ${tok}, got ${r.status}`);
    }
    const dual = await callHandler(peHandler, "GET", "/private_escapes/admin/offers", {
      headers: { "x-partner-session": "partner-sess", Authorization: "Bearer tok-super-admin" },
    });
    assert.equal(dual.status, 403);
  });

  await runTest("T2.2", "private_escapes fails closed for unscoped partner_manager across admin routes (403 COUNTRY_SCOPE_FORBIDDEN)", async () => {
    const r1 = await callHandler(peHandler, "GET", "/private_escapes/admin/offers", {
      headers: { Authorization: "Bearer tok-pm-unscoped" },
    });
    assert.equal(r1.status, 403);
    assert.equal(r1.json?.error, "COUNTRY_SCOPE_FORBIDDEN");

    const r2 = await callHandler(peHandler, "POST", "/private_escapes/admin/offers/review", {
      headers: { Authorization: "Bearer tok-pm-unscoped" },
      body: { offer_id: "20000000-0000-4000-8000-000000000001", decision: "approve" },
    });
    assert.equal(r2.status, 403);
    assert.equal(r2.json?.error, "COUNTRY_SCOPE_FORBIDDEN");

    const r3 = await callHandler(peHandler, "POST", "/private_escapes/admin/toggle-partner-permission", {
      headers: { Authorization: "Bearer tok-pm-unscoped" },
      body: { partner_id: "10000000-0000-4000-8000-000000000001", can_publish_private_escapes: true },
    });
    assert.equal(r3.status, 403);
    assert.equal(r3.json?.error, "COUNTRY_SCOPE_FORBIDDEN");
  });

  await runTest("T2.3", "private_escapes enforces country isolation for HU partner_manager (RS blocked 403, HU allowed 200) & super_admin-only country toggle", async () => {
    const crossList = await callHandler(peHandler, "GET", "/private_escapes/admin/offers?country_code=RS", {
      headers: { Authorization: "Bearer tok-pm-hu" },
    });
    assert.equal(crossList.status, 403);

    const crossReview = await callHandler(peHandler, "POST", "/private_escapes/admin/offers/review", {
      headers: { Authorization: "Bearer tok-pm-hu" },
      body: { offer_id: "20000000-0000-4000-8000-000000000001", decision: "approve" },
    });
    assert.equal(crossReview.status, 403);
    assert.equal(crossReview.json?.error, "COUNTRY_SCOPE_FORBIDDEN");

    const toggleCountry = await callHandler(peHandler, "POST", "/private_escapes/admin/toggle-country-activation", {
      headers: { Authorization: "Bearer tok-pm-hu" },
      body: { country_code: "HU", enabled: true },
    });
    assert.equal(toggleCountry.status, 403);

    const ownList = await callHandler(peHandler, "GET", "/private_escapes/admin/offers?country_code=HU", {
      headers: { Authorization: "Bearer tok-pm-hu" },
    });
    assert.equal(ownList.status, 200);
  });

  await runTest("T2.4", "private_escapes preserves super_admin global access (200) & public visitor endpoint continuity (200)", async () => {
    const adminOffers = await callHandler(peHandler, "GET", "/private_escapes/admin/offers", {
      headers: { Authorization: "Bearer tok-super-admin" },
    });
    assert.equal(adminOffers.status, 200);

    const pub = await callHandler(peHandler, "GET", "/private_escapes/public?country_code=RS");
    assert.equal(pub.status, 200);
  });

  // --------------------------------------------------------------------------
  // Phase 3: partner_privileges (D2 Commercial Containment + Fail-Closed Scope)
  // --------------------------------------------------------------------------
  const ppState = createMockDbState();
  const ppHandler = await loadEdgeFunctionHandler(tempDir, "supabase/functions/partner_privileges/index.ts", ppState);

  await runTest("T3.1", "partner_privileges rejects editorial_lead, curator, user.role fallback, and dual x-partner-session + Bearer (403)", async () => {
    for (const tok of ["tok-editorial-lead-rs", "tok-curator-rs", "tok-user-role-fallback"]) {
      const r = await callHandler(ppHandler, "GET", "/partner_privileges/admin/list?country_code=RS", {
        headers: { Authorization: `Bearer ${tok}` },
      });
      assert.equal(r.status, 403, `Expected 403 for ${tok}, got ${r.status}`);
    }
    const dual = await callHandler(ppHandler, "GET", "/partner_privileges/admin/list?country_code=RS", {
      headers: { "x-partner-session": "partner-sess", Authorization: "Bearer tok-super-admin" },
    });
    assert.equal(dual.status, 403);
  });

  await runTest("T3.2", "partner_privileges fails closed for unscoped partner_manager (no silent RS default, 403 COUNTRY_SCOPE_FORBIDDEN)", async () => {
    const rList = await callHandler(ppHandler, "GET", "/partner_privileges/admin/list", {
      headers: { Authorization: "Bearer tok-pm-unscoped" },
    });
    assert.equal(rList.status, 403);
    assert.equal(rList.json?.error, "COUNTRY_SCOPE_FORBIDDEN");

    const rToggle = await callHandler(ppHandler, "POST", "/partner_privileges/admin/toggle-partner-permission", {
      headers: { Authorization: "Bearer tok-pm-unscoped" },
      body: { partner_id: "10000000-0000-4000-8000-000000000001", can_publish_privileges: true },
    });
    assert.equal(rToggle.status, 403);
    assert.equal(rToggle.json?.error, "FORBIDDEN_COUNTRY_SCOPE");

    const rPause = await callHandler(ppHandler, "POST", "/partner_privileges/admin/pause", {
      headers: { Authorization: "Bearer tok-pm-unscoped" },
      body: { privilege_id: "30000000-0000-4000-8000-000000000001" },
    });
    assert.equal(rPause.status, 403);
    assert.equal(rPause.json?.error, "FORBIDDEN_COUNTRY_SCOPE");
  });

  await runTest("T3.3", "partner_privileges enforces country isolation for HU partner_manager (RS 403, HU 200) & preserves super_admin + public continuity", async () => {
    const crossList = await callHandler(ppHandler, "GET", "/partner_privileges/admin/list?country_code=RS", {
      headers: { Authorization: "Bearer tok-pm-hu" },
    });
    assert.equal(crossList.status, 403);

    const ownList = await callHandler(ppHandler, "GET", "/partner_privileges/admin/list?country_code=HU", {
      headers: { Authorization: "Bearer tok-pm-hu" },
    });
    assert.equal(ownList.status, 200);

    const superList = await callHandler(ppHandler, "GET", "/partner_privileges/admin/list?country_code=RS", {
      headers: { Authorization: "Bearer tok-super-admin" },
    });
    assert.equal(superList.status, 200);

    const pub = await callHandler(ppHandler, "GET", "/partner_privileges/public?country_code=RS");
    assert.equal(pub.status, 200);
  });

  // --------------------------------------------------------------------------
  // Phase 4: personal_requests (Conservative Super-Admin Containment)
  // --------------------------------------------------------------------------
  const prState = createMockDbState();
  const prHandler = await loadEdgeFunctionHandler(tempDir, "supabase/functions/personal_requests/index.ts", prState);

  await runTest("T4.1", "personal_requests rejects all 6 legacy non-canonical roles, curator, editorial_lead, partner_manager, user.role fallback & dual x-partner-session (403)", async () => {
    const rejectedTokens = [
      "tok-legacy-admin",
      "tok-legacy-concierge",
      "tok-legacy-owner",
      "tok-legacy-editor",
      "tok-legacy-idemostudio",
      "tok-legacy-studioadmin",
      "tok-curator-rs",
      "tok-editorial-lead-rs",
      "tok-pm-hu",
      "tok-pm-unscoped",
      "tok-user-role-fallback",
    ];
    for (const tok of rejectedTokens) {
      const rList = await callHandler(prHandler, "GET", "/personal_requests/admin/list", {
        headers: { Authorization: `Bearer ${tok}` },
      });
      assert.equal(rList.status, 403, `GET /admin/list expected 403 for ${tok}, got ${rList.status}`);

      const rToggle = await callHandler(prHandler, "POST", "/personal_requests/admin/toggle", {
        headers: { Authorization: `Bearer ${tok}` },
        body: { country_code: "RS", enabled: false },
      });
      assert.equal(rToggle.status, 403, `POST /admin/toggle expected 403 for ${tok}, got ${rToggle.status}`);

      const rMod = await callHandler(prHandler, "POST", "/personal_requests/admin/moderate", {
        headers: { Authorization: `Bearer ${tok}` },
        body: { request_id: "40000000-0000-4000-8000-000000000001", action: "hide" },
      });
      assert.equal(rMod.status, 403, `POST /admin/moderate expected 403 for ${tok}, got ${rMod.status}`);
    }

    const dual = await callHandler(prHandler, "GET", "/personal_requests/admin/list", {
      headers: { "x-partner-session": "partner-sess", Authorization: "Bearer tok-super-admin" },
    });
    assert.equal(dual.status, 403);
  });

  await runTest("T4.2", "personal_requests preserves super_admin access across /admin/list, /admin/toggle, /admin/moderate (200) & /config public continuity (200)", async () => {
    const rList = await callHandler(prHandler, "GET", "/personal_requests/admin/list", {
      headers: { Authorization: "Bearer tok-super-admin" },
    });
    assert.equal(rList.status, 200);

    const rToggle = await callHandler(prHandler, "POST", "/personal_requests/admin/toggle", {
      headers: { Authorization: "Bearer tok-super-admin" },
      body: { country_code: "RS", enabled: true },
    });
    assert.equal(rToggle.status, 200);

    const rMod = await callHandler(prHandler, "POST", "/personal_requests/admin/moderate", {
      headers: { Authorization: "Bearer tok-super-admin" },
      body: { request_id: "40000000-0000-4000-8000-000000000001", action: "hide" },
    });
    assert.equal(rMod.status, 200);

    const rConfig = await callHandler(prHandler, "GET", "/personal_requests/config?country=RS");
    assert.equal(rConfig.status, 200);
  });

  // --------------------------------------------------------------------------
  // Phase 5: Workspace Immutability Re-Check
  // --------------------------------------------------------------------------
  await runTest("T5.1", "All 4 live workspace Edge Functions remain byte-for-byte untouched after test run", async () => {
    for (const [relPath, hashes] of Object.entries(EXPECTED_FILES)) {
      const actual = sha256File(path.join(WORKSPACE_ROOT, relPath));
      assert.equal(actual, hashes.baseline, `Live workspace drift detected for ${relPath}`);
    }
  });
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}

const passed = results.filter((r) => r.status === "PASS").length;
const failed = results.filter((r) => r.status === "FAIL").length;
console.log(`\nSUMMARY: ${passed}/${results.length} PASS, ${failed} FAIL`);
if (failed > 0) process.exit(1);
