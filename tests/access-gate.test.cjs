const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { test } = require('node:test');
function setup(user, error = null) {
  let calls = 0;
  class ResponseMock {
    constructor(body, options = {}) { this.body = body; this.status = options.status || 200; this.headers = new Headers(options.headers); this.cookies = { set() {} }; }
    static next() { return new ResponseMock(null); }
    static redirect(url) { const result = new ResponseMock(null, { status: 307 }); result.location = String(url); return result; }
  }
  const source = ts.transpileModule(fs.readFileSync('proxy.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {};
  vm.runInNewContext(source, { exports, URL, Boolean, process: { env: { SUPABASE_URL: 'https://test.example', SUPABASE_PUBLISHABLE_KEY: 'public' } }, require(name) {
    if (name === 'next/server') return { NextResponse: ResponseMock };
    if (name === '@supabase/ssr') return { createServerClient: () => ({ auth: { getUser: async () => { calls++; return { data: { user }, error }; } } }) };
    return require(name);
  } });
  return { request: path => exports.proxy({ nextUrl: { pathname: path }, url: `https://app.example${path}`, cookies: { getAll: () => [], set() {} } }), calls: () => calls };
}
test('pages redirect without a verified Supabase user, APIs return 401', async () => {
  for (const user of [null, { id: 'untrusted' }]) {
    const app = setup(user, { message: 'invalid session' });
    assert.equal((await app.request('/dashboard')).location, 'https://app.example/login');
    assert.equal((await app.request('/api/documents')).status, 401);
  }
});
test('verified users cannot access legacy APIs or data before migration', async () => {
  const app = setup({ id: 'owner' });
  assert.equal((await app.request('/')).status, 200);
  assert.equal((await app.request('/api/temporary-chat')).status, 200);
  for (const path of ['/api/documents', '/api/agent', '/api/conversations', '/api/login']) assert.equal((await app.request(path)).status, 503);
  assert.ok(app.calls() >= 5);
});
test('only explicit authentication endpoints and login page bypass the gate', async () => {
  const app = setup(null);
  for (const path of ['/login', '/api/auth/login', '/api/auth/register', '/api/auth/logout', '/api/auth/session']) assert.equal((await app.request(path)).status, 200);
  assert.equal((await app.request('/api/auth/other')).status, 401);
  assert.equal(app.calls(), 1);
});
