import { useLiveQuery } from 'dexie-react-hooks';
import {
  Archive,
  ArchiveRestore,
  Check,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Edit3,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Input from '../../components/ui/Input.jsx';
import { db } from '../../db/database.js';
import {
  createExercise,
  deleteExercise,
  deleteWorkoutSession,
  formatLocalDatePtBr,
  formatTimePtBr,
  formatWeekdays,
  setExerciseArchived,
  setRoutineArchived,
  startWorkoutSession,
  updateExercise,
} from './workoutService.js';

export default function WorkoutsPage() {
  const navigate = useNavigate();

  const activeSession = useLiveQuery(
    () => db.workoutSessions.where('status').equals('active').first(),
    [],
  );
  const routines = useLiveQuery(() => db.routines.toArray(), []);
  const exercises = useLiveQuery(() => db.exercises.toArray(), []);
  const historySessions = useLiveQuery(
    async () => {
      const list = await db.workoutSessions
        .where('status')
        .anyOf(['completed', 'cancelled'])
        .toArray();
      list.sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
      return list;
    },
    [],
  );
  const allSets = useLiveQuery(() => db.workoutSets.toArray(), []);

  const [errorMessage, setErrorMessage] = useState('');
  const [startingRoutineId, setStartingRoutineId] = useState(null);
  const [showArchivedRoutines, setShowArchivedRoutines] = useState(false);

  // Exercises catalog state (F2-01)
  const [showExercisesCatalog, setShowExercisesCatalog] = useState(false);
  const [showArchivedExercises, setShowArchivedExercises] = useState(false);
  const [newExName, setNewExName] = useState('');
  const [newExMuscle, setNewExMuscle] = useState('');
  const [newExEquipment, setNewExEquipment] = useState('');
  const [editingExerciseId, setEditingExerciseId] = useState(null);
  const [editExName, setEditExName] = useState('');
  const [editExMuscle, setEditExMuscle] = useState('');
  const [editExEquipment, setEditExEquipment] = useState('');
  const [confirmDeleteExerciseId, setConfirmDeleteExerciseId] = useState(null);

  // History details & delete confirmation state (F2-07 & F2-08)
  const [expandedSessionId, setExpandedSessionId] = useState(null);
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState(null);

  const visibleRoutines = (routines || []).filter((r) =>
    showArchivedRoutines ? true : !r.archived,
  );
  const archivedRoutinesCount = (routines || []).filter((r) => r.archived).length;

  const visibleExercises = (exercises || [])
    .filter((ex) => (showArchivedExercises ? true : !ex.archived))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const archivedExercisesCount = (exercises || []).filter((ex) => ex.archived).length;

  const setsBySession = new Map();
  for (const s of allSets || []) {
    const list = setsBySession.get(s.sessionId) || [];
    list.push(s);
    setsBySession.set(s.sessionId, list);
  }

  async function handleStartRoutine(routineId) {
    setErrorMessage('');
    setStartingRoutineId(routineId);
    try {
      const session = await startWorkoutSession(routineId);
      navigate(`/treinos/sessao/${session.id}`);
    } catch (err) {
      setErrorMessage(err?.message || 'Não foi possível iniciar a sessão.');
    } finally {
      setStartingRoutineId(null);
    }
  }

  async function handleToggleArchiveRoutine(routine) {
    setErrorMessage('');
    try {
      await setRoutineArchived(routine.id, !routine.archived);
    } catch (err) {
      setErrorMessage(err?.message || 'Não foi possível atualizar a ficha.');
    }
  }

  async function handleCreateExercise(event) {
    event.preventDefault();
    setErrorMessage('');
    try {
      await createExercise({
        name: newExName,
        muscleGroup: newExMuscle,
        equipment: newExEquipment,
      });
      setNewExName('');
      setNewExMuscle('');
      setNewExEquipment('');
    } catch (err) {
      setErrorMessage(err?.message || 'Não foi possível cadastrar o exercício.');
    }
  }

  function startEditExercise(ex) {
    setEditingExerciseId(ex.id);
    setEditExName(ex.name);
    setEditExMuscle(ex.muscleGroup || '');
    setEditExEquipment(ex.equipment || '');
    setConfirmDeleteExerciseId(null);
  }

  async function handleSaveExercise(event) {
    event.preventDefault();
    setErrorMessage('');
    try {
      await updateExercise(editingExerciseId, {
        name: editExName,
        muscleGroup: editExMuscle,
        equipment: editExEquipment,
      });
      setEditingExerciseId(null);
    } catch (err) {
      setErrorMessage(err?.message || 'Não foi possível salvar o exercício.');
    }
  }

  async function handleToggleArchiveExercise(ex) {
    setErrorMessage('');
    try {
      await setExerciseArchived(ex.id, !ex.archived);
    } catch (err) {
      setErrorMessage(err?.message || 'Não foi possível arquivar o exercício.');
    }
  }

  async function handleDeleteExercise(id) {
    setErrorMessage('');
    try {
      await deleteExercise(id);
      setConfirmDeleteExerciseId(null);
    } catch (err) {
      setErrorMessage(err?.message || 'Não foi possível excluir o exercício.');
      setConfirmDeleteExerciseId(null);
    }
  }

  async function handleDeleteSession(sessionId) {
    setErrorMessage('');
    try {
      await deleteWorkoutSession(sessionId);
      setConfirmDeleteSessionId(null);
      if (expandedSessionId === sessionId) {
        setExpandedSessionId(null);
      }
    } catch (err) {
      setErrorMessage(err?.message || 'Não foi possível excluir a sessão.');
    }
  }

  return (
    <div className="grid gap-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Treinos</h1>
        <Link
          to="/treinos/fichas/novo"
          className="inline-flex items-center justify-center gap-1.5 rounded-control bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Ficha
        </Link>
      </header>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-control border border-danger/60 bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {errorMessage}
        </div>
      )}

      {activeSession && (
        <Card className="grid gap-3 border-warning/50">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold uppercase tracking-wider text-warning">
              <span aria-hidden="true">●</span> Treino em andamento
            </span>
            <span className="text-xs text-muted tabular-nums">
              {formatLocalDatePtBr(activeSession.date)}
            </span>
          </div>
          <div>
            <p className="text-base font-semibold text-text">{activeSession.routineName}</p>
            <p className="text-sm text-muted">
              Iniciado às {formatTimePtBr(activeSession.startedAt)} ·{' '}
              {(activeSession.exercises || []).length} exercícios
            </p>
          </div>
          <Link
            to={`/treinos/sessao/${activeSession.id}`}
            className="inline-flex items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 font-semibold text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            Retomar sessão
          </Link>
        </Card>
      )}

      <section className="grid gap-3" aria-labelledby="routines-heading">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="routines-heading"
            className="text-[13px] font-semibold uppercase tracking-wider text-muted"
          >
            Minhas fichas
          </h2>
          {archivedRoutinesCount > 0 && (
            <button
              type="button"
              onClick={() => setShowArchivedRoutines((prev) => !prev)}
              className="text-xs font-medium text-primary hover:text-primary-hover px-2"
            >
              {showArchivedRoutines
                ? 'Ocultar arquivadas'
                : `Ver arquivadas (${archivedRoutinesCount})`}
            </button>
          )}
        </div>

        {routines === undefined ? (
          <Card>
            <p className="text-sm text-muted">Carregando fichas...</p>
          </Card>
        ) : visibleRoutines.length === 0 ? (
          <Card className="grid gap-3">
            <p className="text-sm text-muted">
              Nenhuma ficha cadastrada ainda. Crie sua primeira ficha para iniciar um treino.
            </p>
            <Link
              to="/treinos/fichas/novo"
              className="inline-flex items-center justify-center gap-2 rounded-control bg-primary px-4 py-2 font-semibold text-on-primary hover:bg-primary-hover"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Criar primeira ficha
            </Link>
          </Card>
        ) : (
          <div className="grid gap-3">
            {visibleRoutines.map((routine) => (
              <Card key={routine.id} className="grid gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-text">{routine.name}</h3>
                      {routine.archived && (
                        <span className="rounded-full bg-surface-elevated px-2 py-0.5 text-xs text-muted">
                          Arquivada
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted">
                      {formatWeekdays(routine.weekdays)} · {(routine.exercises || []).length}{' '}
                      {(routine.exercises || []).length === 1 ? 'exercício' : 'exercícios'}
                    </p>
                  </div>
                  <Button
                    tone="secondary"
                    className="px-2.5 text-xs"
                    onClick={() => handleToggleArchiveRoutine(routine)}
                    aria-label={routine.archived ? `Restaurar ${routine.name}` : `Arquivar ${routine.name}`}
                  >
                    {routine.archived ? (
                      <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Archive className="h-4 w-4" aria-hidden="true" />
                    )}
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    tone="primary"
                    disabled={
                      Boolean(activeSession) ||
                      routine.archived ||
                      (routine.exercises || []).length === 0 ||
                      startingRoutineId === routine.id
                    }
                    onClick={() => handleStartRoutine(routine.id)}
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Iniciar
                  </Button>
                  <Link
                    to={`/treinos/fichas/${routine.id}`}
                    className="inline-flex items-center justify-center gap-2 rounded-control border border-border bg-surface-elevated px-4 py-2 font-semibold text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <Edit3 className="h-4 w-4" aria-hidden="true" />
                    Editar
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-3" aria-labelledby="exercises-heading">
        <Card className="grid gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Dumbbell className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2
                id="exercises-heading"
                className="text-[13px] font-semibold uppercase tracking-wider text-muted"
              >
                Catálogo de exercícios ({(exercises || []).filter((e) => !e.archived).length})
              </h2>
            </div>
            <Button
              tone="secondary"
              className="px-3 text-xs"
              onClick={() => setShowExercisesCatalog((prev) => !prev)}
            >
              {showExercisesCatalog ? 'Fechar' : 'Gerenciar'}
              {showExercisesCatalog ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </div>

          {showExercisesCatalog && (
            <div className="grid gap-4 border-t border-border pt-3">
              <form onSubmit={handleCreateExercise} className="grid gap-2">
                <Input
                  label="Novo exercício"
                  placeholder="Ex.: Supino reto (carga por lado)"
                  value={newExName}
                  onChange={(e) => setNewExName(e.target.value)}
                  required
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Grupo muscular"
                    placeholder="Ex.: Peito"
                    value={newExMuscle}
                    onChange={(e) => setNewExMuscle(e.target.value)}
                  />
                  <Input
                    label="Equipamento"
                    placeholder="Ex.: Barra"
                    value={newExEquipment}
                    onChange={(e) => setNewExEquipment(e.target.value)}
                  />
                </div>
                <Button type="submit" tone="primary">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Adicionar exercício
                </Button>
              </form>

              {archivedExercisesCount > 0 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowArchivedExercises((prev) => !prev)}
                    className="text-xs font-medium text-primary hover:text-primary-hover px-2"
                  >
                    {showArchivedExercises
                      ? 'Ocultar arquivados'
                      : `Ver arquivados (${archivedExercisesCount})`}
                  </button>
                </div>
              )}

              {visibleExercises.length === 0 ? (
                <p className="text-sm text-muted">Nenhum exercício cadastrado.</p>
              ) : (
                <ul className="grid gap-2">
                  {visibleExercises.map((ex) => (
                    <li
                      key={ex.id}
                      className="rounded-control border border-border bg-surface-elevated p-3 grid gap-2"
                    >
                      {editingExerciseId === ex.id ? (
                        <form onSubmit={handleSaveExercise} className="grid gap-2">
                          <Input
                            label="Nome"
                            value={editExName}
                            onChange={(e) => setEditExName(e.target.value)}
                            required
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              label="Grupo"
                              value={editExMuscle}
                              onChange={(e) => setEditExMuscle(e.target.value)}
                            />
                            <Input
                              label="Equipamento"
                              value={editExEquipment}
                              onChange={(e) => setEditExEquipment(e.target.value)}
                            />
                          </div>
                          <div className="flex gap-2">
                            <Button type="submit" tone="primary" className="flex-1 text-sm">
                              Salvar
                            </Button>
                            <Button
                              tone="secondary"
                              className="text-sm"
                              onClick={() => setEditingExerciseId(null)}
                            >
                              Cancelar
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-medium text-text">
                                {ex.name}{' '}
                                {ex.archived && (
                                  <span className="text-xs text-muted">(Arquivado)</span>
                                )}
                              </p>
                              {(ex.muscleGroup || ex.equipment) && (
                                <p className="text-xs text-muted">
                                  {[ex.muscleGroup, ex.equipment].filter(Boolean).join(' · ')}
                                </p>
                              )}
                            </div>
                            <div className="flex gap-1">
                              <Button
                                tone="secondary"
                                className="px-2.5 text-xs"
                                onClick={() => startEditExercise(ex)}
                                aria-label={`Editar ${ex.name}`}
                              >
                                <Edit3 className="h-4 w-4" aria-hidden="true" />
                              </Button>
                              <Button
                                tone="secondary"
                                className="px-2.5 text-xs"
                                onClick={() => handleToggleArchiveExercise(ex)}
                                aria-label={
                                  ex.archived ? `Restaurar ${ex.name}` : `Arquivar ${ex.name}`
                                }
                              >
                                {ex.archived ? (
                                  <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                                ) : (
                                  <Archive className="h-4 w-4" aria-hidden="true" />
                                )}
                              </Button>
                              <Button
                                tone="danger"
                                className="px-2.5 text-xs"
                                onClick={() => setConfirmDeleteExerciseId(ex.id)}
                                aria-label={`Excluir ${ex.name}`}
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </div>
                          </div>

                          {confirmDeleteExerciseId === ex.id && (
                            <div className="flex items-center justify-between gap-2 rounded-control border border-danger/50 bg-danger/10 p-2 text-xs">
                              <span className="text-danger">Excluir definitivamente?</span>
                              <div className="flex gap-2">
                                <Button
                                  tone="danger"
                                  className="px-3 text-xs"
                                  onClick={() => handleDeleteExercise(ex.id)}
                                >
                                  Confirmar
                                </Button>
                                <Button
                                  tone="secondary"
                                  className="px-3 text-xs"
                                  onClick={() => setConfirmDeleteExerciseId(null)}
                                >
                                  Cancelar
                                </Button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Card>
      </section>

      <section className="grid gap-3" aria-labelledby="history-heading">
        <h2
          id="history-heading"
          className="text-[13px] font-semibold uppercase tracking-wider text-muted"
        >
          Histórico recente
        </h2>

        {historySessions === undefined ? (
          <Card>
            <p className="text-sm text-muted">Carregando histórico...</p>
          </Card>
        ) : historySessions.length === 0 ? (
          <Card>
            <p className="text-sm text-muted">Nenhuma sessão finalizada ainda.</p>
          </Card>
        ) : (
          <div className="grid gap-3">
            {historySessions.map((session) => {
              const sessionSets = (setsBySession.get(session.id) || []).sort(
                (a, b) => a.setNumber - b.setNumber,
              );
              const completedSetsCount = sessionSets.filter((s) => s.completed).length;
              const isExpanded = expandedSessionId === session.id;

              return (
                <Card key={session.id} className="grid gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-text">
                        {formatLocalDatePtBr(session.date)} · {session.routineName}
                      </p>
                      <p className="text-xs text-muted tabular-nums">
                        {completedSetsCount}{' '}
                        {completedSetsCount === 1 ? 'série' : 'séries'} ·{' '}
                        {session.status === 'completed' ? (
                          <span className="text-success font-medium">
                            Concluído <Check className="inline h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        ) : (
                          <span className="text-danger font-medium">Cancelado</span>
                        )}
                      </p>
                    </div>
                    <Button
                      tone="secondary"
                      className="px-3 text-xs"
                      onClick={() =>
                        setExpandedSessionId(isExpanded ? null : session.id)
                      }
                    >
                      {isExpanded ? 'Ocultar' : 'Detalhes'}
                    </Button>
                  </div>

                  {isExpanded && (
                    <div className="grid gap-3 border-t border-border pt-3">
                      {(session.exercises || []).length === 0 ? (
                        <p className="text-xs text-muted">Sem exercícios nesta sessão.</p>
                      ) : (
                        (session.exercises || []).map((ex) => {
                          const exSets = sessionSets.filter(
                            (s) => s.sessionExerciseId === ex.sessionExerciseId,
                          );
                          return (
                            <div
                              key={ex.sessionExerciseId}
                              className="rounded-control border border-border bg-surface-elevated p-3 grid gap-1.5"
                            >
                              <p className="text-sm font-semibold text-text">{ex.name}</p>
                              {exSets.length === 0 ? (
                                <p className="text-xs text-muted">Nenhuma série registrada.</p>
                              ) : (
                                <ul className="grid gap-1 text-xs text-muted tabular-nums">
                                  {exSets.map((s) => (
                                    <li key={s.id} className="flex justify-between">
                                      <span>Série {s.setNumber}</span>
                                      <span className="text-text">
                                        {s.weightKg === 0
                                          ? 'Peso corporal (0 kg)'
                                          : `${s.weightKg} kg`}{' '}
                                        × {s.reps ?? '-'} reps {s.completed ? '✓' : ''}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          );
                        })
                      )}

                      <div className="flex flex-wrap gap-2">
                        <Link
                          to={`/treinos/sessao/${session.id}`}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-control border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold text-text"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          Editar séries
                        </Link>
                        <Button
                          tone="danger"
                          className="px-3 text-xs"
                          onClick={() => setConfirmDeleteSessionId(session.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Excluir
                        </Button>
                      </div>

                      {confirmDeleteSessionId === session.id && (
                        <div className="flex items-center justify-between gap-2 rounded-control border border-danger/50 bg-danger/10 p-2 text-xs">
                          <span className="text-danger">
                            Excluir sessão e todas as suas séries?
                          </span>
                          <div className="flex gap-2">
                            <Button
                              tone="danger"
                              className="px-3 text-xs"
                              onClick={() => handleDeleteSession(session.id)}
                            >
                              Confirmar
                            </Button>
                            <Button
                              tone="secondary"
                              className="px-3 text-xs"
                              onClick={() => setConfirmDeleteSessionId(null)}
                            >
                              Voltar
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
