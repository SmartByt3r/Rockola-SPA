import { useEffect, useRef, useCallback, useState } from 'react';
import type { RockolaStatus, WsCommand, WsMessage } from '../types';
import { isWsError } from '../types';
import { isNativePlatform } from '../lib/platform';

export type ConnectionState = 'disconnected' | 'connecting' | 'connected';

const RECONNECT_DELAYS = [1000, 2000, 4000, 8000, 10000] as const;

interface UseWebSocketOptions {
  url: string;
  onStatus?: (status: RockolaStatus) => void;
  onError?: (error: string) => void;
}

interface UseWebSocketReturn {
  connectionState: ConnectionState;
  lastStatus: RockolaStatus | null;
  lastError: string | null;
  send: (command: WsCommand) => void;
  disconnect: () => void;
  connect: () => void;
}

function resolveWebSocketUrl(url: string): string | null {
  if (!url) return null;
  if (url.startsWith('ws://') || url.startsWith('wss://')) return url;

  const isRelative = url.startsWith('/') || !url.includes('://');
  if (isRelative && isNativePlatform()) return null;

  const path = url.startsWith('/') ? url : `/${url}`;
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${path}`;
}

export function useWebSocket({ url, onStatus, onError }: UseWebSocketOptions): UseWebSocketReturn {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attemptRef = useRef(0);
  const intentionalCloseRef = useRef(false);

  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');
  const [lastStatus, setLastStatus] = useState<RockolaStatus | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const onStatusRef = useRef(onStatus);
  const onErrorRef = useRef(onError);
  onStatusRef.current = onStatus;
  onErrorRef.current = onError;

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const scheduleReconnect = useCallback(() => {
    if (intentionalCloseRef.current) return;
    clearReconnectTimer();

    const delayIndex = Math.min(attemptRef.current, RECONNECT_DELAYS.length - 1);
    const delay = RECONNECT_DELAYS[delayIndex];
    attemptRef.current++;

    reconnectTimerRef.current = setTimeout(() => {
      reconnectTimerRef.current = null;
      connectWs();
    }, delay);
  }, [clearReconnectTimer]);

  const connectWs = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onmessage = null;
      wsRef.current.onerror = null;
      wsRef.current.onclose = null;
      if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }

    if (!url) {
      setConnectionState('disconnected');
      return;
    }

    const resolvedUrl = resolveWebSocketUrl(url);

    if (!resolvedUrl) {
      setConnectionState('disconnected');
      setLastError('En la app nativa, configura la IP del ESP32 (ej. ws://192.168.1.100/ws).');
      return;
    }

    if (location.protocol === 'https:' && resolvedUrl.startsWith('ws://')) {
      setConnectionState('disconnected');
      setLastError('No se puede conectar a ws:// desde HTTPS. Abre la app desde http:// en tu red local.');
      return;
    }

    intentionalCloseRef.current = false;
    setConnectionState('connecting');

    const ws = new WebSocket(resolvedUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnectionState('connected');
      attemptRef.current = 0;
      setLastError(null);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as WsMessage;
        if (isWsError(msg)) {
          setLastError(msg.error);
          onErrorRef.current?.(msg.error);
        } else {
          setLastStatus(msg);
          setLastError(null);
          onStatusRef.current?.(msg);
        }
      } catch {
        setLastError('Invalid JSON from ESP32');
      }
    };

    ws.onerror = () => {
      setLastError('WebSocket error');
    };

    ws.onclose = () => {
      wsRef.current = null;
      setConnectionState('disconnected');
      scheduleReconnect();
    };
  }, [url, scheduleReconnect]);

  const disconnect = useCallback(() => {
    intentionalCloseRef.current = true;
    clearReconnectTimer();
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
      wsRef.current = null;
    }
    setConnectionState('disconnected');
  }, [clearReconnectTimer]);

  const connect = useCallback(() => {
    attemptRef.current = 0;
    connectWs();
  }, [connectWs]);

  const send = useCallback((command: WsCommand) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(command));
    }
  }, []);

  useEffect(() => {
    connectWs();
    return () => {
      intentionalCloseRef.current = true;
      clearReconnectTimer();
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connectWs, clearReconnectTimer]);

  return { connectionState, lastStatus, lastError, send, disconnect, connect };
}
