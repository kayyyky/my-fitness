import Card from '../../components/ui/Card.jsx'
import { formatNumber } from '../../utils/validation.js'

const macros = [
  ['Proteínas', 'proteinG', 'proteinGoal'],
  ['Carboidratos', 'carbsG', 'carbsGoal'],
  ['Gorduras', 'fatG', 'fatGoal'],
]

export default function NutritionSummary({ title, totals, goals }) {
  const calorieGoal = goals?.calorieGoal
  const hasGoal = calorieGoal > 0
  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">{title}</h2>
      <p className="tabular-nums"><strong className="text-2xl">{formatNumber(totals.calories)}</strong> {hasGoal ? `/ ${formatNumber(calorieGoal)} kcal` : 'kcal'}</p>
      {hasGoal && <progress className="w-full accent-primary" aria-label="Progresso da meta calórica" value={Math.min(totals.calories, calorieGoal)} max={calorieGoal} />}
      {hasGoal && totals.calories > calorieGoal && <p className="text-sm text-warning">{formatNumber(totals.calories - calorieGoal)} kcal acima da meta</p>}
      <dl className="grid grid-cols-3 gap-2 text-sm">
        {macros.map(([label, totalKey, goalKey]) => (
          <div key={totalKey}>
            <dt className="text-muted">{label}</dt>
            <dd className="tabular-nums">{formatNumber(totals[totalKey])}{goals?.[goalKey] > 0 && ` / ${formatNumber(goals[goalKey])}`} g</dd>
            {totals.incomplete[totalKey] && <dd className="text-xs text-warning">Total parcial</dd>}
          </div>
        ))}
      </dl>
    </Card>
  )
}
