import { mountPageScroll } from './mount-page.mjs';
const q = new URLSearchParams(location.search), plays = !matchMedia('(prefers-reduced-motion: reduce)').matches && !q.has('nogl') && 'WebGL2RenderingContext' in window;
// Before a #link lands and before anything is measured: the page is as long as the show. main.js takes that back if there turns out to be none.
if (plays) document.documentElement.dataset.plays = '';
// Stills and reduced motion keep the browser's own scrolling. main.js takes the spring down when there is no show after all.
export const spring = plays && !q.has('nosmooth') ? mountPageScroll({ header: '.top', content: ['main', 'footer.end'], gap: 0 }) : undefined;
