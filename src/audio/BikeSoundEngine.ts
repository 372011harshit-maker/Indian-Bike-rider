import type { BikeModelSpec } from '../data/bikes';

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export class BikeSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  // Running engine continuous nodes
  private oscPrimary: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private oscSupercharger: OscillatorNode | null = null;

  private primaryGain: GainNode | null = null;
  private harmonicGain: GainNode | null = null;
  private subGain: GainNode | null = null;
  private superchargerGain: GainNode | null = null;

  private exhaustShaper: WaveShaperNode | null = null;
  private exhaustLowpass: BiquadFilterNode | null = null;
  private exhaustFormant: BiquadFilterNode | null = null;
  private engineMixGain: GainNode | null = null;

  // Intake / exhaust air noise
  private noiseSource: AudioBufferSourceNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;

  // Brake nodes
  private brakeNoiseSource: AudioBufferSourceNode | null = null;
  private brakeFilter: BiquadFilterNode | null = null;
  private brakeSquealOsc: OscillatorNode | null = null;
  private brakeSquealGain: GainNode | null = null;
  private brakeNoiseGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private isMuted = false;
  private masterVolume = 0.85;
  private isLoopRunning = false;
  private isAppActive = true;
  private lastLimiterToggle = 0;
  private lastBackfireTime = 0;
  private stopLoopTimer: number | null = null;

  // Refueling loop nodes
  private refuelNoiseSource: AudioBufferSourceNode | null = null;
  private refuelGain: GainNode | null = null;
  private refuelPumpOsc: OscillatorNode | null = null;
  private refuelPumpGain: GainNode | null = null;

  // Ambient Environment Nodes (Wind, Rain & Nearby Traffic)
  private envNoiseSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private trafficOsc: OscillatorNode | null = null;
  private trafficGain: GainNode | null = null;
  private lastTrainHornMs = 0;
  private lastTrafficHornMs = 0;

  private clearStopLoopTimer(): void {
    if (this.stopLoopTimer !== null) {
      window.clearTimeout(this.stopLoopTimer);
      this.stopLoopTimer = null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.isAppActive) {
      return null;
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(12, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.masterVolume, this.ctx.currentTime);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setAppActive(active: boolean): void {
    this.isAppActive = active;
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    if (!active) {
      this.clearStopLoopTimer();
      this.stopRefuelNodesImmediate();
      if (this.brakeNoiseGain) {
        this.brakeNoiseGain.gain.setValueAtTime(0, now);
      }
      if (this.brakeSquealGain) {
        this.brakeSquealGain.gain.setValueAtTime(0, now);
      }
      if (this.windGain) this.windGain.gain.setValueAtTime(0, now);
      if (this.rainGain) this.rainGain.gain.setValueAtTime(0, now);
      if (this.trafficGain) this.trafficGain.gain.setValueAtTime(0, now);
      if (this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0, now);
      }
      if (this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    } else {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(
          this.isMuted ? 0 : this.masterVolume,
          now,
          0.03,
        );
      }
    }
  }

  public stopAllImmediately(): void {
    this.isAppActive = false;
    this.clearStopLoopTimer();
    this.stopEngineLoopImmediate();
    this.stopRefuelNodesImmediate();
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0, now);
      }
      if (this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
    }
    return buffer;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ctx && this.masterGain && this.isAppActive) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : this.masterVolume,
        this.ctx.currentTime,
        0.025,
      );
    }
  }

  public setVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain && !this.isMuted && this.isAppActive) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.025);
    }
  }

  public startEngineLoop(bike: BikeModelSpec, exhaustStyle: 'stock' | 'titanium' | 'carbon' | 'chrome' = 'stock'): void {
    this.clearStopLoopTimer();
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopEngineLoopImmediate();

    const now = ctx.currentTime;
    const { acoustics } = bike;
    const exhaustBonusDrive = exhaustStyle === 'carbon' ? 1.18 : exhaustStyle === 'titanium' ? 1.12 : 1.0;
    const exhaustFormantShift = exhaustStyle === 'titanium' ? 1.12 : exhaustStyle === 'carbon' ? 0.92 : 1.0;

    this.engineMixGain = ctx.createGain();
    this.engineMixGain.gain.setValueAtTime(0.001, now);
    this.engineMixGain.gain.exponentialRampToValueAtTime(0.75, now + 0.18);

    this.exhaustShaper = ctx.createWaveShaper();
    this.exhaustShaper.curve = makeDistortionCurve(acoustics.growlDrive * 16 * exhaustBonusDrive);
    this.exhaustShaper.oversample = '2x';

    this.exhaustFormant = ctx.createBiquadFilter();
    this.exhaustFormant.type = 'peaking';
    this.exhaustFormant.frequency.setValueAtTime(acoustics.exhaustFormantHz * exhaustFormantShift, now);
    this.exhaustFormant.Q.setValueAtTime(2.4, now);
    this.exhaustFormant.gain.setValueAtTime(exhaustStyle === 'stock' ? 7.5 : 9.2, now);

    this.exhaustLowpass = ctx.createBiquadFilter();
    this.exhaustLowpass.type = 'lowpass';
    this.exhaustLowpass.frequency.setValueAtTime(420, now);
    this.exhaustLowpass.Q.setValueAtTime(1.8, now);

    this.exhaustShaper.connect(this.exhaustFormant);
    this.exhaustFormant.connect(this.exhaustLowpass);
    this.exhaustLowpass.connect(this.engineMixGain);
    this.engineMixGain.connect(this.compressor!);

    // Oscillators
    this.oscPrimary = ctx.createOscillator();
    this.oscPrimary.type = acoustics.cylinders === 1 ? 'sawtooth' : 'sawtooth';
    this.primaryGain = ctx.createGain();
    this.primaryGain.gain.setValueAtTime(0.55, now);
    this.oscPrimary.connect(this.primaryGain);
    this.primaryGain.connect(this.exhaustShaper);

    this.oscHarmonic = ctx.createOscillator();
    this.oscHarmonic.type = 'triangle';
    this.harmonicGain = ctx.createGain();
    this.harmonicGain.gain.setValueAtTime(0.32, now);
    this.oscHarmonic.connect(this.harmonicGain);
    this.harmonicGain.connect(this.exhaustShaper);

    this.oscSub = ctx.createOscillator();
    this.oscSub.type = acoustics.cylinders === 1 ? 'square' : 'sine';
    this.subGain = ctx.createGain();
    this.subGain.gain.setValueAtTime(0.28 + acoustics.thumpWeight * 0.35, now);
    this.oscSub.connect(this.subGain);
    this.subGain.connect(this.exhaustShaper);

    // Supercharger whine (H2R)
    this.oscSupercharger = ctx.createOscillator();
    this.oscSupercharger.type = 'sine';
    this.superchargerGain = ctx.createGain();
    this.superchargerGain.gain.setValueAtTime(0.0, now);
    this.oscSupercharger.connect(this.superchargerGain);
    this.superchargerGain.connect(this.engineMixGain);

    // Exhaust air noise
    if (this.noiseBuffer) {
      this.noiseSource = ctx.createBufferSource();
      this.noiseSource.buffer = this.noiseBuffer;
      this.noiseSource.loop = true;

      this.noiseFilter = ctx.createBiquadFilter();
      this.noiseFilter.type = 'bandpass';
      this.noiseFilter.frequency.setValueAtTime(600, now);
      this.noiseFilter.Q.setValueAtTime(1.1, now);

      this.noiseGain = ctx.createGain();
      this.noiseGain.gain.setValueAtTime(0.08, now);

      this.noiseSource.connect(this.noiseFilter);
      this.noiseFilter.connect(this.noiseGain);
      this.noiseGain.connect(this.engineMixGain);
      this.noiseSource.start(now);
    }

    // Brake sound nodes (muted until braking)
    if (this.noiseBuffer) {
      this.brakeNoiseSource = ctx.createBufferSource();
      this.brakeNoiseSource.buffer = this.noiseBuffer;
      this.brakeNoiseSource.loop = true;

      this.brakeFilter = ctx.createBiquadFilter();
      this.brakeFilter.type = 'bandpass';
      this.brakeFilter.frequency.setValueAtTime(950, now);
      this.brakeFilter.Q.setValueAtTime(1.4, now);

      this.brakeNoiseGain = ctx.createGain();
      this.brakeNoiseGain.gain.setValueAtTime(0, now);

      this.brakeNoiseSource.connect(this.brakeFilter);
      this.brakeFilter.connect(this.brakeNoiseGain);
      this.brakeNoiseGain.connect(this.compressor!);
      this.brakeNoiseSource.start(now);
    }

    this.brakeSquealOsc = ctx.createOscillator();
    this.brakeSquealOsc.type = 'triangle';
    this.brakeSquealOsc.frequency.setValueAtTime(2450, now);
    this.brakeSquealGain = ctx.createGain();
    this.brakeSquealGain.gain.setValueAtTime(0, now);
    this.brakeSquealOsc.connect(this.brakeSquealGain);
    this.brakeSquealGain.connect(this.compressor!);
    this.brakeSquealOsc.start(now);

    this.oscPrimary.start(now);
    this.oscHarmonic.start(now);
    this.oscSub.start(now);
    this.oscSupercharger.start(now);

    this.isLoopRunning = true;
    this.updateEngineState(bike, acoustics.idleRpm, false, false, 0);
  }

  public updateEngineState(
    bike: BikeModelSpec,
    rpm: number,
    isThrottle: boolean,
    isBraking: boolean,
    speedKmh: number,
    ridingMode: 'normal' | 'sport' = 'normal',
  ): void {
    if (
      !this.isAppActive ||
      !this.ctx ||
      !this.isLoopRunning ||
      !this.oscPrimary ||
      !this.oscHarmonic ||
      !this.oscSub
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const { acoustics } = bike;
    const isSport = ridingMode === 'sport';
    const rpmNorm = Math.max(
      0,
      Math.min(1, (rpm - acoustics.idleRpm) / (acoustics.maxRpm - acoustics.idleRpm)),
    );

    // 4-stroke firing frequency: (RPM / 60) * (cylinders / 2)
    const rawFiring = (rpm / 60) * (acoustics.cylinders / 2);
    const fundamental =
      acoustics.cylinders === 1
        ? Math.max(16, rawFiring * 1.45 * acoustics.basePitchScale)
        : acoustics.isCrossplane
          ? Math.max(22, rawFiring * 0.86 * acoustics.basePitchScale)
          : Math.max(24, rawFiring * acoustics.basePitchScale);

    // Rev-limiter fuel-cut stutter at redline
    let limiterCut = 1;
    if (rpm >= acoustics.redlineRpm && isThrottle) {
      const ms = performance.now();
      if (ms - this.lastLimiterToggle > 48) {
        this.lastLimiterToggle = ms;
      }
      limiterCut = ((Math.floor(ms / 42) % 2) === 0) ? 1.0 : 0.25;
    }

    this.oscPrimary.frequency.setTargetAtTime(fundamental, now, 0.018);
    this.oscHarmonic.frequency.setTargetAtTime(
      fundamental * (acoustics.cylinders === 1 ? 2.0 : acoustics.isCrossplane ? 1.25 : 1.5),
      now,
      0.018,
    );
    this.oscSub.frequency.setTargetAtTime(
      Math.max(20, fundamental * (acoustics.isCrossplane ? 0.625 : 0.5)),
      now,
      0.02,
    );

    // Exhaust filter sweeps wider in Sport mode for aggressive open-pipe bark
    const throttleBoost = isThrottle ? 1.0 : 0.0;
    const sportCutoffBoost = isSport ? 540 : -80;
    const cutoffHz =
      (acoustics.cylinders === 1 ? 260 : 380) +
      rpmNorm * (acoustics.cylinders === 1 ? 1400 : 2800) +
      throttleBoost * 850 +
      sportCutoffBoost;
    this.exhaustLowpass?.frequency.setTargetAtTime(Math.max(180, cutoffHz), now, 0.03);

    const modeLevelScale = isSport ? 1.12 : 0.88;
    const mixLevel = (0.45 + rpmNorm * 0.35 + throttleBoost * 0.16) * limiterCut * modeLevelScale;
    this.engineMixGain?.gain.setTargetAtTime(Math.min(0.95, mixLevel), now, 0.02);

    // Intake & exhaust air roar
    if (this.noiseFilter && this.noiseGain) {
      this.noiseFilter.frequency.setTargetAtTime(
        320 + rpmNorm * 2200 + (isSport ? 320 : 0),
        now,
        0.03,
      );
      this.noiseGain.gain.setTargetAtTime(
        (0.05 + rpmNorm * 0.22 + throttleBoost * 0.12 + (isSport && isThrottle ? 0.06 : 0)) *
          limiterCut,
        now,
        0.03,
      );
    }

    // Supercharger whine on Ninja H2R
    if (this.oscSupercharger && this.superchargerGain) {
      if (acoustics.hasSupercharger) {
        const whineFreq = 1100 + rpmNorm * 3800;
        const whineGain =
          rpmNorm > 0.15 ? rpmNorm * (isThrottle ? (isSport ? 0.17 : 0.11) : 0.04) : 0;
        this.oscSupercharger.frequency.setTargetAtTime(whineFreq, now, 0.02);
        this.superchargerGain.gain.setTargetAtTime(whineGain, now, 0.03);
      } else {
        this.superchargerGain.gain.setTargetAtTime(0, now, 0.02);
      }
    }

    // Brake hydraulic scrub & disc squeal proportional to wheel speed
    if (this.brakeNoiseGain && this.brakeFilter && this.brakeSquealGain && this.brakeSquealOsc) {
      if (isBraking && speedKmh > 3) {
        const speedNorm = Math.min(1, speedKmh / 140);
        this.brakeFilter.frequency.setTargetAtTime(750 + speedNorm * 1400, now, 0.025);
        this.brakeNoiseGain.gain.setTargetAtTime(0.18 + speedNorm * 0.32, now, 0.025);
        this.brakeSquealOsc.frequency.setTargetAtTime(2150 + speedNorm * 700, now, 0.03);
        this.brakeSquealGain.gain.setTargetAtTime(speedNorm > 0.15 ? 0.025 + speedNorm * 0.035 : 0, now, 0.04);
      } else {
        this.brakeNoiseGain.gain.setTargetAtTime(0, now, 0.035);
        this.brakeSquealGain.gain.setTargetAtTime(0, now, 0.035);
      }
    }
  }

  public playStarterSequence(bike: BikeModelSpec): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const { acoustics } = bike;

    // 1. Solenoid relay click
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(1600, now);
    clickOsc.frequency.exponentialRampToValueAtTime(180, now + 0.025);
    clickGain.gain.setValueAtTime(0.35, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    clickOsc.connect(clickGain);
    clickGain.connect(this.compressor!);
    clickOsc.start(now);
    clickOsc.stop(now + 0.035);

    // 2. Electric starter motor whine + rhythmic compression cranking pulses
    const crankDuration = 0.72;
    const starterOsc = ctx.createOscillator();
    const starterGain = ctx.createGain();
    const starterFilter = ctx.createBiquadFilter();
    starterOsc.type = 'sawtooth';
    starterOsc.frequency.setValueAtTime(145, now + 0.03);
    starterOsc.frequency.linearRampToValueAtTime(195, now + crankDuration);

    starterFilter.type = 'bandpass';
    starterFilter.frequency.setValueAtTime(580, now);
    starterFilter.Q.setValueAtTime(2.2, now);

    // Pulse envelope simulating cylinder compression strokes
    starterGain.gain.setValueAtTime(0.001, now);
    const pulseStep = crankDuration / acoustics.crankPulses;
    for (let i = 0; i < acoustics.crankPulses; i++) {
      const t = now + 0.04 + i * pulseStep;
      starterGain.gain.linearRampToValueAtTime(0.34, t + pulseStep * 0.35);
      starterGain.gain.linearRampToValueAtTime(0.09, t + pulseStep * 0.9);
    }
    starterGain.gain.exponentialRampToValueAtTime(0.001, now + crankDuration + 0.08);

    starterOsc.connect(starterFilter);
    starterFilter.connect(starterGain);
    starterGain.connect(this.compressor!);
    starterOsc.start(now + 0.03);
    starterOsc.stop(now + crankDuration + 0.1);
  }

  public triggerBackfire(intensity = 1): void {
    const ctx = this.ctx;
    if (!this.isAppActive || !ctx || !this.compressor || !this.noiseBuffer) return;

    const nowMs = performance.now();
    if (nowMs - this.lastBackfireTime < 190) return;
    this.lastBackfireTime = nowMs;

    const now = ctx.currentTime;
    // Sharp exhaust pop noise burst
    const popSrc = ctx.createBufferSource();
    popSrc.buffer = this.noiseBuffer;

    const popFilter = ctx.createBiquadFilter();
    popFilter.type = 'lowpass';
    popFilter.frequency.setValueAtTime(1600, now);
    popFilter.frequency.exponentialRampToValueAtTime(140, now + 0.14);

    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.55 * intensity, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    popSrc.connect(popFilter);
    popFilter.connect(popGain);
    popGain.connect(this.compressor);
    popSrc.start(now);
    popSrc.stop(now + 0.18);

    // Sub punch thump
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(125, now);
    thump.frequency.exponentialRampToValueAtTime(38, now + 0.11);
    thumpGain.gain.setValueAtTime(0.45 * intensity, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    thump.connect(thumpGain);
    thumpGain.connect(this.compressor);
    thump.start(now);
    thump.stop(now + 0.13);
  }

  public playSuperchargerChirp(): void {
    const ctx = this.ctx;
    if (!this.isAppActive || !ctx || !this.compressor) return;
    const now = ctx.currentTime;

    const chirp = ctx.createOscillator();
    const chirpGain = ctx.createGain();
    chirp.type = 'sine';
    chirp.frequency.setValueAtTime(3600, now);
    chirp.frequency.exponentialRampToValueAtTime(1450, now + 0.09);
    chirp.frequency.exponentialRampToValueAtTime(2900, now + 0.14);
    chirp.frequency.exponentialRampToValueAtTime(980, now + 0.24);

    chirpGain.gain.setValueAtTime(0.14, now);
    chirpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    chirp.connect(chirpGain);
    chirpGain.connect(this.compressor);
    chirp.start(now);
    chirp.stop(now + 0.27);
  }

  public playBrakeClamp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(190, now);
    thud.frequency.exponentialRampToValueAtTime(55, now + 0.08);
    thudGain.gain.setValueAtTime(0.28, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    thud.connect(thudGain);
    thudGain.connect(this.compressor!);
    thud.start(now);
    thud.stop(now + 0.1);
  }

  public playGearShift(upshift: boolean): void {
    const ctx = this.ctx;
    if (!this.isAppActive || !ctx || !this.compressor) return;
    const now = ctx.currentTime;

    // Sequential gearbox dog-ring mechanical clunk
    const clunk = ctx.createOscillator();
    const clunkGain = ctx.createGain();
    clunk.type = 'triangle';
    clunk.frequency.setValueAtTime(upshift ? 260 : 210, now);
    clunk.frequency.exponentialRampToValueAtTime(upshift ? 95 : 75, now + 0.055);
    clunkGain.gain.setValueAtTime(0.22, now);
    clunkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    clunk.connect(clunkGain);
    clunkGain.connect(this.compressor);
    clunk.start(now);
    clunk.stop(now + 0.07);

    // Quick-shifter ignition cut / downshift rev-match pulse
    if (this.engineMixGain && this.isLoopRunning) {
      this.engineMixGain.gain.setValueAtTime(0.22, now);
      this.engineMixGain.gain.linearRampToValueAtTime(0.68, now + 0.075);
    }
  }

  public playEngineStop(): void {
    const ctx = this.ctx;
    if (!ctx || !this.compressor) {
      this.stopEngineLoopImmediate();
      return;
    }

    const now = ctx.currentTime;

    // Kill-switch mechanical click
    const click = ctx.createOscillator();
    const clickGain = ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(1100, now);
    click.frequency.exponentialRampToValueAtTime(220, now + 0.02);
    clickGain.gain.setValueAtTime(0.25, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    click.connect(clickGain);
    clickGain.connect(this.compressor);
    click.start(now);
    click.stop(now + 0.03);

    // Wind-down pitch & fade
    if (this.isLoopRunning && this.engineMixGain && this.oscPrimary && this.oscHarmonic && this.oscSub) {
      this.oscPrimary.frequency.setTargetAtTime(18, now, 0.16);
      this.oscHarmonic.frequency.setTargetAtTime(28, now, 0.16);
      this.oscSub.frequency.setTargetAtTime(12, now, 0.16);
      this.engineMixGain.gain.setTargetAtTime(0.0001, now, 0.12);
      this.superchargerGain?.gain.setTargetAtTime(0, now, 0.05);
      this.brakeNoiseGain?.gain.setTargetAtTime(0, now, 0.05);
      this.brakeSquealGain?.gain.setTargetAtTime(0, now, 0.05);

      this.clearStopLoopTimer();
      this.stopLoopTimer = window.setTimeout(() => {
        this.stopLoopTimer = null;
        this.stopEngineLoopImmediate();
      }, 420);
    } else {
      this.stopEngineLoopImmediate();
    }
  }

  public playHorn(isBullet: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const hornGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(isBullet ? 330 : 415, now);
    osc2.frequency.setValueAtTime(isBullet ? 415 : 510, now);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.Q.setValueAtTime(1.5, now);

    hornGain.gain.setValueAtTime(0.001, now);
    hornGain.gain.linearRampToValueAtTime(0.24, now + 0.02);
    hornGain.gain.setValueAtTime(0.24, now + 0.18);
    hornGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(hornGain);
    hornGain.connect(this.compressor!);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.26);
    osc2.stop(now + 0.26);
  }

  public startRefuelSound(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopRefuelNodesImmediate();
    const now = ctx.currentTime;

    // Pressurized fuel flow hiss
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1650, now);
      filter.Q.setValueAtTime(1.6, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.15);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor!);
      src.start(now);

      this.refuelNoiseSource = src;
      this.refuelGain = gain;
    }

    // Dispenser electric pump hum
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(118, now);
    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(0.001, now);
    pGain.gain.linearRampToValueAtTime(0.075, now + 0.12);
    osc.connect(pGain);
    pGain.connect(this.compressor!);
    osc.start(now);
    this.refuelPumpOsc = osc;
    this.refuelPumpGain = pGain;
  }

  public playRefuelTick(): void {
    const ctx = this.ctx;
    if (!this.isAppActive || !ctx || !this.compressor) return;
    const now = ctx.currentTime;
    const beep = ctx.createOscillator();
    const bGain = ctx.createGain();
    beep.type = 'sine';
    beep.frequency.setValueAtTime(1320, now);
    bGain.gain.setValueAtTime(0.06, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    beep.connect(bGain);
    bGain.connect(this.compressor);
    beep.start(now);
    beep.stop(now + 0.04);
  }

  public stopRefuelSound(completed: boolean): void {
    this.stopRefuelNodesImmediate();
    if (!completed) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Nozzle auto-shutoff clack + pleasant digital complete chime
    const clack = ctx.createOscillator();
    const cGain = ctx.createGain();
    clack.type = 'square';
    clack.frequency.setValueAtTime(620, now);
    clack.frequency.exponentialRampToValueAtTime(140, now + 0.045);
    cGain.gain.setValueAtTime(0.22, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    clack.connect(cGain);
    cGain.connect(this.compressor!);
    clack.start(now);
    clack.stop(now + 0.06);

    for (const [offset, freq] of [
      [0.08, 880],
      [0.18, 1175],
    ]) {
      const ch = ctx.createOscillator();
      const chG = ctx.createGain();
      ch.type = 'sine';
      ch.frequency.setValueAtTime(freq, now + offset);
      chG.gain.setValueAtTime(0.14, now + offset);
      chG.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      ch.connect(chG);
      chG.connect(this.compressor!);
      ch.start(now + offset);
      ch.stop(now + offset + 0.15);
    }
  }

  public playFuelEmptySputter(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.14;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92 - i * 18, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.1);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g);
      g.connect(this.compressor!);
      osc.start(t);
      osc.stop(t + 0.12);
    }
  }

  private stopRefuelNodesImmediate(): void {
    const stopNode = (n: { stop: () => void; disconnect: () => void } | null) => {
      if (!n) return;
      try {
        n.stop();
      } catch {
        // already stopped
      }
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    };
    stopNode(this.refuelNoiseSource);
    stopNode(this.refuelPumpOsc);
    try {
      this.refuelGain?.disconnect();
      this.refuelPumpGain?.disconnect();
    } catch {
      // ignore
    }
    this.refuelNoiseSource = null;
    this.refuelPumpOsc = null;
    this.refuelGain = null;
    this.refuelPumpGain = null;
  }

  public stopEngineLoopImmediate(): void {
    this.isLoopRunning = false;
    const stopNode = (n: { stop: () => void; disconnect: () => void } | null) => {
      if (!n) return;
      try {
        n.stop();
      } catch {
        // already stopped
      }
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    };

    stopNode(this.oscPrimary);
    stopNode(this.oscHarmonic);
    stopNode(this.oscSub);
    stopNode(this.oscSupercharger);
    stopNode(this.noiseSource);
    stopNode(this.brakeNoiseSource);
    stopNode(this.brakeSquealOsc);

    this.oscPrimary = null;
    this.oscHarmonic = null;
    this.oscSub = null;
    this.oscSupercharger = null;
    this.noiseSource = null;
    this.brakeNoiseSource = null;
    this.brakeSquealOsc = null;
  }

  private ensureEnvAudioNodes(ctx: AudioContext): void {
    if (this.envNoiseSource || !this.noiseBuffer || !this.compressor) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;

    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.setValueAtTime(420, now);
    this.windFilter.Q.setValueAtTime(0.7, now);
    this.windGain = ctx.createGain();
    this.windGain.gain.setValueAtTime(0, now);
    noise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.compressor);

    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'highpass';
    this.rainFilter.frequency.setValueAtTime(1400, now);
    this.rainGain = ctx.createGain();
    this.rainGain.gain.setValueAtTime(0, now);
    noise.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.compressor);

    noise.start(now);
    this.envNoiseSource = noise;

    this.trafficOsc = ctx.createOscillator();
    this.trafficOsc.type = 'sawtooth';
    this.trafficOsc.frequency.setValueAtTime(64, now);
    const tFilter = ctx.createBiquadFilter();
    tFilter.type = 'lowpass';
    tFilter.frequency.setValueAtTime(210, now);
    this.trafficGain = ctx.createGain();
    this.trafficGain.gain.setValueAtTime(0, now);
    this.trafficOsc.connect(tFilter);
    tFilter.connect(this.trafficGain);
    this.trafficGain.connect(this.compressor);
    this.trafficOsc.start(now);
  }

  public playTrainHorn(): void {
    const ctx = this.ctx;
    if (!this.isAppActive || !ctx || !this.compressor) return;
    const now = ctx.currentTime;
    for (const freq of [196, 247]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.08);
      g.gain.setValueAtTime(0.11, now + 0.62);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(750, now);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.98);
    }
  }

  public updateEnvironmentAudio(
    speedKmh: number,
    isRaining: boolean,
    nearestTrafficDist: number,
    trainDist: number,
  ): void {
    if (!this.isAppActive || !this.ctx) return;
    this.ensureEnvAudioNodes(this.ctx);
    const now = this.ctx.currentTime;

    if (this.windGain && this.windFilter) {
      const windNorm = Math.max(0, Math.min(1, (speedKmh - 38) / 220));
      this.windFilter.frequency.setTargetAtTime(360 + windNorm * 950, now, 0.08);
      this.windGain.gain.setTargetAtTime(windNorm * 0.14, now, 0.08);
    }

    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(isRaining ? 0.095 : 0, now, 0.15);
    }

    if (this.trafficGain && this.trafficOsc) {
      const tNorm =
        nearestTrafficDist < 36 ? Math.max(0, 1 - nearestTrafficDist / 36) : 0;
      this.trafficOsc.frequency.setTargetAtTime(58 + tNorm * 18, now, 0.1);
      this.trafficGain.gain.setTargetAtTime(tNorm * 0.075, now, 0.1);
    }

    const nowMs = performance.now();
    if (trainDist < 58 && nowMs - this.lastTrainHornMs > 9000) {
      this.lastTrainHornMs = nowMs;
      this.playTrainHorn();
    } else if (nearestTrafficDist < 12 && nowMs - this.lastTrafficHornMs > 12000 && Math.random() < 0.04) {
      this.lastTrafficHornMs = nowMs;
      this.playHorn(false);
    }
  }

  private stopEnvNodes(): void {
    const stopNode = (n: { stop: () => void; disconnect: () => void } | null) => {
      if (!n) return;
      try {
        n.stop();
      } catch {
        // ignore
      }
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    };
    stopNode(this.envNoiseSource);
    stopNode(this.trafficOsc);
    this.envNoiseSource = null;
    this.trafficOsc = null;
    this.windGain = null;
    this.windFilter = null;
    this.rainGain = null;
    this.rainFilter = null;
    this.trafficGain = null;
  }

  public dispose(): void {
    this.stopAllImmediately();
    this.stopEnvNodes();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
