import { Wallet, TrendingUp, TrendingDown } from 'lucide-react'
import { money, monthLabel } from './finance'

const colors = ['#0c9685', '#6974df', '#f6ae4a', '#ef775c', '#639bce', '#ad79ba']

function Spending({ categories, expenses }) {
  const slices = categories.slice(0, 5)
  if (categories.length > 5) slices.push({ name: 'Remaining categories',
    amount: expenses - slices.reduce((sum, item) => sum + item.amount, 0) })
  let start = 0
  const stops = slices.map(({ amount }, index) => {
    const from = start
    start += amount / expenses * 100
    return colors[index] + ' ' + from + '% ' + start + '%'
  })
  return <section>
    <h2>Spending by category</h2>
    <div className="breakdown">
      <div className="ring" style={{ background: expenses ? 'conic-gradient(' + stops.join(',') + ')' : undefined }}>
        <div><span>Expenses</span><strong>{money(expenses)}</strong></div>
      </div>
      <div className="legend">
        {!expenses && 'No expenses this period.'}
        {slices.map(({ name, amount }, index) =>
          <div className="line" key={index} title={money(amount)}>
            <i style={{ background: colors[index] }} />{name}
            <strong>{(amount / expenses * 100).toFixed(1)}%</strong>
          </div>)}
      </div>
    </div>
  </section>
}

function Comparison({ history }) {
  const peak = Math.max(...history.flatMap(item => [item.income, item.expenses]))
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(peak || 1)) - 1)
  const max = Math.max(1, Math.ceil(peak / (4 * unit))) * 4 * unit
  const scale = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 2 })
  return <section>
    <div className="line chartTitle"><h2>Income vs expenses</h2>
      <span><i />Income <i className="orange" />Expenses</span>
    </div>
    <div className={peak ? 'plot scaled' : 'plot'}>
      {peak > 0 && <div className="axis" aria-hidden="true">
        {[4, 3, 2, 1, 0].map(step => <span key={step}>₹{scale.format(step * max / 400)}</span>)}
      </div>}
      {history.map(({ month, income, expenses }) =>
        <div key={month} className="column" tabIndex={0} aria-label={monthLabel(month) + ' income ' + money(income) + ', expenses ' + money(expenses)}>
          <div className="bar" style={{ height: income / max * 100 + '%' }} />
          <div className="bar orange" style={{ height: expenses / max * 100 + '%' }} />
          <span>{monthLabel(month, true)}</span>
          <div className="tip">{monthLabel(month)}<br />Income {money(income)}<br />Expenses {money(expenses)}</div>
        </div>)}
      {!peak && <span className="nodata">No transactions in these six months</span>}
    </div>
  </section>
}

export default function Dashboard({ totals, history }) {
  return <>
    <div className="cards">
      <section className="balance"><span className="badge"><Wallet /></span>
        <div>Net balance<strong>{money(totals.balance)}</strong></div></section>
      <section><span className="badge INCOME"><TrendingUp /></span>
        <div>Total income<strong>{money(totals.income)}</strong></div></section>
      <section><span className="badge EXPENSE"><TrendingDown /></span>
        <div>Total expenses<strong>{money(totals.expenses)}</strong></div></section>
    </div>
    <div className="charts"><Comparison history={history} /><Spending {...totals} /></div>
  </>
}
