const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { test } = require('node:test');

function setup(userId) {
  const rows = [{ id: 1, owner: 'a', title: 'Prywatna' }, { id: 2, owner: 'b', title: 'Druga' }];
  const messages = [{ id: 1, conversation_id: 1, content: 'Prywatna treść', role: 'user' }];
  const db = { from(table) { return { select() { let wanted; const q = {
    eq(_key, value) { wanted = value; return q; },
    maybeSingle: async () => ({ data: rows.find(row => row.id === wanted && row.owner === userId) || null, error: null }),
    order() { return q; },
    then(resolve, reject) { const visible = rows.filter(row => row.owner === userId); const data = table === 'conversations' ? visible : messages.filter(row => row.conversation_id === wanted && visible.some(parent => parent.id === wanted)); return Promise.resolve({ data, error: null }).then(resolve, reject); },
  }; return q; } }; } };
  const source = ts.transpileModule(fs.readFileSync('app/api/private-conversations/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(source, { exports, URL, Response, Error, require(name) {
    if (name.endsWith('/private-chat')) return { privateChatContext: async () => { if (!userId) throw new Error('UNAUTHENTICATED'); return { db, user: { id: userId } }; } };
    throw new Error(`Unexpected import: ${name}`);
  } });
  return url => exports.GET(new Request(`http://localhost/api/private-conversations${url}`));
}
test('each account sees its own history, not a guessed foreign ID', async () => {
  const a = setup('a'), b = setup('b');
  assert.deepEqual((await (await a('')).json()).conversations.map(row => row.id), [1]);
  assert.deepEqual((await (await b('')).json()).conversations.map(row => row.id), [2]);
  assert.equal((await b('?id=1')).status, 404);
  assert.equal((await (await a('?id=1')).json()).messages[0].content, 'Prywatna treść');
});
test('history requires authentication', async () => { assert.equal((await setup(null)('')).status, 401); });
test('sending to a foreign conversation is rejected before writing or calling the model', async () => {
  let writes = 0, calls = 0;
  const db = { from() { return { select() { return { eq() { return { maybeSingle: async () => ({ data: null, error: null }) }; } }; }, insert() { writes++; throw new Error('unexpected write'); } }; } };
  const source = ts.transpileModule(fs.readFileSync('app/api/private-chat/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(source, { exports, URL, Response, Error, process: { env: {} }, require(name) {
    if (name.endsWith('/private-chat')) return { privateChatContext: async () => ({ db, user: { id: 'b' } }) };
    if (name.endsWith('/user-profile')) return {};
    if (name === '@openrouter/ai-sdk-provider') return { createOpenRouter: () => { calls++; } };
    if (name === 'ai') return require('ai');
    if (name === 'zod') return require('zod');
    throw new Error(name);
  } });
  const request = new Request('http://localhost/api/private-chat', { method: 'POST', headers: { origin: 'http://localhost', 'content-type': 'application/json' }, body: JSON.stringify({ id: 1, text: 'Cześć', sessionUserId: 'b' }) });
  assert.equal((await exports.POST(request)).status, 404);
  assert.equal(writes, 0); assert.equal(calls, 0);
});
