import { useState, useEffect, useCallback } from 'react';
import { useRockola } from '../hooks/useRockola';
import type { TransportType } from '../types';

// --------------- Types ---------------

interface DeviceStatus {
  connected: boolean;
  ssid: string;
  ip: string;
  rssi: number;
  uptime: number;
  freeHeap: number;
}

interface NetworkEntry {
  ssid: string;
  rssi: number;
  open: boolean;
}

interface TimingConfig {
  brakeSettleMs: number;
  seekTimeoutMs: number;
  armTimeoutMs: number;
  playTimeoutMs: number;
  homingTimeoutMs: number;
  freePlayIdleMs: number;
  freePlaySongMs: number;
  freePlayRestMs: number;
  freePlayBurstSize: number;
  seekStableTicks: number;
  feedbackDurationMs: number;
  inputTimeoutMs: number;
  debounceMs: number;
}

type TimingKey = keyof TimingConfig;

interface TimingField {
  key: TimingKey;
  label: string;
  unit: string;
  description: string;
}

const TIMING_GROUPS: { title: string; fields: TimingField[] }[] = [
  {
    title: 'Reproduccion',
    fields: [
      { key: 'brakeSettleMs', label: 'Asentamiento freno', unit: 'ms', description: 'Tiempo de estabilización al soltar o aplicar el freno del magazine.' },
      { key: 'seekTimeoutMs', label: 'Límite de búsqueda', unit: 'ms', description: 'Tiempo máximo para encontrar el disco en el magazine.' },
      { key: 'armTimeoutMs', label: 'Límite del brazo', unit: 'ms', description: 'Tiempo máximo para bajar o subir el brazo.' },
      { key: 'playTimeoutMs', label: 'Límite de reproducción', unit: 'ms', description: 'Duración máxima permitida por canción antes de forzar salida.' },
      { key: 'homingTimeoutMs', label: 'Límite de homing', unit: 'ms', description: 'Tiempo máximo para que el brazo regrese a reposo.' },
      { key: 'seekStableTicks', label: 'Confirmación de posición', unit: 'ticks', description: 'Lecturas estables consecutivas del encoder para dar por válida la posición.' },
    ],
  },
  {
    title: 'Modo aleatorio',
    fields: [
      { key: 'freePlayIdleMs', label: 'Espera por inactividad', unit: 'ms', description: 'Tiempo sin actividad antes de activar FREE PLAY.' },
      { key: 'freePlaySongMs', label: 'Duración por canción', unit: 'ms', description: 'Tiempo máximo por canción mientras FREE PLAY está activo.' },
      { key: 'freePlayRestMs', label: 'Pausa entre ráfagas', unit: 'ms', description: 'Descanso entre una ráfaga automática y la siguiente.' },
      { key: 'freePlayBurstSize', label: 'Canciones por ráfaga', unit: 'canciones', description: 'Cantidad de canciones que se reproducen en cada ráfaga automática.' },
    ],
  },
  {
    title: 'Pantalla y teclado',
    fields: [
      { key: 'feedbackDurationMs', label: 'Duración del feedback', unit: 'ms', description: 'Tiempo que se muestran mensajes visuales como OK o no válido.' },
      { key: 'inputTimeoutMs', label: 'Límite de entrada de dígitos', unit: 'ms', description: 'Tiempo máximo para ingresar los 3 dígitos antes de cancelar la secuencia.' },
      { key: 'debounceMs', label: 'Debounce del teclado', unit: 'ms', description: 'Filtro para evitar rebotes del teclado físico.' },
    ],
  },
];

// --------------- Helpers ---------------

function getBaseUrl(wsUrl: string): string {
  if (wsUrl.startsWith('/')) {
    return window.location.origin;
  }

  // If served directly from the ESP32, use the current origin
  // (works in both AP mode at 192.168.4.1 and STA mode at any IP)
  const host = window.location.hostname;
  if (host === '192.168.4.1' || host === 'rockola.local' || /^192\.168\.\d+\.\d+$/.test(host)) {
    return window.location.origin;
  }

  // Development or external access — derive from WebSocket URL
  try {
    const cleaned = wsUrl.replace(/^ws(s?):\/\//, 'http$1://');
    const url = new URL(cleaned);
    return `${url.protocol}//${url.host}`;
  } catch {
    return 'http://rockola.local';
  }
}

function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatHeap(bytes: number): string {
  return `${Math.round(bytes / 1024)} KB`;
}

function signalBars(rssi: number): string {
  if (rssi >= -50) return '\u2582\u2584\u2586\u2588';
  if (rssi >= -60) return '\u2582\u2584\u2586';
  if (rssi >= -70) return '\u2582\u2584';
  return '\u2582';
}

function signalColor(rssi: number): string {
  if (rssi >= -50) return 'text-status-playing';
  if (rssi >= -60) return 'text-jukebox-gold-light';
  if (rssi >= -70) return 'text-jukebox-amber';
  return 'text-status-error';
}

// --------------- Component ---------------

export default function ConfigPage() {
  const { config, updateConfig, connectionState, lastError, reconnect } = useRockola();
  const [urlInput, setUrlInput] = useState(config.esp32Url);
  const [transportInput, setTransportInput] = useState<TransportType>(config.transport);
  const [saved, setSaved] = useState(false);

  // Device status
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // WiFi scan
  const [networks, setNetworks] = useState<NetworkEntry[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // WiFi connect
  const [selectedNetwork, setSelectedNetwork] = useState<NetworkEntry | null>(null);
  const [password, setPassword] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [connectMsg, setConnectMsg] = useState<string | null>(null);
  const [connectOk, setConnectOk] = useState(false);

  // Timing config
  const [timingConfig, setTimingConfig] = useState<TimingConfig | null>(null);
  const [timingDraft, setTimingDraft] = useState<TimingConfig | null>(null);
  const [timingLoading, setTimingLoading] = useState(false);
  const [timingSaving, setTimingSaving] = useState(false);
  const [timingError, setTimingError] = useState<string | null>(null);
  const [timingSaved, setTimingSaved] = useState(false);
  const [timingOpen, setTimingOpen] = useState(false);

  const baseUrl = getBaseUrl(config.esp32Url);

  // --- Saved feedback timer ---
  useEffect(() => {
    if (saved) {
      const timer = setTimeout(() => setSaved(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [saved]);

  const handleSave = () => {
    updateConfig({ ...config, esp32Url: urlInput, transport: transportInput });
    setSaved(true);
  };

  // --- Fetch device status ---
  const fetchStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusError(null);
    try {
      const res = await fetch(`${baseUrl}/status`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: DeviceStatus = await res.json();
      setDeviceStatus(data);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Error de conexion');
    } finally {
      setStatusLoading(false);
    }
  }, [baseUrl]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // --- WiFi scan ---
  const startScan = useCallback(async () => {
    setScanning(true);
    setScanError(null);
    setNetworks([]);
    setSelectedNetwork(null);
    setConnectMsg(null);

    try {
      const startRes = await fetch(`${baseUrl}/scan/start`);
      if (!startRes.ok) throw new Error(`HTTP ${startRes.status}`);

      // Poll for results
      const maxAttempts = 15;
      for (let i = 0; i < maxAttempts; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        const res = await fetch(`${baseUrl}/scan/results`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (data.ready) {
          setNetworks(data.networks ?? []);
          setScanning(false);
          return;
        }
      }
      throw new Error('Tiempo de espera agotado');
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Error al escanear');
    } finally {
      setScanning(false);
    }
  }, [baseUrl]);

  // --- WiFi connect ---
  const handleConnect = useCallback(async () => {
    if (!selectedNetwork) return;
    setConnecting(true);
    setConnectMsg(null);
    setConnectOk(false);

    try {
      const body = new URLSearchParams();
      body.set('ssid', selectedNetwork.ssid);
      if (!selectedNetwork.open) {
        body.set('pass', password);
      }

      const res = await fetch(`${baseUrl}/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (data.ok) {
        setConnectOk(true);
        const ipMsg = data.ip ? ` Nueva IP: ${data.ip}` : '';
        setConnectMsg(`Conectado!${ipMsg} El dispositivo se reiniciara...`);
        setSelectedNetwork(null);
        setPassword('');
      } else {
        setConnectMsg(data.error ?? 'No se pudo conectar');
      }
    } catch {
      setConnectMsg('Error de conexion con el dispositivo');
    } finally {
      setConnecting(false);
    }
  }, [baseUrl, selectedNetwork, password]);

  // --- Reset WiFi ---
  const handleResetWifi = useCallback(async () => {
    if (!window.confirm('Se borraran las credenciales WiFi y el dispositivo se reiniciara. Continuar?')) {
      return;
    }
    try {
      await fetch(`${baseUrl}/reset-wifi`);
      setConnectMsg('Credenciales borradas. El dispositivo se reiniciara...');
      setConnectOk(true);
    } catch {
      setConnectMsg('Error al resetear WiFi');
    }
  }, [baseUrl]);

  // --- Timing config ---
  const fetchTimingConfig = useCallback(async () => {
    setTimingLoading(true);
    setTimingError(null);
    try {
      const res = await fetch(`${baseUrl}/config`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: TimingConfig = await res.json();
      setTimingConfig(data);
      setTimingDraft(data);
    } catch (err) {
      setTimingError(err instanceof Error ? err.message : 'Error al cargar configuracion');
    } finally {
      setTimingLoading(false);
    }
  }, [baseUrl]);

  useEffect(() => {
    fetchTimingConfig();
  }, [fetchTimingConfig]);

  useEffect(() => {
    if (timingSaved) {
      const timer = setTimeout(() => setTimingSaved(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [timingSaved]);

  const handleTimingSave = useCallback(async () => {
    if (!timingDraft || !timingConfig) return;

    // Only send changed keys
    const changed: Partial<TimingConfig> = {};
    for (const k of Object.keys(timingDraft) as TimingKey[]) {
      if (timingDraft[k] !== timingConfig[k]) {
        changed[k] = timingDraft[k];
      }
    }
    if (Object.keys(changed).length === 0) {
      setTimingSaved(true);
      return;
    }

    setTimingSaving(true);
    setTimingError(null);
    try {
      const res = await fetch(`${baseUrl}/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changed),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: TimingConfig = await res.json();
      setTimingConfig(data);
      setTimingDraft(data);
      setTimingSaved(true);
    } catch (err) {
      setTimingError(err instanceof Error ? err.message : 'Error al guardar');
    } finally {
      setTimingSaving(false);
    }
  }, [baseUrl, timingDraft, timingConfig]);

  const handleTimingReset = useCallback(async () => {
    if (!window.confirm('Se restauraran todos los tiempos a los valores por defecto. Continuar?')) {
      return;
    }
    setTimingSaving(true);
    setTimingError(null);
    try {
      const res = await fetch(`${baseUrl}/config/reset`, { method: 'POST' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: TimingConfig = await res.json();
      setTimingConfig(data);
      setTimingDraft(data);
      setTimingSaved(true);
    } catch (err) {
      setTimingError(err instanceof Error ? err.message : 'Error al restaurar');
    } finally {
      setTimingSaving(false);
    }
  }, [baseUrl]);

  const updateTimingField = (key: TimingKey, value: string) => {
    if (!timingDraft) return;
    const num = parseInt(value, 10);
    if (isNaN(num) || num < 0) return;
    setTimingDraft({ ...timingDraft, [key]: num });
  };

  const timingHasChanges = timingConfig && timingDraft &&
    (Object.keys(timingDraft) as TimingKey[]).some(k => timingDraft[k] !== timingConfig[k]);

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
    <div className="flex flex-col px-4 pt-6 gap-6 pb-6">
      <header>
        <h1 className="font-display text-2xl font-bold text-jukebox-gold-light text-glow">
          Configuracion
        </h1>
        <p className="text-text-muted text-sm mt-0.5">Conexion con el ESP32</p>
      </header>

      {/* --- Transport Config --- */}
      <section className="w-full max-w-sm bg-surface-panel rounded-[var(--radius-jukebox)] p-4 border border-jukebox-gold-dark/20 space-y-4">
        <div>
          <label className="text-xs text-text-muted block mb-2">Transporte</label>
          <div className="flex gap-2">
            <button
              onClick={() => setTransportInput('websocket')}
              className={`flex-1 py-2 rounded-[var(--radius-button)] text-sm font-medium transition-colors ${
                transportInput === 'websocket'
                  ? 'gold-gradient text-surface-dark'
                  : 'bg-surface-card border border-jukebox-gold-dark/20 text-text-muted'
              }`}
            >
              WebSocket
            </button>
            <button
              onClick={() => setTransportInput('ble')}
              className={`flex-1 py-2 rounded-[var(--radius-button)] text-sm font-medium transition-colors ${
                transportInput === 'ble'
                  ? 'gold-gradient text-surface-dark'
                  : 'bg-surface-card border border-jukebox-gold-dark/20 text-text-muted'
              }`}
            >
              Bluetooth LE
            </button>
          </div>
        </div>

        {transportInput === 'websocket' && (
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
        )}

        {transportInput === 'ble' && (
          <div className="bg-surface-card/50 border border-jukebox-gold-dark/10 rounded-[var(--radius-button)] p-3">
            <p className="text-xs text-text-secondary">
              Bluetooth se conecta al dispositivo <span className="font-mono text-jukebox-gold-light">Rockola</span> automáticamente.
            </p>
            <p className="text-[11px] text-text-muted mt-1">
              Al guardar se abrirá el selector de dispositivos BLE.
            </p>
          </div>
        )}

        <button
          onClick={handleSave}
          className="w-full gold-gradient text-surface-dark font-semibold py-2.5 rounded-[var(--radius-button)] active:scale-95 transition-transform text-sm"
        >
          {saved ? '\u2713 Guardado' : 'Guardar'}
        </button>
      </section>

      {/* --- Connection State --- */}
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
          {config.transport === 'websocket' && (
            <p>Endpoint: <span className="font-mono text-text-secondary">{config.esp32Url}</span></p>
          )}
          <p>Protocolo: {config.transport === 'ble' ? 'BLE GATT (JSON)' : 'WebSocket JSON'}</p>
          <p>Frecuencia de estado: {config.transport === 'ble' ? '2 Hz (500ms)' : '4 Hz (250ms)'}</p>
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

      {/* --- Device Status --- */}
      <section className="w-full max-w-sm bg-surface-panel rounded-[var(--radius-jukebox)] p-4 border border-jukebox-gold-dark/20 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-text-secondary">Dispositivo</h2>
          <button
            onClick={fetchStatus}
            disabled={statusLoading}
            className="text-xs text-jukebox-gold hover:text-jukebox-gold-light transition-colors disabled:opacity-50"
          >
            {statusLoading ? 'Cargando...' : 'Actualizar'}
          </button>
        </div>

        {statusError && (
          <p className="text-xs text-status-error">{statusError}</p>
        )}

        {deviceStatus && (
          <div className="text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-text-muted">Modo</span>
              <span className={`font-mono ${deviceStatus.connected ? 'text-status-playing' : 'text-jukebox-amber'}`}>
                {deviceStatus.connected ? 'Estacion' : 'Punto de acceso'}
              </span>
            </div>
            {deviceStatus.connected && (
              <>
                <div className="flex justify-between">
                  <span className="text-text-muted">Red WiFi</span>
                  <span className="font-mono text-text-primary">{deviceStatus.ssid}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">IP</span>
                  <span className="font-mono text-text-primary">{deviceStatus.ip}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Senal</span>
                  <span className={`font-mono ${signalColor(deviceStatus.rssi)}`}>
                    {signalBars(deviceStatus.rssi)} {deviceStatus.rssi} dBm
                  </span>
                </div>
              </>
            )}
            <div className="flex justify-between">
              <span className="text-text-muted">Uptime</span>
              <span className="font-mono text-text-secondary">{formatUptime(deviceStatus.uptime)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Memoria libre</span>
              <span className="font-mono text-text-secondary">{formatHeap(deviceStatus.freeHeap)}</span>
            </div>
          </div>
        )}

        {!deviceStatus && !statusError && !statusLoading && (
          <p className="text-xs text-text-muted">Sin datos del dispositivo</p>
        )}
      </section>

      {/* --- Timing Config --- */}
      <section className="w-full max-w-sm bg-surface-panel rounded-[var(--radius-jukebox)] p-4 border border-jukebox-gold-dark/20 space-y-4">
        <button
          onClick={() => setTimingOpen(!timingOpen)}
          className="w-full flex items-center justify-between"
        >
          <div className="text-left">
            <h2 className="text-sm font-semibold text-text-secondary">Parámetros de tiempo</h2>
            <p className="text-[11px] text-text-muted mt-0.5">Configura timeouts y tiempos persistidos en el ESP32</p>
          </div>
          <span className="text-xs text-text-muted">{timingOpen ? '\u25B2' : '\u25BC'}</span>
        </button>

        {timingOpen && (
          <>
            {timingLoading && (
              <p className="text-xs text-text-muted">Cargando configuracion...</p>
            )}

            {timingError && (
              <p className="text-xs text-status-error">{timingError}</p>
            )}

            {timingDraft && (
              <div className="space-y-4">
                {TIMING_GROUPS.map((group) => (
                  <div key={group.title} className="space-y-2">
                    <p className="text-xs text-jukebox-gold font-medium">{group.title}</p>
                    {group.fields.map((field) => (
                      <div key={field.key} className="rounded-[var(--radius-button)] bg-surface-card/50 border border-jukebox-gold-dark/10 p-2.5 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <label className="text-xs text-text-primary font-medium block">{field.label}</label>
                            <p className="text-[11px] text-text-muted mt-0.5 leading-relaxed">{field.description}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <input
                              type="number"
                              min="0"
                              value={timingDraft[field.key]}
                              onChange={(e) => updateTimingField(field.key, e.target.value)}
                              className="w-20 bg-surface-card border border-jukebox-gold-dark/20 rounded-[var(--radius-button)] px-2 py-1 text-xs font-mono text-text-primary text-right focus:outline-none focus:border-jukebox-gold/50 focus:ring-1 focus:ring-jukebox-gold/30"
                            />
                            <span className="text-[10px] text-text-muted w-12">{field.unit}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}

                <button
                  onClick={handleTimingSave}
                  disabled={timingSaving || !timingHasChanges}
                  className="w-full gold-gradient text-surface-dark font-semibold py-2.5 rounded-[var(--radius-button)] active:scale-95 transition-transform text-sm disabled:opacity-50"
                >
                  {timingSaved ? '\u2713 Guardado' : timingSaving ? 'Guardando...' : 'Guardar tiempos'}
                </button>

                <button
                  onClick={handleTimingReset}
                  disabled={timingSaving}
                  className="w-full bg-surface-elevated border border-status-error/30 text-status-error font-medium py-2 rounded-[var(--radius-button)] active:scale-95 transition-transform text-sm hover:border-status-error/50 disabled:opacity-50"
                >
                  Restaurar valores por defecto
                </button>
              </div>
            )}

            {!timingDraft && !timingLoading && !timingError && (
              <button
                onClick={fetchTimingConfig}
                className="w-full bg-surface-elevated border border-jukebox-gold-dark/20 text-text-secondary font-medium py-2 rounded-[var(--radius-button)] active:scale-95 transition-transform text-sm hover:text-text-primary"
              >
                Cargar configuracion
              </button>
            )}
          </>
        )}
      </section>

      {/* --- WiFi Scan & Connect --- */}
      <section className="w-full max-w-sm bg-surface-panel rounded-[var(--radius-jukebox)] p-4 border border-jukebox-gold-dark/20 space-y-4">
        <h2 className="text-sm font-semibold text-text-secondary">
          {deviceStatus?.connected ? 'Cambiar red WiFi' : 'Conectar a red WiFi'}
        </h2>

        <button
          onClick={startScan}
          disabled={scanning}
          className="w-full bg-surface-elevated border border-jukebox-gold-dark/20 text-text-secondary font-medium py-2 rounded-[var(--radius-button)] active:scale-95 transition-transform text-sm hover:text-text-primary disabled:opacity-50"
        >
          {scanning ? 'Buscando...' : 'Buscar redes'}
        </button>

        {scanError && (
          <p className="text-xs text-status-error">{scanError}</p>
        )}

        {networks.length > 0 && (
          <ul className="space-y-1">
            {networks.map((net) => (
              <li key={net.ssid}>
                <button
                  onClick={() => {
                    setSelectedNetwork(selectedNetwork?.ssid === net.ssid ? null : net);
                    setPassword('');
                    setConnectMsg(null);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[var(--radius-button)] text-sm transition-colors ${
                    selectedNetwork?.ssid === net.ssid
                      ? 'bg-surface-elevated border border-jukebox-gold-dark/30'
                      : 'bg-surface-card hover:bg-surface-elevated border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-text-muted text-xs">{net.open ? '\u{1F513}' : '\u{1F512}'}</span>
                    <span className="text-text-primary">{net.ssid}</span>
                  </div>
                  <span className={`font-mono text-xs ${signalColor(net.rssi)}`}>
                    {signalBars(net.rssi)}
                  </span>
                </button>

                {selectedNetwork?.ssid === net.ssid && (
                  <div className="mt-2 ml-6 space-y-2">
                    {!net.open && (
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Contrasena"
                        className="w-full bg-surface-card border border-jukebox-gold-dark/20 rounded-[var(--radius-button)] px-3 py-2 text-sm font-mono text-text-primary focus:outline-none focus:border-jukebox-gold/50 focus:ring-1 focus:ring-jukebox-gold/30"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleConnect();
                        }}
                      />
                    )}
                    <button
                      onClick={handleConnect}
                      disabled={connecting || (!net.open && !password)}
                      className="w-full gold-gradient text-surface-dark font-semibold py-2 rounded-[var(--radius-button)] active:scale-95 transition-transform text-sm disabled:opacity-50"
                    >
                      {connecting ? 'Conectando...' : 'Conectar'}
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {connectMsg && (
          <p className={`text-xs ${connectOk ? 'text-status-playing' : 'text-status-error'}`}>
            {connectMsg}
          </p>
        )}
      </section>

      {/* --- Reset WiFi (only in station mode) --- */}
      {deviceStatus?.connected && (
      <section className="w-full max-w-sm bg-surface-card rounded-[var(--radius-jukebox)] p-4 border border-jukebox-gold-dark/10 space-y-3">
        <h2 className="text-sm font-semibold text-text-secondary">Resetear WiFi</h2>
        <p className="text-xs text-text-muted">
          Borra las credenciales guardadas y reinicia el dispositivo en modo portal cautivo.
        </p>
        <button
          onClick={handleResetWifi}
          className="w-full bg-surface-elevated border border-status-error/30 text-status-error font-medium py-2 rounded-[var(--radius-button)] active:scale-95 transition-transform text-sm hover:border-status-error/50"
        >
          Resetear WiFi
        </button>
      </section>
      )}

      {/* --- Firmware Update --- */}
      <section className="w-full max-w-sm bg-surface-card rounded-[var(--radius-jukebox)] p-4 border border-jukebox-gold-dark/10 space-y-3">
        <h2 className="text-sm font-semibold text-text-secondary">Firmware</h2>
        <p className="text-xs text-text-muted">
          Actualiza el firmware del ESP32 via OTA (ElegantOTA).
        </p>
        <a
          href={`${baseUrl}/update`}
          className="block w-full text-center bg-surface-elevated border border-jukebox-gold-dark/20 text-text-secondary font-medium py-2 rounded-[var(--radius-button)] active:scale-95 transition-transform text-sm hover:text-text-primary"
        >
          Actualizar firmware
        </a>
      </section>
    </div>
  );
}
