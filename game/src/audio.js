// HELIO DRIFT — sound. One job: WebAudio bleeps, nothing else.
// Every sound is a short oscillator tone shaped by an envelope — no audio
// files, no network, no samples. The context is created on the first player
// gesture (browsers block audio before that), and everything is a no-op
// until then, so screenshots and silent play never break.

export function makeAudio() {
  return { context: null, muted: false };
}

function ensureContext(audio) {
  if (audio.context) return audio.context;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio.context = new Ctor();
  } catch {
    audio.context = null;
  }
  return audio.context;
}

// One tone: frequency in Hz, length in seconds, kind of wave, and volume.
export function playTone(audio, frequency, duration, kind, volume) {
  if (audio.muted) return;
  const context = ensureContext(audio);
  if (!context) return;
  if (context.state === 'suspended') {
    context.resume().catch(() => {});
  }
  try {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = kind || 'sine';
    oscillator.frequency.value = frequency;
    const now = context.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume || 0.12, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.05);
  } catch {
    // Audio must never break the game; a failed beep is just silence.
  }
}

// The game's named sounds, each a tiny phrase of tones.
export function playScan(audio) {
  playTone(audio, 660, 0.18, 'sine', 0.1);
  playTone(audio, 990, 0.22, 'sine', 0.08);
}

export function playDiscovery(audio) {
  playTone(audio, 523, 0.16, 'triangle', 0.12);
  setTimeout(() => playTone(audio, 659, 0.16, 'triangle', 0.12), 90);
  setTimeout(() => playTone(audio, 784, 0.3, 'triangle', 0.12), 180);
}

export function playThrust(audio) {
  playTone(audio, 110, 0.12, 'sawtooth', 0.03);
}

export function playWin(audio) {
  const notes = [523, 659, 784, 1047];
  notes.forEach((note, i) => {
    setTimeout(() => playTone(audio, note, 0.35, 'triangle', 0.12), i * 130);
  });
}

export function playLose(audio) {
  playTone(audio, 220, 0.5, 'sawtooth', 0.08);
  setTimeout(() => playTone(audio, 165, 0.7, 'sawtooth', 0.08), 200);
}
