// NEON DRIFT RACING — audio.js
// A tiny WebAudio synth: engine hum pitched by speed, skid noise, countdown
// beeps, event chimes and a looping bass-and-hats groove. No audio files —
// everything is oscillators and filtered noise, so the game stays offline.
// AudioContext is created lazily on the first user gesture (browser policy).

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    engineOsc1: null,
    engineOsc2: null,
    engineGain: null,
    skidSrc: null,
    skidGain: null,
    musicTimer: 0,
    musicStep: 0,
    muted: false,
    enabled: false,
  };

  audio.ensure = function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.5;
      audio.master.connect(audio.ctx.destination);

      // Engine: two detuned saws through a lowpass, gain follows throttle.
      audio.engineOsc1 = audio.ctx.createOscillator();
      audio.engineOsc2 = audio.ctx.createOscillator();
      audio.engineOsc1.type = 'sawtooth';
      audio.engineOsc2.type = 'square';
      const engineFilter = audio.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineOsc1.connect(engineFilter);
      audio.engineOsc2.connect(engineFilter);
      engineFilter.connect(audio.engineGain);
      audio.engineGain.connect(audio.master);
      audio.engineOsc1.start();
      audio.engineOsc2.start();

      // Skid: looped white noise through a bandpass.
      const len = audio.ctx.sampleRate * 1;
      const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      audio.skidSrc = audio.ctx.createBufferSource();
      audio.skidSrc.buffer = buf;
      audio.skidSrc.loop = true;
      const skidFilter = audio.ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1400;
      skidFilter.Q.value = 0.8;
      audio.skidGain = audio.ctx.createGain();
      audio.skidGain.gain.value = 0;
      audio.skidSrc.connect(skidFilter);
      skidFilter.connect(audio.skidGain);
      audio.skidGain.connect(audio.master);
      audio.skidSrc.start();

      audio.enabled = true;
      return true;
    } catch {
      return false;
    }
  };

  audio.setMuted = function setMuted(m) {
    audio.muted = m;
    if (audio.master) audio.master.gain.value = m ? 0 : 0.5;
  };

  // Continuous engine + skid levels, called every frame from the race.
  audio.updateEngine = function updateEngine(speed01, drifting, boosting, racing) {
    if (!audio.enabled) return;
    const t = audio.ctx.currentTime;
    const base = 55 + speed01 * 165 + (boosting ? 45 : 0);
    audio.engineOsc1.frequency.setTargetAtTime(base, t, 0.06);
    audio.engineOsc2.frequency.setTargetAtTime(base * 1.5 + 3, t, 0.06);
    audio.engineGain.gain.setTargetAtTime(racing ? 0.05 + speed01 * 0.075 : 0, t, 0.1);
    audio.skidGain.gain.setTargetAtTime(drifting && racing ? 0.09 : 0, t, 0.05);
  };

  audio.blip = function blip(freq, dur, type, vol) {
    if (!audio.enabled) return;
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  audio.countdownBeep = function countdownBeep(final) {
    audio.blip(final ? 880 : 440, final ? 0.5 : 0.16, 'square', 0.2);
  };

  audio.overtake = function overtake() {
    audio.blip(660, 0.09, 'sine', 0.18);
    setTimeout(() => audio.blip(990, 0.14, 'sine', 0.18), 90);
  };

  audio.driftTick = function driftTick() {
    audio.blip(220, 0.08, 'triangle', 0.1);
  };

  audio.finishFanfare = function finishFanfare() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => setTimeout(() => audio.blip(f, 0.22, 'triangle', 0.2), i * 110));
  };

  audio.crash = function crash() {
    if (!audio.enabled) return;
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.18);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t);
    osc.stop(t + 0.22);
  };

  // 8-step bass + hat loop, 132 BPM. Called with dt; schedules itself.
  audio.updateMusic = function updateMusic(dt, racing) {
    if (!audio.enabled || !racing) return;
    audio.musicTimer -= dt;
    if (audio.musicTimer > 0) return;
    audio.musicTimer = 60 / 132 / 2; // eighth notes
    const bassLine = [55, 0, 55, 65.4, 55, 0, 49, 58.3];
    const step = audio.musicStep % 8;
    audio.musicStep++;
    const bass = bassLine[step];
    if (bass) audio.blip(bass, 0.2, 'triangle', 0.11);
    if (step % 2 === 0) audio.blip(8000, 0.03, 'square', 0.03); // hat tick
  };

  return audio;
}
