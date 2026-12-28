// Pixel-art scenery for each month, drawn a pixel at a time on a small canvas that CSS scales up.
// Shared by the app and the landing page.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// sky: colours top → horizon. far, near: hills. ground: [top edge, body]. orb: 'moon' | 'sun'.
const WINTER = { sky: ['#0d0d2b', '#1c1a4a', '#3a2f7a', '#6a55b0'], far: '#4b4a86', near: '#2f2d5e', ground: ['#f5f5ff', '#b9c1ea'], orb: 'moon', fall: 'snow' };
const SPRING = { sky: ['#1a1440', '#3d2a78', '#8a55b8', '#f0a0c8'], far: '#6a4a98', near: '#3c2f6e', ground: ['#7ae7bf', '#2f8f7a'], orb: 'sun', fall: 'petal' };
const SUMMER = { sky: ['#1b1050', '#5a2a90', '#d0508a', '#ff9f1c'], far: '#7a3a90', near: '#43246e', ground: ['#fbd75b', '#d98e3a'], orb: 'sun', fall: null };
const AUTUMN = { sky: ['#120d2a', '#33205a', '#7a3a6a', '#e07a3a'], far: '#5a3460', near: '#352048', ground: ['#d98e3a', '#7a4430'], orb: 'moon', fall: 'leaf' };
const MONTHS = [
  { ...WINTER, item: 'pine' }, { ...WINTER, sky: ['#160d2b', '#3a1a4a', '#7a2f6a', '#e0709a'], item: 'pine', fall: 'heart' },
  { ...SPRING, item: 'tree', fall: 'rain', ground: ['#51b749', '#2a6e4a'] }, { ...SPRING, item: 'blossom' }, { ...SPRING, sky: ['#14204a', '#2a4a90', '#4a90c8', '#a0e0e8'], item: 'flower', fall: null },
  { ...SUMMER, sky: ['#14205a', '#2a5aa8', '#46b0d6', '#fbd75b'], item: 'palm' }, { ...SUMMER, sky: ['#0b0b2a', '#1c1a50', '#3a2a78', '#7a3a90'], item: 'palm', orb: 'moon', fall: 'firework' }, { ...SUMMER, item: 'palm' },
  { ...AUTUMN, item: 'tree', leaf: '#d98e3a' }, { ...AUTUMN, item: 'pumpkin', fall: 'bat' }, { ...AUTUMN, sky: ['#141230', '#2a2a5a', '#5a4a80', '#c08a70'], item: 'tree', leaf: '#b0502a' },
  { ...WINTER, item: 'lights' },
];

const rand = seed => () => ((seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 0) / 4294967296;

export function drawScene(canvas, month, tick = 0) {
  const W = canvas.width, H = canvas.height, c = canvas.getContext('2d'), s = MONTHS[month], r = rand(month * 977 + 13);
  const dot = (x, y, col, w = 1, h = 1) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
  const base = Math.round(H * .8); // where the ground starts

  // Sky: colour bands blended with an ordered dither.
  for (let y = 0; y < base; y++) {
    const f = y / base * (s.sky.length - 1), i = Math.min(Math.floor(f), s.sky.length - 2);
    for (let x = 0; x < W; x++) dot(x, y, s.sky[i + (f - i > (BAYER[(y % 4) * 4 + x % 4] + .5) / 16 ? 1 : 0)]);
  }
  for (let i = 0; i < W / 5; i++) {
    const x = r() * W, y = r() * base * .55, lit = (tick + i) % 7;
    dot(x, y, lit === 0 ? '#b388ff' : lit < 5 ? '#f5f5f5' : '#cfcfff');
  }
  // Moon or low sun.
  const R = Math.round(H * .13), ox = Math.round(W * .8), oy = Math.round(H * (s.orb === 'moon' ? .26 : .48));
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    if (x * x + y * y > R * R + 1) continue;
    if (s.orb === 'moon') dot(ox + x, oy + y, (x + 2) ** 2 + (y + 1) ** 2 > R * R ? '#b9b0d8' : '#fff6d8');
    else if (y < 1 || y % 3) dot(ox + x, oy + y, y < -R / 3 ? '#fff1a8' : y < R / 3 ? '#ffd05a' : '#ff9f5a');
  }
  // Two rows of hills.
  const hills = (col, top, size, phase) => { for (let x = 0; x < W; x++) {
    const h = Math.sin(x / size + phase) * 3 + Math.sin(x / size * 2.3 + phase * 2) * 2;
    const y = Math.round(top + h); dot(x, y, col, 1, base - y);
  } };
  hills(s.far, H * .56, 11, month); hills(s.near, H * .68, 7, month * 2 + 1);
  dot(0, base, s.ground[1], W, H - base); dot(0, base, s.ground[0], W, 2);
  for (let x = 0; x < W; x += 2) if (r() > .5) dot(x, base + 2, s.ground[0]);
  for (let i = 0; i < W / 4; i++) dot(r() * W, base + 3 + r() * (H - base - 3), s.ground[0]);

  // Things standing on the ground.
  const pine = (x, h, lights) => {
    dot(x, base - 2, '#5a3a2a', 1, 3);
    for (let y = 0; y < h; y++) {
      const w = Math.floor((y % 4) / 1.4 + y / 3.2);
      dot(x - w, base - 2 - h + y, y % 4 === 3 ? '#1c5a4a' : '#2a7a5a', w * 2 + 1);
      if (y % 4 === 0) dot(x - w, base - 2 - h + y, '#f5f5ff', Math.max(1, w));
      if (lights && y % 2 && w) dot(x - w + ((y * 5) % (w * 2 + 1)), base - 2 - h + y, ['#ff5c7a', '#fbd75b', '#46d6db', '#ff9f1c'][(y + tick) % 4]);
    }
    if (lights) { dot(x, base - 4 - h, '#fbd75b', 1, 3); dot(x - 1, base - 3 - h, '#fbd75b', 3); }
  };
  const tree = (x, h, dark, light) => {
    dot(x, base - h, '#4a2f3a', 2, h + 1);
    for (let y = -4; y <= 3; y++) for (let k = -5; k <= 6; k++) if (k * k / 1.7 + y * y < 17) dot(x + k, base - h + y, (k + y * 2) < -1 ? light : dark);
  };
  const items = {
    pine: x => pine(x, 10 + r() * 6 | 0), lights: (x, i) => pine(x, i % 2 ? 11 : 17, i % 2 === 0),
    blossom: x => tree(x, 9, '#e07ab0', '#ffc0e0'), tree: x => tree(x, 9, s.leaf || '#3a9a5a', s.leaf ? '#ffb84a' : '#7ae7a0'),
    flower: x => { for (let k = 0; k < 3; k++) { const y = base - 3 - (k % 2) * 2, fx = x + k * 4; dot(fx, y, '#2a6e4a', 1, base - y); dot(fx - 1, y - 1, ['#ff5c7a', '#fbd75b', '#dbadff'][k], 3); dot(fx, y - 2, ['#ff5c7a', '#fbd75b', '#dbadff'][k], 1, 3); dot(fx, y - 1, '#fff'); } },
    palm: x => { for (let y = 0; y < 13; y++) dot(x + (y > 8 ? 1 : 0) + (y > 11 ? 1 : 0), base - y, y % 3 ? '#7a4a30' : '#a0683a', 2);
      for (const d of [-1, 1]) for (let k = 0; k < 7; k++) { dot(x + 2 + d * k, base - 14 + (k * k / 9 | 0), '#2a9a6a', 1, 2); dot(x + 2 + d * k, base - 13 - (k > 4 ? 1 : k / 2 | 0), '#51b749'); } },
    pumpkin: (x, i) => { if (i % 2) return tree(x, 10, '#4a2f4a', '#6a3f5a'); dot(x + 3, base - 6, '#51b749', 1, 2); dot(x, base - 4, '#d9701a', 7, 5); dot(x + 1, base - 5, '#ff9f1c', 5, 1); dot(x + 1, base - 4, '#ff9f1c', 1, 4); dot(x + 4, base - 4, '#ff9f1c', 1, 4); dot(x + 2, base - 3, '#2a1a05'); dot(x + 5, base - 3, '#2a1a05'); dot(x + 2, base - 1, '#2a1a05', 4); },
  };
  for (let x = 8, i = 0; x < W - 6; x += 17 + r() * 12, i++) if (Math.abs(x - ox) > R + 7) items[s.item](Math.round(x), i); // nothing in front of the moon

  // What's in the air. Each piece loops on its own path.
  const n = Math.round(W / 6);
  for (let i = 0; i < n; i++) {
    const x0 = r() * W, y0 = r() * H, sp = .5 + r();
    const y = (y0 + tick * sp) % H, x = (x0 + Math.sin((tick + i) / 5) * 2 + W) % W;
    if (s.fall === 'snow') dot(x, y, '#fff');
    if (s.fall === 'petal' && i % 2) dot(x, y, '#ffc0e0', 2);
    if (s.fall === 'leaf' && i % 2) dot(x, y, i % 4 === 1 ? '#ff9f1c' : '#d9502a', 2);
    if (s.fall === 'rain') dot(x0, (y0 + tick * 3 * sp) % base, '#a0c8ff', 1, 2);
    if (s.fall === 'heart' && i % 4 === 0) { const hy = H - y; dot(x, hy, '#ff5c7a'); dot(x + 2, hy, '#ff5c7a'); dot(x, hy + 1, '#ff5c7a', 3); dot(x + 1, hy + 2, '#ff5c7a'); }
    if (s.fall === 'bat' && i % 6 === 0) { const bx = (x0 + tick * sp) % W, by = 4 + y0 * .3, up = (tick + i) % 2; dot(bx, by, '#0d0d1a', 2, 2); dot(bx - 2, by - up, '#0d0d1a', 2); dot(bx + 2, by - up, '#0d0d1a', 2); }
  }
  if (s.fall === 'firework') for (let k = 0; k < 3; k++) {
    const t = (tick + k * 5) % 14, x = W * (.2 + k * .22), y = H * (.18 + (k % 2) * .14);
    if (t < 8) for (let a = 0; a < 8; a++) dot(x + Math.cos(a * .785) * t, y + Math.sin(a * .785) * t, ['#ff5c7a', '#fbd75b', '#46d6db'][k]);
  }
}

// Draws every <canvas data-scene="0-11"> under root and keeps them moving (unless motion is unwanted).
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let tick = 0;
const draw = c => {
  const px = +c.dataset.px || 3, w = Math.ceil(c.clientWidth / px), h = Math.ceil(c.clientHeight / px);
  if (!w || !h) return;
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  drawScene(c, +c.dataset.scene, tick);
};
export const drawScenes = (root = document) => root.querySelectorAll('canvas[data-scene]').forEach(draw);
if (!still) setInterval(() => { if (document.hidden) return; tick++; drawScenes(); }, 320);
