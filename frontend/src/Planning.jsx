import { useState } from 'react'
import { Repeat2, Target } from 'lucide-react'
import { money, monthLabel } from './finance'

function Budget({ period, limit, spent, save }) {
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function change(amount) {
    setBusy(true)
    setError('')
    try {
      await save(period, amount)
      setEditing(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const ratio = spent / limit
  const status = ratio >= 1 ? 'over' : ratio >= 0.8 ? 'near' : ''
  return <section className={'budget ' + status}>
    <div className="line"><Target /><h2>Monthly budget</h2>
      {period && !editing && <button onClick={() => setEditing(true)}>{limit ? 'Edit' : 'Set budget'}</button>}
    </div>
    {!period ? <p>Select a month to manage its spending limit.</p> :
      editing ? <form onSubmit={event => {
        event.preventDefault()
        change(event.currentTarget.elements.amount.value)
      }}>
        <label>{monthLabel(period)} limit (₹)
          <input type="number" name="amount" required min="0.01" max="9999999999.99" step="0.01"
            defaultValue={limit ? limit / 100 : ''} />
        </label>
        <div className="line">
          {limit > 0 && <button type="button" disabled={busy} onClick={() => change(null)}>Remove</button>}
          <button type="button" disabled={busy} onClick={() => { setEditing(false); setError('') }}>Cancel</button>
          <button className="primary" disabled={busy}>Save</button>
        </div>
      </form> : limit ? <>
        <p>{money(spent)} spent of {money(limit)}</p>
        <progress aria-label="Monthly expenses" max={limit} value={Math.min(spent, limit)} />
        <div className="line" role="status">
          <strong>{Math.floor(ratio * 100)}% used</strong>
          {spent === limit ? 'Limit reached' : spent > limit ? money(spent - limit) + ' over budget'
            : (status ? 'Near limit · ' : '') + money(limit - spent) + ' left'}
        </div>
      </> : <p>Set a limit for {monthLabel(period)} to track remaining spending.</p>}
    {error && <p role="alert">{error}</p>}
  </section>
}

export default function Planning({ period, spent, budgets, rules, budget, open }) {
  const amount = budgets.find(item => item.period === period)?.amount
  return <div className="planning">
    <Budget key={period} period={period} limit={Math.round((amount || 0) * 100)} spent={spent} save={budget} />
    <section>
      <div className="line"><Repeat2 /><h2>Recurring <small>{rules.length}</small></h2>
        <button onClick={() => open({ action: 'Schedule' })}>Add schedule</button>
      </div>
      {!rules.length && <p>Schedule income or expenses to repeat automatically.</p>}
      {rules.map(rule => <div className="line schedule" key={rule.id}>
        <div><strong>{rule.category}</strong>
          <div>{rule.frequency.toLowerCase()} · Next {rule.nextDate}</div>
          {rule.description && <div>{rule.description}</div>}
        </div>
        <strong className={rule.type}>{rule.type === 'INCOME' ? '+' : '−'}{money(Math.round(rule.amount * 100))}</strong>
        <button onClick={() => open({ action: 'Stop', row: rule })}>Stop</button>
      </div>)}
    </section>
  </div>
}
