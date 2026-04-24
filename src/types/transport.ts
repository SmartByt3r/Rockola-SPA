import type { WsCommand, WsMessage } from './rockola';

export type TransportType = 'websocket' | 'ble';

export type TransportState = 'disconnected' | 'connecting' | 'connected';

export interface TransportCallbacks {
  onStateChange: (state: TransportState) => void;
  onMessage: (msg: WsMessage) => void;
  onError: (error: string) => void;
}

export interface Transport {
  readonly type: TransportType;
  connect(): void;
  disconnect(): void;
  send(command: WsCommand): void;
  scan(): void;
  forget(): void;
  destroy(): void;
}

export interface TransportFactory {
  create(callbacks: TransportCallbacks): Transport;
}
