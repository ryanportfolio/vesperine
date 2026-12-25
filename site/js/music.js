// The music: "Awaking | Rising", composed for this page with GPT Astra, played with VSCO 2 Community Edition
// by Versilian Studios / Sam Gossner (CC0), https://versilian-studios.com/vsco-community/
// One piece of 140 s that runs into its own beginning. It is fetched and decoded when somebody asks for sound, once, and one source node goes round in it by itself:
// no script times the joint, and nothing is faded there. Only the visitor's on and off are faded. While it is off the audio clock stands still, so it goes on where it was.
// Decoders shift a file by some hundredths of a second and cut or add silence at its ends. So half a second of the round stands on either side of it: wherever the loop falls, both its ends lie in the same music.
const RATE = 24000, HEAD = 0.5, ROUND = 140, IN = 0.9, OUT = 0.35; // seconds

// changed(state, error): 'off', 'loading', 'blocked' (the browser holds the sound back until a tap), 'on'
export function createMusic({ url, changed = () => {} }) {
  let ctx = null, gain = null, source = null, load = null, stop = null, want = false, up = false, begun = false, state = 'off', timer = 0;
  const set = (s, e) => { if (s !== state || e) { state = s; changed(s, e); } };
  const slope = (to, d) => { const t = ctx.currentTime, p = gain.gain, now = p.value; p.cancelScheduledValues(t); p.setValueAtTime(now, t); p.linearRampToValueAtTime(to, t + d); };
  function go() { // whenever something has changed: the piece is there, the visitor wants it or not, the audio clock runs or stands
    if (!ctx || !want) return; if (!source) return set('loading'); if (ctx.state !== 'running') return set('blocked');
    if (!begun) { begun = true; source.start(0, HEAD); } if (!up) { up = true; slope(1, IN); } set('on');
  }
  async function fetchIt(c, signal) {
    const r = await fetch(url, { signal }); if (!r.ok) throw new Error(`music: ${r.status}`); const buffer = await c.decodeAudioData(await r.arrayBuffer()); if (buffer.duration < HEAD + ROUND) throw new Error('music: too short');
    if (signal.aborted) return false; source = new AudioBufferSourceNode(c, { buffer, loop: true, loopStart: HEAD, loopEnd: HEAD + ROUND }); source.connect(gain); return true;
  }
  const wake = () => { if (want && ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  const M = {
    get state() { return state; }, get context() { return ctx; }, get source() { return source; },
    // From a click, tap or key, or the browser keeps it blocked. Resolves true when the piece can be played, false when it failed. Never rejects.
    load() {
      clearTimeout(timer); try { if (!ctx) { ctx = new AudioContext({ sampleRate: RATE, latencyHint: 'playback' }); gain = new GainNode(ctx, { gain: 0 }); gain.connect(ctx.destination); ctx.onstatechange = go; } } catch (e) { M.quit(e); return Promise.resolve(false); }
      ctx.resume().catch(() => {});
      if (!load) { const s = (stop = new AbortController()); load = fetchIt(ctx, s.signal).then((ok) => { if (ok) go(); return ok; }, (e) => { if (!s.signal.aborted) M.quit(e); return false; }); }
      return load;
    },
    on() { want = true; M.load(); go(); },
    off() { want = false; if (!ctx) return; clearTimeout(timer); if (up) { up = false; slope(0, OUT); } timer = setTimeout(() => { if (!want) ctx?.suspend().catch(() => {}); }, OUT * 1000 + 60); set('off'); },
    quit(error) { clearTimeout(timer); stop?.abort(); if (ctx) { ctx.onstatechange = null; if (source) { if (begun) source.stop(); source.disconnect(); source.buffer = null; } ctx.close().catch(() => {}); } ctx = gain = source = load = stop = null; want = up = begun = false; set('off', error); },
  };
  for (const type of ['pointerup', 'keydown']) addEventListener(type, wake, { passive: true }); // after a call, or where the first click did not count
  addEventListener('pagehide', (e) => { if (!e.persisted) M.quit(); });
  return M;
}
