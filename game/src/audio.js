// Synthesised WebAudio: engine hum, wind rush, ring chimes, stall alarm,
// landing thud and the sortie-complete arpeggio. No audio files anywhere.

export function createSoundBank() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;

  function ensureContext() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
    const sub = ctx.createOscillator(); sub.type = 'triangle'; sub.frequency.value = 28;
    engineOsc.connect(filter); sub.connect(filter); filter.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start(); sub.start();
    const noise = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buf; noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 700; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(windFilter); windFilter.connect(windGain); windGain.connect(ctx.destination);
    noise.start();
    return true;
  }

  function tone(freq, at, dur, type = 'sine', vol = 0.16) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + at);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(ctx.currentTime + at); osc.stop(ctx.currentTime + at + dur + 0.05);
  }

  return {
    unlock() { ensureContext(); },
    setMuted(value) {
      muted = value;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
    },
    isMuted() { return muted; },
    updateEngine(throttle, speedKt, airborne) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(48 + throttle * 95 + speedKt * 0.12, t, 0.08);
      engineGain.gain.setTargetAtTime(0.015 + throttle * 0.05, t, 0.1);
      windGain.gain.setTargetAtTime(airborne ? Math.min(0.09, speedKt / 1600) : 0.004, t, 0.15);
    },
    ringChime() { tone(880, 0, 0.35); tone(1318, 0.09, 0.45); },
    beaconBlip() { tone(1174, 0, 0.22, 'triangle', 0.12); },
    nearMissWhoosh() { tone(320, 0, 0.18, 'sawtooth', 0.05); },
    stallAlarm() { tone(1568, 0, 0.14, 'square', 0.05); tone(1568, 0.2, 0.14, 'square', 0.05); },
    thud() { tone(64, 0, 0.4, 'sine', 0.3); tone(42, 0.02, 0.55, 'sine', 0.26); },
    crash() { tone(52, 0, 0.9, 'sawtooth', 0.22); tone(38, 0.05, 1.1, 'sine', 0.3); },
    sortieFanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.55, 'triangle', 0.15)); },
    click() { tone(660, 0, 0.08, 'triangle', 0.08); },
  };
}
