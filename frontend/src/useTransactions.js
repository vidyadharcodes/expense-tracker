import { useCallback, useEffect, useRef, useState } from 'react'
import { today } from './finance'

async function send(session, refresh, path, method, data, signal) {
  const response = await fetch('/api/' + path, {
    method, signal,
    headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': session.csrfToken },
    body: JSON.stringify(data),
  })
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) refresh()
    const problem = await response.json().catch(() => null)
    throw new Error(problem?.detail || 'Request failed. Please try again.')
  }
  if (method !== 'DELETE') return response.json()
}

export function useTransactions(session, refresh) {
  const lastRequest = useRef(0)
  const request = useCallback((...args) => {
    lastRequest.current = Date.now()
    return send(session, refresh, ...args)
  }, [session, refresh])

  useEffect(() => {
    // Clear cached financial data on idle tabs, including tabs returning from sleep.
    const check = () => {
      if (Date.now() - lastRequest.current >= 30 * 60 * 1000) refresh()
    }
    const interval = setInterval(check, 10000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', check)
    }
  }, [refresh])
  const [overview, setOverview] = useState({ rows: null, budgets: [], rules: [] })
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const revision = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    let loadedDay
    async function load() {
      const version = revision.current
      const day = today()
      try {
        const result = await request('overview', 'POST', undefined, controller.signal)
        if (!controller.signal.aborted && version === revision.current) {
          setOverview(result)
          loadedDay = day
        }
      } catch (err) {
        if (!controller.signal.aborted && !loadedDay) setError(err.message)
      }
    }
    load()
    const timer = setInterval(() => {
      if (loadedDay && loadedDay !== today()) load()
    }, 60000)
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [attempt, request])

  function retry() {
    setError('')
    setAttempt(previous => previous + 1)
  }

  function update(change) {
    revision.current++
    setOverview(change)
  }

  async function save(id, { frequency, ...data }) {
    if (frequency) {
      const result = await request('recurring', 'POST', { frequency, transaction: data })
      update(result)
      return
    }
    const saved = await request(id ? 'transactions/' + id : 'transactions', id ? 'PUT' : 'POST', data)
    update(previous => ({ ...previous, rows: [saved, ...previous.rows.filter(row => row.id !== saved.id)]
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id) }))
  }

  async function remove(id, recurring = false) {
    const key = recurring ? 'rules' : 'rows'
    await request((recurring ? 'recurring/' : 'transactions/') + id, 'DELETE')
    update(previous => ({ ...previous, [key]: previous[key].filter(row => row.id !== id) }))
  }

  async function budget(period, amount) {
    const saved = await request('budgets/' + period, amount ? 'PUT' : 'DELETE', amount ? { amount } : undefined)
    update(previous => ({ ...previous, budgets: [
      ...previous.budgets.filter(item => item.period !== period), ...(saved ? [saved] : []),
    ] }))
  }

  return { ...overview, error, retry, save, remove, budget }
}
