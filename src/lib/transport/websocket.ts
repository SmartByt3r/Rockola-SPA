import type { WsCommand, WsMessage } from '../../types/rockola';
import { isWsError } from '../../types/rockola';
import type { Transport, TransportCallbacks } from '../../types/transport';
import { isNativePlatform } from '../platform';

const RECONNECT_DELAYS = [1000, 2000, 4000, 8000, 10000] as const;

function resolveWebSocketUrl(url: string): string | null {
  if (!url) return null;
  if (url.startsWith('ws://') || url.startsWith('wss://')) return url;

  const isRelative = url.startsWith('/') || !url.includes('://');
  if (isRelative && isNativePlatform()) return null;

  const path = url.startsWith('/') ? url : `/${url}`;
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${path}`;
}

export class WebSocketTransport implements Transport {
  readonly type = 'websocket' as const;

  private url: string;
  private callbacks: TransportCallbacks;
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private intentionalClose = false;
  private destroyed = false;

  constructor(url: string, callbacks: TransportCallbacks) {
    this.url = url;
    this.callbacks = callbacks;
  }

  connect(): void {
    this.cleanup();
    if (this.destroyed) return;

    if (!this.url) {
      this.callbacks.onStateChange('disconnected');
      return;
    }

    const resolvedUrl = resolveWebSocketUrl(this.url);

    if (!resolvedUrl) {
      this.callbacks.onStateChange('disconnected');
      this.callbacks.onError(
        'En la app nativa, configura la IP del ESP32 (ej. ws://192.168.1.100/ws).',
      );
      return;
    }

    if (location.protocol === 'https:' && resolvedUrl.startsWith('ws://')) {
      this.callbacks.onStateChange('disconnected');
      this.callbacks.onError(
        'No se puede conectar a ws:// desde HTTPS. Abre la app desde http:// en tu red local.',
      );
      return;
    }

    this.intentionalClose = false;
    this.callbacks.onStateChange('connecting');

    const ws = new WebSocket(resolvedUrl);
    this.ws = ws;

    ws.onopen = () => {
      this.callbacks.onStateChange('connected');
      this.attempt = 0;
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as WsMessage;
        if (isWsError(msg)) {
          this.callbacks.onError(msg.error);
        }
        this.callbacks.onMessage(msg);
      } catch {
        this.callbacks.onError('Invalid JSON from ESP32');
      }
    };

    ws.onerror = () => {
      this.callbacks.onError('WebSocket error');
    };

    ws.onclose = () => {
      this.ws = null;
      this.callbacks.onStateChange('disconnected');
      this.scheduleReconnect();
    };
  }

  disconnect(): void {
    this.intentionalClose = true;
    this.clearReconnectTimer();
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.callbacks.onStateChange('disconnected');
  }

  send(command: WsCommand): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(command));
    }
  }

  scan(): void {
    this.connect();
  }

  forget(): void { }

  destroy(): void {
    this.destroyed = true;
    this.disconnect();
  }

  private cleanup(): void {
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onerror = null;
      this.ws.onclose = null;
      if (
        this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING
      ) {
        this.ws.close();
      }
      this.ws = null;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.intentionalClose || this.destroyed) return;
    this.clearReconnectTimer();

    const delayIndex = Math.min(this.attempt, RECONNECT_DELAYS.length - 1);
    const delay = RECONNECT_DELAYS[delayIndex];
    this.attempt++;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }
}
