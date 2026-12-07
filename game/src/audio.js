// Tiny synthesized sound effects with the Web Audio API: no audio files, nothing
// fetched. Everything is guarded, so a browser without audio (or before the first
// user gesture) simply stays silent.
export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, duration, type, slideTo) {
    if (!ensure() || context.state === 'suspended') return;
    try {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, context.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + duration);
      gain.gain.setValueAtTime(0.9, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(context.currentTime + duration + 0.02);
    } catch {
      // Sound is decoration: never let it break the game.
    }
  }

  return {
    unlock() {
      ensure();
      if (context && context.state === 'suspended') context.resume().catch(() => {});
    },
    laser() {
      tone(880, 0.12, 'square', 220);
    },
    hit() {
      tone(140, 0.25, 'sawtooth', 60);
    },
    pickup() {
      tone(660, 0.1, 'sine', 990);
    },
    scan() {
      tone(520, 0.35, 'sine', 1040);
    },
    dock() {
      tone(392, 0.12, 'triangle');
      setTimeout(() => tone(523, 0.18, 'triangle'), 110);
    },
    alarm() {
      tone(220, 0.3, 'square', 180);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle'), i * 130));
    },
  };
}
