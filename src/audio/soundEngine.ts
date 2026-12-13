import { GameSettings } from '../types/game';

export type MusicMode =
  | 'none'
  | 'hub'
  | 'combat'
  | 'boss'
  | 'campaignBoss'
  | 'hardcore'
  | 'hardcoreBoss';

/** The mode the player is currently in. Hardcore always gets intense tracks. */
export type GameModeId =
  | 'classic'
  | 'timeAttack'
  | 'bossRush'
  | 'adventure'
  | 'hardcore'
  | 'training';

// Helper note frequencies (Hz)
function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

const N = {
  _: 0,
  E2: 82.41, F2: 87.31, G2: 98.0, Gs2: 103.83, A2: 110.0, Bb2: 116.54, B2: 123.47,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, Gs3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, D4: 293.66, Ds4: 311.13, E4: 329.63, F4: 349.23, G4: 392.0, Gs4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0,
  Bb5: 932.33, B5: 987.77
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

// Second regular track: slower, moodier D-minor cruise (32 steps @ 150ms)
const COMBAT_B_LEAD: number[] = [
  N.D5, N._, N.F5, N.A5, N.G5, N.F5, N.E5, N._,
  N.D5, N._, N.A4, N.D5, N.F5, N.E5, N.C5, N._,
  N.Bb4, N._, N.D5, N.F5, N.A5, N.G5, N.F5, N.E5,
  N.D5, N.C5, N.A4, N.F4, N.D4, N._, N.A4, N._
];
const COMBAT_B_BASS: number[] = [
  N.D3, N.D3, N.A2, N.D3, N.Bb2, N.Bb2, N.F2, N.Bb2,
  N.C3, N.C3, N.G2, N.C3, N.A2, N.A2, N.E2, N.A2,
  N.Bb2, N.Bb2, N.F2, N.Bb2, N.C3, N.C3, N.G2, N.C3,
  N.D3, N.D3, N.A2, N.D3, N.A2, N.E2, N.A2, N.D3
];

// Third regular track: fast E-minor chase (32 steps @ 176ms)
const COMBAT_C_LEAD: number[] = [
  N.E5, N.G5, N.B5, N.A5, N.G5, N.E5, N.D5, N.E5,
  N.G5, N.B5, N.D5, N.C5, N.B4, N.G4, N.A4, N.B4,
  N.E5, N.G5, N.B5, N.E5, N.D5, N.C5, N.B4, N.A4,
  N.G4, N.A4, N.B4, N.D5, N.E5, N.G5, N.E5, N._
];
const COMBAT_C_BASS: number[] = [
  N.E2, N.E3, N.B2, N.E3, N.C3, N.C3, N.G2, N.C3,
  N.D3, N.D3, N.A2, N.D3, N.B2, N.B2, N.G2, N.B2,
  N.E2, N.E3, N.B2, N.E3, N.C3, N.C3, N.G2, N.C3,
  N.A2, N.A2, N.E2, N.A2, N.B2, N.B2, N.E2, N.B2
];

// Hardcore combat A: relentless E-Phrygian alarm (32 steps @ 122ms)
const HARDCORE_LEAD: number[] = [
  N.E5, N.E5, N.F5, N.E5, N.G5, N.F5, N.E5, N.C5,
  N.E5, N.E5, N.F5, N.G5, N.A5, N.G5, N.F5, N.E5,
  N.E5, N.F5, N.E5, N.D5, N.C5, N.D5, N.E5, N.F5,
  N.G5, N.F5, N.E5, N.C5, N.B4, N.Gs4, N.E4, N.B4
];
const HARDCORE_BASS: number[] = [
  N.E2, N.E2, N.F2, N.E2, N.E2, N.E2, N.G2, N.E2,
  N.E2, N.E2, N.F2, N.E2, N.C3, N.C3, N.B2, N.E2,
  N.E2, N.E2, N.F2, N.E2, N.E2, N.E2, N.G2, N.E2,
  N.D3, N.D3, N.C3, N.B2, N.A2, N.Gs2, N.E2, N.B2
];

// Hardcore combat B: slower siege groove with a tritone sting (32 steps @ 140ms)
const HARDCORE_B_LEAD: number[] = [
  N.D5, N._, N.D5, N.Bb4, N.D5, N.F5, N.E5, N.D5,
  N.Bb4, N._, N.A4, N.Bb4, N.D5, N.E5, N.F5, N._,
  N.D5, N.Bb4, N.D5, N.F5, N.A5, N.Bb5, N.A5, N.F5,
  N.E5, N.D5, N.Bb4, N.A4, N.F4, N.E4, N.D4, N._
];
const HARDCORE_B_BASS: number[] = [
  N.D3, N.D3, N.D3, N.Bb2, N.D3, N.D3, N.F2, N.D3,
  N.Bb2, N.Bb2, N.Bb2, N.F2, N.Bb2, N.Bb2, N.D3, N.Bb2,
  N.D3, N.D3, N.D3, N.Bb2, N.D3, N.D3, N.F2, N.D3,
  N.G2, N.G2, N.F2, N.F2, N.E2, N.Bb2, N.D3, N.A2
];

// Hardcore boss: fastest, most dissonant track in the game (32 steps @ 112ms)
const HARDCORE_BOSS_LEAD: number[] = [
  N.E5, N.F5, N.E5, N.Bb4, N.E5, N.F5, N.G5, N.F5,
  N.E5, N.Bb4, N.A4, N.Gs4, N.A4, N.Bb4, N.B4, N.C5,
  N.E5, N.F5, N.E5, N.Bb4, N.E5, N.G5, N.A5, N.G5,
  N.F5, N.E5, N.Bb4, N.A4, N.Gs4, N.E4, N.B4, N.E5
];
const HARDCORE_BOSS_BASS: number[] = [
  N.E2, N.E2, N.Bb2, N.E2, N.E2, N.E2, N.F2, N.E2,
  N.E2, N.Bb2, N.A2, N.Gs2, N.A2, N.Bb2, N.B2, N.E2,
  N.E2, N.E2, N.Bb2, N.E2, N.E2, N.E2, N.G2, N.E2,
  N.F2, N.E2, N.Bb2, N.A2, N.Gs2, N.E2, N.B2, N.E2
];

interface MusicTrackDef {
  name: string;
  intervalMs: number;
  lead: number[];
  bass: number[];
  leadType: OscillatorType;
  bassType: OscillatorType;
  leadGain: number;
  bassGain: number;
  drums: 'none' | 'soft' | 'combat' | 'hard' | 'brutal';
  harmony: boolean;
}

const TRACK_HUB: MusicTrackDef = {
  name: 'ORBITAL HANGAR',
  intervalMs: 230,
  lead: HUB_LEAD,
  bass: HUB_BASS,
  leadType: 'triangle',
  bassType: 'sine',
  leadGain: 0.048,
  bassGain: 0.065,
  drums: 'none',
  harmony: false
};

const TRACK_COMBAT_A: MusicTrackDef = {
  name: 'STARFALL RUN',
  intervalMs: 165,
  lead: COMBAT_LEAD,
  bass: COMBAT_BASS,
  leadType: 'square',
  bassType: 'triangle',
  leadGain: 0.048,
  bassGain: 0.075,
  drums: 'combat',
  harmony: true
};

const TRACK_COMBAT_B: MusicTrackDef = {
  name: 'ION DRIFT',
  intervalMs: 150,
  lead: COMBAT_B_LEAD,
  bass: COMBAT_B_BASS,
  leadType: 'square',
  bassType: 'triangle',
  leadGain: 0.046,
  bassGain: 0.072,
  drums: 'combat',
  harmony: true
};

const TRACK_COMBAT_C: MusicTrackDef = {
  name: 'ORBITAL RUSH',
  intervalMs: 176,
  lead: COMBAT_C_LEAD,
  bass: COMBAT_C_BASS,
  leadType: 'sawtooth',
  bassType: 'square',
  leadGain: 0.038,
  bassGain: 0.066,
  drums: 'combat',
  harmony: true
};

const TRACK_BOSS: MusicTrackDef = {
  name: 'DREADNOUGHT',
  intervalMs: 132,
  lead: BOSS_LEAD,
  bass: BOSS_BASS,
  leadType: 'sawtooth',
  bassType: 'square',
  leadGain: 0.055,
  bassGain: 0.068,
  drums: 'hard',
  harmony: true
};

const TRACK_HARDCORE_A: MusicTrackDef = {
  name: 'RED ALERT',
  intervalMs: 122,
  lead: HARDCORE_LEAD,
  bass: HARDCORE_BASS,
  leadType: 'sawtooth',
  bassType: 'square',
  leadGain: 0.052,
  bassGain: 0.072,
  drums: 'brutal',
  harmony: true
};

const TRACK_HARDCORE_B: MusicTrackDef = {
  name: 'SIEGE ENGINE',
  intervalMs: 140,
  lead: HARDCORE_B_LEAD,
  bass: HARDCORE_B_BASS,
  leadType: 'sawtooth',
  bassType: 'square',
  leadGain: 0.05,
  bassGain: 0.074,
  drums: 'hard',
  harmony: true
};

const TRACK_HARDCORE_BOSS: MusicTrackDef = {
  name: 'TERMINAL COUNTDOWN',
  intervalMs: 112,
  lead: HARDCORE_BOSS_LEAD,
  bass: HARDCORE_BOSS_BASS,
  leadType: 'sawtooth',
  bassType: 'square',
  leadGain: 0.054,
  bassGain: 0.07,
  drums: 'brutal',
  harmony: true
};

const HUB_TRACKS: MusicTrackDef[] = [TRACK_HUB];
const REGULAR_TRACKS: MusicTrackDef[] = [TRACK_COMBAT_A, TRACK_COMBAT_B, TRACK_COMBAT_C];
const HARDCORE_TRACKS: MusicTrackDef[] = [TRACK_HARDCORE_A, TRACK_HARDCORE_B];
const BOSS_TRACKS: MusicTrackDef[] = [TRACK_BOSS];
const HARDCORE_BOSS_TRACKS: MusicTrackDef[] = [TRACK_HARDCORE_BOSS];

interface ActiveTrack {
  def: MusicTrackDef;
  gain: GainNode;
  timer: number;
  step: number;
  loops: number;
  stopTimer: number | null;
}

/** Ceiling for the music bus so a full music slider stays comfortable. */
const MUSIC_BUS_MAX = 0.62;
const FADE_STEP_SEC = 0.012;

type AudioContextCtor = typeof AudioContext;

function resolveAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext ||
    null
  );
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private settings: GameSettings | null = null;
  private musicMode: MusicMode = 'none';
  private gameModeId: GameModeId = 'classic';
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private masterBus: GainNode | null = null;
  /** Tracks currently fading in or playing. At most two exist mid-crossfade. */
  private activeTracks: ActiveTrack[] = [];
  private rotationTimer: number | null = null;
  private rotationCursor = 0;
  private musicPaused = false;
  private listenersInstalled = false;

  // Cached noise buffers to avoid allocating large AudioBuffers on mobile during bursts
  private smallExplosionBuffer: AudioBuffer | null = null;
  private largeExplosionBuffer: AudioBuffer | null = null;
  private snareBuffer: AudioBuffer | null = null;
  private lastSfxTime: Record<string, number> = {};

  /**
   * Applies volume / mute settings immediately. This is the single place where
   * settings reach the audio graph: music and SFX have separate buses that are
   * both routed through a master bus, so nothing plays outside these controls.
   */
  public configure(settings: GameSettings): void {
    const hadSettings = this.settings !== null;
    this.settings = settings;
    this.ensureContext();
    if (!this.ctx) return;
    this.applyVolumes();

    if (!settings.musicEnabled) {
      // Keep the mode so the right track resumes when music is enabled again.
      this.stopAllTracks(0.2);
      this.applyMusicLevel();
      return;
    }

    if (this.musicMode !== 'none' && !this.musicPaused && this.activeTracks.length === 0) {
      this.beginModeTracks(this.musicMode);
    }
    this.applyMusicLevel();
    void hadSettings;
  }

  /** Call from any user gesture so mobile browsers allow audio to start. */
  public unlock(): void {
    this.ensureContext();
    if (!this.listenersInstalled) {
      this.installUnlockListeners();
    }
  }

  /** Silences music while the game is paused (state is kept, so resume is instant). */
  public setMusicPaused(paused: boolean): void {
    this.musicPaused = paused;
    this.applyMusicLevel();
  }

  public getMusicMode(): MusicMode {
    return this.musicMode;
  }

  public getVolumeSnapshot(): { master: number; music: number; sfx: number } {
    return {
      master: this.masterBus?.gain.value ?? 0,
      music: this.musicBus?.gain.value ?? 0,
      sfx: this.sfxBus?.gain.value ?? 0
    };
  }

  private installUnlockListeners(): void {
    if (typeof window === 'undefined') return;
    this.listenersInstalled = true;
    const resume = () => {
      if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
        this.ctx.resume().catch(() => {});
      }
      if (this.settings?.musicEnabled && this.musicMode !== 'none' && this.activeTracks.length === 0) {
        this.beginModeTracks(this.musicMode);
      }
    };
    for (const evt of ['pointerdown', 'touchstart', 'keydown'] as const) {
      window.addEventListener(evt, resume, { passive: true });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') resume();
    });
  }

  private ensureContext(): AudioContext | null {
    if (!this.settings) return null;
    if (!this.ctx) {
      const Ctor = resolveAudioContextCtor();
      if (Ctor) {
        try {
          this.ctx = new Ctor();
        } catch {
          this.ctx = null;
        }
      }
      if (this.ctx) {
        // Mobile browsers start the context suspended until a user gesture.
        const ctx = this.ctx;
        const unlock = () => {
          if (ctx.state !== 'running') ctx.resume().catch(() => {});
        };
        unlock();
        this.installUnlockListeners();
      }
    }
    if (this.ctx && !this.masterBus) {
      // master -> destination. Music and SFX both pass through it, so the device
      // volume stays in control (we never set AudioContext volume or gain > 1).
      this.masterBus = this.ctx.createGain();
      this.masterBus.gain.value = 1;
      this.masterBus.connect(this.ctx.destination);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.0001;
      this.musicBus.connect(this.masterBus);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0;
      this.sfxBus.connect(this.masterBus);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private applyVolumes(): void {
    const ctx = this.ctx;
    const settings = this.settings;
    if (!ctx || !settings || !this.sfxBus || !this.masterBus) return;
    const now = ctx.currentTime;
    const master = settings.musicEnabled || settings.sfxEnabled ? clamp01(settings.masterVolume) : 0;
    this.masterBus.gain.cancelScheduledValues(now);
    this.masterBus.gain.setTargetAtTime(master, now, FADE_STEP_SEC);

    const sfx = settings.sfxEnabled ? clamp01(settings.sfxVolume) : 0;
    this.sfxBus.gain.cancelScheduledValues(now);
    this.sfxBus.gain.setTargetAtTime(sfx, now, FADE_STEP_SEC);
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

  /**
   * Per-shot SFX multiplier. The bus already applies master x sfx volume and
   * mute, so this only returns 1 (audible) or 0 (skip synthesis entirely).
   */
  private getSfxGain(): number {
    if (!this.settings || !this.settings.sfxEnabled) return 0;
    if (this.settings.masterVolume <= 0.001 || this.settings.sfxVolume <= 0.001) return 0;
    return 1;
  }

  /** Music note multiplier. The music bus applies master x music volume. */
  private getMusicGain(): number {
    if (!this.settings || !this.settings.musicEnabled) return 0;
    if (this.settings.masterVolume <= 0.001 || this.settings.musicVolume <= 0.001) return 0;
    return MUSIC_BUS_MAX;
  }

  /** Current AudioContext state, used by the settings screen audio self-test. */
  public getContextState(): 'uninitialized' | AudioContextState {
    return this.ctx ? this.ctx.state : 'uninitialized';
  }

  private getSfxOutput(): AudioNode | null {
    if (!this.ctx) return null;
    return this.sfxBus ?? this.ctx.destination;
  }

  private getMusicOutput(): AudioNode | null {
    if (!this.ctx) return null;
    return this.musicBus ?? this.ctx.destination;
  }

  /**
   * Music level = slider x MUSIC_BUS_MAX when music is on and the game is not
   * paused, otherwise 0. Scheduled with linear ramps because a gain parameter
   * keeps its last scheduled value until a ramp actually runs; an exponential
   * ramp to a near-zero target could otherwise stick at silence.
   */
  private applyMusicLevel(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus || !this.settings) return;
    const on = this.settings.musicEnabled && !this.musicPaused && this.musicMode !== 'none';
    const level = on ? clamp01(this.settings.musicVolume) * MUSIC_BUS_MAX : 0;
    this.musicBus.gain.setTargetAtTime(level, ctx.currentTime, 0.08);
  }



  /**
   * Music entry point used by every screen. Regular gameplay rotates through
   * three tracks; hardcore swaps the whole set for intense tracks; bosses use a
   * dedicated track with a long crossfade.
   */
  public setMusicMode(mode: MusicMode): void {
    if (this.musicMode === mode) {
      if (mode === 'none') {
        this.stopAllTracks(0.2);
      } else if (this.activeTracks.length === 0 && this.settings?.musicEnabled) {
        this.beginModeTracks(mode);
      } else {
        // A game-mode change can require a different set under the same label.
        this.ensureTrackSet(mode);
      }
      return;
    }

    this.musicMode = mode;
    if (mode === 'none') {
      this.stopAllTracks(0.25);
      this.applyMusicLevel();
      return;
    }
    if (!this.settings?.musicEnabled) {
      this.stopAllTracks(0.2);
      return;
    }
    this.beginModeTracks(mode);
  }

  /** Tells the engine which game mode is running so hardcore keeps hard music. */
  public setModeForGame(mode: GameModeId): void {
    if (this.gameModeId === mode) return;
    this.gameModeId = mode;
    if (this.musicMode === 'combat' || this.musicMode === 'boss') {
      // Re-evaluate the set without restarting a track that is already correct.
      this.ensureTrackSet(this.musicMode);
    }
  }

  /** Name of the audible track, for the settings screen and tests. */
  public getCurrentTrackName(): string {
    const track = this.activeTracks[this.activeTracks.length - 1];
    return track ? track.def.name : 'NONE';
  }

  private get isHardcore(): boolean {
    return this.gameModeId === 'hardcore';
  }

  private tracksForMode(mode: MusicMode): MusicTrackDef[] {
    if (mode === 'hub') return HUB_TRACKS;
    if (mode === 'boss') return this.isHardcore ? HARDCORE_BOSS_TRACKS : BOSS_TRACKS;
    // Campaign walls get the loudest boss set: they are the longest fights.
    if (mode === 'campaignBoss') return HARDCORE_BOSS_TRACKS;
    if (mode === 'hardcoreBoss') return HARDCORE_BOSS_TRACKS;
    if (mode === 'hardcore') return HARDCORE_TRACKS;
    if (mode === 'combat') return this.isHardcore ? HARDCORE_TRACKS : REGULAR_TRACKS;
    return [];
  }

  private pickTrack(list: MusicTrackDef[], avoidName?: string): MusicTrackDef {
    if (list.length === 1) return list[0];
    for (let i = 0; i < list.length; i++) {
      const candidate = list[(this.rotationCursor + i) % list.length];
      if (candidate.name !== avoidName) {
        this.rotationCursor = (this.rotationCursor + i + 1) % list.length;
        return candidate;
      }
    }
    return list[0];
  }

  /** Starts the right track set for a mode, crossfading from whatever plays. */
  private beginModeTracks(mode: MusicMode): void {
    const list = this.tracksForMode(mode);
    if (list.length === 0) {
      this.stopAllTracks(0.2);
      return;
    }
    const current = this.activeTracks[this.activeTracks.length - 1]?.def;
    if (current && list.some((t) => t.name === current.name)) {
      this.applyMusicLevel();
      return;
    }
    const boss = mode === 'boss' || mode === 'hardcoreBoss' || mode === 'campaignBoss';
    const next = this.pickTrack(list, current?.name);
    this.crossfadeTo(next, boss ? 1.2 : 0.9);
    if (boss) this.playBossIntro();
    this.scheduleRotation();
  }

  /** Switches set only when the current track is not part of the wanted set. */
  private ensureTrackSet(mode: MusicMode): void {
    const list = this.tracksForMode(mode);
    if (list.length === 0) return;
    const current = this.activeTracks[this.activeTracks.length - 1]?.def;
    if (current && list.some((t) => t.name === current.name)) return;
    this.beginModeTracks(mode);
  }

  /** Rotates regular gameplay music every ~50s, never repeating the last track. */
  private scheduleRotation(): void {
    if (this.rotationTimer !== null) {
      window.clearTimeout(this.rotationTimer);
      this.rotationTimer = null;
    }
    if (this.musicMode !== 'combat' && this.musicMode !== 'hardcore') return;
    const delay = 50000 + Math.floor(Math.random() * 6000);
    this.rotationTimer = window.setTimeout(() => {
      this.rotationTimer = null;
      if (this.musicMode !== 'combat' && this.musicMode !== 'hardcore') return;
      if (!this.settings?.musicEnabled) return;
      if (this.musicPaused) {
        // Hold the rotation while paused so resuming continues the same groove.
        this.scheduleRotation();
        return;
      }
      const list = this.tracksForMode(this.musicMode);
      const current = this.activeTracks[this.activeTracks.length - 1]?.def;
      const next = this.pickTrack(list, current?.name);
      this.crossfadeTo(next, 1.0);
      this.scheduleRotation();
    }, delay);
  }

  private crossfadeTo(def: MusicTrackDef, fadeSec: number): void {
    const outgoing = this.activeTracks.slice();
    for (const track of outgoing) {
      if (track.def.name !== def.name) this.stopTrack(track, fadeSec);
    }
    const existing = this.activeTracks.find((t) => t.def.name === def.name);
    if (existing) return;
    this.startTrack(def, fadeSec);
  }

  private startTrack(def: MusicTrackDef, fadeSec: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicBus) return;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.connect(this.musicBus);
    gain.gain.setTargetAtTime(1, now, Math.max(0.08, fadeSec / 3));

    const track: ActiveTrack = {
      def,
      gain,
      timer: 0,
      step: 0,
      loops: 0,
      stopTimer: null
    };
    track.timer = window.setInterval(() => this.tickTrack(track), def.intervalMs);
    this.activeTracks.push(track);
  }

  private stopTrack(track: ActiveTrack, fadeSec: number): void {
    if (track.stopTimer !== null) return;
    if (track.timer) {
      window.clearInterval(track.timer);
      track.timer = 0;
    }
    const ctx = this.ctx;
    const index = this.activeTracks.indexOf(track);
    if (index >= 0) this.activeTracks.splice(index, 1);
    if (!ctx) {
      try {
        track.gain.disconnect();
      } catch {
        /* already disconnected */
      }
      return;
    }
    track.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, Math.max(0.06, fadeSec / 3));
    track.stopTimer = window.setTimeout(
      () => {
        try {
          track.gain.disconnect();
        } catch {
          /* already disconnected */
        }
        track.stopTimer = null;
      },
      Math.max(120, fadeSec * 1000 + 220)
    );
  }

  private stopAllTracks(fadeSec: number): void {
    if (this.rotationTimer !== null) {
      window.clearTimeout(this.rotationTimer);
      this.rotationTimer = null;
    }
    for (const track of this.activeTracks.slice()) this.stopTrack(track, fadeSec);
  }

  /** Plays one step of a track into its own crossfade gain. */
  private tickTrack(track: ActiveTrack): void {
    if (this.musicPaused || !this.settings?.musicEnabled) return;
    if (this.musicMode === 'none') return;
    const vol = this.getMusicGain();
    if (vol <= 0.001) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;

    const def = track.def;
    const step = track.step % def.lead.length;
    if (step === 0 && track.step > 0) track.loops += 1;
    track.step += 1;

    const out = track.gain;
    const durSec = (def.intervalMs / 1000) * 0.92;
    const lead = def.lead[step];
    const bass = def.bass[step];
    const varLoop = track.loops % 2 === 1;

    if (lead > 0) {
      this.playMusicVoice(ctx, def.leadType, lead, vol * def.leadGain, durSec, out);
      if (def.harmony && varLoop && step % 2 === 0) {
        this.playMusicVoice(ctx, def.bassType, lead * 1.5, vol * def.leadGain * 0.42, durSec * 0.8, out);
      }
    }
    if (bass > 0) {
      this.playMusicVoice(ctx, def.bassType, bass, vol * def.bassGain, durSec * 0.9, out);
    }

    switch (def.drums) {
      case 'combat':
        if (step % 4 === 0) this.playMusicKick(ctx, vol * 0.085, out);
        else if (step % 4 === 2) this.playMusicSnare(ctx, vol * 0.048, out, 1600);
        else if (step % 2 === 1) this.playMusicSnare(ctx, vol * 0.018, out, 4200);
        break;
      case 'hard':
        if (step % 2 === 0) this.playMusicKick(ctx, vol * 0.1, out);
        if (step % 4 === 2) this.playMusicSnare(ctx, vol * 0.07, out, 950);
        else if (step % 2 === 1) this.playMusicSnare(ctx, vol * 0.03, out, 3400);
        break;
      case 'brutal':
        if (step % 2 === 0) this.playMusicKick(ctx, vol * 0.105, out);
        if (step % 4 === 0) this.playMusicSnare(ctx, vol * 0.075, out, 1100);
        if (step % 4 === 3) this.playMusicSnare(ctx, vol * 0.045, out, 3000);
        break;
      case 'soft':
        if (step % 8 === 0) this.playMusicKick(ctx, vol * 0.05, out);
        break;
      default:
        break;
    }
  }

  private playMusicVoice(
    ctx: AudioContext,
    type: OscillatorType,
    freq: number,
    gainPeak: number,
    durSec: number,
    target: AudioNode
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
    gain.connect(target);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + durSec + 0.01);
  }

  private playMusicKick(ctx: AudioContext, gainPeak: number, target: AudioNode): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.085);
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(gain);
    gain.connect(target);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.1);
  }

  private playMusicSnare(
    ctx: AudioContext,
    gainPeak: number,
    target: AudioNode,
    highpassHz = 1200
  ): void {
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
    gain.connect(target);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    src.start(now);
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
    gain.connect(this.getSfxOutput() ?? ctx.destination);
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
    gain.connect(this.getSfxOutput() ?? ctx.destination);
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
    gain.connect(this.getSfxOutput() ?? ctx.destination);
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
    gain.connect(this.getSfxOutput() ?? ctx.destination);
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
    gain.connect(this.getSfxOutput() ?? ctx.destination);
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
      gain.connect(this.getSfxOutput() ?? ctx.destination);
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
    gain.connect(this.getSfxOutput() ?? ctx.destination);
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
      gain.connect(this.getMusicOutput() ?? ctx.destination);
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
    gain.connect(this.getSfxOutput() ?? ctx.destination);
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
    gain.connect(this.getSfxOutput() ?? ctx.destination);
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
      gain.connect(this.getSfxOutput() ?? ctx.destination);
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
      gain.connect(this.getSfxOutput() ?? ctx.destination);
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
    gain.connect(this.getSfxOutput() ?? ctx.destination);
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
    gain.connect(this.getSfxOutput() ?? ctx.destination);
    noise.start(now);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(120, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.5);
    subGain.gain.setValueAtTime(vol * 0.4, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.7);
    sub.connect(subGain);
    subGain.connect(this.getSfxOutput() ?? ctx.destination);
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
    blastGain.connect(this.getSfxOutput() ?? ctx.destination);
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
      gain.connect(this.getSfxOutput() ?? ctx.destination);
      osc.start(start);
      osc.stop(start + 0.15);
    });
  }

  /** Cinematic stinger for Adventure sector clear / campaign victory. */
  public playFanfare(victory = false): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;
    const out = this.getSfxOutput();
    if (!out) return;
    const notes = victory
      ? [392, 523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [392, 493.88, 587.33, 783.99];
    notes.forEach((freq, i) => {
      const start = ctx.currentTime + i * (victory ? 0.16 : 0.1);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(vol * 0.07, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + (victory ? 0.55 : 0.3));
      osc.connect(gain);
      gain.connect(out);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(start);
      osc.stop(start + (victory ? 0.6 : 0.32));
    });
  }

  /** Low warning tone for the last seconds of a Time Attack run. */
  public playTimerTick(): void {
    const vol = this.getSfxGain();
    if (vol <= 0.001 || !this.canPlayThrottled('timertick', 400)) return;
    const ctx = this.getRunningContext();
    if (!ctx) return;
    const out = this.getSfxOutput();
    if (!out) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(vol * 0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(out);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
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
    gain.connect(this.getSfxOutput() ?? ctx.destination);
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
      gain.connect(this.getSfxOutput() ?? ctx.destination);
      osc.start(start);
      osc.stop(start + 0.19);
    });
  }
}

export const soundEngine = new SoundEngine();
