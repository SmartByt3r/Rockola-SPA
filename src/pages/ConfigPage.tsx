import { useState, useEffect } from 'react';
import { useRockola } from '../hooks/useRockola';

export default function ConfigPage() {
  const { config, updateConfig, connectionState, lastError, reconnect } = useRockola();
  const [urlInput, setUrlInput] = useState(config.esp32Url);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (saved) {
      const timer = setTimeout(() => setSaved(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [saved]);

  const handleSave = () => {
    updateConfig({ ...config, esp32Url: urlInput });
    setSaved(true);
  };

  const stateLabel = {
    connected: 'Conectado',
    connecting: 'Conectando...',
    disconnected: 'Desconectado',
  } as const;

  const stateColor = {
    connected: 'bg-status-playing animate-pulse',
    connecting: 'bg-status-seeking animate-pulse',
    disconnected: 'bg-status-error',
  } as const;

  return (
    <div className="flex flex-col px-4 pt-6 gap-6">
      <header>
        <h1 className="font-display text-2xl font-bold text-jukebox-gold-light text-glow">
          Configuracion
        </h1>
        <p className="text-text-muted text-sm mt-0.5">Conexion con el ESP32</p>
      </header>

      <section className="w-full max-w-sm bg-surface-panel rounded-[var(--radius-jukebox)] p-4 border border-jukebox-gold-dark/20 space-y-4">
        <div>
          <label className="text-xs text-text-muted block mb-1">URL WebSocket del ESP32</label>
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="ws://rockola.local/ws"
            className="w-full bg-surface-card border border-jukebox-gold-dark/20 rounded-[var(--radius-button)] px-3 py-2.5 text-sm font-mono text-text-primary focus:outline-none focus:border-jukebox-gold/50 focus:ring-1 focus:ring-jukebox-gold/30"
          />
          <p className="text-[11px] text-text-muted mt-1">
            Ej: ws://rockola.local/ws o ws://192.168.1.100/ws
          </p>
        </div>

        <button
          onClick={handleSave}
          className="w-full gold-gradient text-surface-dark font-semibold py-2.5 rounded-[var(--radius-button)] active:scale-95 transition-transform text-sm"
        >
          {saved ? '✓ Guardado' : 'Guardar'}
        </button>
      </section>

      <section className="w-full max-w-sm bg-surface-card rounded-[var(--radius-jukebox)] p-4 border border-jukebox-gold-dark/10 space-y-3">
        <h2 className="text-sm font-semibold text-text-secondary">Estado de conexion</h2>
        <div className="flex items-center gap-3">
          <span className={`w-3 h-3 rounded-full ${stateColor[connectionState]}`} />
          <span className="text-sm text-text-primary">
            {stateLabel[connectionState]}
          </span>
        </div>
        {lastError && (
          <p className="text-xs text-status-error">{lastError}</p>
        )}
        <div className="text-xs text-text-muted space-y-1">
          <p>Endpoint: <span className="font-mono text-text-secondary">{config.esp32Url}</span></p>
          <p>Protocolo: WebSocket JSON</p>
          <p>Frecuencia de estado: 4 Hz (250ms)</p>
        </div>
        {connectionState === 'disconnected' && (
          <button
            onClick={reconnect}
            className="w-full bg-surface-elevated border border-jukebox-gold-dark/20 text-text-secondary font-medium py-2 rounded-[var(--radius-button)] active:scale-95 transition-transform text-sm hover:text-text-primary"
          >
            Reconectar
          </button>
        )}
      </section>
    </div>
  );
}
