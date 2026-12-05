import 'fake-indexeddb/auto';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import RoutinePage from '../src/features/workouts/RoutinePage.jsx';
import SessionPage from '../src/features/workouts/SessionPage.jsx';
import WorkoutsPage from '../src/features/workouts/WorkoutsPage.jsx';

describe('workouts pages SSR smoke tests', () => {
  it('renders WorkoutsPage with h1 Treinos and link to new routine', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/treinos']}>
        <Routes>
          <Route path="/treinos" element={<WorkoutsPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(html).toMatch(/<h1[^>]*>Treinos<\/h1>/);
    expect(html).toContain('/treinos/fichas/novo');
  });

  it('renders RoutinePage for creating a new routine (/treinos/fichas/novo)', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/treinos/fichas/novo']}>
        <Routes>
          <Route path="/treinos/fichas/:id" element={<RoutinePage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(html).toContain('Nova ficha');
    expect(html).toContain('Nome da ficha');
  });

  it('renders SessionPage without crashing on initial loading state', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/treinos/sessao/session-123']}>
        <Routes>
          <Route path="/treinos/sessao/:id" element={<SessionPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(html).toContain('Voltar para Treinos');
  });
});
