import { ChartLine, Dumbbell, House, Settings, Utensils } from 'lucide-react'
import { NavLink } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Início', icon: House },
  { to: '/treinos', label: 'Treinos', icon: Dumbbell },
  { to: '/dieta', label: 'Dieta', icon: Utensils },
  { to: '/evolucao', label: 'Evolução', icon: ChartLine },
  { to: '/ajustes', label: 'Ajustes', icon: Settings },
]

export default function BottomNav() {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-md border-t border-border bg-surface px-2 pb-[var(--safe-bottom)]"
    >
      <ul className="grid h-[var(--bottom-nav-height)] grid-cols-5 items-center">
        {tabs.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-control text-xs font-medium text-muted aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary"
            >
              <Icon size={20} aria-hidden="true" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
