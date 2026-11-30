import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthlyReport } from '../engine/state'
import { formatHuf } from './formatters'

type Props = {
  history: MonthlyReport[]
}

export function NetWorthChart({ history }: Props) {
  const data = history.map((report, index) => ({
    index,
    label: `${report.date.year}.${String(report.date.month).padStart(2, '0')}`,
    netWorth: Math.round(report.netWorthHuf),
  }))

  if (data.length === 0) {
    return <p className="chart-empty">Még nincs adat — lépj egyet a hónapokban.</p>
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="label" minTickGap={30} />
        <YAxis tickFormatter={(v: number) => formatHuf(v)} width={90} />
        <Tooltip formatter={(value) => formatHuf(Number(value))} labelFormatter={(label) => label} />
        <Line type="monotone" dataKey="netWorth" stroke="#2563eb" dot={false} strokeWidth={2} />
      </LineChart>
    </ResponsiveContainer>
  )
}
