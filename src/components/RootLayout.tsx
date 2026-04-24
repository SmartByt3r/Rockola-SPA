import { NavLink, Outlet } from 'react-router';
import { LuDisc3, LuMusic4, LuNotebookPen, LuSettings2, LuWrench } from 'react-icons/lu';
import PwaInstallPrompt from './PwaInstallPrompt';
import BleConnectModal from './BleConnectModal';

const NAV_ITEMS = [
  { to: '/', label: 'Tocando', icon: LuMusic4 },
  { to: '/catalog', label: 'Discos', icon: LuDisc3 },
  { to: '/admin', label: 'Admin', icon: LuNotebookPen },
  { to: '/load', label: 'Carga', icon: LuWrench },
  { to: '/config', label: 'Config', icon: LuSettings2 },
] as const;

export default function RootLayout() {
  return (
    <div className="flex flex-col min-h-svh bg-surface-dark">
      <main className="flex-1 overflow-y-auto pt-[env(safe-area-inset-top)] pb-[calc(5rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>

      <PwaInstallPrompt />
      <BleConnectModal />

      <nav className="fixed bottom-0 inset-x-0 bg-surface-panel border-t border-jukebox-gold-dark/30 z-50 pb-[env(safe-area-inset-bottom)]">
        <ul className="flex justify-around items-center h-16 max-w-lg mx-auto px-2">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors ${
                    isActive
                      ? 'text-jukebox-gold-light bg-jukebox-gold-dark/10'
                      : 'text-text-muted hover:text-text-secondary'
                  }`
                }
              >
                <Icon className="text-xl leading-none" />
                <span className="text-[10px] font-medium">{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
