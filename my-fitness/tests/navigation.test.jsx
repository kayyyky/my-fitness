import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../src/app/AppRouter.jsx'

describe('navegação principal', () => {
  it.each([
    ['/', 'Início'],
    ['/treinos', 'Treinos'],
    ['/dieta', 'Dieta'],
    ['/evolucao', 'Evolução'],
    ['/ajustes', 'Ajustes'],
  ])('renderiza %s e identifica a aba atual', (path, title) => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>,
    )

    expect(html).toMatch(new RegExp(`<h1[^>]*>${title}</h1>`))
    expect(html).toContain('aria-label="Navegação principal"')
    const activeLinks = [...html.matchAll(/<a\b[^>]*aria-current="page"[^>]*>/g)]
    expect(activeLinks).toHaveLength(1)
    expect(activeLinks[0][0]).toContain(`href="${path}"`)
  })
})
