import test from 'node:test'
import assert from 'node:assert/strict'
import { deploy } from './render.mjs'

const env = {
  GITHUB_SHA: 'a'.repeat(40),
  RENDER_DEPLOY_HOOK: 'https://api.render.com/deploy/srv-test?key=fixture',
  RENDER_SERVICE_URL: 'https://example.onrender.com',
}
const options = { attempts: 2, pause: async () => {} }
const response = data => Response.json(data)

test('requests the exact SHA once, waits past a stale release and checks both assets and session', async () => {
  let triggers = 0
  let checks = 0
  const paths = []
  await deploy(env, { ...options, request: async (input, init) => {
    const url = new URL(input)
    if (init.method === 'POST') {
      triggers++
      assert.equal(url.searchParams.get('ref'), env.GITHUB_SHA)
      assert.equal(url.searchParams.get('key'), 'fixture')
      assert.equal(init.redirect, 'error')
      return response({})
    }
    paths.push(url.pathname)
    switch (url.pathname) {
      case '/api/health': return response({ status: 'UP', commit: ++checks === 1 ? 'old' : env.GITHUB_SHA })
      case '/': return new Response('<title>Expense Tracker</title><script src="/assets/app.js"></script><link href="/assets/app.css">')
      case '/assets/app.js': return new Response('', { headers: { 'content-type': 'text/javascript' } })
      case '/assets/app.css': return new Response('', { headers: { 'content-type': 'text/css' } })
      case '/api/auth/session': return response({ username: null, csrfToken: 'fixture' })
    }
  } })
  assert.equal(triggers, 1)
  assert.deepEqual(paths, ['/api/health', '/api/health', '/', '/assets/app.js', '/assets/app.css', '/api/auth/session'])
})

test('a healthy but stale release cannot pass', async () => {
  await assert.rejects(deploy(env, { ...options, request: async () => response({ status: 'UP', commit: 'old' }) }),
    /did not become healthy/)
})

test('invalid configuration never sends a request', async () => {
  let sent = false
  for (const change of [{ RENDER_DEPLOY_HOOK: 'https://example.com' }, { RENDER_SERVICE_URL: 'http://example.com' },
    { GITHUB_SHA: 'main' }]) {
    await assert.rejects(deploy({ ...env, ...change }, { ...options, request: async () => { sent = true } }))
  }
  assert.equal(sent, false)
})

test('hook rejection fails without leaking the response body', async () => {
  await assert.rejects(deploy(env, { ...options, request: async () => new Response('private', { status: 403 }) }),
    { message: 'Render rejected deployment (HTTP 403)' })
})
