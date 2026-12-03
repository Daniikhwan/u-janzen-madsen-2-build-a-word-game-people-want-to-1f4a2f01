// Sound only: tiny WebAudio synth, no assets and no network. Every effect is a few
// oscillators through one gain node; the context starts on the first user gesture.

export function createAudio() {
  let context = null;
  let gain = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      gain = context.createGain();
      gain.gain.value = 0.16;
      gain.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone(freq, at, dur, type, vol) {
    if (!context || muted) return;
    const osc = context.createOscillator();
    const g = context.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, context.currentTime + at);
    g.gain.linearRampToValueAtTime(vol, context.currentTime + at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + at + dur);
    osc.connect(g);
    g.connect(gain);
    osc.start(context.currentTime + at);
    osc.stop(context.currentTime + at + dur + 0.05);
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    click() {
      if (!ensure()) return;
      tone(660, 0, 0.07, 'triangle', 0.5);
    },
    forge() {
      if (!ensure()) return;
      tone(523.25, 0, 0.14, 'triangle', 0.7);
      tone(659.25, 0.07, 0.14, 'triangle', 0.7);
      tone(783.99, 0.14, 0.22, 'triangle', 0.8);
      tone(1046.5, 0.2, 0.3, 'sine', 0.5);
    },
    miss() {
      if (!ensure()) return;
      tone(140, 0, 0.22, 'sawtooth', 0.5);
      tone(110, 0.08, 0.24, 'sawtooth', 0.45);
    },
    family() {
      if (!ensure()) return;
      tone(523.25, 0, 0.12, 'triangle', 0.6);
      tone(659.25, 0.09, 0.12, 'triangle', 0.6);
      tone(783.99, 0.18, 0.12, 'triangle', 0.6);
      tone(1046.5, 0.27, 0.3, 'triangle', 0.7);
    },
    hint() {
      if (!ensure()) return;
      tone(880, 0, 0.1, 'sine', 0.5);
      tone(1174.66, 0.08, 0.16, 'sine', 0.45);
    },
    win() {
      if (!ensure()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      notes.forEach((n, i) => tone(n, i * 0.11, 0.2, 'triangle', 0.65));
    },
    tick() {
      if (!ensure()) return;
      tone(980, 0, 0.05, 'square', 0.25);
    },
  };
}
