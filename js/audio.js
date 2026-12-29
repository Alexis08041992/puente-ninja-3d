/**
 * audio.js — Banda sonora japonesa generativa y adaptativa (escalas Hirajōshi / In-sen / Yo)
 * + Diseño sonoro multicapa con Reverb espacial y Delay en Tone.js (0 archivos MP3 externos).
 */

import { BIOMES } from './config.js';

export class ShinobiAudioEngine {
  constructor() {
    this.ready = false;
    this.sfxMuted = false;
    this.musicMuted = false;
    this.currentBiome = BIOMES[0];
    this.intensity = 'calm'; // 'calm' | 'action' | 'fury'
    this.stepIndex = 0;
    this.musicTimer = null;
    this.nodes = {};
  }

  async init() {
    if (this.ready || typeof window === 'undefined' || !window.Tone) return false;
    try {
      const Tone = window.Tone;
      await Tone.start();

      // Bus maestro con compresión suave y espacialidad japonesa
      const limiter = new Tone.Limiter(-2).toDestination();
      const reverb = new Tone.Freeverb({ roomSize: 0.72, dampening: 3200 });
      reverb.wet.value = 0.28;
      reverb.connect(limiter);

      const delay = new Tone.FeedbackDelay('8n.', 0.22);
      delay.wet.value = 0.18;
      delay.connect(reverb);

      // 1. Instrumentos de Banda Sonora Adaptativa
      const koto = new Tone.FMSynth({
        harmonicity: 3.01,
        modulationIndex: 8,
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.004, decay: 0.42, sustain: 0.04, release: 0.65 },
        modulation: { type: 'sine' },
        modulationEnvelope: { attack: 0.002, decay: 0.18, sustain: 0, release: 0.2 },
      }).connect(delay);
      koto.volume.value = -13;

      const padFilter = new Tone.Filter(950, 'lowpass').connect(reverb);
      const shakuhachi = new Tone.PolySynth(Tone.AMSynth, {
        harmonicity: 2,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.35, decay: 0.6, sustain: 0.45, release: 1.4 },
      }).connect(padFilter);
      shakuhachi.volume.value = -19;

      const taikoMusic = new Tone.MembraneSynth({
        pitchDecay: 0.06,
        octaves: 4,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.002, decay: 0.32, sustain: 0, release: 0.25 },
      }).connect(reverb);
      taikoMusic.volume.value = -12;

      // 2. Sintetizadores de Efectos (SFX) Multicapa
      const stretchFilter = new Tone.Filter(620, 'bandpass').connect(limiter);
      const stretchOsc = new Tone.Oscillator(145, 'sawtooth').connect(stretchFilter);
      stretchOsc.volume.value = -16;

      const taikoHit = new Tone.MembraneSynth({
        pitchDecay: 0.045,
        octaves: 4.5,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.001, decay: 0.34, sustain: 0, release: 0.24 },
      }).connect(reverb);
      taikoHit.volume.value = -4;

      const rinBell = new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 5.1,
        modulationIndex: 10,
        envelope: { attack: 0.002, decay: 0.55, sustain: 0.08, release: 0.9 },
      }).connect(delay);
      rinBell.volume.value = -8;

      const katanaMetal = new Tone.MetalSynth({
        frequency: 420,
        envelope: { attack: 0.001, decay: 0.22, release: 0.12 },
        harmonicity: 5.1,
        modulationIndex: 24,
        resonance: 4200,
        octaves: 1.4,
      }).connect(reverb);
      katanaMetal.volume.value = -9;

      const whooshFilter = new Tone.Filter(1400, 'bandpass').connect(reverb);
      const whoosh = new Tone.NoiseSynth({
        noise: { type: 'pink' },
        envelope: { attack: 0.005, decay: 0.16, sustain: 0 },
      }).connect(whooshFilter);
      whoosh.volume.value = -11;

      const smokeNoise = new Tone.NoiseSynth({
        noise: { type: 'brown' },
        envelope: { attack: 0.008, decay: 0.38, sustain: 0 },
      }).connect(reverb);
      smokeNoise.volume.value = -6;

      this.nodes = {
        limiter,
        reverb,
        delay,
        koto,
        shakuhachi,
        taikoMusic,
        stretchOsc,
        stretchFilter,
        taikoHit,
        rinBell,
        katanaMetal,
        whoosh,
        smokeNoise,
      };

      this.ready = true;
      this._startAdaptiveLoop();
      return true;
    } catch (err) {
      console.warn('Audio en espera de gesto del usuario:', err);
      return false;
    }
  }

  _startAdaptiveLoop() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    // Pulso musical generativo ligero (~210 ms por corchea = ~142 BPM en acción)
    const pattern = [0, 2, 3, 4, 3, 1, 5, 4, 6, 4, 3, 2, 4, 7, 5, 3];

    this.musicTimer = setInterval(() => {
      if (!this.ready || this.musicMuted || document.visibilityState === 'hidden') return;
      const notes = this.currentBiome.scaleNotes;
      const step = this.stepIndex++;
      const isAction = this.intensity === 'action' || this.intensity === 'fury';
      const isFury = this.intensity === 'fury';

      try {
        // En calma suena espaciado y contemplativo; en acción/furia frasea con ritmo
        if (isFury || isAction || step % 2 === 0) {
          if (step % 4 !== 3 || isFury) {
            const idx = (pattern[step % pattern.length] + (isFury ? 1 : 0)) % notes.length;
            this.nodes.koto.triggerAttackRelease(notes[idx], isFury ? '16n' : '8n');
          }
        }

        // Colchón armónico Shakuhachi cada 8 pasos
        if (step % 8 === 0) {
          this.nodes.shakuhachi.triggerAttackRelease([notes[0], notes[3]], '2n');
        }

        // Tambores Taiko reactivos: solo entran al caminar, encadenar combos o en Furia
        if (isAction && step % 4 === 0) {
          this.nodes.taikoMusic.triggerAttackRelease(this.currentBiome.bassNote, '8n');
        } else if (isFury && step % 2 === 1 && step % 4 === 3) {
          this.nodes.taikoMusic.triggerAttackRelease('G2', '16n');
        }
      } catch (_) {}
    }, 220);
  }

  setBiome(biome) {
    if (biome) this.currentBiome = biome;
  }

  setIntensity(mode) {
    this.intensity = mode;
  }

  toggleSfxMute() {
    this.sfxMuted = !this.sfxMuted;
    if (this.sfxMuted) this.stopStretch();
    return this.sfxMuted;
  }

  toggleMusicMute() {
    this.musicMuted = !this.musicMuted;
    return this.musicMuted;
  }

  stopStretch() {
    try {
      if (this.ready && this.nodes.stretchOsc.state === 'started') {
        this.nodes.stretchOsc.stop();
      }
    } catch (_) {}
  }

  play(event, value = 0) {
    if (!this.ready || this.sfxMuted) return;
    const n = this.nodes;
    try {
      switch (event) {
        case 'stretch_start':
          n.stretchOsc.frequency.value = 145;
          n.stretchFilter.frequency.value = 500;
          if (n.stretchOsc.state !== 'started') n.stretchOsc.start();
          break;
        case 'stretch_pitch': {
          const freq = Math.min(540, 145 + value * 22);
          n.stretchOsc.frequency.rampTo(freq, 0.04);
          n.stretchFilter.frequency.rampTo(Math.min(2200, 480 + value * 95), 0.04);
          break;
        }
        case 'stretch_stop':
          this.stopStretch();
          break;
        case 'land':
          n.taikoHit.triggerAttackRelease('C2', '8n');
          break;
        case 'perfect':
          n.taikoHit.triggerAttackRelease('D2', '8n');
          n.rinBell.triggerAttackRelease(['D5', 'A5', 'D6'], '8n');
          break;
        case 'combo': {
          const ladder = ['D5', 'E5', 'F5', 'A5', 'Bb5', 'D6', 'E6'];
          const root = ladder[Math.min(value, ladder.length - 1)];
          n.rinBell.triggerAttackRelease([root, 'A5'], '8n');
          break;
        }
        case 'slash':
          n.whoosh.triggerAttackRelease('16n');
          n.katanaMetal.triggerAttackRelease('16n');
          break;
        case 'oni_cut':
          n.katanaMetal.triggerAttackRelease('8n');
          n.taikoHit.triggerAttackRelease('F2', '16n');
          n.rinBell.triggerAttackRelease(['A5', 'E6'], '16n');
          break;
        case 'fury':
          n.taikoHit.triggerAttackRelease('A1', '4n');
          n.rinBell.triggerAttackRelease(['D5', 'F5', 'A5', 'D6'], '4n');
          break;
        case 'gem':
          n.rinBell.triggerAttackRelease(['A5'], '16n');
          break;
        case 'flip':
          n.whoosh.triggerAttackRelease('32n');
          break;
        case 'kawarimi':
          n.smokeNoise.triggerAttackRelease('8n');
          n.taikoHit.triggerAttackRelease('G1', '8n');
          break;
        case 'mission':
        case 'levelup':
          n.rinBell.triggerAttackRelease(['D5', 'F5', 'A5', 'C6', 'D6'], '2n');
          n.taikoHit.triggerAttackRelease('D2', '4n');
          break;
        default:
          break;
      }
    } catch (_) {}
  }
}
