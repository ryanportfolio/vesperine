// Shared by the panels: colours for GitHub's two themes, a lens, small SVG helpers.
//
// What every panel keeps to:
//  - The page is the sky. No panel paints a background: on GitHub's dark theme the lights hang in the night, on the light theme they are ink on paper.
//  - One dot is one drone, at the place the page's own code puts it. Nothing is drawn by hand and nothing is left out.
//  - One amber dot in every panel, and it is always the same drone. Nothing else is amber.
//  - Few words. A number is worked out when the panel is built.
//  - Motion is slow, loops, and stops on a finished picture for visitors who ask for less motion.
//  - Phones get their own layout at 390 px.
export const THEMES = {
  light: { ink: '#1f2328', mute: '#59636e', rule: '#d1d9e0', amber: '#e8590c', dark: false },
  dark: { ink: '#f0f6fc', mute: '#9198a1', rule: '#3d444d', amber: '#ff922b', dark: true },
};
export const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif";
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const svg = (W, H, label, css, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}">
<style>text{font-family:${SANS}}${css}</style>
${body}
</svg>
`;
export const num = (x, d = 1) => { const s = x.toFixed(d).replace(/\.?0+$/, ''); return s === '-0' ? '0' : s; };
export const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

// A lamp's colour (linear light) for a theme: as it is at night, or as ink of the same hue on white paper.
export function lampColour([r, g, b], theme) {
  const m = Math.max(r, g, b, 1e-6), c = [r / m, g / m, b / m].map((x) => Math.pow(x, 1 / 2.2));
  if (theme.dark) return hex(c);
  const lo = Math.min(...c), y = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], full = c.map((x) => (x - lo * 0.75) / (1 - lo * 0.75)), want = 0.37, have = 0.3 * full[0] + 0.59 * full[1] + 0.11 * full[2];
  return hex(full.map((x) => x * Math.min(1, want / Math.max(have, 0.05)) + 0.02 * y));
}
export const hex = (c) => '#' + c.map((x) => Math.round(clamp(x) * 255).toString(16).padStart(2, '0')).join('');

// A camera: eye, look, focal length in picture widths of W. Returns [x, y, depth].
export function lens(eye, look, focal, cx, cy) {
  const sub = (a, b) => a.map((x, i) => x - b[i]), unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const f = unit(sub(look, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f);
  return (x, y, z) => { const a = x - eye[0], b = y - eye[1], c = z - eye[2], d = a * f[0] + b * f[1] + c * f[2]; return [cx + (focal * (a * r[0] + b * r[1] + c * r[2])) / d, cy - (focal * (a * u[0] + b * u[1] + c * u[2])) / d, d]; };
}

// Splits things into k sets of like ones (k-means, always the same start).
export function sort(rows, k, rounds = 14) {
  const d = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return s; }, mid = [rows[0].slice()], far = rows.map((r) => d(r, mid[0]));
  while (mid.length < k) { let w = 0; far.forEach((v, i) => { if (v > far[w]) w = i; }); mid.push(rows[w].slice()); rows.forEach((r, i) => { far[i] = Math.min(far[i], d(r, mid.at(-1))); }); }
  let own = []; for (let t = 0; t < rounds; t++) { own = rows.map((r) => { let b = 0, m = Infinity; for (let j = 0; j < k; j++) { const v = d(r, mid[j]); if (v < m) { m = v; b = j; } } return b; }); for (let j = 0; j < k; j++) { const set = rows.filter((_, i) => own[i] === j); if (set.length) mid[j] = mid[j].map((_, c) => set.reduce((s, r) => s + r[c], 0) / set.length); } }
  return Array.from({ length: k }, (_, j) => own.flatMap((v, i) => (v === j ? [i] : []))).filter((s) => s.length);
}
