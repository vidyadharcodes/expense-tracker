import { setTimeout as sleep } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

function validateOrigin(origin) {
  const url = new URL(origin)
  if (url.protocol !== 'https:' || url.origin !== origin.replace(/\/$/, '')) {
    throw new Error('RENDER_SERVICE_URL must be the HTTPS origin of the tracker')
  }
  return url.origin
}

export async function checkRelease(origin, sha, request = fetch) {
  async function read(path) {
    const response = await request(origin + path, {
      redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(12000),
    })
    if (!response.ok) throw new Error('Endpoint unavailable')
    return response
  }
  const health = await (await read('/api/health')).json()
  if (health.status !== 'UP' || health.commit !== sha) return false
  const html = await (await read('/')).text()
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[\w.-]+\.(?:js|css))"/g)]
  if (!html.includes('<title>Expense Tracker</title>') ||
      !['.js', '.css'].every(ext => assets.some(([, path]) => path.endsWith(ext)))) return false
  for (const [, path] of assets) {
    const type = (await read(path)).headers.get('content-type') || ''
    if (!type.includes(path.endsWith('.js') ? 'javascript' : 'text/css')) return false
  }
  const session = await (await read('/api/auth/session')).json()
  return session.username === null && Boolean(session.csrfToken)
}

export async function deploy({ RENDER_DEPLOY_HOOK: hook, RENDER_SERVICE_URL: service, GITHUB_SHA: sha },
  { request = fetch, pause = sleep, attempts = 80 } = {}) {
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('Missing commit SHA')
  const origin = validateOrigin(service)
  // Never echo the hook, its response body, or URL-bearing network errors.
  let url
  try { url = new URL(hook) } catch { throw new Error('Invalid Render deploy hook') }
  if (url.origin !== 'https://api.render.com' || !url.pathname.startsWith('/deploy/srv-') ||
      !url.searchParams.get('key') || url.username || url.password) {
    throw new Error('Invalid Render deploy hook')
  }
  url.searchParams.set('ref', sha)
  const trigger = await request(url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
  }).catch(() => { throw new Error('Render request failed. Check Render before retrying.') })
  if (!trigger.ok) throw new Error('Render rejected deployment (HTTP ' + trigger.status + ')')
  console.log('Render accepted the deployment request for ' + sha)
  for (let attempt = 0; attempt < attempts; attempt++) {
    await pause(15000)
    try {
      if (await checkRelease(origin, sha, request)) {
        console.log('Verified release ' + sha + ' at ' + origin)
        return
      }
    } catch {
      // The service may be waking up or switching revisions.
    }
  }
  throw new Error('The requested commit did not become healthy. Check Render deploy logs.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await deploy(process.env)
}
