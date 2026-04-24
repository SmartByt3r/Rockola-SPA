import { useEffect, useRef, useCallback, useState } from 'react';
import type { RockolaStatus, WsCommand, WsMessage } from '../types/rockola';
import { isWsError } from '../types/rockola';
import type { TransportType, TransportState, Transport } from '../types/transport';
import { WebSocketTransport } from '../lib/transport/websocket';
import { BleTransport } from '../lib/transport/ble';

interface UseTransportOptions {
  type: TransportType;
  url: string;
  onStatus?: (status: RockolaStatus) => void;
  onError?: (error: string) => void;
}

interface UseTransportReturn {
  connectionState: TransportState;
  lastStatus: RockolaStatus | null;
  lastError: string | null;
  send: (command: WsCommand) => void;
  disconnect: () => void;
  connect: () => void;
  scan: () => void;
  forget: () => void;
}

export type { TransportState as ConnectionState };

export function useTransport({ type, url, onStatus, onError }: UseTransportOptions): UseTransportReturn {
  const transportRef = useRef<Transport | null>(null);
  const [connectionState, setConnectionState] = useState<TransportState>('disconnected');
  const [lastStatus, setLastStatus] = useState<RockolaStatus | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const onStatusRef = useRef(onStatus);
  const onErrorRef = useRef(onError);
  onStatusRef.current = onStatus;
  onErrorRef.current = onError;

  const createTransport = useCallback((transportType: TransportType, wsUrl: string): Transport => {
    const callbacks = {
      onStateChange: (state: TransportState) => setConnectionState(state),
      onMessage: (msg: WsMessage) => {
        if (isWsError(msg)) {
          setLastError(msg.error);
          onErrorRef.current?.(msg.error);
        } else {
          setLastStatus(msg);
          setLastError(null);
          onStatusRef.current?.(msg);
        }
      },
      onError: (error: string) => {
        setLastError(error);
        onErrorRef.current?.(error);
      },
    };

    if (transportType === 'ble') {
      return new BleTransport(callbacks);
    }
    return new WebSocketTransport(wsUrl, callbacks);
  }, []);

  useEffect(() => {
    const transport = createTransport(type, url);
    transportRef.current = transport;

    transport.connect();

    return () => {
      transport.destroy();
      transportRef.current = null;
    };
  }, [type, url, createTransport]);

  const send = useCallback((command: WsCommand) => {
    transportRef.current?.send(command);
  }, []);

  const disconnect = useCallback(() => {
    transportRef.current?.disconnect();
  }, []);

  const connect = useCallback(() => {
    transportRef.current?.connect();
  }, []);

  const scan = useCallback(() => {
    transportRef.current?.scan();
  }, []);

  const forget = useCallback(() => {
    transportRef.current?.forget();
  }, []);

  return { connectionState, lastStatus, lastError, send, disconnect, connect, scan, forget };
}
