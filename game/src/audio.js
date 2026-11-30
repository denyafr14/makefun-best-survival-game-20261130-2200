// WILDHOLLOW — every sound is synthesized with the Web Audio API. No audio files,
// no network: an axe thunk is a burst of filtered noise, a bird is a short sine
// chirp, the night crickets are a timer that fires little pulses after dark.
export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    noiseBuf: null,
    muted: false,
    unlocked: false,
    rainGain: null,
    rainSrc: null,
    cricketT: 0,
    birdT: 2,
    windT: 0,
  };

  // The browser only lets sound start after a gesture, so the first click or key
  // press unlocks the context. Calling unlock() again is harmless.
  audio.unlock = () => {
    if (audio.unlocked) {
      if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.5;
      audio.master.connect(audio.ctx.destination);
      const len = audio.ctx.sampleRate * 1;
      audio.noiseBuf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = audio.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      audio.unlocked = true;
      audio.startRainLoop();
    } catch {
      // No audio on this browser: the game plays on silently.
      audio.ctx = null;
    }
  };

  audio.toggleMute = () => {
    audio.muted = !audio.muted;
    if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
    return audio.muted;
  };

  // One tone: an oscillator with an envelope that fades before it can click.
  audio.tone = (freq, dur, type, gain, slideTo) => {
    if (!audio.ctx || audio.muted) return;
    const t0 = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  };

  // One burst of noise through a band-pass filter: thuds, snaps and sizzles.
  audio.noise = (dur, filterFreq, gain, type) => {
    if (!audio.ctx || audio.muted) return;
    const t0 = audio.ctx.currentTime;
    const src = audio.ctx.createBufferSource();
    src.buffer = audio.noiseBuf;
    src.loop = true;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = type || 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.9;
    const g = audio.ctx.createGain();
    g.gain.setValueAtTime(gain || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(audio.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  };

  // A looping rain bed whose gain follows the weather; started once, at unlock.
  audio.startRainLoop = () => {
    if (!audio.ctx) return;
    const src = audio.ctx.createBufferSource();
    src.buffer = audio.noiseBuf;
    src.loop = true;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 0.4;
    const g = audio.ctx.createGain();
    g.gain.value = 0;
    src.connect(filter);
    filter.connect(g);
    g.connect(audio.master);
    src.start();
    audio.rainSrc = src;
    audio.rainGain = g;
  };

  audio.setRain = (on) => {
    if (!audio.rainGain || !audio.ctx) return;
    const target = on && !audio.muted ? 0.05 : 0;
    audio.rainGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.8);
  };

  // --- The game's own sounds. Each is one or two calls above, named for the moment.

  audio.chop = () => {
    audio.noise(0.09, 900, 0.35);
    audio.tone(140, 0.1, 'triangle', 0.3, 70);
  };
  audio.pickup = () => {
    audio.tone(660, 0.09, 'sine', 0.18);
    setTimeout(() => audio.tone(880, 0.12, 'sine', 0.18), 70);
  };
  audio.swing = () => audio.noise(0.12, 2400, 0.1, 'highpass');
  audio.hurt = () => {
    audio.tone(220, 0.25, 'sawtooth', 0.22, 90);
    audio.noise(0.12, 300, 0.25, 'lowpass');
  };
  audio.growl = () => {
    audio.tone(85, 0.7, 'sawtooth', 0.16, 65);
    audio.tone(57, 0.7, 'square', 0.08, 48);
  };
  audio.yelp = () => audio.tone(520, 0.14, 'square', 0.14, 900);
  audio.craft = () => {
    audio.tone(523, 0.1, 'sine', 0.18);
    setTimeout(() => audio.tone(659, 0.1, 'sine', 0.18), 90);
    setTimeout(() => audio.tone(784, 0.16, 'sine', 0.2), 180);
  };
  audio.cook = () => audio.noise(0.35, 3200, 0.16, 'highpass');
  audio.eat = () => {
    audio.tone(300, 0.08, 'sine', 0.2, 420);
    setTimeout(() => audio.tone(300, 0.08, 'sine', 0.18, 420), 110);
  };
  audio.click = () => audio.tone(740, 0.05, 'sine', 0.12);
  audio.win = () => {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => audio.tone(f, 0.28, 'sine', 0.2), i * 140));
  };
  audio.lose = () => {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => audio.tone(f, 0.32, 'triangle', 0.2), i * 170));
  };
  audio.dawn = () => {
    audio.tone(880, 0.3, 'sine', 0.1, 1320);
    setTimeout(() => audio.tone(1174, 0.3, 'sine', 0.08, 1568), 200);
  };
  // A low rumble as the dark comes down: the night announcing itself.
  audio.rumble = () => {
    audio.tone(55, 1.1, 'sine', 0.22, 38);
    audio.noise(0.9, 180, 0.12, 'lowpass');
  };

  // Called every frame: the ambient life of the hollow — crickets after dark,
  // birdsong at dawn and through the day, wind gusts whenever.
  audio.update = (dt, night, raining) => {
    if (!audio.ctx || audio.muted) return;
    audio.setRain(raining);
    if (night) {
      audio.cricketT -= dt;
      if (audio.cricketT <= 0) {
        audio.cricketT = 0.4 + Math.random() * 0.9;
        const f = 4200 + Math.random() * 600;
        audio.tone(f, 0.05, 'sine', 0.035);
        setTimeout(() => audio.tone(f, 0.05, 'sine', 0.03), 90);
        setTimeout(() => audio.tone(f, 0.05, 'sine', 0.03), 180);
      }
    } else {
      audio.birdT -= dt;
      if (audio.birdT <= 0) {
        audio.birdT = 3 + Math.random() * 7;
        const base = 1800 + Math.random() * 1200;
        audio.tone(base, 0.12, 'sine', 0.05, base * 1.4);
        setTimeout(() => audio.tone(base * 1.2, 0.1, 'sine', 0.04, base * 1.5), 160);
      }
    }
    audio.windT -= dt;
    if (audio.windT <= 0) {
      audio.windT = 6 + Math.random() * 9;
      audio.noise(1.6, 320, 0.045, 'lowpass');
    }
  };

  return audio;
}
