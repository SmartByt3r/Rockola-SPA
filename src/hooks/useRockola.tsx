import { createContext, useContext, useState, useCallback, useMemo } from 'react';
import type { ReactNode } from 'react';
import type { RockolaStatus, WsCommand, RockolaConfig } from '../types';
import { DEFAULT_CONFIG } from '../types';
import { useTransport, type ConnectionState } from '../hooks/useTransport';
import { incrementPlayCount } from '../lib/playStats';
import { isNativePlatform } from '../lib/platform';

const STORAGE_KEY = 'rockola-config';

function getDefaultConfig(): RockolaConfig {
  if (isNativePlatform()) {
    return { ...DEFAULT_CONFIG, transport: 'ble' };
  }
  return { ...DEFAULT_CONFIG };
}

function loadConfig(): RockolaConfig {
  const defaults = getDefaultConfig();
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<RockolaConfig>;
      return {
        esp32Url: parsed.esp32Url ?? defaults.esp32Url,
        transport: parsed.transport ?? defaults.transport,
      };
    }
  } catch {
  }
  return defaults;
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
  scan: () => void;
  forget: () => void;
}

const RockolaContext = createContext<RockolaContextValue | null>(null);

export function RockolaProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<RockolaConfig>(loadConfig);

  const updateConfig = useCallback((newConfig: RockolaConfig) => {
    setConfig(newConfig);
    persistConfig(newConfig);
  }, []);

  const { connectionState, lastStatus, lastError, send, connect, scan, forget } = useTransport({
    type: config.transport,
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
    scan,
    forget,
  }), [config, updateConfig, lastStatus, connectionState, lastError, send, enqueue, skip, stop, emergencyStop, toggleLoadMode, loadAdvance, requestStatus, connect, scan, forget]);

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
