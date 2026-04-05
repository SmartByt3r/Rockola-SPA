import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router';
import { RockolaProvider } from './hooks/useRockola';
import { ToastProvider } from './hooks/useToast';
import { SongsProvider } from './hooks/useSongs';
import { AuthProvider } from './hooks/useAuth';
import RootLayout from './components/RootLayout';
import NowPlayingPage from './pages/NowPlayingPage';
import CatalogPage from './pages/CatalogPage';

const AdminPage = lazy(() => import('./pages/AdminPage'));
const LoadModePage = lazy(() => import('./pages/LoadModePage'));
const ConfigPage = lazy(() => import('./pages/ConfigPage'));

function PageFallback() {
  return (
    <div className="flex items-center justify-center pt-20">
      <div className="w-6 h-6 border-2 border-jukebox-gold border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <RockolaProvider>
          <SongsProvider>
            <ToastProvider>
              <Routes>
                <Route element={<RootLayout />}>
                  <Route index element={<NowPlayingPage />} />
                  <Route path="catalog" element={<CatalogPage />} />
                  <Route path="admin" element={<Suspense fallback={<PageFallback />}><AdminPage /></Suspense>} />
                  <Route path="load" element={<Suspense fallback={<PageFallback />}><LoadModePage /></Suspense>} />
                  <Route path="config" element={<Suspense fallback={<PageFallback />}><ConfigPage /></Suspense>} />
                </Route>
              </Routes>
            </ToastProvider>
          </SongsProvider>
        </RockolaProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
