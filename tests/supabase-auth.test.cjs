const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { test } = require('node:test');

function setup({ error = null, foreignOrigin = false, user = null } = {}) {
  const calls = [];
  const client = { auth: {
    signInWithPassword: async value => { calls.push(['login', value]); return { error }; },
    signUp: async value => { calls.push(['register', value]); return { error }; },
    signOut: async value => { calls.push(['logout', value]); return { error }; },
    getUser: async () => { calls.push(['session']); return { data: { user }, error }; },
  } };
  function load(name) {
    const source = ts.transpileModule(fs.readFileSync(`app/api/auth/${name}/route.ts`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
    const moduleExports = {};
    vm.runInNewContext(source, { exports: moduleExports, Response, require(module) {
      if (module.endsWith('/auth-client')) return { createAuthClient: async () => client };
      if (module.endsWith('/session')) return { sameOrigin: () => !foreignOrigin, privateHeaders: { 'Cache-Control': 'no-store' } };
      return require(module);
    } });
    return moduleExports.POST ?? moduleExports.GET;
  }
  return { login: load('login'), register: load('register'), logout: load('logout'), session: load('session'), calls };
}
const request = body => new Request('http://localhost/api/auth', { method: 'POST', headers: { origin: 'http://localhost', 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('register and login use Supabase Auth and logout uses local scope', async () => {
  const app = setup(), credentials = { email: 'ada@example.test', password: 'example-password' };
  assert.equal((await app.register(request(credentials))).status, 200);
  assert.equal((await app.login(request(credentials))).status, 204);
  assert.equal((await app.logout(request({}))).status, 204);
  assert.deepEqual(app.calls.map(call => call[0]), ['register', 'login', 'logout']);
  assert.equal(app.calls[0][1].email, credentials.email);
  assert.equal(app.calls[2][1].scope, 'local');
});

test('session endpoint accepts only a user verified by Supabase', async () => {
  assert.equal((await setup().session()).status, 401);
  const response = await setup({ user: { id: 'user-1', email: 'ada@example.test' } }).session();
  assert.equal(response.status, 200);
  assert.equal((await response.json()).email, 'ada@example.test');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal((await setup({ user: { id: 'user-1' }, error: {} }).session()).status, 401);
});

test('registration rejects short passwords before contacting Supabase', async () => {
  const app = setup();
  const response = await app.register(request({ email: 'ada@example.test', password: 'short' }));
  assert.equal(response.status, 400);
  assert.match(await response.text(), /co najmniej 8/);
  assert.equal(app.calls.length, 0);
});

test('known duplicate account errors have a clear message', async () => {
  const app = setup({ error: { code: 'user_already_exists' } });
  const response = await app.register(request({ email: 'ada@example.test', password: 'example-password' }));
  assert.equal(response.status, 409);
  assert.match(await response.text(), /już istnieje/);
});

test('invalid credentials and foreign origin are rejected without exposing provider errors', async () => {
  const app = setup({ error: { message: 'private provider detail' } });
  const response = await app.login(request({ email: 'ada@example.test', password: 'incorrect' }));
  assert.equal(response.status, 401); assert.doesNotMatch(await response.text(), /private provider detail/);
  const blocked = setup({ foreignOrigin: true });
  for (const endpoint of ['login', 'register', 'logout']) assert.equal((await blocked[endpoint](request({}))).status, 403);
  assert.equal(blocked.calls.length, 0);
});
