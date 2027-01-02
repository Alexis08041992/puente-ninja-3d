/**
 * audio.js — Motor Musical Generativo v3.0 (0 archivos MP3 externos):
 * - Secuenciador Lookahead sobre el reloj de hardware Web Audio (Tone.now()) sin jitter de UI
 * - Composición japonesa multi-sección de 64 pasos (Frases A / B / Silencio Ma / Clímax D)
 *   con glissandos de Koto, Shakuhachi expresivo, bajo Shamisen armónico, Ō-daiko, Hyōshigi de madera y campanas Fūrin
 * - Personalidad tímbrica y tempo dinámico por Bioma + modo Furia Shinobi
 * - Diseño sonoro reactivo: tensión armónica de madera/chakra al estirar, pasos sobre tablones,
 *   envainado metálico Nōtō ("shing/clic"), Corte Crítico Issen y truenos atmosféricos
 */

import { BIOMES } from './config.js';

// Suite generativa de 64 pasos (4 secciones de 16 corcheas; -1 indica respiración/silencio Ma japonés)
const KOTO_SUITE = [
  // Sección A: Exposición lírica
  0, -1, 2, 3, 4, -1, 3, 2, 0, 2, 4, 5, 4, -1, 2, -1,
  // Sección B: Ascenso y respuesta (con rasgueo en inicio de frase)
  4, 5, 6, -1, 7, 6, 4, 3, 4, 6, 7, 8, 7, -1, 5, 4,
  // Sección C: Contemplación Ma (espacio para el Shakuhachi y bajo Shamisen)
  2, -1, -1, 4, 3, -1, 1, -1, 0, -1, 3, 4, 2, -1, -1, -1,
  // Sección D: Cadencia Shinobi rítmica
  0, 2, 4, 5, 6, 4, 5, 7, 8, 7, 5, 4, 3, 2, 1, 0,
];

export class ShinobiAudioEngine {
  constructor() {
    this.ready = false;
    this.sfxMuted = false;
    this.musicMuted = false;
    this.currentBiome = BIOMES[0];
    this.intensity = 'calm'; // 'calm' | 'action' | 'fury'
    this.stepIndex = 0;
    this.nextNoteTime = 0;
    this.schedulerTimer = null;
    this.isStretching = false;
    this.nodes = {};
  }

  async init() {
    if (this.ready || typeof window === 'undefined' || !window.Tone) return false;
    try {
      const Tone = window.Tone;
      await Tone.start();

      const limiter = new Tone.Limiter(-2).toDestination();
      const reverb = new Tone.Freeverb({ roomSize: 0.76, dampening: 3000 });
      reverb.wet.value = 0.3;
      reverb.connect(limiter);

      const delay = new Tone.FeedbackDelay('8n.', 0.22);
      delay.wet.value = 0.17;
      delay.connect(reverb);

      // 1. Koto japonés (cuerda pulsada brillante con caída natural)
      const koto = new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 3.01,
        modulationIndex: 7.5,
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.003, decay: 0.46, sustain: 0.03, release: 0.75 },
        modulation: { type: 'sine' },
        modulationEnvelope: { attack: 0.002, decay: 0.16, sustain: 0, release: 0.2 },
      }).connect(delay);
      koto.volume.value = -13;

      // 2. Shakuhachi expresivo con filtro cálido y vibrato ligero
      const vibrato = new Tone.Vibrato({ frequency: 4.6, depth: 0.08 }).connect(reverb);
      const padFilter = new Tone.Filter(1150, 'lowpass').connect(vibrato);
      const shakuhachi = new Tone.PolySynth(Tone.AMSynth, {
        harmonicity: 2,
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.32, decay: 0.55, sustain: 0.48, release: 1.45 },
        modulation: { type: 'sine' },
      }).connect(padFilter);
      shakuhachi.volume.value = -18;

      // 3. Bajo Shamisen percusivo para progresión armónica de 4 compases
      const shamisenFilter = new Tone.Filter(780, 'lowpass').connect(reverb);
      const shamisenBass = new Tone.FMSynth({
        harmonicity: 2.0,
        modulationIndex: 5,
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.004, decay: 0.34, sustain: 0.08, release: 0.35 },
      }).connect(shamisenFilter);
      shamisenBass.volume.value = -13;

      // 4. Percusión japonesa: Ō-daiko profundo + Hyōshigi (bloques de bambú/madera)
      const taikoMusic = new Tone.MembraneSynth({
        pitchDecay: 0.055,
        octaves: 4.2,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.002, decay: 0.34, sustain: 0, release: 0.26 },
      }).connect(reverb);
      taikoMusic.volume.value = -11;

      const hyoshigi = new Tone.MembraneSynth({
        pitchDecay: 0.012,
        octaves: 2.2,
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.001, decay: 0.075, sustain: 0, release: 0.05 },
      }).connect(reverb);
      hyoshigi.volume.value = -16;

      // 5. Canalización armónica del bastón Bō (acorde de quinta suave filtrada, sin zumbido áspero)
      const stretchFilter = new Tone.Filter(480, 'lowpass').connect(reverb);
      const stretchOsc1 = new Tone.Oscillator(146.83, 'triangle').connect(stretchFilter);
      const stretchOsc2 = new Tone.Oscillator(220.0, 'sine').connect(stretchFilter);
      stretchOsc1.volume.value = -16;
      stretchOsc2.volume.value = -19;

      // 6. Efectos de sonido (SFX) dedicados
      const taikoHit = new Tone.MembraneSynth({
        pitchDecay: 0.045,
        octaves: 4.6,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.001, decay: 0.36, sustain: 0, release: 0.26 },
      }).connect(reverb);
      taikoHit.volume.value = -4;

      const rinBell = new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 5.1,
        modulationIndex: 9.5,
        envelope: { attack: 0.002, decay: 0.58, sustain: 0.06, release: 0.95 },
      }).connect(delay);
      rinBell.volume.value = -9;

      const katanaMetal = new Tone.MetalSynth({
        frequency: 440,
        envelope: { attack: 0.001, decay: 0.2, release: 0.12 },
        harmonicity: 5.1,
        modulationIndex: 22,
        resonance: 4400,
        octaves: 1.45,
      }).connect(reverb);
      katanaMetal.volume.value = -9;

      const whooshFilter = new Tone.Filter(1500, 'bandpass').connect(reverb);
      const whoosh = new Tone.NoiseSynth({
        noise: { type: 'pink' },
        envelope: { attack: 0.004, decay: 0.15, sustain: 0 },
      }).connect(whooshFilter);
      whoosh.volume.value = -11;

      const thunderFilter = new Tone.Filter(340, 'lowpass').connect(reverb);
      const smokeNoise = new Tone.NoiseSynth({
        noise: { type: 'brown' },
        envelope: { attack: 0.015, decay: 0.55, sustain: 0.05, release: 0.45 },
      }).connect(thunderFilter);
      smokeNoise.volume.value = -5;

      this.nodes = {
        Tone,
        limiter,
        reverb,
        delay,
        koto,
        shakuhachi,
        shamisenBass,
        taikoMusic,
        hyoshigi,
        stretchOsc1,
        stretchOsc2,
        stretchFilter,
        taikoHit,
        rinBell,
        katanaMetal,
        whoosh,
        smokeNoise,
        thunderFilter,
      };

      this.ready = true;
      this.nextNoteTime = Tone.now() + 0.06;
      this._startLookaheadScheduler();
      return true;
    } catch (err) {
      console.warn('Audio en espera de gesto del usuario:', err);
      return false;
    }
  }

  /**
   * Lookahead Web Audio Scheduler: agenda notas directamente en el reloj de audio (Tone.now())
   * con 120 ms de anticipación para eliminar cualquier micro-tirón de setInterval.
   */
  _startLookaheadScheduler() {
    if (this.schedulerTimer) clearInterval(this.schedulerTimer);

    this.schedulerTimer = setInterval(() => {
      if (!this.ready || typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = this.nodes.Tone.now();
      if (this.nextNoteTime < now - 0.15) {
        this.nextNoteTime = now + 0.03;
      }
      while (this.nextNoteTime < now + 0.13) {
        if (!this.musicMuted) {
          this._scheduleMusicalStep(this.stepIndex, this.nextNoteTime);
        }
        const baseStepSec = (this.currentBiome.tempoMs || 205) / 1000;
        const speedMult = this.intensity === 'fury' ? 0.84 : this.intensity === 'action' ? 0.94 : 1.05;
        this.nextNoteTime += baseStepSec * speedMult;
        this.stepIndex++;
      }
    }, 45);
  }

  _scheduleMusicalStep(step, time) {
    const b = this.currentBiome;
    const notes = b.scaleNotes;
    const bassList = b.bassNotes || [b.bassNote || 'D2'];
    const pos = step % KOTO_SUITE.length;
    const barIdx = Math.floor(pos / 16) % bassList.length;
    const isAction = this.intensity === 'action' || this.intensity === 'fury';
    const isFury = this.intensity === 'fury';
    const n = this.nodes;

    try {
      // 1. Melodía generativa de Koto con silencios Ma y glissandos ocasionales
      const rawDeg = KOTO_SUITE[pos];
      if (rawDeg >= 0 && (isAction || pos % 2 === 0 || rawDeg === 0)) {
        // Variación sutil en repeticiones pares de la suite para que nunca suene mecánica
        const cycleVar = Math.floor(step / KOTO_SUITE.length) % 2 === 1 && pos % 8 === 6 ? 1 : 0;
        const note = notes[(rawDeg + cycleVar + (isFury ? 1 : 0)) % notes.length];

        if (pos === 16 || pos === 48) {
          // Glissando expresivo de Koto en arranque de frase
          const grace = notes[Math.max(0, (rawDeg - 1) % notes.length)];
          n.koto.triggerAttackRelease(grace, '16n', time);
          n.koto.triggerAttackRelease(note, '8n', time + 0.038);
        } else {
          n.koto.triggerAttackRelease(note, isFury ? '16n' : '8n', time);
        }
      }

      // 2. Frases largas de flauta Shakuhachi con respiración japonesa
      if (pos % 16 === 0) {
        const root = notes[0];
        const fifth = notes[Math.min(3, notes.length - 1)];
        n.shakuhachi.triggerAttackRelease([root, fifth], '2n', time);
      } else if (pos % 16 === 8 && b.timbre !== 'stealth') {
        const colorNote = notes[Math.min(4, notes.length - 1)];
        n.shakuhachi.triggerAttackRelease([colorNote], '4n', time);
      }

      // 3. Bajo Shamisen siguiendo progresión armónica de 4 compases
      if (pos % 8 === 0 || (isAction && pos % 8 === 4)) {
        const bassNote = bassList[barIdx];
        n.shamisenBass.triggerAttackRelease(bassNote, '8n', time);
      }

      // 4. Textura tímbrica exclusiva de cada Bioma
      if (b.timbre === 'furin_bell' && pos % 12 === 6) {
        // Campanas de viento Fūrin cristalinas en Santuario Torii
        n.rinBell.triggerAttackRelease([notes[notes.length - 1]], '8n', time);
      } else if (b.timbre === 'woodblock' && (pos % 4 === 2 || (isAction && pos % 8 === 7))) {
        // Bloques huecos de bambú en Bosque de Bambú
        n.hyoshigi.triggerAttackRelease('G4', '32n', time);
      }

      // 5. Tambores Taiko reactivos (acción, persecución y guerra en Pico del Dragón)
      if (isAction || b.timbre === 'war_taiko') {
        if (pos % 4 === 0) {
          n.taikoMusic.triggerAttackRelease(bassList[barIdx], '8n', time);
        } else if (isFury && (pos % 4 === 2 || pos % 8 === 7)) {
          n.taikoMusic.triggerAttackRelease('G2', '16n', time);
          n.hyoshigi.triggerAttackRelease('C5', '32n', time);
        } else if (isAction && pos % 8 === 6) {
          // Golpe seco en el aro del Taiko (Kakegoe / Rim)
          n.hyoshigi.triggerAttackRelease('D4', '32n', time);
        }
      }
    } catch (_) {}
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
    this.isStretching = false;
    try {
      if (this.ready) {
        if (this.nodes.stretchOsc1.state === 'started') this.nodes.stretchOsc1.stop();
        if (this.nodes.stretchOsc2.state === 'started') this.nodes.stretchOsc2.stop();
      }
    } catch (_) {}
  }

  play(event, value = 0) {
    if (!this.ready || this.sfxMuted) return;
    const n = this.nodes;
    const now = n.Tone.now();

    try {
      switch (event) {
        case 'stretch_start':
          this.isStretching = true;
          n.stretchOsc1.frequency.value = 146.83;
          n.stretchOsc2.frequency.value = 220.0;
          n.stretchFilter.frequency.value = 440;
          if (n.stretchOsc1.state !== 'started') n.stretchOsc1.start();
          if (n.stretchOsc2.state !== 'started') n.stretchOsc2.start();
          n.hyoshigi.triggerAttackRelease('A3', '32n', now);
          break;
        case 'stretch_pitch': {
          if (!this.isStretching) break;
          const base = Math.min(460, 146.83 + value * 21);
          n.stretchOsc1.frequency.rampTo(base, 0.04);
          n.stretchOsc2.frequency.rampTo(base * 1.498, 0.04); // Quinta justa resonante
          n.stretchFilter.frequency.rampTo(Math.min(1850, 440 + value * 110), 0.04);
          break;
        }
        case 'stretch_stop':
          this.stopStretch();
          break;
        case 'step':
          // Pisada rápida y orgánica sobre tablones de cedro
          n.hyoshigi.triggerAttackRelease(value ? 'E3' : 'C3', '32n', now);
          break;
        case 'land':
          n.taikoHit.triggerAttackRelease('C2', '8n', now);
          n.hyoshigi.triggerAttackRelease('G3', '32n', now + 0.01);
          break;
        case 'coyote_save':
          n.whoosh.triggerAttackRelease('16n', now);
          n.rinBell.triggerAttackRelease(['A5', 'D6'], '8n', now + 0.04);
          break;
        case 'perfect':
          n.taikoHit.triggerAttackRelease('D2', '8n', now);
          n.rinBell.triggerAttackRelease(['D5', 'A5', 'D6'], '8n', now);
          break;
        case 'combo': {
          const ladder = ['D5', 'E5', 'F5', 'A5', 'Bb5', 'D6', 'E6', 'A6'];
          const root = ladder[Math.min(value, ladder.length - 1)];
          n.rinBell.triggerAttackRelease([root, 'A5'], '8n', now);
          break;
        }
        case 'slash':
          n.whoosh.triggerAttackRelease('16n', now);
          n.katanaMetal.triggerAttackRelease('16n', now);
          break;
        case 'oni_cut':
          n.katanaMetal.triggerAttackRelease('8n', now);
          n.taikoHit.triggerAttackRelease('F2', '16n', now);
          // "Clic / Shing" sutil de envainado Nōtō
          n.rinBell.triggerAttackRelease(['E6'], '32n', now + 0.14);
          break;
        case 'issen':
          // Impacto dramático de Corte Crítico Issen + envainado metálico cristalino
          n.taikoHit.triggerAttackRelease('A1', '4n', now);
          n.katanaMetal.triggerAttackRelease('8n', now);
          n.rinBell.triggerAttackRelease(['A5', 'E6', 'A6'], '8n', now + 0.16);
          break;
        case 'fury':
          n.taikoHit.triggerAttackRelease('A1', '4n', now);
          n.rinBell.triggerAttackRelease(['D5', 'F5', 'A5', 'D6'], '4n', now);
          break;
        case 'gem':
          n.rinBell.triggerAttackRelease(['A5'], '16n', now);
          break;
        case 'flip':
          n.whoosh.triggerAttackRelease('32n', now);
          break;
        case 'thunder':
          n.thunderFilter.frequency.value = 320;
          n.smokeNoise.triggerAttackRelease('4n', now);
          n.taikoMusic.triggerAttackRelease('F1', '4n', now + 0.05);
          break;
        case 'kawarimi':
          n.thunderFilter.frequency.value = 950;
          n.smokeNoise.triggerAttackRelease('8n', now);
          n.taikoHit.triggerAttackRelease('G1', '8n', now);
          break;
        case 'unlock':
        case 'mission':
        case 'levelup':
          n.rinBell.triggerAttackRelease(['D5', 'F5', 'A5', 'C6', 'D6'], '2n', now);
          n.taikoHit.triggerAttackRelease('D2', '4n', now);
          break;
        default:
          break;
      }
    } catch (_) {}
  }
}
