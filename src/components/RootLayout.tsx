import { NavLink, Outlet } from 'react-router';

const NAV_ITEMS = [
  { to: '/', label: 'Tocando', icon: '♫' },
  { to: '/catalog', label: 'Discos', icon: '●' },
  { to: '/admin', label: 'Admin', icon: '✎' },
  { to: '/load', label: 'Carga', icon: '⚙' },
  { to: '/config', label: 'Config', icon: '☰' },
] as const;

export default function RootLayout() {
  return (
    <div className="flex flex-col min-h-svh bg-surface-dark">
      <main className="flex-1 overflow-y-auto pb-[calc(5rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 inset-x-0 bg-surface-panel border-t border-jukebox-gold-dark/30 z-50 pb-[env(safe-area-inset-bottom)]">
        <ul className="flex justify-around items-center h-16 max-w-lg mx-auto px-2">
          {NAV_ITEMS.map(({ to, label, icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors ${
                    isActive
                      ? 'text-jukebox-gold-light'
                      : 'text-text-muted hover:text-text-secondary'
                  }`
                }
              >
                <span className="text-xl leading-none">{icon}</span>
                <span className="text-[10px] font-medium">{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
