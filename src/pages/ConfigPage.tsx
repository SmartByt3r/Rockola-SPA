import { useState, useEffect, useCallback } from 'react';
import { useRockola } from '../hooks/useRockola';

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

// --------------- Helpers ---------------

function getBaseUrl(wsUrl: string): string {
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

  const baseUrl = getBaseUrl(config.esp32Url);

  // --- Saved feedback timer ---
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
        setConnectMsg('Credenciales guardadas. El dispositivo se reiniciara...');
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

      {/* --- WebSocket URL Config --- */}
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

      {/* --- WiFi Scan & Connect --- */}
      <section className="w-full max-w-sm bg-surface-panel rounded-[var(--radius-jukebox)] p-4 border border-jukebox-gold-dark/20 space-y-4">
        <h2 className="text-sm font-semibold text-text-secondary">Cambiar red WiFi</h2>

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

      {/* --- Reset WiFi --- */}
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
