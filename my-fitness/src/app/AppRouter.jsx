import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from '../components/layout/AppLayout.jsx'
import DashboardPage from '../features/dashboard/DashboardPage.jsx'
import NutritionPage from '../features/nutrition/NutritionPage.jsx'
import ProgressPage from '../features/progress/ProgressPage.jsx'
import SettingsPage from '../features/settings/SettingsPage.jsx'
import RoutinePage from '../features/workouts/RoutinePage.jsx'
import SessionPage from '../features/workouts/SessionPage.jsx'
import WorkoutsPage from '../features/workouts/WorkoutsPage.jsx'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="treinos" element={<WorkoutsPage />} />
        <Route path="treinos/fichas/:id" element={<RoutinePage />} />
        <Route path="treinos/sessao/:id" element={<SessionPage />} />
        <Route path="dieta" element={<NutritionPage />} />
        <Route path="evolucao" element={<ProgressPage />} />
        <Route path="ajustes" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export function AppRouter() {
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  )
}
