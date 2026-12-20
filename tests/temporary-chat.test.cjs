const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { test } = require('node:test');
const { MockLanguageModelV3, convertArrayToReadableStream } = require('ai/test');

function setup(user) {
  let calls = 0, dbCalls = 0;
  const model = new MockLanguageModelV3({ doStream: async () => ({ stream: convertArrayToReadableStream([
    { type: 'stream-start', warnings: [] },
    { type: 'text-start', id: 'text' }, { type: 'text-delta', id: 'text', delta: 'Cześć!' }, { type: 'text-end', id: 'text' },
    { type: 'finish', finishReason: { unified: 'stop', raw: 'stop' }, usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } } },
  ]) }) });
  const source = ts.transpileModule(fs.readFileSync('app/api/temporary-chat/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const exports = {};
  vm.runInNewContext(source, { exports, URL, Response, process: { env: { OPENROUTER_API_KEY: 'fake', OPENROUTER_MODEL: 'fake' } }, require(name) {
    if (name.endsWith('/auth-client')) return { createAuthClient: async () => ({ auth: { getUser: async () => ({ data: { user }, error: null }) }, from: () => { dbCalls++; throw new Error('Database access'); }, rpc: () => { dbCalls++; throw new Error('Database access'); } }) };
    if (name === '@openrouter/ai-sdk-provider') return { createOpenRouter: () => () => { calls++; return model; } };
    if (name === 'ai') return require('ai');
    throw new Error(`Unexpected import: ${name}`);
  } });
  return { post: body => exports.POST(new Request('http://localhost/api/temporary-chat', { method: 'POST', headers: { origin: 'http://localhost', 'content-type': 'application/json' }, body: JSON.stringify(body) })), calls: () => calls, dbCalls: () => dbCalls };
}
const body = { sessionUserId: 'a', messages: [{ id: '1', role: 'user', parts: [{ type: 'text', text: 'Cześć' }] }] };

test('temporary chat denies missing session before calling model or database', async () => {
  const app = setup(null);
  assert.equal((await app.post(body)).status, 401);
  assert.equal(app.calls(), 0); assert.equal(app.dbCalls(), 0);
});
test('verified user receives model response without database calls', async () => {
  const app = setup({ id: 'a' });
  const response = await app.post(body);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Cześć!/);
  assert.equal(app.calls(), 1); assert.equal(app.dbCalls(), 0);
});
test('changed account and conversation identifiers are rejected before model', async () => {
  const app = setup({ id: 'b' });
  assert.equal((await app.post(body)).status, 400);
  assert.equal((await app.post({ ...body, sessionUserId: 'b', conversationId: 1 })).status, 400);
  assert.equal(app.calls(), 0); assert.equal(app.dbCalls(), 0);
});
