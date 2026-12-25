// The way in: the first screen with its two answers, and after it the sound button in the header.
// Whoever asks for sound has it for the whole evening: the music goes round by itself and is not tied to the picture.
import { createMusic } from './music.js';
import { createPrelude } from './prelude.js';

const $ = (s) => document.querySelector(s), root = document.documentElement;

export function createEntry({ ask, say }) { // ask: put the first screen up
  const gate = $('[data-gate]'), btn = $('[data-act=sound]'), yes = $('[data-act=with]'); let E = null, strings = null, open = ask, wish = false, playing = false;
  const music = createMusic({ url: new URL('../audio/rising.mp3', import.meta.url).href, changed(state, error) {
    btn.setAttribute('aria-busy', state === 'loading'); if (error) { console.warn(error); const asked = wish; wish = playing = false; show(); if (asked) say('The music could not be played.'); }
  } });
  const show = () => { btn.setAttribute('aria-pressed', wish); btn.classList.toggle('off', !wish); };
  const shut = () => { open = false; if (root.dataset.gate === 'open') { root.dataset.gate = 'gone'; if (gate.contains(document.activeElement)) document.activeElement.blur(); setTimeout(() => { gate.hidden = true; }, 700); } };

  function choose(sound) {
    if (!open) return; shut(); wish = sound; show(); if (sound) music.load(); // within the click, or the browser keeps the sound back
    strings?.leave(sound, null); // the opening does not wait for the music, which comes in when it is there
  }
  gate.hidden = !ask; if (ask) root.dataset.gate = 'open';
  $('[data-act=without]').addEventListener('click', () => choose(false)); yes.addEventListener('click', () => choose(true));
  for (const type of ['pointerenter', 'focus']) yes.addEventListener(type, () => strings?.tremble());
  btn.addEventListener('click', () => { wish = !wish; if (wish) { if (!E?.paused) music.load(); else if (!music.context) { music.load(); music.off(); } } /* the first time within the click also in a pause, or Safari may keep it silent later; until then the clock stands */ else { playing = false; music.off(); } show(); });

  return {
    get open() { return open; }, shut, choose, music, get on() { return wish; },
    clear() { shut(); strings = null; if (E) E.prelude = null; }, // no first screen after all: a place further on, a still picture, no WebGL
    prelude: (o) => (open ? (strings = createPrelude(o)) : null),
    bind(engine) { E = engine; if (!strings) E.prelude = null; show(); E.listeners.add(tick); document.addEventListener('visibilitychange', () => { if (document.hidden && playing) { playing = false; music.off(); } }); },
  };

  function tick() { // once a frame: quiet on the first screen, while the show is paused and in a hidden tab
    if (!E.paused) root.classList.add('heard'); /* the button, once there is a running show to go with it */ if (E.prelude) return; const may = wish && !E.paused && !document.hidden; if (may !== playing) { playing = may; may ? music.on() : music.off(); }
  }
}
