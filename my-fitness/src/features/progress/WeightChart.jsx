import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDate } from '../../utils/date.js'
import { formatNumber } from '../../utils/validation.js'

export default function WeightChart({ history }) {
  return (
    <div className="h-56" role="img" aria-label="Gráfico de peso. Os valores também estão no histórico.">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={history} margin={{ right: 9, left: 0, top: 5 }}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis dataKey="date" tickFormatter={(value) => formatDate(value).slice(0, 5)} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} minTickGap={12} />
          <YAxis width={34} domain={['auto', 'auto']} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} />
          <Tooltip labelFormatter={formatDate} formatter={(value) => [`${formatNumber(value)} kg`, 'Peso']} contentStyle={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border)' }} />
          <Line dataKey="weightKg" stroke="var(--color-primary)" strokeWidth={2} type="linear" isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
