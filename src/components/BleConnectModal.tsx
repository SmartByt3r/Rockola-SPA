import { LuBluetooth, LuWifi, LuLoader, LuTrash2 } from 'react-icons/lu';
import { useRockola } from '../hooks/useRockola';

const SAVED_DEVICE_KEY = 'rockola-ble-device';

export default function BleConnectModal() {
  const { config, updateConfig, connectionState, lastError, scan, forget } = useRockola();

  if (config.transport !== 'ble' || connectionState === 'connected') {
    return null;
  }

  const isConnecting = connectionState === 'connecting';
  const hasSavedDevice = !!localStorage.getItem(SAVED_DEVICE_KEY);

  const switchToWebSocket = () => {
    updateConfig({ ...config, transport: 'websocket' });
  };

  return (
    <div className="fixed inset-0 z-[60] bg-surface-dark/95 flex items-center justify-center p-6">
      <div className="w-full max-w-xs flex flex-col items-center gap-6 text-center">
        <div className="w-20 h-20 rounded-full bg-surface-panel border-2 border-jukebox-gold/40 flex items-center justify-center glow-gold">
          <LuBluetooth className={`text-4xl text-jukebox-gold-light ${isConnecting ? 'animate-pulse' : ''}`} />
        </div>

        <div>
          <h2 className="font-display text-xl font-bold text-jukebox-gold-light text-glow">
            Rockola Retro
          </h2>
          <p className="text-sm text-text-secondary mt-2">
            {isConnecting
              ? 'Buscando la rockola...'
              : hasSavedDevice
                ? 'No se pudo reconectar automáticamente.'
                : 'Conecta tu rockola por Bluetooth para empezar.'}
          </p>
        </div>

        {lastError && (
          <p className="text-xs text-status-error bg-status-error/10 rounded-[var(--radius-button)] px-3 py-2 w-full">
            {lastError}
          </p>
        )}

        <button
          onClick={scan}
          disabled={isConnecting}
          className="w-full gold-gradient text-surface-dark font-semibold py-3 rounded-[var(--radius-button)] active:scale-95 transition-transform text-sm disabled:opacity-60 flex items-center justify-center gap-2"
        >
          {isConnecting ? (
            <>
              <LuLoader className="text-base animate-spin" />
              Conectando...
            </>
          ) : (
            <>
              <LuBluetooth className="text-base" />
              Buscar rockola
            </>
          )}
        </button>

        <div className="flex flex-col items-center gap-3 w-full">
          {hasSavedDevice && !isConnecting && (
            <button
              onClick={forget}
              className="flex items-center justify-center gap-2 text-xs text-status-error/70 hover:text-status-error transition-colors py-1"
            >
              <LuTrash2 className="text-sm" />
              Olvidar dispositivo guardado
            </button>
          )}

          <button
            onClick={switchToWebSocket}
            className="flex items-center justify-center gap-2 text-xs text-text-muted hover:text-text-secondary transition-colors py-2"
          >
            <LuWifi className="text-sm" />
            Usar WiFi (WebSocket)
          </button>
        </div>
      </div>
    </div>
  );
}
