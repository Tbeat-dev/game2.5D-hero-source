import type { SoundFX } from './audio';

export interface InputFrame {
  /** Keys currently held down on this frame (e.g. ['KeyD', 'Space']). */
  keys?: string[];
  /** Keys freshly pressed on this frame (edges). */
  pressed?: string[];
  /** World-space aim target X coordinate. */
  aimX?: number;
  /** World-space aim target Y coordinate. */
  aimY?: number;
  /** Explicit basic-attack hold flag (optional; mirrors Space/basicAttack key). */
  wantsBasic?: boolean;
  /** Analog movement vector X (-1..1). */
  mobileMoveX?: number;
  /** Analog movement vector Y (-1..1). */
  mobileMoveY?: number;
}

export interface InputScriptEntry {
  /** 0-based frame index at which this input state takes effect. */
  frame: number;
  /** Keys held starting at this frame (persists until changed by a later entry). */
  keys?: string[];
  /** One-shot keys pressed on this exact frame. */
  press?: string[];
  /** Optional world-space aim target starting at this frame. */
  aim?: { x: number; y: number };
  /** Optional explicit mobile movement vector starting at this frame. */
  mobileMove?: { x: number; y: number };
}

export interface InputSource {
  /** Returns input state for the given simulation frame, or null to keep manual events. */
  poll(frame: number): InputFrame | null;
  reset?(): void;
}

/**
 * Deterministic scripted InputSource for headless tests and golden replays.
 */
export class ScriptedInputSource implements InputSource {
  private readonly byFrame = new Map<number, InputScriptEntry[]>();
  private heldKeys: string[] = [];
  private aimX: number | undefined;
  private aimY: number | undefined;
  private mobileMoveX = 0;
  private mobileMoveY = 0;

  constructor(entries: InputScriptEntry[] = []) {
    for (const entry of entries) {
      const list = this.byFrame.get(entry.frame);
      if (list) {
        list.push(entry);
      } else {
        this.byFrame.set(entry.frame, [entry]);
      }
    }
  }

  public reset(): void {
    this.heldKeys = [];
    this.aimX = undefined;
    this.aimY = undefined;
    this.mobileMoveX = 0;
    this.mobileMoveY = 0;
  }

  public poll(frame: number): InputFrame {
    const entries = this.byFrame.get(frame);
    const pressed: string[] = [];
    if (entries) {
      for (const entry of entries) {
        if (entry.keys !== undefined) {
          this.heldKeys = [...entry.keys];
        }
        if (entry.press) {
          for (const k of entry.press) pressed.push(k);
        }
        if (entry.aim) {
          this.aimX = entry.aim.x;
          this.aimY = entry.aim.y;
        }
        if (entry.mobileMove) {
          this.mobileMoveX = entry.mobileMove.x;
          this.mobileMoveY = entry.mobileMove.y;
        }
      }
    }
    return {
      keys: [...this.heldKeys],
      pressed,
      aimX: this.aimX,
      aimY: this.aimY,
      mobileMoveX: this.mobileMoveX,
      mobileMoveY: this.mobileMoveY,
    };
  }
}

export type AudioSink = Pick<
  SoundFX,
  | 'isMuted'
  | 'setMuted'
  | 'toggleMute'
  | 'stopAllVoices'
  | 'preloadTankSounds'
  | 'playClip'
  | 'playVoice'
> &
  Partial<SoundFX>;

/**
 * Headless no-op AudioSink implementing the full SoundFX surface safely without AudioContext.
 */
export function createNoopAudioSink(): SoundFX {
  let muted = true;
  const noop = () => {};
  const stub: Record<string, unknown> = {
    isMuted: () => muted,
    setMuted: (m: boolean) => {
      muted = m;
    },
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
    stopAllVoices: noop,
    preloadTankSounds: noop,
    playClip: noop,
    playVoice: () => false,
  };
  return new Proxy(stub, {
    get(target, prop) {
      if (prop in target) return target[prop as string];
      if (typeof prop === 'string' && prop.startsWith('play')) return noop;
      return undefined;
    },
  }) as unknown as SoundFX;
}

export interface PlatformAdapter {
  canvas?: HTMLCanvasElement | null;
  input?: InputSource;
  audio?: SoundFX;
  /** Explicitly overrides browser DOM/window detection (defaults to `canvas !== null`). */
  isBrowser?: boolean;
  setBodyDataset?: (key: string, value: string | null) => void;
  focusCanvas?: () => void;
  blurActive?: () => void;
  isDocumentHidden?: () => boolean;
}
