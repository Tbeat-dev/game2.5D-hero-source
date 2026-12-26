import { AudioDecodePriority, AudioDecodeQueue, type AudioDecodeQueueStats } from './audioDecodeQueue';
import { globalPerfMetrics } from './perfMetrics';

export interface MatchSoundPreloadRequest {
  playerCoreUrls: readonly string[];
  playerVoiceUrls?: readonly string[];
  otherSfxUrls?: readonly string[];
  otherVoiceUrls?: readonly string[];
}

export class SoundFX {
  private ctx: AudioContext | null = null;
  private muted = false;
  private clipPools = new Map<string, HTMLAudioElement[]>();
  private activeVoices = new Map<string, { el: HTMLAudioElement; priority: number }>();
  private activeBufferVoices = new Map<string, { src: AudioBufferSourceNode; priority: number }>();
  private clipVoiceSeq = 0;
  private decodedBuffers = new Map<string, AudioBuffer>();
  private decodingUrls = new Set<string>();
  private readonly decodeQueue = new AudioDecodeQueue();
  private idleDrainTimer: number | null = null;
  private voiceCooldowns = new Map<string, number>();
  private noiseBufferCache = new Map<string, AudioBuffer>();
  private swingNoiseBuffer: AudioBuffer | null = null;
  private lastCritAudioTime = -1;
  private lastLootAudioTime = -1;
  private lootPitchCombo = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (m) this.stopAllVoices();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) this.stopAllVoices();
    return this.muted;
  }

  public stopAllVoices(): void {
    for (const active of this.activeVoices.values()) {
      try {
        active.el.pause();
        active.el.currentTime = 0;
      } catch {
        // Ignore audio state errors
      }
    }
    this.activeVoices.clear();
    for (const active of this.activeBufferVoices.values()) {
      try {
        active.src.stop();
      } catch {
        // Ignore already-stopped source errors
      }
    }
    this.activeBufferVoices.clear();
  }

  public getActiveVoiceCount(): number {
    return this.activeVoices.size + this.activeBufferVoices.size;
  }

  public dispose(): void {
    if (this.idleDrainTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.idleDrainTimer);
      this.idleDrainTimer = null;
    }
    this.stopAllVoices();
  }

  private decodeUrlIntoWebAudio(url: string, priority: AudioDecodePriority = AudioDecodePriority.OTHER_SFX): void {
    if (
      !url ||
      this.decodedBuffers.has(url) ||
      this.decodingUrls.has(url) ||
      typeof fetch === 'undefined'
    ) {
      return;
    }
    const ctx = this.ctx;
    if (!ctx) {
      this.decodeQueue.enqueue(url, priority);
      return;
    }
    // Never trigger decode bursts while a player skill cast window is actively being measured/played
    if (globalPerfMetrics.isInCastWindow()) {
      this.decodeQueue.enqueue(url, priority);
      this.scheduleIdleDecodeDrain();
      return;
    }
    this.decodingUrls.add(url);
    void fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => {
        if (!buf) return null;
        globalPerfMetrics.recordDecodeAudioData();
        return ctx.decodeAudioData(buf);
      })
      .then((decoded) => {
        if (decoded) {
          this.decodedBuffers.set(url, decoded);
        }
      })
      .catch(() => {
        // Ignore decode errors; HTMLAudioElement fallback remains safe
      })
      .finally(() => {
        this.decodingUrls.delete(url);
        this.scheduleIdleDecodeDrain();
      });
  }

  private scheduleIdleDecodeDrain(): void {
    if (typeof window === 'undefined' || this.idleDrainTimer !== null) return;
    if (!this.ctx || this.decodeQueue.size() === 0) return;
    this.idleDrainTimer = window.setTimeout(() => {
      this.idleDrainTimer = null;
      this.drainIdleDecodeBatch(1);
    }, 80);
  }

  private drainIdleDecodeBatch(maxItems = 1): void {
    if (!this.ctx || this.decodeQueue.size() === 0) return;
    if (globalPerfMetrics.isInCastWindow()) {
      this.scheduleIdleDecodeDrain();
      return;
    }
    if (this.decodingUrls.size >= 2) {
      this.scheduleIdleDecodeDrain();
      return;
    }
    const batch = this.decodeQueue.takeNext(maxItems);
    for (let i = 0; i < batch.length; i++) {
      this.decodeUrlIntoWebAudio(batch[i].url, batch[i].priority);
    }
    if (this.decodeQueue.size() > 0) {
      this.scheduleIdleDecodeDrain();
    }
  }

  public preloadTankSounds(urls: string[]): void {
    for (const url of urls) {
      if (!url) continue;
      this.decodeQueue.enqueue(url, AudioDecodePriority.OTHER_SFX);
    }
    this.scheduleIdleDecodeDrain();
  }

  public preloadMatchSounds(req: MatchSoundPreloadRequest): void {
    this.decodeQueue.enqueueBatch(req.playerCoreUrls, AudioDecodePriority.PLAYER_CORE);
    if (req.playerVoiceUrls) {
      this.decodeQueue.enqueueBatch(req.playerVoiceUrls, AudioDecodePriority.PLAYER_VOICE);
    }
    if (req.otherSfxUrls) {
      this.decodeQueue.enqueueBatch(req.otherSfxUrls, AudioDecodePriority.OTHER_SFX);
    }
    if (req.otherVoiceUrls) {
      this.decodeQueue.enqueueBatch(req.otherVoiceUrls, AudioDecodePriority.OTHER_VOICE);
    }
    this.scheduleIdleDecodeDrain();
  }

  public getDecodeStats(): AudioDecodeQueueStats & { decodedCount: number; inFlightCount: number } {
    return {
      ...this.decodeQueue.getStats(),
      decodedCount: this.decodedBuffers.size,
      inFlightCount: this.decodingUrls.size,
    };
  }

  private ensureFallbackPool(url: string): HTMLAudioElement[] | null {
    if (typeof Audio === 'undefined') return null;
    let pool = this.clipPools.get(url);
    if (!pool) {
      const el = new Audio(url);
      el.preload = 'auto';
      pool = [el];
      this.clipPools.set(url, pool);
    }
    return pool;
  }

  public playClip(url: string | null | undefined, volume = 0.55): void {
    if (!url || this.muted) return;
    if (typeof navigator !== 'undefined' && navigator.userActivation && !navigator.userActivation.hasBeenActive) {
      return;
    }
    const ctx = this.ensureContext();
    if (ctx) {
      const buffer = this.decodedBuffers.get(url);
      if (buffer) {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value = Math.max(0, Math.min(1, volume));
        src.connect(gain);
        gain.connect(ctx.destination);
        const clipKey = `__clip__:${++this.clipVoiceSeq}`;
        src.onended = () => {
          if (this.activeBufferVoices.get(clipKey)?.src === src) {
            this.activeBufferVoices.delete(clipKey);
          }
        };
        this.activeBufferVoices.set(clipKey, { src, priority: 0 });
        src.start(0);
        return;
      }
      this.decodeQueue.enqueue(url, AudioDecodePriority.PLAYER_CORE);
      this.scheduleIdleDecodeDrain();
    }
    const pool = this.ensureFallbackPool(url);
    if (!pool || pool.length === 0) return;
    const free = pool[0];
    try {
      free.currentTime = 0;
      free.volume = Math.max(0, Math.min(1, volume));
      void free.play().catch(() => {});
    } catch {
      // Ignore autoplay blocks
    }
  }

  public playVoice(
    channelKey: string,
    url: string | null | undefined,
    opts?: {
      volume?: number;
      priority?: number;
      cooldownMs?: number;
      cooldownKey?: string;
    }
  ): boolean {
    if (!url || this.muted) return false;
    if (typeof navigator !== 'undefined' && navigator.userActivation && !navigator.userActivation.hasBeenActive) {
      return false;
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const cooldownMs = opts?.cooldownMs ?? 0;
    const cdKey = opts?.cooldownKey ?? channelKey;
    if (cooldownMs > 0) {
      const nextAllowed = this.voiceCooldowns.get(cdKey) ?? 0;
      if (now < nextAllowed) return false;
    }

    const priority = opts?.priority ?? 1;
    const ctx = this.ensureContext();
    if (ctx) {
      const buffer = this.decodedBuffers.get(url);
      if (!buffer) {
        this.decodeQueue.enqueue(url, AudioDecodePriority.PLAYER_VOICE);
        this.scheduleIdleDecodeDrain();
        return false;
      }
      const activeBuf = this.activeBufferVoices.get(channelKey);
      if (activeBuf) {
        if (priority <= activeBuf.priority) return false;
        try {
          activeBuf.src.stop();
        } catch {
          // Ignore already stopped
        }
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = Math.max(0, Math.min(1, opts?.volume ?? 0.72));
      src.connect(gain);
      gain.connect(ctx.destination);
      src.onended = () => {
        if (this.activeBufferVoices.get(channelKey)?.src === src) {
          this.activeBufferVoices.delete(channelKey);
        }
      };
      this.activeBufferVoices.set(channelKey, { src, priority });
      if (cooldownMs > 0) {
        this.voiceCooldowns.set(cdKey, now + cooldownMs);
      }
      src.start(0);
      return true;
    }

    const current = this.activeVoices.get(channelKey);
    if (current && !current.el.paused && !current.el.ended) {
      if (priority <= current.priority) {
        return false;
      }
      try {
        current.el.pause();
        current.el.currentTime = 0;
      } catch {
        // Ignore audio state errors
      }
    }

    const pool = this.ensureFallbackPool(url);
    if (!pool || pool.length === 0) return false;

    const free = pool[0];
    try {
      free.currentTime = 0;
      free.volume = Math.max(0, Math.min(1, opts?.volume ?? 0.72));
      this.activeVoices.set(channelKey, { el: free, priority });
      if (cooldownMs > 0) {
        this.voiceCooldowns.set(cdKey, now + cooldownMs);
      }
      void free.play().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private jitter(base: number, pct = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  public playSwing(comboStep: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (!this.swingNoiseBuffer || this.swingNoiseBuffer.sampleRate !== ctx.sampleRate) {
      const bufferSize = Math.floor(ctx.sampleRate * 0.14);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      this.swingNoiseBuffer = buffer;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = this.swingNoiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startFreq = comboStep === 3 ? 680 : 950 + comboStep * 140;
    filter.frequency.setValueAtTime(this.jitter(startFreq), now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.13);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(comboStep === 3 ? 0.22 : 0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playHit(heavy = false, volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(this.jitter(heavy ? 185 : 230), now);
    osc.frequency.exponentialRampToValueAtTime(48, now + (heavy ? 0.16 : 0.1));

    const gain = ctx.createGain();
    gain.gain.setValueAtTime((heavy ? 0.24 : 0.16) * Math.max(0, Math.min(1.2, volumeScale)), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.17 : 0.11));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (heavy ? 0.18 : 0.12));
  }

  public playDash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.jitter(290), now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.12);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playOrbCast(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const volume = Math.max(0, Math.min(1.2, volumeScale));

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.jitter(440), now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14 * volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playPlayerHurt(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.2);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playChestOpen(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + idx * 0.065);
      gain.gain.linearRampToValueAtTime(0.14, now + idx * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.3);
    });
  }

  public playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.13, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.46);
    });
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const key = `${ctx.sampleRate}:${length}`;
    const cached = this.noiseBufferCache.get(key);
    if (cached) return cached;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBufferCache.set(key, buffer);
    return buffer;
  }

  public playThorChainBounce(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0, Math.min(1.2, volumeScale));

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(this.jitter(920, 0.1), now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.085);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playThorHammerThrow(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0, Math.min(1.0, volumeScale));

    // Heavy hammer launch whoosh
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.jitter(270), now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 0.19);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.13 * vol, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);

    // Electric wind crackle
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.22);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(680, now + 0.2);
    filter.Q.value = 1.8;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.095 * vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }

  public playThorHammerDetonate(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0, Math.min(1.0, volumeScale));

    // Thunder boom
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(this.jitter(155), now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.34);
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(520, now);
    lpf.frequency.exponentialRampToValueAtTime(110, now + 0.34);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.15 * vol, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(lpf);
    lpf.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.37);

    // Electric shockwave crackle
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.26);
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'bandpass';
    hpf.frequency.setValueAtTime(1450, now);
    hpf.frequency.exponentialRampToValueAtTime(420, now + 0.25);
    hpf.Q.value = 1.1;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.11 * vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    noise.connect(hpf);
    hpf.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }

  public playThorFieldTick(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0, Math.min(1.0, volumeScale));

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.1);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(this.jitter(2200, 0.12), now);
    filter.frequency.exponentialRampToValueAtTime(880, now + 0.09);
    filter.Q.value = 2.0;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.058 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playThorRCast(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0, Math.min(1.0, volumeScale));

    // Rising sky-storm charge leading into the 0.6s thunderbolt impact
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.54);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.085 * vol, now + 0.12);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.57);

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.52);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(3200, now + 0.5);
    filter.Q.value = 2.4;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.065 * vol, now + 0.18);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }

  public playThorRStrike(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0, Math.min(1.0, volumeScale));

    // Sharp lightning snap transient
    const crack = ctx.createBufferSource();
    crack.buffer = this.createNoiseBuffer(ctx, 0.16);
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'highpass';
    crackFilter.frequency.setValueAtTime(1400, now);
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.16 * vol, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(ctx.destination);
    crack.start(now);

    // Rolling thunder rumble
    const rumble = ctx.createBufferSource();
    rumble.buffer = this.createNoiseBuffer(ctx, 0.68);
    const rumbleFilter = ctx.createBiquadFilter();
    rumbleFilter.type = 'lowpass';
    rumbleFilter.frequency.setValueAtTime(480, now);
    rumbleFilter.frequency.exponentialRampToValueAtTime(85, now + 0.64);
    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.15 * vol, now);
    rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + 0.66);
    rumble.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    rumbleGain.connect(ctx.destination);
    rumble.start(now);

    // Sub-bass thunder slam
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.52);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.16 * vol, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.56);
  }

  public playThorMarkStun(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0, Math.min(1.2, volumeScale));

    [680, 1020].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'square' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.35, now + 0.17);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime((i === 0 ? 0.1 : 0.12) * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    });
  }

  public playSummonerHeal(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.1, Math.min(1.2, volumeScale));

    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.04);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.04, now + i * 0.04 + 0.24);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + i * 0.04);
      gain.gain.linearRampToValueAtTime(0.09 * vol, now + i * 0.04 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.29);
    });
  }

  public playSummonerFlash(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.1, Math.min(1.2, volumeScale));

    const snap = ctx.createBufferSource();
    snap.buffer = this.createNoiseBuffer(ctx, 0.14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(620, now + 0.13);
    filter.Q.value = 1.6;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.22 * vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    snap.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    snap.start(now);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.16 * vol, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playDoraemonBasic(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.11);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playDoraemonTrap(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    [520, 780, 1040].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + i * 0.045 + 0.14);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.08 * vol, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.19);
    });
  }

  public playDoraemonSpace(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.36);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.36);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.39);
  }

  public playDoraemonPortal(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.035);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + i * 0.035 + 0.22);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.09 * vol, now + i * 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.035 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.035);
      osc.stop(now + i * 0.035 + 0.26);
    });
  }

  public playDoraemonReaction(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    [740, 1110, 1480].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.02);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.22);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12 * vol, now + i * 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.02);
      osc.stop(now + 0.25);
    });
  }

  public playDoraemonFlight(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.24);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public playLuffyPunch(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.13);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playLuffyGatling(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    [0, 0.055, 0.11].forEach((offset) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(340, now + offset);
      osc.frequency.exponentialRampToValueAtTime(110, now + offset + 0.06);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12 * vol, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.075);
    });
  }

  public playLuffyGiant(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.36);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.36);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.26 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playSasukeChidori(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    [1250, 1840].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.42, now + 0.22);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.09 * vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    });
  }

  public playSasukeSusanoo(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    [220, 330, 523.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.03);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.34);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.11 * vol, now + i * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.03);
      osc.stop(now + 0.38);
    });
  }

  public playSasukeIndra(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.42);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  public playSasukeCounter(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    [660, 990].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.04);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + i * 0.04 + 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.11 * vol, now + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.19);
    });
  }

  public playCrit(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastCritAudioTime < 0.04) return;
    this.lastCritAudioTime = now;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    const snapOsc = ctx.createOscillator();
    snapOsc.type = 'triangle';
    snapOsc.frequency.setValueAtTime(this.jitter(1180, 0.05), now);
    snapOsc.frequency.exponentialRampToValueAtTime(340, now + 0.085);
    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.18 * vol, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    snapOsc.connect(snapGain);
    snapGain.connect(ctx.destination);
    snapOsc.start(now);
    snapOsc.stop(now + 0.1);

    const biteOsc = ctx.createOscillator();
    biteOsc.type = 'sawtooth';
    biteOsc.frequency.setValueAtTime(this.jitter(520, 0.06), now);
    biteOsc.frequency.exponentialRampToValueAtTime(155, now + 0.12);
    const biteGain = ctx.createGain();
    biteGain.gain.setValueAtTime(0.15 * vol, now);
    biteGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    biteOsc.connect(biteGain);
    biteGain.connect(ctx.destination);
    biteOsc.start(now);
    biteOsc.stop(now + 0.135);
  }

  public playLootPickup(kind: 'exp' | 'gold' | 'heal' | 'buff' = 'exp'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastLootAudioTime < 0.032) return;
    if (now - this.lastLootAudioTime < 0.45) {
      this.lootPitchCombo = Math.min(6, this.lootPitchCombo + 1);
    } else {
      this.lootPitchCombo = 0;
    }
    this.lastLootAudioTime = now;

    const baseFreq =
      kind === 'gold' ? 880 : kind === 'heal' ? 740 : kind === 'buff' ? 987.77 : 659.25;
    const pitchStep = 1 + this.lootPitchCombo * 0.05;
    const startFreq = baseFreq * pitchStep;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 1.42, now + 0.09);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playLevelUp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.075;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.015, t0 + 0.28);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.14, t0 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }

  public playShrineActivate(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [440, 659.25, 987.77];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.055;
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.02, t0 + 0.36);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.11, t0 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.42);
    });
  }

  public playPortalOpen(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const surgeOsc = ctx.createOscillator();
    surgeOsc.type = 'sawtooth';
    surgeOsc.frequency.setValueAtTime(130, now);
    surgeOsc.frequency.exponentialRampToValueAtTime(420, now + 0.38);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(360, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.38);

    const surgeGain = ctx.createGain();
    surgeGain.gain.setValueAtTime(0.001, now);
    surgeGain.gain.linearRampToValueAtTime(0.15, now + 0.08);
    surgeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

    surgeOsc.connect(filter);
    filter.connect(surgeGain);
    surgeGain.connect(ctx.destination);
    surgeOsc.start(now);
    surgeOsc.stop(now + 0.48);

    [523.25, 783.99, 1046.5].forEach((freq, idx) => {
      const t0 = now + 0.14 + idx * 0.05;
      const chime = ctx.createOscillator();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(freq, t0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.1, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
      chime.connect(gain);
      gain.connect(ctx.destination);
      chime.start(t0);
      chime.stop(t0 + 0.36);
    });
  }

  public playBossWarning(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.24].forEach((offset, idx) => {
      const t0 = now + offset;
      const base = idx === 0 ? 118 : 96;

      const drum = ctx.createOscillator();
      drum.type = 'triangle';
      drum.frequency.setValueAtTime(base, t0);
      drum.frequency.exponentialRampToValueAtTime(48, t0 + 0.24);

      const horn = ctx.createOscillator();
      horn.type = 'sawtooth';
      horn.frequency.setValueAtTime(base * 1.5, t0);
      horn.frequency.exponentialRampToValueAtTime(base * 1.12, t0 + 0.28);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, t0);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.22, t0 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);

      drum.connect(gain);
      horn.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      drum.start(t0);
      drum.stop(t0 + 0.34);
      horn.start(t0);
      horn.stop(t0 + 0.34);
    });
  }

  public playPerfectDodge(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    const whoosh = ctx.createOscillator();
    whoosh.type = 'sine';
    whoosh.frequency.setValueAtTime(680, now);
    whoosh.frequency.exponentialRampToValueAtTime(1480, now + 0.14);

    const chime = ctx.createOscillator();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(1174.66, now + 0.03);
    chime.frequency.exponentialRampToValueAtTime(1567.98, now + 0.16);

    const whooshGain = ctx.createGain();
    whooshGain.gain.setValueAtTime(0.001, now);
    whooshGain.gain.linearRampToValueAtTime(0.16 * vol, now + 0.015);
    whooshGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    const chimeGain = ctx.createGain();
    chimeGain.gain.setValueAtTime(0.001, now + 0.03);
    chimeGain.gain.linearRampToValueAtTime(0.12 * vol, now + 0.045);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    whoosh.connect(whooshGain);
    whooshGain.connect(ctx.destination);
    chime.connect(chimeGain);
    chimeGain.connect(ctx.destination);

    whoosh.start(now);
    whoosh.stop(now + 0.17);
    chime.start(now + 0.03);
    chime.stop(now + 0.19);
  }

  public playStaggerBreak(volumeScale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1.2, volumeScale));

    const shatter = ctx.createOscillator();
    shatter.type = 'triangle';
    shatter.frequency.setValueAtTime(1460, now);
    shatter.frequency.exponentialRampToValueAtTime(520, now + 0.16);

    const shatterGain = ctx.createGain();
    shatterGain.gain.setValueAtTime(0.2 * vol, now);
    shatterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    shatter.connect(shatterGain);
    shatterGain.connect(ctx.destination);
    shatter.start(now);
    shatter.stop(now + 0.19);

    const boom = ctx.createOscillator();
    boom.type = 'sawtooth';
    boom.frequency.setValueAtTime(155, now);
    boom.frequency.exponentialRampToValueAtTime(42, now + 0.34);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.34);

    const boomGain = ctx.createGain();
    boomGain.gain.setValueAtTime(0.24 * vol, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    boom.connect(filter);
    filter.connect(boomGain);
    boomGain.connect(ctx.destination);
    boom.start(now);
    boom.stop(now + 0.37);
  }
}
