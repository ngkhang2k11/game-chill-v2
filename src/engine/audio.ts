import { AtmosphereVisuals, BiomeType, Season } from '../types/game';

export class NatureAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private seaGain: GainNode | null = null;
  private seaFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private enabled = true;
  private volume = 0.55;
  private externalFadeFactor = 1;
  private cricketCooldown = 1.2;
  private wonderCooldown = 0;

  private getEffectiveVolume(): number {
    return this.enabled ? this.volume * this.externalFadeFactor : 0;
  }

  public initAndResume(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.getEffectiveVolume();
      master.connect(ctx.destination);
      this.masterGain = master;

      // Create 3-second pink-filtered noise buffer
      const bufferSize = ctx.sampleRate * 3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
        b6 = white * 0.115926;
      }
      this.noiseBuffer = buffer;

      // Continuous Wind Bed
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = buffer;
      windSrc.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 340;
      windFilter.Q.value = 1.6;

      const windGain = ctx.createGain();
      windGain.gain.value = 0.06;

      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSrc.start();

      this.windFilter = windFilter;
      this.windGain = windGain;

      // Continuous Rain Bed
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = buffer;
      rainSrc.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1100;

      const rainLow = ctx.createBiquadFilter();
      rainLow.type = 'lowpass';
      rainLow.frequency.value = 4200;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;

      rainSrc.connect(rainFilter);
      rainFilter.connect(rainLow);
      rainLow.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();

      this.rainGain = rainGain;

      // Continuous Coastal Wave Surf Bed (fades in gently in misty_coast)
      const seaSrc = ctx.createBufferSource();
      seaSrc.buffer = buffer;
      seaSrc.loop = true;

      const seaFilter = ctx.createBiquadFilter();
      seaFilter.type = 'lowpass';
      seaFilter.frequency.value = 420;

      const seaGain = ctx.createGain();
      seaGain.gain.value = 0;

      seaSrc.connect(seaFilter);
      seaFilter.connect(seaGain);
      seaGain.connect(master);
      seaSrc.start();

      this.seaFilter = seaFilter;
      this.seaGain = seaGain;
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveVolume(), this.ctx.currentTime, 0.15);
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveVolume(), this.ctx.currentTime, 0.1);
    }
  }

  public setExternalFadeFactor(factor: number): void {
    const clamped = Math.max(0, Math.min(1, factor));
    if (Math.abs(clamped - this.externalFadeFactor) < 0.005) return;
    this.externalFadeFactor = clamped;
    if (this.masterGain && this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveVolume(), this.ctx.currentTime, 0.25);
    }
  }

  public update(
    dt: number,
    elapsed: number,
    visuals: AtmosphereVisuals,
    season: Season,
    biome: BiomeType = 'meadow'
  ): void {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Modulate wind gently (deeper, hollow tone)
    if (this.windGain && this.windFilter) {
      const gust = 0.5 + 0.5 * Math.sin(elapsed * 0.45);
      const targetWind = 0.05 + visuals.windStrength * 0.14 + gust * visuals.windStrength * 0.08;
      const targetFreq = 190 + visuals.windStrength * 210 + gust * 90;
      this.windGain.gain.setTargetAtTime(targetWind, now, 0.25);
      this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.35);
    }

    // Modulate rain bed
    if (this.rainGain) {
      const targetRain = visuals.rainIntensity * 0.28;
      this.rainGain.gain.setTargetAtTime(targetRain, now, 0.3);
    }

    // Modulate gentle ocean surf swells when in misty_coast
    if (this.seaGain && this.seaFilter) {
      const waveCycle = 0.5 + 0.5 * Math.sin(elapsed * 0.72);
      const isCoast = biome === 'misty_coast';
      const targetSea = isCoast ? 0.08 + waveCycle * 0.14 : 0;
      const targetFreq = 260 + waveCycle * 340 + visuals.windStrength * 120;
      this.seaGain.gain.setTargetAtTime(targetSea, now, 0.45);
      this.seaFilter.frequency.setTargetAtTime(targetFreq, now, 0.35);
    }

    // Gentle night crickets (not in winter, heavy rain, or open coast)
    this.cricketCooldown -= dt;
    if (
      this.cricketCooldown <= 0 &&
      visuals.nightFactor > 0.45 &&
      visuals.rainIntensity < 0.45 &&
      season !== 'winter' &&
      biome !== 'misty_coast'
    ) {
      this.playCricketChirp();
      this.cricketCooldown = 1.6 + Math.random() * 2.8;
    }

    if (this.wonderCooldown > 0) {
      this.wonderCooldown -= dt;
    }
  }

  public playFootstep(inWater: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || !this.enabled) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = inWater ? 880 + Math.random() * 220 : 420 + Math.random() * 140;
    filter.Q.value = inWater ? 2.2 : 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(inWater ? 0.055 : 0.04, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (inWater ? 0.09 : 0.065));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    const offset = Math.random() * 2.2;
    src.start(now, offset, 0.12);
  }

  public playWonderChime(): void {
    if (!this.ctx || !this.masterGain || !this.enabled || this.wonderCooldown > 0) return;
    if (this.ctx.state !== 'running') return;

    this.wonderCooldown = 7.5;
    const now = this.ctx.currentTime;
    // Wistful A-minor pitches (A4, C5, E5, F5, B4)
    const freqs = [440.0, 493.88, 523.25, 659.25, 698.46];
    const base = freqs[Math.floor(Math.random() * freqs.length)];

    [base, base * 1.1892].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;

      const gain = this.ctx.createGain();
      const start = now + idx * 0.18;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.03 / (idx + 1), start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.9);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 1.95);
    });
  }

  private playCricketChirp(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const baseFreq = 3900 + Math.random() * 350;

    // 3 tiny soft pulses
    for (let p = 0; p < 3; p++) {
      const t = now + p * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = baseFreq;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.012, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.042);
    }
  }

  public playDialogueBlip(pitchOffset = 0): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 360 + pitchOffset * 35 + Math.random() * 25;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.025, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playStructureChime(mode: 'bell' | 'warm' | 'water' = 'warm'): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const notes =
      mode === 'bell'
        ? [659.25, 783.99, 1046.5]
        : mode === 'water'
        ? [440, 523.25, 659.25]
        : [392.0, 493.88, 587.33];

    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;

      const gain = this.ctx.createGain();
      const start = now + idx * 0.11;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.036 / (idx + 1), start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.5);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 1.55);
    });
  }

  public playBardMelody(): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const phrase = [440.0, 523.25, 493.88, 392.0, 440.0, 329.63];
    phrase.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;

      const gain = this.ctx.createGain();
      const start = now + idx * 0.28;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.026, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.68);
    });
  }

  public playStartleSound(isAirborne: boolean): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = isAirborne ? 'sine' : 'triangle';
    const base = isAirborne ? 680 + Math.random() * 140 : 420 + Math.random() * 90;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.08);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.024, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playTreeTap(isBreaking: boolean): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;

    // Soft woody tap
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isBreaking ? 145 : 195 + Math.random() * 30, now);
    osc.frequency.exponentialRampToValueAtTime(isBreaking ? 68 : 96, now + (isBreaking ? 0.22 : 0.09));

    const tapGain = this.ctx.createGain();
    tapGain.gain.setValueAtTime(0.0001, now);
    tapGain.gain.linearRampToValueAtTime(isBreaking ? 0.055 : 0.032, now + 0.008);
    tapGain.gain.exponentialRampToValueAtTime(0.0001, now + (isBreaking ? 0.24 : 0.11));

    osc.connect(tapGain);
    tapGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isBreaking ? 0.26 : 0.12));

    // Gentle leaf rustle burst from noiseBuffer
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1450;
      filter.Q.value = 1.2;

      const rustleGain = this.ctx.createGain();
      const dur = isBreaking ? 0.55 : 0.28;
      rustleGain.gain.setValueAtTime(0.0001, now);
      rustleGain.gain.linearRampToValueAtTime(isBreaking ? 0.06 : 0.032, now + 0.03);
      rustleGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      noise.connect(filter);
      filter.connect(rustleGain);
      rustleGain.connect(this.masterGain);
      noise.start(now, Math.random() * 1.5, dur + 0.05);
    }
  }

  public playTreeFallThud(): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.34);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playSkyLanternChime(): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [329.63, 440.0, 523.25, 659.25];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      const start = now + idx * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.025, start + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.8);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 1.85);
    });
  }

  public playTimerBell(): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      const start = now + idx * 0.22;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.035 / (idx * 0.4 + 1), start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.4);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 2.45);
    });
  }

  public playCompanionChime(): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [587.33, 783.99].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      const start = now + idx * 0.09;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.02, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  public playRestToggle(resting: boolean): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(resting ? 392 : 330, now);
    osc.frequency.exponentialRampToValueAtTime(resting ? 330 : 440, now + 0.22);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.018, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
