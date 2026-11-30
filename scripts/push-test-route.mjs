import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { parseSubscription } from '../lib/push-validate.ts';

const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/test', keys: { p256dh: 'a'.repeat(87), auth: 'b'.repeat(22) } };
function route({ stored = sub.keys, limited = false, sendError = null } = {}) {
  const sends = [];
  const queries = [];
  const deps = {
    crypto: { createHash: () => ({ update: () => ({ digest: () => 'hash' }) }) },
    '@/lib/db': { dbOn: true, sb: async path => { queries.push(path); return Response.json(stored ? [stored] : []); } },
    '@/lib/guard': { ipHash: () => 'test-ip' },
    '@/lib/push': { parseSubscription, pushConfigured: true, sendTestPush: async s => { if (sendError) throw sendError; sends.push(s); } },
    '@/lib/rate': { hit: () => limited ? 1000 : 0 },
  };
  const source = readFileSync(new URL('../app/api/push/test/route.ts', import.meta.url), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  new Function('require', 'exports', js)(name => { assert(name in deps); return deps[name]; }, exports);
  return { sends, queries, post: value => exports.POST(new Request('https://atlas.test/api/push/test', { method: 'POST', body: JSON.stringify(value) })) };
}

test('device test sends only to the matching saved subscription', async () => {
  const r = route();
  assert.equal((await r.post({ subscription: sub, title: 'ignored', broadcast: true })).status, 200);
  assert.deepEqual(r.sends, [parseSubscription(sub)]);
  assert.equal(r.queries.length, 1);
  assert(r.queries[0].includes('endpoint=eq.'));
});

test('device test rejects missing, mismatched, arbitrary and rate-limited subscriptions', async () => {
  for (const [options, body, expected] of [
    [{ stored: null }, { subscription: sub }, 403],
    [{ stored: { ...sub.keys, auth: 'wrong' } }, { subscription: sub }, 403],
    [{}, { subscription: { ...sub, endpoint: 'https://example.com' } }, 400],
    [{}, null, 400],
    [{ limited: true }, { subscription: sub }, 429],
    [{ sendError: { statusCode: 410 } }, { subscription: sub }, 410],
  ]) {
    const r = route(options);
    assert.equal((await r.post(body)).status, expected);
    assert.equal(r.sends.length, 0);
  }
});
