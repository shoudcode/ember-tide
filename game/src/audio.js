// Web Audio synth sounds and a tiny music loop, all generated in code — no audio
// files. The context is created on the first user gesture (browsers block audio
// before one), so the title screen is silent until the player starts.

const NOTE = { C4: 261.63, E4: 329.63, G4: 392.0, A4: 440.0, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0 };

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let musicTimer = 0;
  let musicStep = 0;
  // A slow, warm arpeggio: C major pentatonic, one note per beat, quiet underneath.
  const MELODY = [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.A4, NOTE.G4, NOTE.E4, NOTE.C5, NOTE.G4];
  const BASS = [NOTE.C4, NOTE.C4, NOTE.G4, NOTE.A4, NOTE.C4, NOTE.G4, NOTE.C4, NOTE.G4];

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, at, dur, type, vol, slideTo) {
    if (!context || !master) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(vol, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  function noise(at, dur, vol) {
    if (!context || !master) return;
    const len = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    // Deterministic-ish burst: a decaying pseudo-noise from a fixed pattern.
    let s = 1234567;
    for (let i = 0; i < len; i += 1) {
      s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
      data[i] = (s / 0x40000000 - 1) * (1 - i / len);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = vol;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(at);
  }

  function now() {
    return context ? context.currentTime : 0;
  }

  const api = {
    /** Call from any user gesture; also starts the music loop. */
    unlock() {
      if (!ensure()) return;
      if (context.state === 'suspended') context.resume();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    pickup(combo) {
      if (!ensure()) return;
      const t = now();
      const base = NOTE.E5 + combo * 24;
      tone(base, t, 0.12, 'sine', 0.5);
      tone(base * 1.5, t + 0.05, 0.14, 'sine', 0.35);
    },
    hit() {
      if (!ensure()) return;
      const t = now();
      noise(t, 0.28, 0.6);
      tone(180, t, 0.3, 'sawtooth', 0.4, 55);
    },
    powerup() {
      if (!ensure()) return;
      const t = now();
      [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.A5].forEach((f, i) => tone(f, t + i * 0.06, 0.16, 'triangle', 0.4));
    },
    wave() {
      if (!ensure()) return;
      const t = now();
      [NOTE.C5, NOTE.G4, NOTE.C5, NOTE.E5].forEach((f, i) => tone(f, t + i * 0.09, 0.2, 'triangle', 0.35));
    },
    gameOver() {
      if (!ensure()) return;
      const t = now();
      [NOTE.A4, NOTE.G4, NOTE.E4, NOTE.C4].forEach((f, i) => tone(f, t + i * 0.16, 0.3, 'sine', 0.4));
    },
    click() {
      if (!ensure()) return;
      tone(NOTE.G5, now(), 0.06, 'square', 0.18);
    },
    /** Advance the music loop; call once per frame with the frame delta. */
    update(dt, playing) {
      if (!context || muted || !playing) return;
      musicTimer -= dt;
      if (musicTimer > 0) return;
      musicTimer += 0.42;
      const t = now() + 0.02;
      const note = MELODY[musicStep % MELODY.length];
      const bass = BASS[musicStep % BASS.length];
      tone(note, t, 0.3, 'sine', 0.12);
      if (musicStep % 2 === 0) tone(bass / 2, t, 0.38, 'triangle', 0.1);
      musicStep += 1;
    },
  };
  return api;
}
