// 100% procedural Web Audio rainforest rain, foliage patter & songbird chirps
// Boosted base volume for rich, immersive rainforest ambience

export class AmbientRainAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private foliageGain: GainNode | null = null;
  private breezeGain: GainNode | null = null;
  private birdTimer: number | null = null;
  private enabled = false;

  private scheduleBirdChirp() {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const delay = 1800 + Math.random() * 4200;
    this.birdTimer = window.setTimeout(() => {
      if (!this.enabled || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const notes = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < notes; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const baseFreq = 2050 + Math.random() * 1450;
        const t0 = now + i * 0.14;
        osc.frequency.setValueAtTime(baseFreq, t0);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * (1.2 + Math.random() * 0.22), t0 + 0.085);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.068, t0 + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.13);
      }
      this.scheduleBirdChirp();
    }, delay);
  }

  public toggle(rainLevel: number): boolean {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      const bufferSize = this.ctx.sampleRate * 3;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);

      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.036;
        b1 = 0.985 * b1 + white * 0.04;
        b2 = 0.95 * b2 + white * 0.058;
        output[i] = (b0 + b1 + b2 + white * 0.045) * 0.65;
      }

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);

      // Layer 1: Steady rain hiss & canopy patter
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = noiseBuffer;
      rainSrc.loop = true;

      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 2100;
      rainFilter.Q.value = 0.5;

      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0.35 + rainLevel * 0.72;

      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      rainSrc.start();

      // Layer 2: Warm mid-range rain on broad palm & fern leaves
      const foliageSrc = this.ctx.createBufferSource();
      foliageSrc.buffer = noiseBuffer;
      foliageSrc.loop = true;

      const foliageFilter = this.ctx.createBiquadFilter();
      foliageFilter.type = 'bandpass';
      foliageFilter.frequency.value = 820;
      foliageFilter.Q.value = 0.65;

      this.foliageGain = this.ctx.createGain();
      this.foliageGain.gain.value = 0.32 + rainLevel * 0.55;

      foliageSrc.connect(foliageFilter);
      foliageFilter.connect(this.foliageGain);
      this.foliageGain.connect(this.masterGain);
      foliageSrc.start();

      // Layer 3: Deep rainforest base atmosphere
      const breezeSrc = this.ctx.createBufferSource();
      breezeSrc.buffer = noiseBuffer;
      breezeSrc.loop = true;

      const breezeFilter = this.ctx.createBiquadFilter();
      breezeFilter.type = 'lowpass';
      breezeFilter.frequency.value = 380;

      this.breezeGain = this.ctx.createGain();
      this.breezeGain.gain.value = 0.42;

      breezeSrc.connect(breezeFilter);
      breezeFilter.connect(this.breezeGain);
      this.breezeGain.connect(this.masterGain);
      breezeSrc.start();
    }

    this.enabled = !this.enabled;
    if (this.ctx.state === 'suspended' && this.enabled) {
      this.ctx.resume();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? 0.96 : 0, this.ctx.currentTime, 0.22);
    }
    this.updateRain(rainLevel);
    if (this.enabled) {
      this.scheduleBirdChirp();
    } else if (this.birdTimer !== null) {
      clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }
    return this.enabled;
  }

  public updateRain(rainLevel: number) {
    if (!this.ctx || !this.rainGain || !this.foliageGain || !this.breezeGain) return;
    const effective = Math.max(0.22, rainLevel);
    this.rainGain.gain.setTargetAtTime(0.25 + effective * 0.85, this.ctx.currentTime, 0.18);
    this.foliageGain.gain.setTargetAtTime(0.22 + effective * 0.65, this.ctx.currentTime, 0.2);
    this.breezeGain.gain.setTargetAtTime(0.36 + (1 - effective) * 0.16, this.ctx.currentTime, 0.25);
  }

  public dispose() {
    if (this.birdTimer !== null) {
      clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
