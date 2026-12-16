class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    this.ensureContext();
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.playTone(523.25, 'sine', 0.12, 0.14);
      this.startBGM();
    } else {
      this.stopBGM();
    }
    return this.enabled;
  }

  private playTone(
    freq: number,
    type: OscillatorType = 'sine',
    duration = 0.15,
    vol = 0.14,
    delay = 0
  ): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const startTime = ctx.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  public playClick(): void {
    this.playTone(660, 'sine', 0.08, 0.11);
  }

  public playJump(): void {
    if (!this.enabled) return;
    this.playTone(340, 'triangle', 0.09, 0.12, 0);
    this.playTone(540, 'triangle', 0.12, 0.1, 0.05);
  }

  public playOrbCollect(): void {
    if (!this.enabled) return;
    this.playTone(784, 'sine', 0.1, 0.13, 0);
    this.playTone(1046.5, 'sine', 0.16, 0.15, 0.06);
  }

  public playPowerup(): void {
    if (!this.enabled) return;
    this.playTone(523.25, 'triangle', 0.1, 0.13, 0);
    this.playTone(659.25, 'triangle', 0.1, 0.13, 0.06);
    this.playTone(987.77, 'sine', 0.18, 0.15, 0.12);
  }

  public playBoost(): void {
    if (!this.enabled) return;
    this.playTone(440, 'sawtooth', 0.08, 0.07, 0);
    this.playTone(660, 'sawtooth', 0.1, 0.07, 0.05);
    this.playTone(880, 'triangle', 0.14, 0.1, 0.1);
  }

  public playBeacon(): void {
    if (!this.enabled) return;
    this.playTone(587.33, 'triangle', 0.12, 0.14, 0);
    this.playTone(880, 'sine', 0.2, 0.16, 0.08);
  }

  public playShieldUnlock(): void {
    if (!this.enabled) return;
    this.playTone(440, 'triangle', 0.1, 0.12, 0);
    this.playTone(587.33, 'triangle', 0.12, 0.12, 0.06);
    this.playTone(880, 'sine', 0.16, 0.12, 0.12);
  }

  public playHint(): void {
    if (!this.enabled) return;
    this.playTone(587.33, 'sine', 0.12, 0.12, 0);
    this.playTone(880, 'sine', 0.18, 0.12, 0.08);
  }

  public playFlip(): void {
    if (!this.enabled) return;
    this.playTone(440, 'triangle', 0.1, 0.1, 0);
    this.playTone(587.33, 'triangle', 0.12, 0.1, 0.06);
  }

  public playCongrats(): void {
    if (!this.enabled) return;
    this.playTone(523.25, 'triangle', 0.18, 0.18, 0.04);
    this.playTone(659.25, 'triangle', 0.18, 0.18, 0.16);
    this.playTone(783.99, 'triangle', 0.18, 0.18, 0.28);
    this.playTone(1046.5, 'sine', 0.42, 0.22, 0.4);
  }

  public playWrong(): void {
    if (!this.enabled) return;
    this.playTone(280, 'sawtooth', 0.16, 0.09, 0);
    this.playTone(210, 'sawtooth', 0.22, 0.09, 0.13);
  }

  private startBGM(): void {
    this.stopBGM();
    const melody = [
      523.25, 659.25, 783.99, 659.25,
      587.33, 698.46, 880.0, 698.46,
      523.25, 659.25, 783.99, 987.77,
      1046.5, 783.99, 659.25, 587.33,
    ];
    this.bgmStep = 0;
    this.bgmTimer = window.setInterval(() => {
      if (!this.enabled) return;
      this.playTone(melody[this.bgmStep % melody.length], 'sine', 0.34, 0.035);
      this.bgmStep++;
    }, 450);
  }

  public stopBGM(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
