import { GameSettings } from '../types/game';

type MusicMode = 'none' | 'hub' | 'combat' | 'boss';

// Helper note frequencies (Hz)
const N = {
  _: 0,
  E2: 82.41, F2: 87.31, G2: 98.0, Gs2: 103.83, A2: 110.0, Bb2: 116.54, B2: 123.47,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, Gs3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, D4: 293.66, Ds4: 311.13, E4: 329.63, F4: 349.23, G4: 392.0, Gs4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0
} as const;

// Catchy upbeat 90s arcade space-shooter combat pattern (32 steps @ 165ms)
const COMBAT_LEAD: number[] = [
  N.A4, N._, N.C5, N.E5, N.G5, N._, N.E5, N.D5,
  N.C5, N._, N.A4, N.C5, N.D5, N.E5, N.D5, N._,
  N.F4, N._, N.A4, N.C5, N.E5, N._, N.D5, N.C5,
  N.B4, N.G4, N.B4, N.D5, N.E5, N._, N.G5, N.E5
];
const COMBAT_BASS: number[] = [
  N.A2, N.A3, N.A2, N.A3, N.A2, N.A3, N.G2, N.G3,
  N.F2, N.F3, N.F2, N.F3, N.F2, N.F3, N.E2, N.E3,
  N.D3, N.D3, N.F2, N.F3, N.C3, N.C3, N.E3, N.C3,
  N.G2, N.G3, N.G2, N.G3, N.E2, N.E3, N.Gs2, N.E3
];

// Chill, bouncy retro orbital hangar melody (16 steps @ 230ms)
const HUB_LEAD: number[] = [
  N.E4, N.G4, N.B4, N.D5, N.C5, N.B4, N.G4, N._,
  N.D4, N.F4, N.A4, N.C5, N.B4, N.A4, N.G4, N._
];
const HUB_BASS: number[] = [
  N.C3, N._, N.G2, N._, N.A2, N._, N.E2, N._,
  N.F2, N._, N.C3, N._, N.G2, N._, N.B2, N._
];

// INTENSE fast-tempo Phrygian metal/chiptune boss theme (32 steps @ 132ms)
const BOSS_LEAD: number[] = [
  N.E5, N.F5, N.E5, N.C5, N.E5, N.F5, N.G5, N.F5,
  N.E5, N.D5, N.C5, N.B4, N.C5, N.D5, N.E5, N._,
  N.E5, N.F5, N.E5, N.Gs4, N.A4, N.B4, N.C5, N.E5,
  N.F5, N.E5, N.D5, N.C5, N.B4, N.Gs4, N.E4, N.B4
];
const BOSS_BASS: number[] = [
  N.E2, N.E2, N.E3, N.E2, N.F2, N.F2, N.F3, N.F2,
  N.E2, N.E2, N.E3, N.E2, N.D3, N.C3, N.B2, N.A2,
  N.E2, N.E2, N.E3, N.E2, N.Gs2, N.Gs2, N.B2, N.Gs2,
  N.F2, N.F2, N.F3, N.E2, N.D3, N.B2, N.Gs2, N.E2
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private settings: GameSettings | null = null;
  private musicMode: MusicMode = 'none';
  private musicTimer: number | null = null;
  private musicSwitchTimer: number | null = null;
  private musicBus: GainNode | null = null;
  private stepIndex = 0;

  // Cached noise buffers to avoid allocating large AudioBuffers on mobile during bursts
  private smallExplosionBuffer: AudioBuffer | null = null;
  private largeExplosionBuffer: AudioBuffer | null = null;
  private snareBuffer: AudioBuffer | null = null;
  private lastSfxTime: Record<string, number> = {};

  public configure(settings: GameSettings): void {
    this.settings = settings;
    this.ensureContext();
    if (!this.ctx) return;
    if (!settings.musicEnabled) {
      this.stopMusicLoop();
      this.fadeMusicBus(0, 0.2);
    } else if (this.musicMode !== 'none' && this.musicTimer === null) {
      this.startMusicLoop(this.musicMode);
      this.fadeMusicBus(1, 0.3);
    }
  }

  public unlock(): void {
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (!this.settings) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && !this.musicBus) {
      // Dedicated music bus so tracks can fade in and out without clicks.
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 1;
      this.musicBus.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getRunningContext(): AudioContext | null {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return null;
    return ctx;
  }

  private canPlayThrottled(key: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = this.lastSfxTime[key] ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastSfxTime[key] = now;
    return true;
  }

  private getExplosionBuffer(ctx: AudioContext, large: boolean): AudioBuffer {
    const cached = large ? this.largeExplosionBuffer : this.smallExplosionBuffer;
    if (cached && cached.sampleRate === ctx.sampleRate) {
      return cached;
    }
    const duration = large ? 0.45 : 0.22;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / sampleCount, 1.5);
    }
    if (large) {
      this.largeExplosionBuffer = buffer;
    } else {
      this.smallExplosionBuffer = buffer;
    }
    return buffer;
  }

  private getSnareBuffer(ctx: AudioContext): AudioBuffer {
    if (this.snareBuffer && this.snareBuffer.sampleRate === ctx.sampleRate) {
      return this.snareBuffer;
    }
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * 0.075));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / sampleCount, 2.2);
    }
    this.snareBuffer = buffer;
    return buffer;
  }

  private getSfxGain(): number {
    if (!this.settings || !this.settings.sfxEnabled) return 0;
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.sfxVolume));
  }

  private getMusicGain(): number {
    if (!this.settings || !this.settings.musicEnabled) return 0;
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.musicVolume));
  }

  private fadeMusicBus(target: number, durationSec: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const now = ctx.currentTime;
    const from = Math.max(0.0001, this.musicBus.gain.value);
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(from, now);
    this.musicBus.gain.exponentialRampToValueAtTime(Math.max(0.0001, target), now + durationSec);
  }

  public setMusicMode(mode: MusicMode): void {
    if (this.musicMode === mode && this.musicTimer !== null) return;
    this.musicMode = mode;
    this.stepIndex = 0;

    if (this.musicSwitchTimer !== null) {
      window.clearTimeout(this.musicSwitchTimer);
      this.musicSwitchTimer = null;
    }

    // Fade the old track down, then start the new one and fade back in.
    this.fadeMusicBus(0, 0.18);
    this.stopMusicLoop();

    if (mode === 'none' || !this.settings?.musicEnabled) return;

    this.musicSwitchTimer = window.setTimeout(() => {
      this.musicSwitchTimer = null;
      if (this.musicMode !== mode || !this.settings?.musicEnabled) return;
      this.startMusicLoop(mode);
      this.fadeMusicBus(1, 0.35);
      if (mode === 'boss') this.playBossIntro();
    }, 190);
  }

  private playMusicVoice(
    ctx: AudioContext,
    type: OscillatorType,
    freq: number,
    gainPeak: number,
    durSec: number
  ): void {
    if (freq <= 0 || gainPeak <= 0.0005) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
    osc.connect(gain);
    gain.connect(this.musicBus ?? ctx.destination);
    osc.start(now);
    osc.stop(now + durSec + 0.01);
  }

  private playMusicKick(ctx: AudioContext, gainPeak: number): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.085);
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(gain);
    gain.connect(this.musicBus ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  private playMusicSnare(ctx: AudioContext, gainPeak: number, highpassHz = 1200): void {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getSnareBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpassHz, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus ?? ctx.destination);
    src.start(now);
  }

  private startMusicLoop(mode: MusicMode): void {
    const intervalMs = mode === 'boss' ? 132 : mode === 'combat' ? 165 : 230;
    const durSec = (intervalMs / 1000) * 0.92;

    this.musicTimer = window.setInterval(() => {
      const vol = this.getMusicGain();
      if (vol <= 0.001) return;
      const ctx = this.getRunningContext();
      if (!ctx) return;

      const step = this.stepIndex++;

      if (mode === 'boss') {
        const lead = BOSS_LEAD[step % BOSS_LEAD.length];
        const bass = BOSS_BASS[step % BOSS_BASS.length];
        // Aggressive sawtooth lead + power-fifth harmony on accents
        this.playMusicVoice(ctx, 'sawtooth', lead, vol * 0.055, durSec);
        if (step % 4 === 0 && lead > 0) {
          this.playMusicVoice(ctx, 'square', lead * 0.749, vol * 0.028, durSec * 0.85);
        }
        // Galloping sub bass
        this.playMusicVoice(ctx, 'square', bass, vol * 0.068, durSec * 0.85);
        // Intense double-time drums
        if (step % 2 === 0) {
          this.playMusicKick(ctx, vol * 0.11);
        }
        if (step % 4 === 2) {
          this.playMusicSnare(ctx, vol * 0.075, 950);
        } else if (step % 2 === 1) {
          this.playMusicSnare(ctx, vol * 0.028, 3600);
        }
      } else if (mode === 'combat') {
        const lead = COMBAT_LEAD[step % COMBAT_LEAD.length];
        const bass = COMBAT_BASS[step % COMBAT_BASS.length];
        // Fun bouncy 16-bit square melody + triangle bassline
        this.playMusicVoice(ctx, 'square', lead, vol * 0.048, durSec);
        this.playMusicVoice(ctx, 'triangle', bass, vol * 0.075, durSec * 0.9);
        // Crisp upbeat arcade groove
        if (step % 4 === 0) {
          this.playMusicKick(ctx, vol * 0.085);
        } else if (step % 4 === 2) {
          this.playMusicSnare(ctx, vol * 0.048, 1600);
        } else if (step % 2 === 1) {
          this.playMusicSnare(ctx, vol * 0.018, 4200);
        }
      } else {
        const lead = HUB_LEAD[step % HUB_LEAD.length];
        const bass = HUB_BASS[step % HUB_BASS.length];
        this.playMusicVoice(ctx, 'triangle', lead, vol * 0.048, durSec * 1.1);
        this.playMusicVoice(ctx, 'sine', bass, vol * 0.065, durSec * 1.15);
      }
    }, intervalMs);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playShoot(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001 || !this.canPlayThrottled('shoot', 50)) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(680, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(210, ctx.currentTime + 0.08);

    gain.gain.setValueAtTime(vol * 0.065, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.085);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  }

  public playHit(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001 || !this.canPlayThrottled('hit', 40)) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(65, ctx.currentTime + 0.12);

    gain.gain.setValueAtTime(vol * 0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.125);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.13);
  }

  public playLaser(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001 || !this.canPlayThrottled('laser', 140)) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(vol * 0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.27);
  }

  public playExplosion(large = false): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    if (!large && !this.canPlayThrottled('explosion', 45)) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const duration = large ? 0.45 : 0.22;
    const buffer = this.getExplosionBuffer(ctx, large);

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(large ? 520 : 880, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol * (large ? 0.24 : 0.14), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  public playCoin(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001 || !this.canPlayThrottled('coin', 50)) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, ctx.currentTime);
    osc.frequency.setValueAtTime(1318.51, ctx.currentTime + 0.055);

    gain.gain.setValueAtTime(vol * 0.09, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
  }

  public playPowerUp(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001 || !this.canPlayThrottled('powerup', 80)) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const t = ctx.currentTime + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(vol * 0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  public playAbility(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001 || !this.canPlayThrottled('ability', 80)) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(920, ctx.currentTime + 0.22);

    gain.gain.setValueAtTime(vol * 0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  }

  /** Short dramatic sting when a boss encounter starts. */
  private playBossIntro(): void {
    const vol = this.getMusicGain();
    if (vol <= 0.001) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;
    const notes = [164.81, 138.59, 110.0];
    notes.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(vol * 0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.34);
      osc.connect(gain);
      gain.connect(this.musicBus ?? ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  public playEnemyShot(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001 || !this.canPlayThrottled('enemyshot', 110)) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(320, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(vol * 0.035, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.11);
  }

  public playPlayerHit(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001 || !this.canPlayThrottled('playerhit', 90)) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(48, ctx.currentTime + 0.22);
    gain.gain.setValueAtTime(vol * 0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  }

  public playWaveClear(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001 || !this.canPlayThrottled('waveclear', 400)) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(vol * 0.05, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.23);
    });
  }

  public playBossWarning(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    [0, 0.28, 0.56].forEach((offset, idx) => {
      const start = ctx.currentTime + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(idx === 2 ? 330 : 220, start);
      gain.gain.setValueAtTime(vol * 0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.23);
    });
  }

  public playMissile(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001 || !this.canPlayThrottled('missile', 200)) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(2600, ctx.currentTime + 0.18);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(760, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(vol * 0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.2);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.21);
  }

  /** Deep multi-layer atomic detonation for the NUKE ultimate. */
  public playNuke(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.getExplosionBuffer(ctx, true);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(55, now + 1.9);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol * 0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(120, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.5);
    subGain.gain.setValueAtTime(vol * 0.4, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.7);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 1.8);

    const blast = ctx.createOscillator();
    const blastGain = ctx.createGain();
    blast.type = 'sawtooth';
    blast.frequency.setValueAtTime(700, now);
    blast.frequency.exponentialRampToValueAtTime(60, now + 0.6);
    blastGain.gain.setValueAtTime(vol * 0.14, now);
    blastGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
    blast.connect(blastGain);
    blastGain.connect(ctx.destination);
    blast.start(now);
    blast.stop(now + 0.75);
  }

  /** Rising alert for incoming challenge waves. */
  public playChallengeWarning(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;
    [0, 0.16, 0.32].forEach((offset, i) => {
      const start = ctx.currentTime + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(330 + i * 110, start);
      gain.gain.setValueAtTime(vol * 0.06, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.15);
    });
  }

  public playClick(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    gain.gain.setValueAtTime(vol * 0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  }

  public playPurchase(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      const start = ctx.currentTime + i * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(vol * 0.1, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.19);
    });
  }
}

export const soundEngine = new SoundEngine();
