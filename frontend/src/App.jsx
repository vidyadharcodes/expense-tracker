import { useCallback, useEffect, useRef, useState } from 'react'
import { Wallet, LogOut, ArrowRight } from 'lucide-react'
import Tracker from './Tracker'

function AccessForm({ session, refresh, changed }) {
  const [register, setRegister] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const username = form.get('username').trim()
    const password = form.get('password')
    if (register && password !== form.get('confirm')) return setError('The passwords do not match.')
    setBusy(true)
    setError('')
    const headers = { 'X-CSRF-TOKEN': session.csrfToken }
    try {
      if (register) {
        const response = await fetch('/api/auth/register', {
          method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        })
        if (response.status === 403) return refresh()
        if (!response.ok) {
          const problem = await response.json().catch(() => null)
          throw new Error(problem?.detail || 'Could not create the account. Please try again.')
        }
        setRegister(false)
      }
      const response = await fetch('/api/auth/login', {
        method: 'POST', headers, body: new URLSearchParams({ username, password }),
      })
      if (response.status === 403) return refresh()
      if (!response.ok) throw new Error(response.status === 401
        ? 'Incorrect username or password.' : 'Could not sign in. Please try again.')
      changed()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return <main className="access">
    <section>
      <h1>{register ? 'Create your account' : 'Sign in'}</h1>
      <p>{register ? 'Start a personal expense tracker.' : 'View your transactions, budgets and schedules.'}</p>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <label>Username<input name="username" required autoComplete="username"
            minLength={3} maxLength={32} pattern="[A-Za-z0-9._\-]{3,32}" />
            {register && <span>3–32 letters, numbers, dots, underscores or hyphens</span>}
          </label>
          <label>Password<input name="password" type="password" required minLength={register ? 12 : 1}
            maxLength={128} autoComplete={register ? 'new-password' : 'current-password'} />
            {register && <span>Use at least 12 characters.</span>}
          </label>
          {register && <label>Confirm password<input name="confirm" type="password"
            autoComplete="new-password" required maxLength={128} /></label>}
          {error && <div role="alert">{error}</div>}
          <button className="primary">{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} <ArrowRight /></button>
        </fieldset>
      </form>
      <button disabled={busy} onClick={() => { setRegister(!register); setError('') }}>
        {register ? 'Already registered? Sign in' : 'Create an account'}
      </button>
    </section>
  </main>
}

export default function App() {
  const [session, setSession] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const channel = useRef(null)
  const refresh = useCallback(() => {
    setSession(null)
    setError('')
    setAttempt(previous => previous + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/auth/session', { signal: controller.signal, cache: 'no-store' })
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(data => { if (!controller.signal.aborted) setSession(data) })
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not connect to the tracker.')
      })
    return () => controller.abort()
  }, [attempt])

  useEffect(() => {
    channel.current = new BroadcastChannel('tracker-auth')
    channel.current.onmessage = refresh
    const restore = event => { if (event.persisted) refresh() }
    window.addEventListener('pageshow', restore)
    return () => {
      channel.current.close()
      window.removeEventListener('pageshow', restore)
    }
  }, [refresh])

  function changed() {
    channel.current.postMessage('changed')
    refresh()
  }

  async function logout() {
    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST', headers: { 'X-CSRF-TOKEN': session.csrfToken },
      })
      if (!response.ok && response.status !== 403) throw new Error()
      changed()
    } catch {
      setError('Sign out failed. Check your connection and try again.')
    }
  }

  return <>
    <header><div className="wrap brand"><span><Wallet /></span>Expense Tracker
      {session?.username && <div className="account">
        <strong>{session.username}</strong>
        <button onClick={logout}><LogOut />Sign out</button>
      </div>}
    </div></header>
    {error && <section className="wrap" role="alert">{error} <button onClick={refresh}>Retry</button></section>}
    {!session ? !error && <p className="wrap" role="status">Checking session…</p> :
      session.username ? <Tracker key={session.username} session={session} refresh={refresh} /> :
        <AccessForm session={session} refresh={refresh} changed={changed} />}
  </>
}
