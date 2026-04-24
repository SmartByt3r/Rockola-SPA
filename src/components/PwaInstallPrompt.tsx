import { useEffect, useState } from 'react';
import { LuDownload, LuX } from 'react-icons/lu';
import { isNativePlatform } from '../lib/platform';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'rockola-install-dismissed';
const DISMISS_TTL_MS = 1000 * 60 * 60 * 24 * 7;

function isIosDevice(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

function isRunningStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isAndroidDevice(): boolean {
  return /Android/i.test(navigator.userAgent);
}

function isSecureInstallContext(): boolean {
  const host = window.location.hostname;
  const isLocalHost = host === 'localhost' || host === '127.0.0.1';
  return window.isSecureContext || isLocalHost;
}

type HintMode = 'none' | 'ios' | 'manual';

export default function PwaInstallPrompt() {
  const native = isNativePlatform();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [hintMode, setHintMode] = useState<HintMode>('none');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (native) return;
    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
    if (dismissedAt && Date.now() - dismissedAt < DISMISS_TTL_MS) return;

    if (!isRunningStandalone()) {
      if (!isSecureInstallContext()) {
        setHintMode(isIosDevice() ? 'ios' : 'manual');
        setVisible(true);
      } else if (isIosDevice()) {
        setHintMode('ios');
        setVisible(true);
      }
    }

    const handler = (event: Event) => {
      const promptEvent = event as BeforeInstallPromptEvent;
      event.preventDefault();
      setDeferredPrompt(promptEvent);
      setHintMode('none');
      setVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handler);

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
    };
  }, [native]);

  const handleClose = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    const promptRef = deferredPrompt;
    setDeferredPrompt(null);
    await promptRef.prompt();
    const choice = await promptRef.userChoice;
    if (choice.outcome === 'accepted') {
      setVisible(false);
    }
  };

  if (!visible || native) {
    return null;
  }

  const helperText =
    hintMode === 'ios'
      ? 'En iPhone: Safari → Compartir → Añadir a pantalla de inicio.'
      : hintMode === 'manual'
        ? isAndroidDevice()
          ? 'En Android: menú del navegador → Añadir a pantalla principal (acceso directo).'
          : 'Instala con HTTPS para activar el botón automático de instalación.'
        : 'Úsala como app nativa y disponible offline.';

  return (
    <div className="fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50">
      <div className="bg-surface-panel border border-jukebox-gold-dark/40 rounded-[var(--radius-jukebox)] p-3 shadow-[0_10px_30px_rgba(0,0,0,0.45)] glow-gold">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-jukebox-gold-light">Instala Rockola Retro</p>
            <p className="text-xs text-text-secondary mt-1">
              {helperText}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-text-muted hover:text-text-primary transition-colors"
            aria-label="Cerrar"
          >
            <LuX className="text-lg" />
          </button>
        </div>

        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            className="mt-3 w-full flex items-center justify-center gap-2 gold-gradient text-surface-dark font-semibold py-2.5 rounded-[var(--radius-button)] active:scale-95 transition-transform"
          >
            <LuDownload className="text-base" />
            Instalar aplicación
          </button>
        )}
      </div>
    </div>
  );
}
