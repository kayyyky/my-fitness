import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import { db } from '../../db/database.js';
import RestTimer from './RestTimer.jsx';
import {
  cancelWorkoutSession,
  deleteWorkoutSet,
  finishWorkoutSession,
  formatLocalDatePtBr,
  parseDecimalInput,
  saveWorkoutSet,
} from './workoutService.js';

function SetRow({
  sessionId,
  exercise,
  setNumber,
  savedSet,
  disabled,
  onError,
  onSaved,
  onRemoveExtra,
  canRemoveUnsaved,
}) {
  const defaultWeight =
    savedSet !== undefined
      ? String(savedSet.weightKg)
      : exercise.referenceWeightKg !== null && exercise.referenceWeightKg !== undefined
        ? String(exercise.referenceWeightKg)
        : '0';

  const [weightInput, setWeightInput] = useState(defaultWeight);
  const [repsInput, setRepsInput] = useState(
    savedSet?.reps !== undefined && savedSet?.reps !== null ? String(savedSet.reps) : '',
  );
  const [saving, setSaving] = useState(false);

  const isDirty =
    !savedSet ||
    String(savedSet.weightKg) !== String(parseDecimalInput(weightInput) ?? '') ||
    String(savedSet.reps ?? '') !== String(repsInput.trim());

  async function handleSaveSet() {
    onError('');
    setSaving(true);
    try {
      await saveWorkoutSet({
        id: savedSet?.id,
        sessionId,
        sessionExerciseId: exercise.sessionExerciseId,
        exerciseId: exercise.exerciseId,
        setNumber,
        weightKg: parseDecimalInput(weightInput),
        reps: repsInput.trim() === '' ? null : Number(repsInput),
        completed: true,
      });
      onSaved?.();
    } catch (err) {
      onError(err?.message || 'Não foi possível salvar a série.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSet() {
    onError('');
    if (savedSet?.id) {
      try {
        await deleteWorkoutSet(savedSet.id);
      } catch (err) {
        onError(err?.message || 'Não foi possível remover a série.');
      }
    } else if (canRemoveUnsaved) {
      onRemoveExtra?.();
    }
  }

  return (
    <div className="grid grid-cols-[2.25rem_1fr_1fr_auto_auto] items-center gap-2">
      <span className="text-center text-sm font-semibold text-muted tabular-nums">
        {setNumber}
      </span>

      <input
        aria-label={`Carga da série ${setNumber} em kg`}
        inputMode="decimal"
        placeholder="0"
        disabled={disabled || saving}
        value={weightInput}
        onChange={(e) => setWeightInput(e.target.value)}
        className="min-w-0 w-full rounded-control border border-border bg-surface-elevated px-2.5 text-base text-text tabular-nums focus-visible:outline-2 focus-visible:outline-primary"
      />

      <input
        aria-label={`Repetições da série ${setNumber}`}
        inputMode="numeric"
        placeholder={String(exercise.targetReps || '10')}
        disabled={disabled || saving}
        value={repsInput}
        onChange={(e) => setRepsInput(e.target.value)}
        className="min-w-0 w-full rounded-control border border-border bg-surface-elevated px-2.5 text-base text-text tabular-nums focus-visible:outline-2 focus-visible:outline-primary"
      />

      <Button
        tone={savedSet && !isDirty ? 'secondary' : 'primary'}
        disabled={disabled || saving}
        onClick={handleSaveSet}
        className={`px-3 text-sm ${
          savedSet && !isDirty ? 'border-success/60 text-success' : ''
        }`}
        aria-label={
          savedSet && !isDirty
            ? `Série ${setNumber} salva`
            : `Salvar série ${setNumber}`
        }
      >
        <Check className="h-4 w-4" aria-hidden="true" />
      </Button>

      {(savedSet || canRemoveUnsaved) && !disabled ? (
        <Button
          tone="danger"
          className="px-2.5"
          onClick={handleDeleteSet}
          aria-label={`Remover série ${setNumber}`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      ) : (
        <span className="w-10" aria-hidden="true" />
      )}
    </div>
  );
}

export default function SessionPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const session = useLiveQuery(() => (id ? db.workoutSessions.get(id) : null), [id]);
  const sets = useLiveQuery(
    () => (id ? db.workoutSets.where('sessionId').equals(id).toArray() : []),
    [id],
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [extraRowsByExercise, setExtraRowsByExercise] = useState({});
  const [errorMessage, setErrorMessage] = useState('');
  const [statusFeedback, setStatusFeedback] = useState('');
  const [confirmAction, setConfirmAction] = useState(null); // 'finish' | 'cancel' | null
  const [submitting, setSubmitting] = useState(false);

  if (session === undefined) {
    return (
      <div className="grid gap-4">
        <Link
          to="/treinos"
          className="inline-flex items-center gap-2 text-sm font-medium text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para Treinos
        </Link>
        <Card>
          <p className="text-sm text-muted">Carregando sessão...</p>
        </Card>
      </div>
    );
  }

  if (session === null) {
    return (
      <div className="grid gap-4">
        <Link
          to="/treinos"
          className="inline-flex items-center gap-2 text-sm font-medium text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para Treinos
        </Link>
        <Card>
          <p className="text-sm text-muted">Sessão não encontrada.</p>
        </Card>
      </div>
    );
  }

  const exercises = session.exercises || [];
  const safeIndex = Math.min(currentIndex, Math.max(0, exercises.length - 1));
  const currentExercise = exercises[safeIndex];
  const isActive = session.status === 'active';
  const isCancelled = session.status === 'cancelled';

  const exerciseSets = (sets || [])
    .filter((s) => currentExercise && s.sessionExerciseId === currentExercise.sessionExerciseId)
    .sort((a, b) => a.setNumber - b.setNumber);

  const savedSetByNumber = new Map();
  let maxSavedSetNumber = 0;
  for (const s of exerciseSets) {
    savedSetByNumber.set(s.setNumber, s);
    if (s.setNumber > maxSavedSetNumber) maxSavedSetNumber = s.setNumber;
  }

  const baseCount = currentExercise
    ? Math.max(currentExercise.targetSets || 1, maxSavedSetNumber, 1)
    : 0;
  const extraCount = currentExercise
    ? extraRowsByExercise[currentExercise.sessionExerciseId] || 0
    : 0;
  const totalRows = baseCount + extraCount;

  function handleAddSetRow() {
    if (!currentExercise) return;
    setExtraRowsByExercise((prev) => ({
      ...prev,
      [currentExercise.sessionExerciseId]:
        (prev[currentExercise.sessionExerciseId] || 0) + 1,
    }));
  }

  function handleRemoveExtraRow() {
    if (!currentExercise) return;
    setExtraRowsByExercise((prev) => ({
      ...prev,
      [currentExercise.sessionExerciseId]: Math.max(
        0,
        (prev[currentExercise.sessionExerciseId] || 0) - 1,
      ),
    }));
  }

  async function handleFinishSession() {
    setErrorMessage('');
    setSubmitting(true);
    try {
      await finishWorkoutSession(session.id);
      navigate('/treinos');
    } catch (err) {
      setErrorMessage(err?.message || 'Não foi possível finalizar a sessão.');
      setSubmitting(false);
    }
  }

  async function handleCancelSession() {
    setErrorMessage('');
    setSubmitting(true);
    try {
      await cancelWorkoutSession(session.id);
      navigate('/treinos');
    } catch (err) {
      setErrorMessage(err?.message || 'Não foi possível cancelar a sessão.');
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            to="/treinos"
            aria-label="Voltar para Treinos"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-border bg-surface text-text"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight">
              {session.routineName}
            </h1>
            <p className="text-xs text-muted tabular-nums">
              {formatLocalDatePtBr(session.date)}
            </p>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
            isActive
              ? 'bg-warning/15 text-warning'
              : session.status === 'completed'
                ? 'bg-success/15 text-success'
                : 'bg-danger/15 text-danger'
          }`}
        >
          {isActive
            ? '● Em andamento'
            : session.status === 'completed'
              ? '✓ Concluído'
              : 'Cancelado'}
        </span>
      </header>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-control border border-danger/60 bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {errorMessage}
        </div>
      )}

      {statusFeedback && (
        <div
          role="status"
          className="rounded-control border border-success/50 bg-success/10 px-3 py-2 text-xs text-success"
        >
          {statusFeedback}
        </div>
      )}

      {exercises.length === 0 ? (
        <Card>
          <p className="text-sm text-muted">
            Esta sessão não possui exercícios no snapshot da ficha.
          </p>
        </Card>
      ) : (
        <>
          <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Exercícios da sessão">
            {exercises.map((ex, idx) => {
              const exCompletedCount = (sets || []).filter(
                (s) => s.sessionExerciseId === ex.sessionExerciseId && s.completed,
              ).length;
              const selected = idx === safeIndex;
              return (
                <button
                  key={ex.sessionExerciseId}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setCurrentIndex(idx);
                    setStatusFeedback('');
                  }}
                  className={`shrink-0 rounded-control border px-3 text-xs font-semibold tabular-nums ${
                    selected
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-border bg-surface text-muted'
                  }`}
                >
                  {idx + 1}. {ex.name} ({exCompletedCount}/{ex.targetSets})
                </button>
              );
            })}
          </div>

          {currentExercise && (
            <Card className="grid gap-4">
              <div className="grid gap-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted tabular-nums">
                  Exercício {safeIndex + 1} de {exercises.length}
                </p>
                <h2 className="text-xl font-semibold text-text">{currentExercise.name}</h2>
                <p className="text-sm text-muted">
                  Meta: {currentExercise.targetSets} séries · {currentExercise.targetReps} reps
                  {currentExercise.referenceWeightKg !== null &&
                  currentExercise.referenceWeightKg !== undefined
                    ? ` · Ref: ${currentExercise.referenceWeightKg} kg`
                    : ''}
                </p>
                <p className="text-xs text-muted">
                  Use 0 kg para exercícios com peso corporal.
                </p>
              </div>

              <div className="grid gap-2">
                <div className="grid grid-cols-[2.25rem_1fr_1fr_auto_auto] gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                  <span className="text-center">Série</span>
                  <span>kg</span>
                  <span>reps</span>
                  <span className="px-2 text-center">Feita</span>
                  <span className="w-10" aria-hidden="true" />
                </div>

                {Array.from({ length: totalRows }, (_, i) => {
                  const setNumber = i + 1;
                  const savedSet = savedSetByNumber.get(setNumber);
                  return (
                    <SetRow
                      key={`${currentExercise.sessionExerciseId}-${setNumber}-${savedSet?.id || 'new'}-${savedSet?.weightKg ?? ''}-${savedSet?.reps ?? ''}`}
                      sessionId={session.id}
                      exercise={currentExercise}
                      setNumber={setNumber}
                      savedSet={savedSet}
                      disabled={isCancelled}
                      canRemoveUnsaved={!savedSet && setNumber > baseCount}
                      onRemoveExtra={handleRemoveExtraRow}
                      onError={setErrorMessage}
                      onSaved={() => setStatusFeedback(`Série ${setNumber} salva no dispositivo ✓`)}
                    />
                  );
                })}
              </div>

              {!isCancelled && (
                <Button tone="secondary" onClick={handleAddSetRow}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Adicionar série
                </Button>
              )}
            </Card>
          )}

          {exercises.length > 1 && (
            <div className="grid grid-cols-2 gap-2">
              <Button
                tone="secondary"
                disabled={safeIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Anterior
              </Button>
              <Button
                tone="secondary"
                disabled={safeIndex >= exercises.length - 1}
                onClick={() => setCurrentIndex((i) => Math.min(exercises.length - 1, i + 1))}
              >
                Próximo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          )}
        </>
      )}

      {isActive && (
        <>
          <RestTimer
            sessionId={session.id}
            defaultSeconds={currentExercise?.restSeconds ?? 90}
          />

          <Card className="grid gap-3">
            {confirmAction === 'finish' ? (
              <div className="grid gap-2">
                <p className="text-sm font-medium text-text">
                  Confirmar finalização do treino? O registro ficará salvo no histórico.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    tone="primary"
                    disabled={submitting}
                    onClick={handleFinishSession}
                  >
                    Confirmar
                  </Button>
                  <Button
                    tone="secondary"
                    disabled={submitting}
                    onClick={() => setConfirmAction(null)}
                  >
                    Voltar
                  </Button>
                </div>
              </div>
            ) : confirmAction === 'cancel' ? (
              <div className="grid gap-2">
                <p className="text-sm font-medium text-danger">
                  Confirmar cancelamento da sessão? Ela será marcada como cancelada.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    tone="danger"
                    disabled={submitting}
                    onClick={handleCancelSession}
                  >
                    Cancelar sessão
                  </Button>
                  <Button
                    tone="secondary"
                    disabled={submitting}
                    onClick={() => setConfirmAction(null)}
                  >
                    Voltar
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <Button tone="primary" onClick={() => setConfirmAction('finish')}>
                  Finalizar treino
                </Button>
                <Button tone="danger" onClick={() => setConfirmAction('cancel')}>
                  Cancelar sessão
                </Button>
              </>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
