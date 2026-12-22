import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { money, today } from './finance'

export default function TransactionDialog({ action, row, close, submit }) {
  const ref = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const stopping = action === 'Stop'
  const scheduling = action === 'Schedule'
  const deleting = action === 'Delete' || stopping
  const earliest = new Date(today() + 'T00:00:00Z')
  earliest.setUTCFullYear(earliest.getUTCFullYear() - 1)
  const [start, setStart] = useState(today())

  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    if (busy) return
    const data = Object.fromEntries(new FormData(event.currentTarget))
    if (!deleting) {
      data.category = data.category.trim()
      data.description = data.description.trim()
      if (!data.category) return setError('Enter a category.')
    }
    setBusy(true)
    setError('')
    try {
      await submit(data)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return <dialog ref={ref} aria-labelledby="title" onCancel={event => {
    event.preventDefault()
    if (!busy) close()
  }}>
    <form onSubmit={handleSubmit}>
      <div className="line">
        <h2 id="title">{stopping ? 'Stop schedule?' : action + ' transaction' + (deleting ? '?' : '')}</h2>
        <button type="button" disabled={busy} className="icon" aria-label="Close" onClick={close}><X /></button>
      </div>
      {stopping ? <p>Stop future entries for {row.category}? Existing transactions will stay in your history.</p> :
        deleting ? <p>Delete {row.category} ({money(Math.round(row.amount * 100))}) from {row.date}? This cannot be undone.</p> :
        <fieldset disabled={busy}>
          <label>Amount (₹)<input name="amount" type="number" min="0.01" max="9999999999.99"
            step="0.01" required defaultValue={row?.amount} placeholder="0.00" /></label>
          <label>Type<select name="type" defaultValue={row?.type || 'EXPENSE'}>
            <option value="EXPENSE">Expense</option><option value="INCOME">Income</option>
          </select></label>
          <label>Category<input name="category" maxLength={50} required defaultValue={row?.category} placeholder="e.g. Food" /></label>
          {scheduling && <label>Repeat<select name="frequency" defaultValue="MONTHLY">
            <option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option>
            <option value="MONTHLY">Monthly</option><option value="YEARLY">Yearly</option>
          </select></label>}
          <label>{scheduling ? 'Start date' : 'Date'}<input name="date" type="date" required
            min={scheduling ? earliest.toISOString().slice(0, 10) : '0001-01-01'} max="9999-12-31"
            defaultValue={row?.date || today()} onChange={event => setStart(event.target.value)} /></label>
          {scheduling && <div>Start up to one year ago. Due entries are recorded immediately.
            {start < today() && <label><input type="checkbox" required className="confirmPast" /> Include all past occurrences since this date</label>}
          </div>}
          <label>Description (optional)<input name="description" maxLength={255} defaultValue={row?.description} /></label>
        </fieldset>}
      {error && <p role="alert">{error}</p>}
      <footer>
        <button type="button" disabled={busy} onClick={close}>Cancel</button>
        <button className={deleting ? 'danger' : 'primary'} disabled={busy}>
          {busy ? 'Please wait…' : stopping ? 'Stop schedule' : scheduling ? 'Create schedule' : deleting ? 'Delete' : row ? 'Save changes' : 'Add transaction'}
        </button>
      </footer>
    </form>
  </dialog>
}
