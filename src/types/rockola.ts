import type { TransportType } from './transport';

export const FSM_STATES = [
  'HOMING',
  'IDLE',
  'RELEASING_BRAKE',
  'SEEKING',
  'BRAKING',
  'LOWERING_ARM',
  'PLAYING',
  'RAISING_ARM',
  'ERROR',
  'LOAD_HOMING',
  'LOAD_IDLE',
  'LOAD_RELEASING_BRAKE',
  'LOAD_SEEKING',
  'LOAD_BRAKING',
] as const;

export type FsmState = (typeof FSM_STATES)[number];

export const ERROR_CODES = [
  'NONE',
  'E_HOMING_TIMEOUT',
  'E_SEEK_TIMEOUT',
  'E_ARM_LOWER_TIMEOUT',
  'E_ARM_RAISE_TIMEOUT',
  'E_PLAY_TIMEOUT',
  'E_EMERGENCY_STOP',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface RockolaStatus {
  state: FsmState;
  disk: number;
  encoder: number;
  queueCount: number;
  queue: number[];
  errorCode: ErrorCode;
  freePlay: boolean;
  loading: boolean;
}

export interface WsError {
  error: string;
}

export type WsMessage = RockolaStatus | WsError;

export function isWsError(msg: WsMessage): msg is WsError {
  return 'error' in msg;
}

export type WsCommand =
  | { cmd: 'enqueue'; disk: number }
  | { cmd: 'status' }
  | { cmd: 'emergency_stop' }
  | { cmd: 'skip' }
  | { cmd: 'stop' }
  | { cmd: 'load_mode' }
  | { cmd: 'load_advance'; target: number };

export const DISK_MIN = 0;
export const DISK_MAX = 199;
export const SIDE_A_MAX = 99;
export const ENCODER_MAX = 99;
export const QUEUE_MAX = 20;

export function getDiskSide(disk: number): 'A' | 'B' {
  return disk <= SIDE_A_MAX ? 'A' : 'B';
}

export function getDiskEncoderPosition(disk: number): number {
  return disk <= SIDE_A_MAX ? disk : disk - 100;
}

export interface SongMetadata {
  disk: number;
  title: string;
  artist: string;
  album?: string;
  year?: number;
  genre?: string;
  coverUrl?: string;
}

export interface RockolaConfig {
  esp32Url: string;
  transport: TransportType;
}

export const DEFAULT_CONFIG: RockolaConfig = {
  esp32Url: '/ws',
  transport: 'websocket',
};
