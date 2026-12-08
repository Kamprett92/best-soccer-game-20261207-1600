// All sound is synthesised live with WebAudio — no audio files, no
// network. A kick is a filtered thump, the whistle is two piercing
// tones, and a goal is a swell of crowd noise that fades over a few
// seconds. Nothing is created until the first user gesture, so the page
// stays silent (and autoplay-safe) on load.
export function createAudio() {
  let ctx = null;
  let crowdGain = null;
  let crowdSource = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
    } catch {
      return null;
    }
    return ctx;
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function tone(freq, duration, type, volume, when = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  return {
    /** Call from any gesture so the context is allowed to start. */
    unlock() {
      const audio = ensure();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    kick(power = 1) {
      if (!ensure()) return;
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150 + 60 * power, t0);
      osc.frequency.exponentialRampToValueAtTime(55, t0 + 0.12);
      gain.gain.setValueAtTime(0.5 * power, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.16);
    },
    bounce() {
      tone(95, 0.07, 'sine', 0.18);
    },
    whistle(blasts = 1) {
      for (let i = 0; i < blasts; i += 1) {
        tone(2350, 0.28, 'square', 0.06, i * 0.36);
        tone(2480, 0.28, 'square', 0.04, i * 0.36);
      }
    },
    pass() {
      tone(520, 0.06, 'triangle', 0.12);
    },
    /** The crowd roars: looped noise through a band-pass, swelling and fading. */
    cheer() {
      if (!ensure()) return;
      if (crowdSource) {
        try { crowdSource.stop(); } catch { /* already stopped */ }
        crowdSource = null;
      }
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer(3.2);
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      crowdGain = ctx.createGain();
      const t0 = ctx.currentTime;
      crowdGain.gain.setValueAtTime(0.0001, t0);
      crowdGain.gain.exponentialRampToValueAtTime(0.32, t0 + 0.35);
      crowdGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.0);
      source.connect(filter).connect(crowdGain).connect(ctx.destination);
      source.start(t0);
      source.stop(t0 + 3.2);
      crowdSource = source;
    },
    /** A low bed of crowd murmur while the match runs. */
    startMurmur() {
      if (!ensure() || crowdSource) return;
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer(2);
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = ctx.createGain();
      gain.gain.value = 0.035;
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
      crowdSource = source;
    },
  };
}
