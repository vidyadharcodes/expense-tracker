// Run only against an isolated test database. This creates two test accounts.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const port = Number(process.env.APP_PORT || 8080)
const origin = 'http://127.0.0.1:' + port

async function client() {
  let cookie = ''
  let csrf = ''
  async function request(path, status, method = 'GET', body) {
    const headers = { Cookie: cookie }
    if (method !== 'GET') headers['X-CSRF-TOKEN'] = csrf
    if (body && !(body instanceof URLSearchParams)) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(body)
    }
    const response = await fetch(origin + path, {
      method, headers, body, redirect: 'manual', signal: AbortSignal.timeout(15000),
    })
    assert.equal(response.status, status, method + ' ' + path + ' returned ' + response.status)
    for (const value of response.headers.getSetCookie()) {
      if (value.startsWith('TRACKER_SESSION=')) cookie = value.split(';')[0]
    }
    if (response.headers.get('content-type')?.includes('json')) return response.json()
    return response.text()
  }
  const session = await request('/api/auth/session', 200)
  csrf = session.csrfToken
  assert.ok(csrf)
  assert.equal(session.username, null)
  await request('/api/transactions', 401)
  const credentials = { username: 'test_' + randomUUID().slice(0, 16), password: randomUUID() }
  await request('/api/auth/register', 201, 'POST', credentials)
  await request('/api/auth/login', 204, 'POST', new URLSearchParams(credentials))
  const signedIn = await request('/api/auth/session', 200)
  assert.equal(signedIn.username, credentials.username)
  csrf = signedIn.csrfToken
  return request
}

assert.equal((await (await fetch(origin + '/api/health')).json()).status, 'UP')
const index = await (await fetch(origin + '/')).text()
assert.match(index, /<title>Expense Tracker<\/title>/)
const assets = [...index.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)]
assert.ok(assets.length >= 2)
for (const [, path] of assets) {
  const response = await fetch(origin + path)
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /javascript|css/)
}
const first = await client()
const second = await client()
const entry = { date: '2026-01-02', type: 'EXPENSE', category: 'Smoke test', amount: 42.25 }
const saved = await first('/api/transactions', 201, 'POST', entry)
await first('/api/budgets/2026-01', 200, 'PUT', { amount: 100 })
await first('/api/recurring', 201, 'POST', {
  transaction: { ...entry, date: '2099-01-01' }, frequency: 'MONTHLY',
})
const overview = await first('/api/overview', 200, 'POST')
assert.equal(overview.rows[0].amount, entry.amount)
assert.equal(overview.budgets[0].amount, 100)
assert.equal(overview.rules.length, 1)
assert.deepEqual(await second('/api/overview', 200, 'POST'), { rows: [], rules: [], budgets: [] })
await second('/api/transactions/' + saved.id, 404, 'DELETE')
await first('/api/auth/logout', 204, 'POST')
await first('/api/transactions', 401)
await second('/api/auth/logout', 204, 'POST')
console.log('Passed: static assets, database readiness, sessions, transactions, budgets, schedules and isolation.')
