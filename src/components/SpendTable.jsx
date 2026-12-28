import { formatCurrency, formatTokens } from '../lib/controlTower.js'

export function SpendTable({ rows, timeRange }) {
  const totalTokens = rows.reduce((sum, row) => sum + row.tokens, 0)
  const totalCost = rows.reduce((sum, row) => sum + row.cost, 0)

  return (
    <section className="ct-panel ct-spend-panel" aria-labelledby="spend-heading">
      <div className="ct-panel-head">
        <h2 id="spend-heading">Spend by agent</h2>
        <span className="ct-panel-meta">{timeRange.replace('Last ', '')}</span>
      </div>

      <table className="ct-spend-table">
        <thead>
          <tr>
            <th scope="col">Agent</th>
            <th scope="col" className="num">Tokens</th>
            <th scope="col" className="num">Cost</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.agent}>
              <td>{row.agent}</td>
              <td className="num">{formatTokens(row.tokens)}</td>
              <td className="num">{formatCurrency(row.cost)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td className="num">{formatTokens(totalTokens)}</td>
            <td className="num">{formatCurrency(totalCost)}</td>
          </tr>
        </tfoot>
      </table>
    </section>
  )
}
