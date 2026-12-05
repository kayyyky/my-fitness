import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import EmptyState from '../../components/ui/EmptyState.jsx'
import Input from '../../components/ui/Input.jsx'
import { formatDate, localDate } from '../../utils/date.js'
import { sumNutrition } from '../../utils/nutrition.js'
import { formatNumber } from '../../utils/validation.js'
import NutritionSummary from '../nutrition/NutritionSummary.jsx'
import { startWorkoutSession } from '../workouts/workoutService.js'
import { readDashboard } from './dashboardService.js'

const empty = { totals: sumNutrition([]), planned: [], completed: [] }
const linkClass = 'inline-flex items-center font-semibold text-primary'

export default function DashboardPage() {
  const [date, setDate] = useState(() => localDate())
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const { totals, planned, completed, active, weight, goals } = useLiveQuery(() => readDashboard(date), [date], empty)

  async function start(routineId) {
    setStarting(true)
    setError('')
    try {
      const session = await startWorkoutSession(routineId)
      navigate(`/treinos/sessao/${session.id}`)
    } catch (failure) {
      if (failure.existingSession) navigate(`/treinos/sessao/${failure.existingSession.id}`)
      else setError(failure.message)
    } finally {
      setStarting(false)
    }
  }

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight">Início</h1>
      <Input label="Data do resumo" type="date" value={date} onChange={(event) => {
        if (event.target.value) setDate(event.target.value)
      }} />
      <NutritionSummary title="Alimentação" totals={totals} goals={goals} />
      {!goals?.calorieGoal && <Link className={linkClass} to="/ajustes">Definir metas</Link>}
      <Card className="space-y-2">
        <h2 className="font-semibold">Treino</h2>
        {active && <Link className={linkClass} to={`/treinos/sessao/${active.id}`}>Retomar {active.routineName}</Link>}
        {planned.map((routine) => (
          <div key={routine.id} className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p>{routine.name}</p>
              <p className="text-sm text-muted">{routine.exercises.length} exercícios</p>
            </div>
            {date === localDate() && !active && routine.exercises.length > 0 && !completed.some((session) => session.routineId === routine.id) && (
              <Button tone="secondary" disabled={starting} onClick={() => void start(routine.id)}>Iniciar</Button>
            )}
          </div>
        ))}
        {completed.map((session) => (
          <p key={session.id}><Link className={linkClass} to={`/treinos/sessao/${session.id}`}>{session.routineName} · concluído</Link></p>
        ))}
        {!active && planned.length === 0 && completed.length === 0 && <EmptyState>Nenhuma ficha planejada para esta data.</EmptyState>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Link className={linkClass} to="/treinos">Ver fichas e histórico</Link>
      </Card>
      <Card>
        <h2 className="font-semibold">Último peso</h2>
        <p className="mt-2 text-2xl tabular-nums">{weight ? `${formatNumber(weight.weightKg)} kg` : 'Sem registros'}</p>
        {weight && <p className="text-sm text-muted">{formatDate(weight.date)}</p>}
        <Link className={linkClass} to="/evolucao?registrar=1">Registrar peso</Link>
      </Card>
    </div>
  )
}
