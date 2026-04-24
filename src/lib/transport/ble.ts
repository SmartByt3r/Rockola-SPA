import { BleClient, textToDataView, dataViewToText } from '@capacitor-community/bluetooth-le';
import type { WsCommand, WsMessage } from '../../types/rockola';
import { isWsError } from '../../types/rockola';
import type { Transport, TransportCallbacks } from '../../types/transport';

const ROCKOLA_SERVICE = '6b726f01-7262-4c61-a265-6e7669617200';
const COMMAND_CHAR = '6b726f02-7262-4c61-a265-6e7669617200';
const RESPONSE_CHAR = '6b726f03-7262-4c61-a265-6e7669617200';
const STATE_CHAR = '6b726f04-7262-4c61-a265-6e7669617200';
const DEVICE_NAME = 'Rockola';
const SAVED_DEVICE_KEY = 'rockola-ble-device';

const RECONNECT_DELAYS = [1000, 2000, 4000, 8000, 10000] as const;

function getSavedDeviceId(): string | null {
  return localStorage.getItem(SAVED_DEVICE_KEY);
}

function saveDeviceId(id: string): void {
  localStorage.setItem(SAVED_DEVICE_KEY, id);
}

function clearSavedDeviceId(): void {
  localStorage.removeItem(SAVED_DEVICE_KEY);
}

export class BleTransport implements Transport {
  readonly type = 'ble' as const;

  private callbacks: TransportCallbacks;
  private deviceId: string | null = null;
  private initialized = false;
  private destroyed = false;
  private intentionalClose = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;

  constructor(callbacks: TransportCallbacks) {
    this.callbacks = callbacks;
  }

  connect(): void {
    if (this.destroyed) return;
    this.intentionalClose = false;

    const savedId = getSavedDeviceId();
    if (savedId) {
      this.connectToDevice(savedId, true);
    }
  }

  scan(): void {
    if (this.destroyed) return;
    this.intentionalClose = false;
    this.connectWithPicker();
  }

  forget(): void {
    clearSavedDeviceId();
    this.disconnect();
  }

  disconnect(): void {
    this.intentionalClose = true;
    this.clearReconnectTimer();
    this.doDisconnect();
  }

  send(command: WsCommand): void {
    if (!this.deviceId) return;
    const data = textToDataView(JSON.stringify(command));
    BleClient.write(this.deviceId, ROCKOLA_SERVICE, COMMAND_CHAR, data).catch((err) => {
      this.callbacks.onError(err instanceof Error ? err.message : 'Error al enviar por BLE');
    });
  }

  destroy(): void {
    this.destroyed = true;
    this.disconnect();
  }

  private async ensureInitialized(): Promise<void> {
    if (!this.initialized) {
      await BleClient.initialize({ androidNeverForLocation: true });
      this.initialized = true;
    }
  }

  private async connectWithPicker(): Promise<void> {
    this.callbacks.onStateChange('connecting');

    try {
      await this.ensureInitialized();

      const device = await BleClient.requestDevice({
        services: [ROCKOLA_SERVICE],
        name: DEVICE_NAME,
      });

      if (this.destroyed || this.intentionalClose) return;

      await this.setupConnection(device.deviceId);
      saveDeviceId(device.deviceId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error de conexión BLE';
      this.callbacks.onError(msg);
      this.callbacks.onStateChange('disconnected');
    }
  }

  private async connectToDevice(targetId: string, isSavedAttempt: boolean): Promise<void> {
    this.callbacks.onStateChange('connecting');

    try {
      await this.ensureInitialized();

      await this.setupConnection(targetId);
      saveDeviceId(targetId);
    } catch {
      if (isSavedAttempt) {
        this.callbacks.onStateChange('disconnected');
        return;
      }

      this.callbacks.onStateChange('disconnected');
      if (!this.intentionalClose && !this.destroyed) {
        this.scheduleReconnect();
      }
    }
  }

  private async setupConnection(targetId: string): Promise<void> {
    this.deviceId = targetId;

    await BleClient.connect(this.deviceId, () => {
      this.deviceId = null;
      this.callbacks.onStateChange('disconnected');
      this.scheduleReconnect();
    });

    if (this.destroyed || this.intentionalClose) {
      await BleClient.disconnect(this.deviceId);
      this.deviceId = null;
      return;
    }

    await BleClient.startNotifications(
      this.deviceId,
      ROCKOLA_SERVICE,
      STATE_CHAR,
      (value) => this.handleNotification(value),
    );

    await BleClient.startNotifications(
      this.deviceId,
      ROCKOLA_SERVICE,
      RESPONSE_CHAR,
      (value) => this.handleNotification(value),
    );

    this.attempt = 0;
    this.callbacks.onStateChange('connected');
  }

  private async doDisconnect(): Promise<void> {
    const id = this.deviceId;
    this.deviceId = null;

    if (id) {
      try {
        await BleClient.stopNotifications(id, ROCKOLA_SERVICE, STATE_CHAR);
        await BleClient.stopNotifications(id, ROCKOLA_SERVICE, RESPONSE_CHAR);
      } catch { }
      try {
        await BleClient.disconnect(id);
      } catch { }
    }

    this.callbacks.onStateChange('disconnected');
  }

  private handleNotification(value: DataView): void {
    try {
      const json = dataViewToText(value);
      const msg = JSON.parse(json) as WsMessage;
      if (isWsError(msg)) {
        this.callbacks.onError(msg.error);
      }
      this.callbacks.onMessage(msg);
    } catch {
      this.callbacks.onError('JSON inválido desde BLE');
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

    const savedId = getSavedDeviceId();
    if (!savedId) return;

    const delayIndex = Math.min(this.attempt, RECONNECT_DELAYS.length - 1);
    const delay = RECONNECT_DELAYS[delayIndex];
    this.attempt++;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connectToDevice(savedId, false);
    }, delay);
  }
}
