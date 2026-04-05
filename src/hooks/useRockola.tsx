import { createContext, useContext, useState, useCallback, useMemo } from 'react';
import type { ReactNode } from 'react';
import type { RockolaStatus, WsCommand, RockolaConfig } from '../types';
import { DEFAULT_CONFIG } from '../types';
import { useWebSocket, type ConnectionState } from '../hooks/useWebSocket';
import { incrementPlayCount } from '../lib/playStats';

const STORAGE_KEY = 'rockola-config';
const LEGACY_DEFAULT_WS_URL = 'ws://rockola.local/ws';

function loadConfig(): RockolaConfig {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as RockolaConfig;
      if (parsed.esp32Url === LEGACY_DEFAULT_WS_URL) {
        return { ...parsed, esp32Url: DEFAULT_CONFIG.esp32Url };
      }
      return parsed;
    }
  } catch {
  }
  return { ...DEFAULT_CONFIG };
}

function persistConfig(config: RockolaConfig) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
}

interface RockolaContextValue {
  config: RockolaConfig;
  updateConfig: (config: RockolaConfig) => void;
  status: RockolaStatus | null;
  connectionState: ConnectionState;
  lastError: string | null;
  send: (command: WsCommand) => void;
  enqueue: (disk: number) => void;
  skip: () => void;
  stop: () => void;
  emergencyStop: () => void;
  toggleLoadMode: () => void;
  loadAdvance: (target: number) => void;
  requestStatus: () => void;
  reconnect: () => void;
}

const RockolaContext = createContext<RockolaContextValue | null>(null);

export function RockolaProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<RockolaConfig>(loadConfig);

  const updateConfig = useCallback((newConfig: RockolaConfig) => {
    setConfig(newConfig);
    persistConfig(newConfig);
  }, []);

  const { connectionState, lastStatus, lastError, send, connect } = useWebSocket({
    url: config.esp32Url,
  });

  const enqueue = useCallback((disk: number) => {
    send({ cmd: 'enqueue', disk });
    if (connectionState === 'connected') {
      incrementPlayCount(disk);
    }
  }, [send, connectionState]);

  const emergencyStop = useCallback(() => {
    send({ cmd: 'emergency_stop' });
  }, [send]);

  const skip = useCallback(() => {
    send({ cmd: 'skip' });
  }, [send]);

  const stop = useCallback(() => {
    send({ cmd: 'stop' });
  }, [send]);

  const toggleLoadMode = useCallback(() => {
    send({ cmd: 'load_mode' });
  }, [send]);

  const loadAdvance = useCallback((target: number) => {
    send({ cmd: 'load_advance', target });
  }, [send]);

  const requestStatus = useCallback(() => {
    send({ cmd: 'status' });
  }, [send]);

  const value = useMemo<RockolaContextValue>(() => ({
    config,
    updateConfig,
    status: lastStatus,
    connectionState,
    lastError,
    send,
    enqueue,
    skip,
    stop,
    emergencyStop,
    toggleLoadMode,
    loadAdvance,
    requestStatus,
    reconnect: connect,
  }), [config, updateConfig, lastStatus, connectionState, lastError, send, enqueue, skip, stop, emergencyStop, toggleLoadMode, loadAdvance, requestStatus, connect]);

  return (
    <RockolaContext.Provider value={value}>
      {children}
    </RockolaContext.Provider>
  );
}

export function useRockola(): RockolaContextValue {
  const ctx = useContext(RockolaContext);
  if (!ctx) throw new Error('useRockola must be used within RockolaProvider');
  return ctx;
}
