export class SoundEngine {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return null;
        this.ctx = new AudioCtor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'square',
    gainPeak = 0.05,
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + durationSec);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // ignore audio errors
    }
  }

  playJump(): void {
    this.tone(240, 520, 0.11, 'square', 0.035);
  }

  playJumpPad(): void {
    this.tone(300, 880, 0.18, 'triangle', 0.06);
    this.tone(520, 1120, 0.14, 'square', 0.03, 0.05);
  }

  playDash(): void {
    this.tone(420, 140, 0.12, 'sawtooth', 0.04);
  }

  playCoin(): void {
    this.tone(740, 988, 0.08, 'square', 0.04);
    this.tone(988, 1318, 0.14, 'square', 0.04, 0.06);
  }

  playThrow(): void {
    this.tone(460, 220, 0.09, 'triangle', 0.04);
  }

  playHit(): void {
    this.tone(180, 75, 0.12, 'sawtooth', 0.05);
  }

  playHighFive(): void {
    this.tone(523, 659, 0.08, 'triangle', 0.05);
    this.tone(659, 784, 0.12, 'triangle', 0.05, 0.06);
  }

  playChat(): void {
    this.tone(620, 720, 0.05, 'sine', 0.025);
  }

  playTrainWhistle(): void {
    this.tone(392, 370, 0.25, 'triangle', 0.04);
    this.tone(494, 466, 0.28, 'triangle', 0.035, 0.16);
  }
}
