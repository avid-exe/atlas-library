import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as crypto from 'node:crypto';
import ts from 'typescript';
import { PGlite } from '@electric-sql/pglite';

const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const migration = source('migrations/shared-rate-limits.sql');
const db = new PGlite();
await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
await db.exec(migration);
await db.exec(migration); // Idempotent on existing installations.
await db.exec('set role service_role');

function load(path, deps, options = {}) {
  const out = {};
  const js = ts.transpileModule(source(path), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'exports', 'fetch', 'process', 'setTimeout', js)(
    name => { assert(name in deps, `Unexpected dependency: ${name}`); return deps[name]; }, out,
    options.fetch ?? (() => { throw new Error('Unexpected network request'); }),
    { env: { SUPABASE_URL: 'https://database.invalid', SUPABASE_SERVICE_KEY: 'synthetic-test-key', ...options.env } },
    callback => callback(),
  );
  return out;
}

async function rpc(_path, init) {
  assert.equal(_path, 'rpc/consume_rate_limit');
  const { p_key, p_limit, p_window_seconds } = JSON.parse(init.body);
  const r = await db.query('select public.consume_rate_limit($1, $2, $3) as wait', [p_key, p_limit, p_window_seconds]);
  return Response.json(r.rows[0].wait);
}
const limiter = (sb = rpc) => load('lib/shared-rate.ts', { './db': { sb } });
const rule = (key, limit = 5) => ({ key, limit, windowSeconds: 900 });
const request = (body, ip = 'test-ip') => new Request('https://atlas.invalid/api/test', { method: 'POST', headers: { 'x-test-ip': ip }, body: JSON.stringify(body) });

test('SQL reservations are shared across instances and survive module reloads', async () => {
  const clients = Array.from({ length: 3 }, () => limiter());
  const results = await Promise.all(Array.from({ length: 20 }, (_, i) => clients[i % 3].consumeLimits([rule('concurrent')])));
  assert.equal(results.filter(x => x === 0).length, 5);
  assert(results.filter(x => x !== 0).every(x => x > 0));
  assert((await limiter().consumeLimits([rule('concurrent')])) > 0);
  const before = await db.query("select hits, resets_at from public.rate_limits where key = 'concurrent'");
  await limiter().consumeLimits([rule('concurrent')]);
  assert.deepEqual((await db.query("select hits, resets_at from public.rate_limits where key = 'concurrent'")).rows, before.rows);
  await db.query("update public.rate_limits set resets_at = now() - interval '1 second' where key = 'concurrent'");
  assert.equal(await limiter().consumeLimits([rule('concurrent')]), 0);
  assert.equal(await limiter().consumeLimits([rule('unrelated')]), 0);
});

test('limiter rejects public roles and prunes old counters without a scheduler', async () => {
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`reset role; set role ${role}`);
    await assert.rejects(db.query("select public.consume_rate_limit('forbidden', 5, 900)"), /permission denied/);
    await assert.rejects(db.query('select * from public.rate_limits'), /permission denied/);
  }
  await db.exec('reset role; set role service_role');
  await db.query("insert into public.rate_limits values ('stale', 1, now() - interval '2 days')");
  await limiter().consumeLimits([rule('cleanup')]);
  assert.equal((await db.query("select * from public.rate_limits where key = 'stale'")).rows.length, 0);
  for (const args of [['bad', 0, 900], ['bad', 5, -1], ['', 5, 900], ['bad', null, 900]]) {
    await assert.rejects(db.query('select public.consume_rate_limit($1,$2,$3)', args), /Invalid rate-limit rule/);
  }
});

test('missing RPC, network errors and malformed replies fail closed', async () => {
  for (const sb of [async () => new Response('', { status: 404 }), async () => { throw new Error('offline'); }, async () => Response.json(null), async () => Response.json('0'), async () => Response.json(-1)]) {
    const l = limiter(sb);
    assert.equal(l.limitResponse(await l.consumeLimits([rule('failure')])).status, 503);
  }
  const l = limiter();
  assert.equal(l.limitResponse(0), null);
  assert.equal(l.limitResponse(12).headers.get('Retry-After'), '12');
  for (const v of ['-1', '0', 'Infinity', 'NaN', '1.5']) assert.equal(l.positiveLimit(v, 10), 10);
  assert.equal(l.positiveLimit('20', 10), 20);
});

function comments(prefix, verdict = 'reject', shared = limiter(), globalLimit = '300') {
  const effects = { ai: 0, saved: [] };
  const route = load('app/api/comments/route.ts', {
    '@/lib/guard': { ipHash: req => `${prefix}:${req.headers.get('x-test-ip')}` },
    '@/lib/db': { getGuides: async () => [{ slug: 'test' }] },
    '@/lib/moderate': { moderate: async () => { effects.ai++; return { verdict, reason: 'test' }; } },
    '@/lib/comments': {}, '@/lib/live-response': {},
    '@/lib/verify-gate': { verifyGate: async () => ({ ok: true, cookie: '' }), withPass: r => r },
    '@/lib/shared-rate': shared,
  }, { env: { COMMENT_GLOBAL_LIMIT: globalLimit }, fetch: async (_url, init) => { effects.saved.push(JSON.parse(init.body)); return Response.json({}); } });
  return { effects, post: (body = 'A normal bounded student tip', ip) => route.POST(request({ slug: 'test', body }, ip)) };
}

test('AI-rejected comments and provider-review outcomes consume attempts before AI', async () => {
  for (const verdict of ['reject', 'review']) {
    const c = comments(verdict, verdict);
    const results = await Promise.all(Array.from({ length: 15 }, () => c.post()));
    assert.equal(c.effects.ai, 10);
    assert.equal(results.filter(r => r.status === 429).length, 5);
    assert.equal(c.effects.saved.length, verdict === 'reject' ? 0 : 10);
    if (verdict === 'review') assert(c.effects.saved.every(row => row.approved === false));
    const anotherInstance = comments(verdict, verdict);
    assert.equal((await anotherInstance.post()).status, 429);
    assert.equal(anotherInstance.effects.ai, 0);
  }
});

test('normal comments still save; global quota and outages stop AI calls', async () => {
  const c = comments('normal', 'approve');
  assert.equal((await c.post()).status, 200);
  assert.equal(c.effects.saved[0].approved, true);
  assert.equal(c.effects.saved[0].is_admin, false);
  const failed = comments('outage', 'approve', limiter(async () => { throw new Error('offline'); }));
  assert.equal((await failed.post()).status, 503);
  assert.equal(failed.effects.ai, 0);
  await db.query("delete from public.rate_limits where key = 'comment:global'");
  const capped = comments('global', 'reject', limiter(), '2');
  assert.equal((await capped.post(undefined, 'one')).status, 400);
  assert.equal((await capped.post(undefined, 'two')).status, 400);
  assert.equal((await capped.post(undefined, 'three')).status, 429);
  assert.equal(capped.effects.ai, 2);
});

function login(shared = limiter()) {
  const effects = { comparisons: 0, cookies: [] };
  const route = load('app/api/admin/auth/route.ts', {
    crypto,
    'next/headers': { cookies: async () => ({ set: (...args) => effects.cookies.push(args) }) },
    '@/lib/admin-auth': { COOKIE: 'atlas_admin', authConfigured: () => true, adminUsers: () => [{ name: 'ada', password: 'correct' }], salt: () => 'synthetic-salt' },
    '@/lib/admin-token': { SESSION_MS: 1000, makeSession: () => 'signed-test', passwordMatches: (a, b) => { effects.comparisons++; return a === b; } },
    '@/lib/db': { dbOn: true }, '@/lib/guard': { ipHash: r => r.headers.get('x-test-ip') },
    '@/lib/shared-rate': shared,
  }, { env: { NODE_ENV: 'production' } });
  return { effects, post: (name, password, ip) => route.POST(request({ username: name, password }, ip)) };
}

test('login limits survive route reloads, normalize accounts and span IPs', async () => {
  const a = login();
  for (let i = 0; i < 5; i++) assert.equal((await a.post('ada', 'wrong', 'login-one')).status, 401);
  const b = login();
  assert.equal((await b.post('ada', 'correct', 'login-one')).status, 429);
  for (let i = 0; i < 5; i++) assert.equal((await b.post(' ADA ', 'wrong', `other-${i}`)).status, 401);
  assert.equal((await login().post('ada', 'correct', 'fresh-ip')).status, 429);
  await db.query("update public.rate_limits set resets_at = now() - interval '1 second' where key like 'login:%'");
  const fresh = login();
  assert.equal((await fresh.post(' ADA ', 'correct', 'login-one')).status, 200);
  assert.deepEqual(fresh.effects.cookies[0][2], { httpOnly: true, sameSite: 'strict', secure: true, path: '/', maxAge: 1 });
  const offline = login(limiter(async () => new Response('', { status: 503 })));
  assert.equal((await offline.post('ada', 'correct', 'new')).status, 503);
  assert.equal(offline.effects.comparisons, 0);
  assert.equal(offline.effects.cookies.length, 0);
});

test('fresh setup contains exactly the tested migration', async () => {
  try { assert(source('supabase.sql').endsWith(migration)); }
  finally { await db.close(); }
});
