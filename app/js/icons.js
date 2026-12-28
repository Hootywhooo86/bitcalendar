// The app's icons, drawn on the same 8x8 grid as the font, so they stay square at any size.
const ART = {
  menu: '......../XXXXXXXX/......../XXXXXXXX/......../XXXXXXXX/......../........',
  left: '.....X../....XX../...XXX../..XXXX../..XXXX../...XXX../....XX../.....X..',
  right: '..X...../..XX..../..XXX.../..XXXX../..XXXX../..XXX.../..XX..../..X.....',
  box: 'XXXXXXXX/X......X/X......X/X......X/X......X/X......X/X......X/XXXXXXXX',
  done: 'XXXXXXXX/X......X/X....X.X/X...XX.X/XX.XX..X/X.XX...X/X......X/XXXXXXXX',
  tasks: 'XX.XXXXX/XX.XXXXX/......../XX.XXXXX/XX.XXXXX/......../XX.XXXXX/XX.XXXXX',
  plus: '......../...XX.../...XX.../.XXXXXX./.XXXXXX./...XX.../...XX.../........',
  search: '.XXXX.../X....X../X....X../X....X../X....X../.XXXXX../.....XX./......XX',
  close: 'X......X/XX....XX/.XX..XX./..XXXX../..XXXX../.XX..XX./XX....XX/X......X',
  sync: '..XXXX.X/.X....XX/X....XXX/X......./.......X/XXX....X/XX....X./X.XXXX..',
  gear: '...XX.../.XXXXXX./.XX..XX./XX....XX/XX....XX/.XX..XX./.XXXXXX./...XX...',
  edit: '.....XX./....XXXX/...X.XX./..X..X../.X..X.../XX.X..../XXX...../X.......',
  user: '..XXXX../..XXXX../..XXXX../...XX.../.XXXXXX./XXXXXXXX/XXXXXXXX/XX.XX.XX',
  clock: '..XXXX../.X....X./X..X...X/X..X...X/X..XXX.X/X......X/.X....X./..XXXX..',
  pin: '..XXXX../.XXXXXX./.XX..XX./.XX..XX./.XXXXXX./..XXXX../...XX.../...XX...',
  video: '......../XXXXX..X/XXXXX.XX/XXXXXXXX/XXXXXXXX/XXXXX.XX/XXXXX..X/........',
  repeat: '.....X../.XXXXXX./X....X../X......./.......X/..X....X/.XXXXXX./..X.....',
  star: '...XX.../...XX.../XXXXXXXX/.XXXXXX./..XXXX../.XXXXXX./.XX..XX./X......X',
  warn: '...XX.../...XX.../..X..X../..X..X../.XX..XX./.XXXXXX./XXX..XXX/XXXXXXXX',
  month: '.X....X./XXXXXXXX/XXXXXXXX/X......X/X.X.XX.X/X......X/X.XX.X.X/XXXXXXXX',
  week: 'XX.XX.XX/XX.XX.XX/XX.XX.../XX.XX.XX/.....XXX/XX...XX./XX.XX.../XX.XX.XX',
  day: 'XXXXXXXX/X......X/X.XXXX.X/X.XXXX.X/X......X/X.XXXX.X/X......X/XXXXXXXX',
  list: 'X.XXXXXX/......../X.XXXX../......../X.XXXXXX/......../X.XXX.../........',
  bell: '...XX.../..XXXX../.XXXXXX./.XXXXXX./.XXXXXX./XXXXXXXX/......../...XX...',
  phone: '.XXXXXX./.X....X./.X....X./.X....X./.X....X./.X....X./.XXXXXX./.XXXXXX.',
  pc: 'XXXXXXXX/X......X/X......X/X......X/XXXXXXXX/...XX.../..XXXX../........',
};
const paths = {};
// One <path> of horizontal runs per icon.
const path = name => paths[name] ||= ART[name].split('/').map((row, y) =>
  [...row.matchAll(/X+/g)].map(m => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`).join('')).join('');

export const icon = name => `<svg class="px" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${path(name)}"/></svg>`;
// Fills in <i data-icon="…"> in the page's own markup.
export const drawIcons = (root = document) => root.querySelectorAll('i[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon); });
