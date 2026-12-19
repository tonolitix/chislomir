// Числомир — мобильная веб-версия. Часть 1: движок, графика, звук, меню, магазин, настройки.
const W = 1280, H = 720;
// сюда можно вписать пути к своим картинкам (png), тогда они заменят нарисованые кодом
// Ключи: bg_menu, bg_select, bg_char, bg_game (1280x720), char_0..char_41 (128x128), pet_0..pet_20 (96x96), icon_0..icon_13 (320x180)
const CUSTOM_ASSETS = {};
const COIN_DIV = 2;
// баланс: раунд длится примерно 1.5 минуты и даёт ~20 очков, значит ~13 очков в минуту.
// монеты = очки // 2, поэтому за 15 минут: 13.3 * 15 * 0.5 ≈ 100 монет, как раз один обычный персонаж
const POINTS = { sort: 1, snake: 1, tower: 1, seq: 2, calc: 1, memory: 1, frac: 2, cmp: 1, jump: 2, catch: 1, order: 1, shoot: 2, mult: 2, coins: 1 };
const SORT_LEVEL_BONUS = 2;
const GAMES = [['sort', 'Сортировка чисел'], ['snake', 'Числовая змейка'], ['tower', 'Башня примеров'], ['seq', 'Логическая последовательность'],
  ['calc', 'Быстрый счёт'], ['memory', 'Память: пары'], ['frac', 'Дроби и доли'], ['cmp', 'Сравнение чисел'],
  ['jump', 'Прыжки с примерами'], ['catch', 'Ловец чисел'], ['order', 'Собери по порядку'], ['shoot', 'Стрелок по ответам'], ['mult', 'Прыжки: умножение'], ['coins', 'Монеты-ответы']];
const GNAME = Object.fromEntries(GAMES);
const PAL = [[240, 90, 90], [250, 170, 60], [240, 220, 70], [90, 200, 110], [70, 170, 240], [170, 110, 230]];
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a), ri = (a, b) => Math.floor(rnd(a, b + 1)), choice = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sample = (a, n) => shuffle(a.slice()).slice(0, n);
const mix = (a, b, t) => [0, 1, 2].map(i => Math.round(lerp(a[i], b[i], t)));
const col = c => c.length > 3 ? `rgba(${c[0]},${c[1]},${c[2]},${c[3]})` : `rgb(${c[0]},${c[1]},${c[2]})`;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// маленький генератор случайных чисел с сидом, чтобы блестки у героев всегда лежали на одних и тех же местах
function mkrng(seed) {
  let h = 1779033703;
  for (const ch of String(seed)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function surf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.g = c.getContext('2d'); c.g.imageSmoothingEnabled = false; return c; }
const box = (s, x, y, w, h, c) => { s.g.fillStyle = col(c); s.g.fillRect(x, y, w, h); };
const put = (s, x, y, c) => box(s, x, y, 1, 1, c);
function frameBox(s, x, y, w, h, c) { box(s, x, y, w, 1, c); box(s, x, y + h - 1, w, 1, c); box(s, x, y, 1, h, c); box(s, x + w - 1, y, 1, h, c); }
// обводка: рисуем темный силуэт со сдвигом во все стороны, а сверху сам спрайт
function outline(s, c = [32, 26, 48]) {
  const w = s.width, h = s.height, o = surf(w + 2, h + 2), sil = surf(w, h);
  sil.g.drawImage(s, 0, 0); sil.g.globalCompositeOperation = 'source-in'; sil.g.fillStyle = col(c); sil.g.fillRect(0, 0, w, h);
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) o.g.drawImage(sil, 1 + dx, 1 + dy);
  o.g.drawImage(s, 1, 1);
  return o;
}
function scaleN(s, k) { const d = surf(s.width * k, s.height * k); d.g.imageSmoothingEnabled = false; d.g.drawImage(s, 0, 0, d.width, d.height); return d; }
function scaleTo(s, w, h) { const d = surf(w, h); d.g.imageSmoothingEnabled = true; d.g.imageSmoothingQuality = 'high'; d.g.drawImage(s, 0, 0, w, h); return d; }
function bbox(s) {
  const d = s.g.getImageData(0, 0, s.width, s.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) if (d[(y * s.width + x) * 4 + 3] > 0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}
const FONT = '"Segoe UI",Roboto,Arial,Helvetica,sans-serif';
const fnt = sz => `bold ${sz}px ${FONT}`;
function text(g, s, size, x, y, o = {}) {
  const color = o.color || [255, 255, 255], anchor = o.anchor || 'center', shadow = o.shadow !== false; s = String(s);
  g.font = fnt(size);
  if (o.maxw) while (size > 12 && g.measureText(s).width > o.maxw) { size -= 2; g.font = fnt(size); }
  g.textBaseline = 'middle'; g.textAlign = anchor === 'center' ? 'center' : anchor === 'midleft' ? 'left' : 'right';
  if (shadow) { g.fillStyle = 'rgb(20,16,40)'; g.fillText(s, x + 2, y + 2); }
  g.fillStyle = col(color); g.fillText(s, x, y);
}
function rr(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function fillRR(g, x, y, w, h, r, c) { rr(g, x, y, w, h, r); g.fillStyle = col(c); g.fill(); }
function strokeRR(g, x, y, w, h, r, c, lw) { rr(g, x + lw / 2, y + lw / 2, w - lw, h - lw, r); g.strokeStyle = col(c); g.lineWidth = lw; g.stroke(); }
// Полупрозрачная панель: alpha 0..255, border [r,g,b,a255]
function panel(g, x, y, w, h, alpha = 140, c = [10, 8, 30], r = 18, border = null) {
  fillRR(g, x, y, w, h, r, [c[0], c[1], c[2], alpha / 255]);
  if (border) strokeRR(g, x, y, w, h, r, [border[0], border[1], border[2], border[3] / 255], 2);
}
function circ(g, x, y, r, c) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 6.2832); g.fillStyle = col(c); g.fill(); }
function ring(g, x, y, r, c, lw) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 6.2832); g.strokeStyle = col(c); g.lineWidth = lw; g.stroke(); }
function line(g, x1, y1, x2, y2, c, lw = 2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = col(c); g.lineWidth = lw; g.stroke(); }
function poly(g, pts, c) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = col(c); g.fill(); }
function gradient(g, w, h, top, bot, step = 1) { for (let y = 0; y < h; y += step) { g.fillStyle = col(mix(top, bot, y / h)); g.fillRect(0, y, w, step); } }
// ---------- пиксель-арт ----------
// формы тела: [строка, x от, x до], а второе число это на какой строке глаза
const R_ = (a, b, x0, x1) => Array.from({ length: b - a }, (_, i) => [a + i, x0, x1]);
const SHAPES = {
  round: [[[4, 5, 10], [5, 4, 11], ...R_(6, 13, 3, 12), [13, 4, 11], [14, 5, 10]], 8],
  square: [[[4, 4, 11], ...R_(5, 14, 3, 12), [14, 4, 11]], 8],
  tall: [[[2, 5, 10], [3, 4, 11], ...R_(4, 14, 4, 11), [14, 5, 10]], 7],
  blob: [[[6, 5, 10], [7, 3, 12], ...R_(8, 14, 2, 13), [14, 3, 12]], 9],
};
const CHARS = [
  { name: 'Зелик', color: [110, 210, 90], shape: 'round', eyes: 'big', acc: ['sprout'] },
  { name: 'Мурзик', color: [250, 160, 60], shape: 'round', ears: 'cat', acc: ['bow'], eyes: 'dot' },
  { name: 'Зайка', color: [250, 240, 245], shape: 'round', ears: 'bunny', acc: ['flower'], eyes: 'big' },
  { name: 'Мишка', color: [170, 110, 70], shape: 'round', ears: 'bear', acc: ['scarf'], eyes: 'dot', mouth: 'open' },
  { name: 'Профессор', color: [90, 150, 240], shape: 'tall', acc: ['glasses', 'mustache'], eyes: 'dot' },
  { name: 'Волшебник', color: [160, 100, 230], shape: 'round', acc: ['wizard'], eyes: 'big' },
  { name: 'Король', color: [250, 215, 70], shape: 'round', acc: ['crown'], eyes: 'happy', mouth: 'open' },
  { name: 'Пират', color: [225, 80, 80], shape: 'blob', acc: ['bandana', 'eyepatch'], eyes: 'dot' },
  { name: 'Диджей', color: [70, 200, 200], shape: 'square', acc: ['headphones'], eyes: 'happy' },
  { name: 'Ниндзя', color: [90, 95, 115], shape: 'square', acc: ['ninja'], eyes: 'none' },
  { name: 'Робот', color: [180, 190, 210], shape: 'square', ears: 'antenna', acc: ['visor'], eyes: 'none', cheek: [190, 200, 220] },
  { name: 'Чертёнок', color: [215, 50, 70], shape: 'round', ears: 'horns', eyes: 'big', mouth: 'open' },
  { name: 'Ангелок', color: [255, 235, 235], shape: 'round', acc: ['halo'], eyes: 'happy' },
  { name: 'Повар', color: [255, 220, 190], shape: 'square', acc: ['chef', 'mustache'], eyes: 'dot' },
  { name: 'Крутой лис', color: [240, 120, 40], shape: 'round', ears: 'cat', acc: ['sunglasses'], cheek: [255, 255, 255], mouth: 'open' },
  { name: 'Сонька', color: [150, 170, 240], shape: 'round', eyes: 'sleepy', acc: ['cap'] },
  { name: 'Лимончик', color: [245, 235, 80], shape: 'round', eyes: 'wink', acc: ['bowtie'] },
  { name: 'Мятка', color: [140, 235, 190], shape: 'blob', ears: 'ant', eyes: 'big', mouth: 'open', ear_color: [255, 120, 160] },
  { name: 'Розочка', color: [250, 150, 190], shape: 'round', ears: 'cat', eyes: 'big', acc: ['flower'] },
  { name: 'Именинник', color: [250, 190, 90], shape: 'square', eyes: 'happy', mouth: 'open', acc: ['party'] },
  { name: 'Джентльмен', color: [60, 70, 110], shape: 'square', eyes: 'dot', acc: ['tophat', 'monocle'] },
  { name: 'Рок-звезда', color: [120, 60, 170], shape: 'square', ears: 'mohawk', eyes: 'angry', mouth: 'open', ear_color: [255, 90, 160] },
  { name: 'Эльф', color: [120, 200, 120], shape: 'tall', ears: 'elf', eyes: 'happy' },
  { name: 'Космонавт', color: [235, 240, 250], shape: 'round', eyes: 'none', acc: ['visor'], cheek: [150, 200, 255] },
  { name: 'Кот-ниндзя', color: [70, 70, 90], shape: 'round', ears: 'cat', eyes: 'none', acc: ['ninja'] },
  { name: 'Зайка-маг', color: [200, 170, 250], shape: 'round', ears: 'bunny', eyes: 'big', acc: ['wizard'] },
  { name: 'Мишка-король', color: [140, 90, 60], shape: 'round', ears: 'bear', eyes: 'happy', mouth: 'open', acc: ['crown'] },
  { name: 'Гоблин', color: [110, 170, 60], shape: 'blob', ears: 'elf', eyes: 'dot', mouth: 'open', acc: ['bandana'] },
  { name: 'Акулёнок', color: [100, 160, 200], shape: 'round', ears: 'fin', eyes: 'angry', mouth: 'open' },
  { name: 'Поп-звезда', color: [255, 120, 210], shape: 'round', eyes: 'wink', acc: ['headphones', 'bowtie'] },
  { name: 'Дракон', color: [70, 180, 110], shape: 'round', ears: 'horns', eyes: 'big', mouth: 'open', acc: ['scarf'] },
  { name: 'Вампир', color: [60, 40, 80], shape: 'tall', ears: 'elf', eyes: 'angry', mouth: 'open', acc: ['bowtie'] },
  { name: 'Снеговик', color: [245, 250, 255], shape: 'round', eyes: 'dot', acc: ['tophat', 'scarf'] },
  { name: 'Тыква', color: [240, 140, 30], shape: 'blob', eyes: 'angry', mouth: 'open', acc: ['sprout'] },
  { name: 'Самурай', color: [150, 40, 50], shape: 'square', eyes: 'angry', acc: ['bandana', 'mustache'] },
  { name: 'Королева', color: [255, 170, 200], shape: 'round', eyes: 'happy', acc: ['crown', 'bow'] },
  { name: 'Радужик', color: [255, 255, 255], shape: 'round', ears: 'cat', eyes: 'star', rainbow: true, acc: ['crown'] },
  { name: 'Галактик', color: [40, 30, 100], shape: 'round', eyes: 'star', sparkle: true, acc: ['wizard'] },
  { name: 'Золотой мишка', color: [255, 205, 40], shape: 'round', ears: 'bear', eyes: 'happy', sparkle: true, mouth: 'open', acc: ['crown', 'scarf'] },
  { name: 'Король драконов', color: [130, 60, 200], shape: 'round', ears: 'horns', eyes: 'star', sparkle: true, mouth: 'open', acc: ['crown', 'scarf'] },
  { name: 'Разработчик', dev: true },
  { name: 'Пацан', boy: true },
];
function finishChar(s) {
  const out = outline(s), big = scaleN(out, 7), fin = surf(128, 128);
  fin.g.drawImage(big, Math.floor((128 - big.width) / 2), Math.floor((128 - big.height) / 2));
  return fin;
}
// порядок такой: сначала уши (они сзади), потом тело, лицо и в конце аксесуары
function makeChar(sp) {
  if (sp.dev) return makeDev();
  if (sp.boy) return makeBoy();
  const s = surf(16, 16), [rows, fy] = SHAPES[sp.shape], c0 = sp.color;
  const sh = mix(c0, [0, 0, 40], .25), hi = mix(c0, [255, 255, 255], .4);
  const [y0, xl, xr] = rows[0], yb = rows[rows.length - 1][0], ext = {};
  rows.forEach(([y, a, b]) => ext[y] = [a, b]);
  const pink = [255, 150, 175], dark = [30, 24, 46], ec = sp.ear_color || [230, 70, 120], white = [255, 255, 255], gold = [255, 225, 60];
  const P = (pts, c) => pts.forEach(([x, y]) => put(s, x, y, c));
  const ear = sp.ears;
  if (ear === 'cat') P([[xl, y0 - 1], [xl + 1, y0 - 1], [xl, y0 - 2], [xr, y0 - 1], [xr - 1, y0 - 1], [xr, y0 - 2]], c0);
  else if (ear === 'bunny') { for (const dx of [0, 1]) for (let dy = 1; dy < 4; dy++) { put(s, xl + dx, y0 - dy, c0); put(s, xr - dx, y0 - dy, c0); } for (const dy of [2, 3]) { put(s, xl + 1, y0 - dy, pink); put(s, xr - 1, y0 - dy, pink); } }
  else if (ear === 'bear') P([[xl - 1, y0 - 1], [xl, y0 - 1], [xl - 1, y0], [xr + 1, y0 - 1], [xr, y0 - 1], [xr + 1, y0]], c0);
  else if (ear === 'horns') P([[xl, y0 - 1], [xl - 1, y0 - 2], [xr, y0 - 1], [xr + 1, y0 - 2]], [255, 235, 160]);
  else if (ear === 'antenna') { P([[7, y0 - 1], [7, y0 - 2]], [120, 125, 145]); box(s, 7, y0 - 4, 2, 2, [255, 80, 80]); }
  else if (ear === 'elf') { const [a, b] = ext[fy - 1]; P([[a - 1, fy - 1], [a - 2, fy - 2], [b + 1, fy - 1], [b + 2, fy - 2]], c0); }
  else if (ear === 'ant') P([[xl + 1, y0 - 1], [xl + 1, y0 - 2], [xl, y0 - 3], [xr - 1, y0 - 1], [xr - 1, y0 - 2], [xr, y0 - 3]], ec);
  else if (ear === 'fin') P([[7, y0 - 1], [8, y0 - 1], [7, y0 - 2]], sh);
  else if (ear === 'mohawk') P([[6, y0 - 1], [7, y0 - 1], [8, y0 - 1], [9, y0 - 1], [7, y0 - 2], [8, y0 - 2], [7, y0 - 3]], ec);
  const bands = [[240, 70, 70], [250, 150, 50], [245, 225, 70], [90, 200, 100], [70, 160, 240], [150, 100, 230]];
  rows.forEach(([y, x0, x1], k) => box(s, x0, y, x1 - x0 + 1, 1, sp.rainbow ? bands[Math.floor(k * 6 / rows.length)] : c0));
  if (!sp.rainbow) { rows.slice(-2).forEach(([y, x0, x1]) => box(s, x0, y, x1 - x0 + 1, 1, sh)); put(s, rows[1][1] + 1, rows[1][0], hi); put(s, rows[1][1] + 2, rows[1][0], hi); }
  if (sp.sparkle) { const rg = mkrng(sp.name); for (let i = 0; i < 7; i++) { const [y, a, b] = rows[1 + Math.floor(rg() * (rows.length - 1))]; put(s, a + Math.floor(rg() * (b - a + 1)), y, [255, 255, 230]); } }
  const cheek = sp.cheek || pink, whiteCheek = cheek[0] === 255 && cheek[1] === 255 && cheek[2] === 255;
  if (whiteCheek) box(s, 4, fy + 2, 8, 3, cheek);
  const eyes = sp.eyes || 'dot';
  if (eyes === 'dot') { box(s, 5, fy, 1, 2, dark); box(s, 10, fy, 1, 2, dark); }
  else if (eyes === 'big') { box(s, 5, fy, 2, 2, dark); box(s, 9, fy, 2, 2, dark); put(s, 5, fy, white); put(s, 9, fy, white); }
  else if (eyes === 'happy') for (const x of [4, 9]) { put(s, x, fy + 1, dark); put(s, x + 1, fy, dark); put(s, x + 2, fy + 1, dark); }
  else if (eyes === 'sleepy') { box(s, 4, fy + 1, 3, 1, dark); box(s, 9, fy + 1, 3, 1, dark); }
  else if (eyes === 'wink') { box(s, 5, fy, 1, 2, dark); box(s, 9, fy + 1, 3, 1, dark); }
  else if (eyes === 'angry') { box(s, 5, fy, 1, 2, dark); box(s, 10, fy, 1, 2, dark); P([[4, fy - 2], [5, fy - 1], [6, fy - 1], [11, fy - 2], [10, fy - 1], [9, fy - 1]], dark); }
  else if (eyes === 'star') for (const cx of [5, 10]) { P([[cx, fy], [cx - 1, fy], [cx + 1, fy], [cx, fy - 1], [cx, fy + 1]], gold); put(s, cx, fy, white); }
  if (!whiteCheek) { put(s, 4, fy + 2, cheek); put(s, 11, fy + 2, cheek); }
  if (sp.mouth === 'open') { box(s, 7, fy + 3, 2, 2, [120, 30, 50]); put(s, 8, fy + 4, pink); } else box(s, 7, fy + 3, 2, 1, [110, 40, 60]);
  for (const a of sp.acc || []) {
    if (a === 'sprout') { P([[7, y0 - 1], [7, y0 - 2]], [60, 150, 60]); box(s, 5, y0 - 3, 2, 2, [110, 220, 90]); box(s, 8, y0 - 3, 2, 2, [110, 220, 90]); }
    else if (a === 'bow') { P([[10, y0], [10, y0 + 2], [12, y0], [12, y0 + 2]], [255, 90, 150]); put(s, 11, y0 + 1, [200, 40, 100]); }
    else if (a === 'flower') { P([[4, y0], [6, y0], [5, y0 - 1], [5, y0 + 1]], [255, 120, 170]); put(s, 5, y0, [255, 220, 60]); }
    else if (a === 'scarf') { box(s, xl - 1, yb - 4, 10, 2, [230, 60, 60]); box(s, 10, yb - 2, 2, 3, [230, 60, 60]); put(s, 11, yb, white); }
    else if (a === 'glasses') { box(s, 4, fy - 1, 3, 4, [235, 245, 255]); box(s, 9, fy - 1, 3, 4, [235, 245, 255]); box(s, 5, fy, 1, 2, dark); box(s, 10, fy, 1, 2, dark); frameBox(s, 4, fy - 1, 3, 4, gold); frameBox(s, 9, fy - 1, 3, 4, gold); put(s, 7, fy, gold); put(s, 8, fy, gold); }
    else if (a === 'sunglasses') { box(s, 4, fy, 3, 2, dark); box(s, 9, fy, 3, 2, dark); box(s, 7, fy, 2, 1, dark); put(s, 4, fy, [120, 160, 255]); }
    else if (a === 'mustache') { box(s, 5, fy + 3, 2, 1, [70, 40, 30]); box(s, 9, fy + 3, 2, 1, [70, 40, 30]); }
    else if (a === 'wizard') { box(s, 3, y0, 10, 1, [90, 50, 160]); box(s, 5, y0 - 1, 6, 1, [110, 60, 190]); box(s, 6, y0 - 2, 4, 1, [110, 60, 190]); box(s, 7, y0 - 3, 2, 1, [110, 60, 190]); put(s, 8, y0 - 4, [110, 60, 190]); put(s, 7, y0 - 1, [255, 230, 80]); }
    else if (a === 'crown') { box(s, 5, y0 - 1, 6, 2, [255, 200, 40]); P([[5, y0 - 2], [7, y0 - 2], [8, y0 - 2], [10, y0 - 2]], [255, 200, 40]); P([[7, y0], [8, y0]], [230, 40, 60]); }
    else if (a === 'bandana') { box(s, 3, y0 + 1, 10, 2, [240, 240, 240]); box(s, 4, y0 + 1, 2, 2, [40, 40, 60]); box(s, 8, y0 + 1, 2, 2, [40, 40, 60]); P([[13, y0 + 2], [13, y0 + 3]], [240, 240, 240]); }
    else if (a === 'eyepatch') { box(s, 9, fy - 1, 3, 3, [25, 22, 35]); P([[8, fy - 2], [9, fy - 2]], [25, 22, 35]); }
    else if (a === 'headphones') { for (let y = y0; y < fy; y++) { put(s, 3, y, [50, 50, 70]); put(s, 12, y, [50, 50, 70]); } box(s, 4, y0 - 1, 8, 1, [50, 50, 70]); box(s, 2, fy, 2, 3, [255, 90, 90]); box(s, 12, fy, 2, 3, [255, 90, 90]); }
    else if (a === 'ninja') { box(s, 3, fy - 2, 10, 2, [210, 50, 50]); put(s, 13, fy - 2, [210, 50, 50]); put(s, 14, fy - 1, [210, 50, 50]); box(s, 4, fy, 3, 1, white); box(s, 9, fy, 3, 1, white); box(s, 3, fy + 1, 10, 4, [60, 62, 80]); }
    else if (a === 'visor') { box(s, 4, fy - 1, 8, 4, [30, 40, 60]); box(s, 5, fy, 2, 2, [80, 255, 255]); box(s, 9, fy, 2, 2, [80, 255, 255]); }
    else if (a === 'halo') { const hc = [255, 230, 90]; box(s, 6, y0 - 3, 4, 1, hc); box(s, 4, y0 - 2, 2, 1, hc); box(s, 10, y0 - 2, 2, 1, hc); box(s, 6, y0 - 1, 4, 1, hc); }
    else if (a === 'chef') { box(s, 4, y0 - 2, 8, 2, [250, 250, 250]); box(s, 5, y0 - 3, 6, 1, [250, 250, 250]); box(s, 5, y0, 6, 1, [225, 225, 235]); put(s, 3, y0 - 1, [250, 250, 250]); put(s, 12, y0 - 1, [250, 250, 250]); }
    else if (a === 'tophat') { box(s, 5, y0 - 3, 6, 3, [35, 30, 55]); box(s, 4, y0, 8, 1, [35, 30, 55]); box(s, 5, y0 - 1, 6, 1, [200, 50, 60]); }
    else if (a === 'cap') { box(s, 4, y0, 8, 2, [230, 60, 60]); box(s, 5, y0 - 1, 6, 1, [230, 60, 60]); box(s, 9, y0 + 2, 5, 1, [160, 30, 40]); }
    else if (a === 'party') [[y0 - 4, 7, 8, [255, 230, 80]], [y0 - 3, 7, 8, [255, 100, 160]], [y0 - 2, 6, 9, [80, 200, 255]], [y0 - 1, 5, 10, [255, 100, 160]]].forEach(([y, x0, x1, c]) => box(s, x0, y, x1 - x0 + 1, 1, c));
    else if (a === 'bowtie') { box(s, 5, yb - 2, 2, 2, [230, 60, 80]); box(s, 9, yb - 2, 2, 2, [230, 60, 80]); box(s, 7, yb - 2, 2, 2, [150, 30, 50]); }
    else if (a === 'monocle') { frameBox(s, 9, fy - 1, 3, 4, gold); for (let y = fy + 3; y < yb - 1; y++) put(s, 11, y, gold); }
  }
  return finishChar(s);
}
// секретный разработчик. надпись рисуем уже на большом спрайте, в 16 пикселях она бы не влезла
function makeDev() {
  const s = surf(16, 16), skin = [240, 200, 160], hair = [110, 70, 40], shirt = [250, 215, 60], brown = [90, 50, 25];
  [[1, 5, 10], [2, 4, 11], [3, 4, 11], [4, 4, 4], [5, 4, 4], [4, 11, 11], [5, 11, 11]].forEach(([y, x0, x1]) => box(s, x0, y, x1 - x0 + 1, 1, hair));
  for (let y = 4; y < 8; y++) box(s, 5, y, 6, 1, skin);
  box(s, 6, 5, 1, 2, brown); box(s, 9, 5, 1, 2, brown); put(s, 5, 6, [255, 170, 160]); put(s, 10, 6, [255, 170, 160]); box(s, 7, 7, 2, 1, [170, 90, 80]);
  box(s, 2, 8, 12, 1, shirt); box(s, 0, 9, 16, 6, shirt); box(s, 0, 14, 16, 1, mix(shirt, [0, 0, 40], .25));
  const fin = finishChar(s);
  text(fin.g, 'DANGER', 19, 64, 90, { color: [0, 0, 0], shadow: false });
  return fin;
}
function makeBoy() {
  const s = surf(16, 16), skin = [240, 200, 160], suit = [28, 36, 90], white = [250, 250, 255];
  for (let y = 4; y < 10; y++) box(s, 5, y, 6, 1, skin);
  box(s, 5, 4, 6, 1, [255, 225, 190]); put(s, 4, 6, skin); put(s, 11, 6, skin);
  for (let y = 5; y < 10; y++) put(s, 10, y, mix(skin, [120, 60, 40], .18));
  box(s, 6, 6, 1, 2, [90, 170, 255]); box(s, 9, 6, 1, 2, [90, 170, 255]); put(s, 6, 6, [210, 240, 255]); put(s, 9, 6, [210, 240, 255]);
  box(s, 5, 8, 2, 1, [120, 55, 140]); put(s, 7, 8, [160, 90, 60]); box(s, 7, 9, 2, 1, [170, 90, 80]);
  box(s, 4, 10, 8, 5, suit); box(s, 2, 10, 2, 5, suit); box(s, 12, 10, 2, 5, suit);
  for (const y of [10, 12, 14]) { box(s, 2, y, 2, 1, white); box(s, 12, y, 2, 1, white); }
  for (let y = 10; y < 15; y++) put(s, 7, y, [170, 180, 210]);
  return finishChar(s);
}
// питомцы нарисованы буквами: каждая буква это цвет из pal, точка - пусто
const SPECIES = {
  bird: { pal: { y: [255, 214, 70], Y: [235, 165, 40], k: [30, 25, 45], o: [255, 140, 40] }, rows: ['...yyyy...', '..yyyyyy..', '.yyyyykyy.', '.yyyyyyyoo', '.yyYYyyyy.', '.yYYYYyyy.', '.yyYYYyyy.', '..yyyyyy..', '...o..o...', '..........'] },
  ghost: { pal: { w: [245, 245, 255], k: [30, 25, 45], r: [255, 160, 190], m: [120, 60, 90] }, rows: ['...wwww...', '..wwwwww..', '.wwwwwwww.', '.wwkwwkww.', '.wwkwwkww.', '.wrwwwwrw.', '.wwwmmwww.', '.wwwwwwww.', '.ww.ww.ww.', '.w..ww..w.'] },
  bee: { pal: { y: [255, 205, 40], k: [40, 30, 40], b: [170, 225, 255] }, rows: ['..bb..bb..', '.bbbbbbbb.', '..yyyyyy..', '.yykyykyy.', '.yyyyyyyy.', '.kkkkkkkk.', '.yyyyyyyy.', '.kkkkkkkk.', '..yyyyyy..', '....kk....'] },
  dragon: { pal: { g: [90, 200, 110], l: [210, 240, 150], k: [30, 25, 45], h: [255, 225, 120], p: [170, 110, 220] }, rows: ['..h....h..', '.gggggggg.', '.ggkggkgg.', '.gggggggg.', 'pgglllllgp', 'ppgglllgpp', 'pgglllllgp', '.gggggggg.', '.gg....gg.', '..........'] },
  star: { pal: { y: [255, 225, 80], k: [30, 25, 45], r: [255, 150, 150] }, rows: ['....yy....', '...yyyy...', 'yyyyyyyyyy', '.yykyykyy.', '..yyrryy..', '..yyyyyy..', '.yyyyyyyy.', '.yyy..yyy.', 'yyy....yyy', '..........'] },
  dog: { pal: { b: [200, 140, 80], d: [130, 85, 50], w: [250, 235, 215], k: [30, 25, 45], n: [40, 30, 50] }, rows: ['dd......dd', 'ddbbbbbbdd', 'ddbkbbkbdd', '.bbbbbbbb.', '.bbwwwwbb.', '.bwwnnwwb.', '.bbwwwwbb.', '..bbbbbb..', '..bb..bb..', '..........'] },
  cat: { pal: { o: [250, 160, 60], s: [200, 110, 30], w: [255, 240, 220], p: [255, 130, 160], k: [30, 25, 45] }, rows: ['oo......oo', 'oooooooooo', 'ookooookoo', 'ooooppoooo', '.oowwwwoo.', '.oooooooo.', '.osooooso.', '.oooooooo.', '.oo....oo.', '..........'] },
  slime: { pal: { g: [110, 215, 100], w: [230, 255, 230], k: [30, 25, 45], m: [50, 110, 60] }, rows: ['..........', '...gggg...', '..gwgggg..', '.ggwggggg.', '.ggkggkgg.', '.gggmmggg.', 'gggggggggg', 'gggggggggg', '.gggggggg.', '..........'] },
  frog: { pal: { g: [110, 210, 90], w: [250, 250, 250], k: [30, 25, 45], r: [230, 90, 110] }, rows: ['.ww....ww.', '.wk....kw.', 'gggggggggg', 'gggggggggg', 'gggrrrrggg', 'gggggggggg', '.ggwwwwgg.', '.gggggggg.', '.gg....gg.', '..........'] },
  penguin: { pal: { d: [50, 60, 120], w: [245, 245, 255], k: [30, 25, 45], o: [255, 160, 40] }, rows: ['..dddddd..', '.dddddddd.', '.dwkddkwd.', '.ddddoodd.', '.dwwwwwwd.', 'ddwwwwwwdd', 'ddwwwwwwdd', '.dwwwwwwd.', '..oo..oo..', '..........'] },
  owl: { pal: { b: [150, 100, 60], w: [255, 255, 255], k: [30, 25, 45], o: [255, 160, 40], l: [230, 200, 150] }, rows: ['b........b', 'bbbbbbbbbb', 'bwkwbbwkwb', 'bwwwbbwwwb', 'bbbboobbbb', 'bbllllllbb', 'bbllbbllbb', '.bllllllb.', '..bbbbbb..', '..oo..oo..'] },
  turtle: { pal: { d: [70, 150, 70], D: [120, 205, 110], g: [160, 215, 100], k: [30, 25, 45] }, rows: ['..........', '...dddd...', '..dDddDd..', '.dddDDddd.', '.dDddddDd.', '.dddddddgg', '.dddddddgk', '..gg..gg..', '..........', '..........'] },
  panda: { pal: { w: [250, 250, 250], k: [35, 30, 50] }, rows: ['kk......kk', 'kkwwwwwwkk', '.wwwwwwww.', '.wkkwwkkw.', '.wwwwwwww.', '.wwwkkwww.', '.wwwwwwww.', '..wwwwww..', '.kkw..wkk.', '..........'] },
};
const PETS = [
  { name: 'Птичка', sp: 'bird' }, { name: 'Призрачок', sp: 'ghost' }, { name: 'Пчёлка', sp: 'bee' }, { name: 'Щенок', sp: 'dog' },
  { name: 'Котёнок', sp: 'cat' }, { name: 'Слаймик', sp: 'slime' }, { name: 'Лягушонок', sp: 'frog' }, { name: 'Пингвинчик', sp: 'penguin' },
  { name: 'Совушка', sp: 'owl' }, { name: 'Панда', sp: 'panda' },
  { name: 'Дракончик', sp: 'dragon' },
  { name: 'Синий слайм', sp: 'slime', pal: { g: [80, 140, 255], w: [200, 225, 255], m: [30, 50, 150] } },
  { name: 'Кот-щёголь', sp: 'cat', hat: 'tophat' },
  { name: 'Пёс-именинник', sp: 'dog', hat: 'party' },
  { name: 'Звёздочка', sp: 'star' },
  { name: 'Огненная птичка', sp: 'bird', pal: { y: [255, 90, 60], Y: [200, 40, 40], o: [255, 200, 50] }, hat: 'crown' },
  { name: 'Призрак-король', sp: 'ghost', hat: 'crown' },
  { name: 'Лунный дракон', sp: 'dragon', pal: { g: [110, 120, 230], l: [210, 220, 255], h: [255, 240, 150], p: [200, 140, 255] } },
  { name: 'Золотой дракон', sp: 'dragon', pal: { g: [255, 205, 50], l: [255, 245, 170], h: [255, 120, 60], p: [255, 160, 50] }, hat: 'crown' },
  { name: 'Звёздный король', sp: 'star', pal: { y: [150, 200, 255], r: [255, 170, 220] }, hat: 'halo' },
  { name: 'Черепаха разработчика', sp: 'turtle' },
];
function makePet(sp) {
  const spc = SPECIES[sp.sp], pal = Object.assign({}, spc.pal, sp.pal || {}), s = surf(12, 12);
  spc.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (pal[ch]) put(s, x + 1, y + 2, pal[ch]); }));
  const gold = [255, 205, 50], dk = [35, 30, 55];
  if (sp.hat === 'crown') { box(s, 3, 2, 6, 1, gold); [3, 5, 6, 8].forEach(x => put(s, x, 1, gold)); put(s, 5, 2, [230, 40, 60]); put(s, 6, 2, [230, 40, 60]); }
  else if (sp.hat === 'tophat') { box(s, 4, 0, 4, 2, dk); box(s, 3, 2, 6, 1, dk); put(s, 4, 1, [220, 60, 60]); put(s, 5, 1, [220, 60, 60]); }
  else if (sp.hat === 'halo') [[4, 0], [5, 0], [6, 0], [7, 0], [3, 1], [8, 1]].forEach(([x, y]) => put(s, x, y, [255, 230, 90]));
  else if (sp.hat === 'party') [[5, 0, [255, 230, 80]], [6, 0, [255, 230, 80]], [5, 1, [255, 100, 160]], [6, 1, [255, 100, 160]], [4, 2, [80, 200, 255]], [5, 2, [255, 100, 160]], [6, 2, [80, 200, 255]], [7, 2, [255, 100, 160]]].forEach(([x, y, c]) => put(s, x, y, c));
  const out = outline(s), [bx, by, bw, bh] = bbox(out), crop = surf(bw, bh);
  crop.g.drawImage(out, bx, by, bw, bh, 0, 0, bw, bh);
  const big = scaleN(crop, 7), fin = surf(98, 98);
  fin.g.drawImage(big, Math.floor((98 - big.width) / 2), Math.floor((98 - big.height) / 2));
  return fin;
}
const RARITY = [['Обычный', [150, 156, 175]], ['Редкий', [70, 140, 255]], ['Эпический', [185, 95, 245]], ['Легендарный', [255, 200, 60]], ['Секретный', [255, 120, 200]]];
const CHAR_RAR = [...Array(20).fill(0), ...Array(10).fill(1), ...Array(6).fill(2), ...Array(4).fill(3), 4, 4];
const CHAR_PRICES = [0, ...Array(9).fill(100), ...Array(10).fill(150), ...Array(5).fill(250), ...Array(5).fill(400), ...Array(3).fill(700), ...Array(3).fill(1000), 1500, 1500, 2000, 2500, 5000, 5000];
const PET_RAR = [...Array(10).fill(0), ...Array(5).fill(1), ...Array(3).fill(2), 3, 3, 4];
const PET_PRICES = [0, ...Array(4).fill(80), ...Array(5).fill(120), 200, 200, 200, 320, 320, 560, 560, 800, 1200, 1600, 4000];
const rarityOf = (kind, i) => (kind === 'char' ? CHAR_RAR : PET_RAR)[i];
const priceOf = (kind, i) => (kind === 'char' ? CHAR_PRICES : PET_PRICES)[i];
// переливающаяся рамка для секретных, просто крутим цвет по кругу
function rainbow(t) {
  const h = ((t * 120) % 360) / 60, f = h - Math.floor(h), q = 1 - 0.7 * f, p = 0.3, v = 255, k = Math.floor(h) % 6;
  const rgb = [[1, f * 0.7 + 0.3, 0.3], [q, 1, 0.3], [0.3, 1, f * 0.7 + 0.3], [0.3, q, 1], [f * 0.7 + 0.3, 0.3, 1], [1, 0.3, q]][k];
  return rgb.map(x => Math.round(x * v));
}
function makeCoin() {
  const s = surf(28, 28), g = s.g;
  circ(g, 14, 14, 14, [150, 95, 15]); circ(g, 14, 14, 12, [255, 205, 50]); ring(g, 14, 14, 8.5, [255, 235, 130], 2);
  box(s, 12, 8, 4, 12, [200, 135, 20]); box(s, 8, 7, 3, 3, [255, 250, 200]);
  return s;
}
function makeHeart(full) {
  const rows = ['.rr...rr.', 'rwrr.rrrr', 'rrrrrrrrr', 'rrrrrrrrr', '.rrrrrrr.', '..rrrrr..', '...rrr...', '....r....'];
  const pal = full ? { r: [235, 60, 80], w: [255, 190, 200] } : { r: [90, 90, 110], w: [120, 120, 140] }, s = surf(9, 8);
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (pal[ch]) put(s, x, y, pal[ch]); }));
  return scaleN(outline(s), 3);
}
function makeTrophy() {
  const s = surf(10, 10), g = [255, 210, 60], d = [200, 140, 20];
  box(s, 2, 0, 6, 4, g); box(s, 3, 4, 4, 2, g); box(s, 4, 6, 2, 2, d); box(s, 2, 8, 6, 2, d); put(s, 1, 1, g); put(s, 8, 1, g); put(s, 3, 1, [255, 245, 180]);
  return scaleTo(scaleN(outline(s), 3), 36, 36);
}
function drawShape(g, kind, x, y, r, c) {
  for (const [rad, cc] of [[r + 3, [30, 24, 50]], [r, c]]) {
    if (kind === 'circle') circ(g, x, y, rad, cc);
    else if (kind === 'square') { fillRR(g, x - rad, y - rad, rad * 2, rad * 2, 6, cc); }
    else if (kind === 'triangle') poly(g, [[x, y - rad], [x + rad, y + rad * 0.8], [x - rad, y + rad * 0.8]], cc);
    else if (kind === 'diamond') poly(g, [[x, y - rad * 1.1], [x + rad, y], [x, y + rad * 1.1], [x - rad, y]], cc);
    else poly(g, Array.from({ length: 10 }, (_, i) => [x + Math.cos(-Math.PI / 2 + i * Math.PI / 5) * rad * (i % 2 ? 0.45 : 1), y + Math.sin(-Math.PI / 2 + i * Math.PI / 5) * rad * (i % 2 ? 0.45 : 1)]), cc);
  }
}
function drawPie(g, cx, cy, r, k, n, c = [255, 150, 50]) {
  circ(g, cx, cy + 4, r + 4, [20, 14, 40]); circ(g, cx, cy, r, [250, 240, 225]);
  const ang = i => -Math.PI / 2 + 2 * Math.PI * i / n;
  for (let i = 0; i < k; i++) { g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, ang(i), ang(i + 1)); g.closePath(); g.fillStyle = col(c); g.fill(); }
  for (let i = 0; i < n; i++) line(g, cx, cy, cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i)), [60, 40, 50], 2);
  ring(g, cx, cy, r, [60, 40, 50], 3);
}
const frame = s => strokeRR(s.g, 0, 0, s.width, s.height, 0, [20, 16, 40], 5);
function iconHero(g, x, y, r = 16, c = [110, 210, 90]) {
  circ(g, x, y + 3, r + 3, [20, 16, 40]); circ(g, x, y, r, c);
  for (const dx of [-Math.floor(r / 3), Math.floor(r / 3)]) { circ(g, x + dx, y - Math.floor(r / 5), Math.floor(r / 4) + 1, [255, 255, 255]); circ(g, x + dx, y - Math.floor(r / 5), Math.floor(r / 7) + 1, [20, 16, 40]); }
}
function numBall(g, x, y, v, r = 20, ci = 0) {
  circ(g, x, y + 3, r + 2, [20, 16, 40]); circ(g, x, y, r, PAL[ci % 6]); circ(g, x - r / 3, y - r / 2, 3, [255, 255, 255]); text(g, v, r + 4, x, y + 1);
}
const ICONS = [
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [40, 50, 120], [100, 120, 210], 6);
    [[60, 62, 3], [140, 42, 1], [232, 72, 5], [100, 108, 2], [196, 118, 4], [280, 38, 6]].forEach(([x, y, v]) => { circ(g, x, y + 4, 30, [20, 16, 40]); circ(g, x, y, 28, PAL[v - 1]); circ(g, x - 9, y - 10, 6, mix(PAL[v - 1], [255, 255, 255], .5)); if (v === 1) ring(g, x, y, 34, [255, 255, 255], 3); text(g, v, 34, x, y + 2); });
    frame(s); return s; },
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [20, 70, 60], [35, 115, 85], 6);
    for (let x = 0; x < 320; x += 24) line(g, x, 0, x, 180, [25, 90, 70], 1); for (let y = 0; y < 180; y += 24) line(g, 0, y, 320, y, [25, 90, 70], 1);
    const path = [[2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2]];
    path.forEach(([cx, cy], i) => fillRR(g, cx * 24 + 2, cy * 24 + 6, 22, 22, 6, mix([40, 150, 90], [140, 255, 150], i / path.length)));
    const hx = path[8][0] * 24 + 14, hy = path[8][1] * 24 + 18; box(s, hx + 2, hy - 8, 5, 5, [255, 255, 255]); box(s, hx + 2, hy + 3, 5, 5, [255, 255, 255]);
    circ(g, 11 * 24 + 12, 2 * 24 + 22, 17, [20, 16, 40]); circ(g, 11 * 24 + 12, 2 * 24 + 18, 16, PAL[0]); text(g, 4, 26, 11 * 24 + 12, 2 * 24 + 18);
    circ(g, 6 * 24 + 12, 5 * 24 + 22, 17, [20, 16, 40]); circ(g, 6 * 24 + 12, 5 * 24 + 18, 16, PAL[4]); text(g, 7, 26, 6 * 24 + 12, 5 * 24 + 18);
    frame(s); return s; },
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [110, 180, 255], [225, 240, 255], 6); box(s, 0, 158, 320, 22, [70, 160, 80]);
    const cols = [[230, 100, 90], [240, 170, 70], [240, 215, 90], [110, 200, 120], [90, 170, 235], [170, 120, 225]];
    for (let i = 0; i < 6; i++) { const x = 60 + (i % 2) * 3, y = 134 - i * 24; box(s, x, y, 96, 24, cols[i]); box(s, x, y, 96, 5, mix(cols[i], [255, 255, 255], .4)); strokeRR(g, x, y, 96, 24, 0, [30, 25, 50], 2); for (let k = 0; k < 3; k++) box(s, x + 14 + k * 28, y + 8, 12, 10, (i + k) % 2 ? [255, 235, 140] : [50, 50, 90]); }
    line(g, 108, 14, 108, 0, [60, 50, 70], 3); poly(g, [[110, 1], [132, 7], [110, 13]], [230, 60, 60]);
    fillRR(g, 198, 36, 108, 62, 14, [30, 25, 50]); fillRR(g, 200, 38, 104, 58, 12, [255, 255, 255]); text(g, '7×8', 38, 252, 67, { color: [40, 40, 90], shadow: false });
    frame(s); return s; },
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [70, 40, 120], [160, 85, 175], 6);
    ['3', '6', '12', '?'].forEach((v, i) => { const x = 14 + i * 78; fillRR(g, x, 67, 58, 62, 10, [25, 18, 50]); fillRR(g, x, 62, 58, 62, 10, v === '?' ? [255, 215, 90] : [240, 235, 255]); text(g, v, 34, x + 29, 93, { color: [50, 30, 90], shadow: false });
      if (i < 3) { poly(g, [[x + 62, 88], [x + 72, 93], [x + 62, 98]], [255, 255, 255]); text(g, '×2', 18, x + 67, 48); } });
    frame(s); return s; },
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [15, 80, 90], [30, 140, 140], 6); text(g, '6 × 7 =', 60, 110, 42);
    fillRR(g, 30, 76, 130, 52, 12, [20, 16, 40]); fillRR(g, 32, 78, 126, 48, 10, [240, 250, 255]); text(g, '42|', 40, 95, 102, { color: [30, 40, 90], shadow: false });
    circ(g, 252, 80, 38, [20, 16, 40]); circ(g, 252, 80, 34, [255, 240, 200]); line(g, 252, 80, 252, 54, [200, 50, 50], 4); line(g, 252, 80, 270, 90, [40, 30, 60], 4);
    frame(s); return s; },
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [60, 40, 120], [110, 80, 190], 6);
    const faces = { 1: ['star', PAL[2]], 6: ['circle', PAL[0]], 4: ['star', PAL[2]] };
    for (let i = 0; i < 8; i++) { const x = 25 + (i % 4) * 70, y = 12 + Math.floor(i / 4) * 58; fillRR(g, x, y + 4, 60, 50, 8, [20, 16, 40]);
      if (faces[i]) { fillRR(g, x, y, 60, 50, 8, [250, 246, 255]); drawShape(g, faces[i][0], x + 30, y + 25, 15, faces[i][1]); }
      else { fillRR(g, x, y, 60, 50, 8, [70, 100, 215]); strokeRR(g, x, y, 60, 50, 8, [30, 45, 130], 3); text(g, '?', 30, x + 30, y + 25, { color: [190, 210, 255] }); } }
    frame(s); return s; },
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [200, 90, 60], [250, 170, 90], 6); drawPie(g, 95, 64, 50, 3, 8); text(g, '3/8', 76, 230, 62); frame(s); return s; },
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [50, 60, 140], [90, 90, 200], 6); text(g, '37', 80, 70, 62); text(g, '>', 100, 160, 60, { color: [255, 215, 90] }); text(g, '25', 80, 252, 62); frame(s); return s; },
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [90, 150, 230], [200, 230, 255], 6);
    [[30, 36, '48'], [120, 24, '56'], [220, 40, '54']].forEach(([x, y, v], i) => { fillRR(g, x, y + 4, 80, 26, 8, [20, 16, 40]); fillRR(g, x, y, 80, 26, 8, PAL[i + 1]); text(g, v, 24, x + 40, y + 13); });
    fillRR(g, 90, 104, 140, 16, 6, [70, 160, 80]); iconHero(g, 160, 88, 16); poly(g, [[160, 52], [150, 66], [170, 66]], [255, 255, 255]); frame(s); return s; },
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [60, 40, 110], [130, 75, 175], 6);
    [[60, 30, '6', 0], [150, 56, '9', 3], [250, 28, '4', 5], [225, 82, '12', 1]].forEach(([x, y, v, c]) => numBall(g, x, y, v, 20, c)); text(g, '×3', 40, 40, 80, { color: [255, 215, 90] }); iconHero(g, 140, 106, 17); frame(s); return s; },
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [30, 100, 70], [70, 160, 105], 6);
    const pts = [[50, 90], [130, 48], [210, 88], [280, 46]]; for (let i = 0; i < 3; i++) line(g, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], [255, 255, 255], 3);
    pts.forEach(([x, y], i) => numBall(g, x, y, String(i + 1), 20, i)); iconHero(g, 90, 100, 14); frame(s); return s; },
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [20, 20, 70], [70, 45, 130], 6);
    [[70, 36, '54', 0], [160, 28, '56', 3], [250, 42, '48', 4]].forEach(([x, y, v, c]) => numBall(g, x, y, v, 22, c)); for (const y of [66, 88]) fillRR(g, 158, y, 5, 14, 0, [255, 235, 100]); iconHero(g, 160, 108, 15); frame(s); return s; },
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [110, 180, 255], [225, 240, 255], 6);
    box(s, 60, 108, 260, 20, [60, 130, 230]); box(s, 0, 92, 70, 40, [130, 100, 70]); box(s, 0, 88, 70, 8, [80, 180, 90]);
    ['56', '54', '48'].forEach((v, i) => { const x = 110 + i * 70; fillRR(g, x, 97, 56, 22, 8, [30, 25, 50]); fillRR(g, x, 94, 56, 22, 8, [150, 155, 170]); text(g, v, 20, x + 28, 105); });
    text(g, '7×8=?', 38, 220, 40, { color: [40, 40, 90], shadow: false }); iconHero(g, 40, 70, 14);
    for (let i = 0; i < 5; i++) circ(g, 60 + i * 14, 66 - Math.sin(i / 4 * Math.PI) * 20, 2, [255, 255, 255]);
    frame(s); return s; },
  () => { const s = surf(320, 180), g = s.g; gradient(g, 320, 180, [200, 130, 40], [245, 205, 100], 6);
    [[50, 60, '62'], [120, 88, '17'], [200, 52, '75'], [270, 86, '91']].forEach(([x, y, v]) => { circ(g, x, y + 3, 24, [120, 70, 10]); circ(g, x, y, 22, [255, 205, 50]); ring(g, x, y, 16, [255, 240, 150], 2); text(g, v, 22, x, y + 1, { color: [90, 50, 0], shadow: false }); });
    text(g, '> 50', 44, 160, 22, { color: [60, 30, 90], shadow: false }); iconHero(g, 160, 100, 12); frame(s); return s; },
];
// тут лежат подгруженые картинки пользователя
const IMG = {};
function custom(key, w, h, fb) { return IMG[key] ? scaleTo(IMG[key], w, h) : fb; }
function silhouette(img, q = true) {
  const s = surf(img.width, img.height);
  s.g.drawImage(img, 0, 0); s.g.globalCompositeOperation = 'source-in'; s.g.fillStyle = 'rgb(14,12,26)'; s.g.fillRect(0, 0, s.width, s.height); s.g.globalCompositeOperation = 'source-over';
  if (q) text(s.g, '?', Math.floor(img.width / 2), img.width / 2, img.height / 2 + 2, { color: [70, 64, 110], shadow: false });
  return s;
}
class Assets {
  constructor() {
    this.coin = makeCoin(); this.coinSmall = scaleTo(this.coin, 20, 20);
    this.heart = makeHeart(true); this.heartOff = makeHeart(false); this.trophy = makeTrophy();
    this.chars = CHARS.map((sp, i) => custom('char_' + i, 128, 128, makeChar(sp)));
    this.pets = PETS.map((sp, i) => custom('pet_' + i, 96, 96, makePet(sp)));
    this.icons = ICONS.map((fn, i) => custom('icon_' + i, 320, 180, fn()));
    this.iconsBig = this.icons.map(ic => scaleTo(ic, 400, 225));
    this.charThumb = this.chars.map(c => scaleTo(c, 76, 76)); this.petThumb = this.pets.map(p => scaleTo(p, 68, 68));
    this.charSil = this.charThumb.map(c => silhouette(c)); this.petSil = this.petThumb.map(p => silhouette(p));
    this.charMid = this.chars.map(c => scaleTo(c, 104, 104)); this.petMid = this.pets.map(p => scaleTo(p, 64, 64));
  }
}
// ---------- звук (WebAudio, всё синтезируется кодом) ----------
// звук делаем сами, без файлов. частоту взял поменьше (22050) чтоб на телефоне не тормозило
const SR = 22050;
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
function osc(kind, f, n) {
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR, ph = 2 * Math.PI * f * t;
    o[i] = kind === 'sine' ? Math.sin(ph) : kind === 'square' ? (Math.sin(ph) >= 0 ? 0.5 : -0.5) : kind === 'tri' ? 2 / Math.PI * Math.asin(Math.sin(ph)) : 0.6 * (2 * ((f * t) % 1) - 1);
  }
  return o;
}
function tone(kind, f, dur, vol = 1, decay = 5) {
  const n = Math.max(16, Math.floor(SR * dur)), o = osc(kind, f, n);
  for (let i = 0; i < n; i++) o[i] *= Math.min(1, i / (0.004 * SR)) * Math.exp(-decay * i / SR) * Math.min(1, (n - i) / (0.01 * SR)) * vol;
  return o;
}
function kick() { const n = Math.floor(SR * 0.18), o = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += 2 * Math.PI * (120 * Math.exp(-t * 18) + 40) / SR; o[i] = Math.sin(ph) * Math.exp(-t * 14) * 0.9; } return o; }
const hatRg = mkrng('hat');
function hat() { const n = Math.floor(SR * 0.05), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = (hatRg() * 2 - 1) * Math.exp(-i / SR * 90) * 0.22; return o; }
function mixIn(buf, pos, seg) { const end = Math.min(buf.length, pos + seg.length); for (let i = pos; i < end; i++) buf[i] += seg[i - pos]; }
const cat = (...as) => { const o = new Float32Array(as.reduce((s, a) => s + a.length, 0)); let p = 0; as.forEach(a => { o.set(a, p); p += a.length; }); return o; };
const seq = (kind, notes, d, v = 0.6, dc = 6) => cat(...notes.map(n => tone(kind, midi(n), d, v, dc)));
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
function buildTrack(root, scale, prog, bpm, lead, bass, seed, drums, decay) {
  const rg = mkrng('track' + seed), steps = 8, step = 60 / bpm / 2, clen = steps * step;
  const buf = new Float32Array(Math.floor(SR * clen * prog.length)), pool = [];
  for (const o of [1, 2]) for (let i = 0; i < 7; i++) pool.push(scale[i] + 12 * o);
  let idx = 7;
  prog.forEach((deg, ci) => {
    const chord = [0, 2, 4].map(k => scale[(deg + k) % 7] + 12 * Math.floor((deg + k) / 7)), tones = new Set(chord.map(c => c % 12));
    for (let s = 0; s < steps; s++) {
      const pos = Math.floor(SR * (ci * clen + s * step));
      if (s % 4 === 0) mixIn(buf, pos, tone(bass, midi(root + chord[0]), step * 3.5, 0.6, 2.5));
      if (drums) { if (s % 4 === 0) mixIn(buf, pos, kick()); if (s % 2 === 1) mixIn(buf, pos, hat()); }
      if (rg() < 0.85) {
        idx = clamp(idx + [-2, -1, -1, 0, 1, 1, 2][Math.floor(rg() * 7)], 0, 13);
        if (s === 0) { let best = idx, bd = 1e9; pool.forEach((p, i) => { if (tones.has(p % 12) && Math.abs(i - idx) < bd) { bd = Math.abs(i - idx); best = i; } }); idx = best; }
        mixIn(buf, pos, tone(lead, midi(root + pool[idx]), step * 1.6, 0.5, decay));
      }
    }
  });
  let mx = 0; for (let i = 0; i < buf.length; i++) mx = Math.max(mx, Math.abs(buf[i]));
  for (let i = 0; i < buf.length; i++) buf[i] /= mx * 1.1;
  return buf;
}
const TRACKS = {
  menu: [48, MAJOR, [0, 5, 3, 4], 96, 'tri', 'sine', 1, false, 3.0], select: [50, MINOR, [0, 5, 2, 6], 118, 'square', 'tri', 2, true, 6.0],
  char: [53, MAJOR, [0, 3, 4, 0], 84, 'sine', 'sine', 3, false, 2.0], game: [45, MINOR, [0, 5, 2, 6], 138, 'square', 'tri', 4, true, 7.0],
};
class AudioMgr {
  constructor() { this.ctx = null; this.vol = 1; this.bufs = {}; this.fx = {}; this.cur = null; this.want = null; }
  // на айфоне и андроиде звук можно включить только после касания, поэтому контекс создаем здесь
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { return; }
    this.master = this.ctx.createGain(); this.master.gain.value = this.vol; this.master.connect(this.ctx.destination);
    this.mbus = this.ctx.createGain(); this.mbus.gain.value = 0.25; this.mbus.connect(this.master);
    this.sbus = this.ctx.createGain(); this.sbus.gain.value = 0.5; this.sbus.connect(this.master);
    const F = {
      click: tone('square', 900, 0.05, 0.35, 40), ok: seq('tri', [76, 83], 0.09, 0.8, 8), error: cat(tone('saw', 150, 0.14, 0.5, 5), tone('saw', 105, 0.2, 0.5, 5)),
      buy: seq('square', [72, 76, 79, 84, 88], 0.08, 0.35, 5), over: seq('tri', [67, 64, 60, 55], 0.2, 0.8, 3), win: seq('square', [72, 76, 79, 84, 79, 84], 0.1, 0.35, 4),
      jump: seq('square', [60, 67, 72], 0.05, 0.3, 8), shoot: cat(tone('saw', 900, 0.04, 0.35, 30), tone('saw', 500, 0.06, 0.35, 30)), coin: seq('tri', [84, 91], 0.05, 0.7, 6),
    };
    for (const k in F) this.fx[k] = this.mk(F[k]);
    if (this.want) { const w = this.want; this.cur = null; this.music(w); }
  }
  mk(arr) { const b = this.ctx.createBuffer(1, arr.length, SR); b.getChannelData(0).set(arr); return b; }
  music(name) {
    this.want = name;
    if (!this.ctx || name === this.cur) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (!this.bufs[name]) this.bufs[name] = this.mk(buildTrack(...TRACKS[name]));
    const now = this.ctx.currentTime;
    if (this.cur) { const o = this.node; o.g.gain.cancelScheduledValues(now); o.g.gain.setValueAtTime(o.g.gain.value, now); o.g.gain.linearRampToValueAtTime(0, now + 0.4); try { o.s.stop(now + 0.45); } catch (e) {} }
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = this.bufs[name]; s.loop = true; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(1, now + 0.5); s.connect(g); g.connect(this.mbus); s.start();
    this.node = { s, g }; this.cur = name;
  }
  play(name) {
    if (!this.ctx || !this.fx[name]) return;
    const s = this.ctx.createBufferSource(); s.buffer = this.fx[name]; s.connect(this.sbus); s.start();
  }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
}
const AUD = new AudioMgr();
// ---------- сохранение (localStorage) ----------
// сохраняемся в localStorage, если там мусор - просто игнорим и начинаем с нуля
const SAVE_KEY = 'chislomir_save_v1';
class Save {
  constructor() {
    this.d = { coins: 0, records: {}, owned_chars: [0], owned_pets: [0], char: 0, pet: 0, volume: 1 };
    GAMES.forEach(g => this.d.records[g[0]] = 0);
    try {
      const j = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
      for (const k in this.d) if (k in j && typeof j[k] === typeof this.d[k] && Array.isArray(j[k]) === Array.isArray(this.d[k])) this.d[k] = k === 'records' ? Object.assign(this.d[k], j[k]) : j[k];
    } catch (e) {}
    this.d.owned_chars = this.d.owned_chars.filter(i => i >= 0 && i < CHARS.length); this.d.owned_pets = this.d.owned_pets.filter(i => i >= 0 && i < PETS.length);
    if (!this.d.owned_chars.includes(0)) this.d.owned_chars.push(0); if (!this.d.owned_pets.includes(0)) this.d.owned_pets.push(0);
    if (!this.d.owned_chars.includes(this.d.char)) this.d.char = 0; if (!this.d.owned_pets.includes(this.d.pet)) this.d.pet = 0;
    this.save();
  }
  save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.d)); } catch (e) {} }
  reset() { Object.assign(this.d, { coins: 0, owned_chars: [0], owned_pets: [0], char: 0, pet: 0 }); GAMES.forEach(g => this.d.records[g[0]] = 0); this.save(); }
  get coins() { return this.d.coins; }
  addCoins(n) { this.d.coins += n; this.save(); }
  record(k) { return this.d.records[k] || 0; }
  setRecord(k, sc) { if (sc > this.record(k)) { this.d.records[k] = sc; this.save(); return true; } return false; }
  owns(kind, i) { return this.d[kind === 'char' ? 'owned_chars' : 'owned_pets'].includes(i); }
  select(kind, i) { this.d[kind] = i; this.save(); }
  buy(kind, i, price) {
    if (this.coins < price || this.owns(kind, i)) return false;
    this.d.coins -= price; this.d[kind === 'char' ? 'owned_chars' : 'owned_pets'].push(i); this.d[kind] = i; this.save(); return true;
  }
}
// ---------- ввод ----------
const keys = new Set();
const mouse = { x: -1, y: -1 };
const held = (...ks) => ks.some(k => keys.has(k));
const inR = (x, y, r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const R = (x, y, w, h) => ({ x, y, w, h });
// ---------- интерфейс ----------
const BTN = { green: [[70, 190, 90], [120, 230, 130], [30, 110, 50]], blue: [[70, 130, 230], [115, 175, 255], [30, 65, 150]], red: [[220, 70, 70], [255, 115, 105], [130, 30, 40]],
  gold: [[240, 180, 50], [255, 215, 100], [150, 100, 20]], gray: [[110, 120, 150], [150, 160, 190], [60, 66, 95]], purple: [[150, 90, 220], [190, 130, 255], [85, 45, 140]] };
class Button {
  constructor(rect, label, cb, style = 'blue', size = 36, bob = false) {
    this.r = R(...rect); this.label = label; this.cb = cb; this.style = style; this.size = size; this.bob = bob;
    this.hover = 0; this.press = 0; this.down = false; this.enabled = true; this.tint = null; this.phase = Math.random() * 6;
  }
  over() { return inR(mouse.x, mouse.y, this.r); }
  onDown(x, y) { if (this.enabled && inR(x, y, this.r)) { this.down = true; return true; } return false; }
  onUp(x, y) { const was = this.down; this.down = false; if (was && inR(x, y, this.r)) { AUD.play('click'); this.cb(); return true; } return false; }
  update(dt) {
    this.hover += ((this.enabled && this.over() ? 1 : 0) - this.hover) * Math.min(1, dt * 14);
    this.press += ((this.down && this.over() ? 1 : 0) - this.press) * Math.min(1, dt * 20);
  }
  draw(g, t = 0) {
    const [base, light, dark] = this.tint || BTN[this.style], k = 1 + 0.07 * this.hover - 0.08 * this.press;
    const w = this.r.w * k, h = this.r.h * k, x = this.r.x + this.r.w / 2 - w / 2; let y = this.r.y + this.r.h / 2 - h / 2;
    if (this.bob) y += Math.sin(t * 2.2 + this.phase) * 4;
    fillRR(g, x, y + 8, w, h, 14, [15, 12, 35]); y += this.press * 4;
    const c = this.enabled ? mix(base, light, this.hover) : [90, 90, 105];
    fillRR(g, x, y + 5, w, h, 14, dark); fillRR(g, x, y, w, h, 14, c); fillRR(g, x + 12, y + 6, w - 24, 5, 3, mix(c, [255, 255, 255], 0.35)); strokeRR(g, x, y, w, h, 14, dark, 3);
    text(g, this.label, this.size, x + w / 2, y + h / 2, { maxw: w - 16 });
  }
}
class Particles {
  constructor() { this.p = []; }
  burst(x, y, c, n = 14, speed = 240, grav = 520, life = 0.7, size = 7) {
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(0.3, 1) * speed; this.p.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: life * rnd(0.6, 1), max: life, c, size: size * rnd(0.6, 1.2), grav }); }
  }
  update(dt) { for (const q of this.p) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.grav * dt; q.life -= dt; } this.p = this.p.filter(q => q.life > 0); }
  draw(g) { for (const q of this.p) { const s = Math.max(1, Math.floor(q.size * q.life / q.max)); g.fillStyle = col(q.c); g.fillRect(Math.floor(q.x - s / 2), Math.floor(q.y - s / 2), s, s); } }
}
class CoinCounter {
  constructor(app) { this.app = app; this.shown = app.save.coins; this.last = app.save.coins; this.pop = 0; }
  update(dt) {
    const tgt = this.app.save.coins; this.shown += (tgt - this.shown) * Math.min(1, dt * 6);
    if (Math.abs(tgt - this.shown) < 0.5) this.shown = tgt;
    if (Math.floor(this.shown) !== this.last) { this.last = Math.floor(this.shown); this.pop = 1; }
    this.pop = Math.max(0, this.pop - dt * 4);
  }
  draw(g, t) {
    const x = W - 250, y = 14;
    panel(g, x, y, 234, 58, 170, [12, 10, 40], 29, [255, 215, 90, 150]);
    const w = Math.max(6, Math.floor(34 * Math.abs(Math.cos(t * 3))));
    g.drawImage(this.app.assets.coin, x + 34 - w / 2, y + 12, w, 34);
    text(g, Math.floor(this.shown), Math.floor(38 + 8 * this.pop), x + 214, y + 29, { color: [255, 230, 120], anchor: 'midright' });
  }
}
class Avatar {
  constructor(app, region) {
    this.app = app; this.rg = region; this.x = region[0] + region[2] / 2; this.y = region[1] + region[3] / 2; this.tx = this.x; this.ty = this.y;
    this.px = this.x + 70; this.py = this.y - 70; this.timer = 0; this.jy = 0; this.vj = 0; this.shake = 0; this.t = 0; this.face = 1;
  }
  cheer() { if (this.jy > -10) this.vj = -430; }
  hurt() { this.shake = 0.5; }
  update(dt) {
    this.t += dt; this.timer -= dt;
    if (this.timer <= 0) { this.timer = rnd(1.8, 3.5); this.tx = ri(this.rg[0], this.rg[0] + this.rg[2]); this.ty = ri(this.rg[1], this.rg[1] + this.rg[3]); }
    const dx = this.tx - this.x, dy = this.ty - this.y;
    if (Math.abs(dx) > 8) this.face = dx > 0 ? 1 : -1;
    this.x += dx * Math.min(1, dt * 1.4); this.y += dy * Math.min(1, dt * 1.4);
    this.vj += 1500 * dt; this.jy = Math.max(-90, this.jy + this.vj * dt);
    if (this.jy > 0) { this.jy = 0; this.vj = 0; }
    this.shake = Math.max(0, this.shake - dt);
    const gx = this.x - this.face * 75, gy = this.y - 85 + Math.sin(this.t * 3) * 10;
    this.px += (gx - this.px) * Math.min(1, dt * 2.2); this.py += (gy - this.py) * Math.min(1, dt * 2.2);
  }
  draw(g) {
    const sv = this.app.save.d, a = this.app.assets;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(this.x, this.y - 1, 40, 10, 0, 0, 6.283); g.fill();
    const img = a.charMid[sv.char], ox = Math.sin(this.t * 60) * 6 * this.shake;
    g.save(); g.translate(this.x + ox, this.y + this.jy - Math.abs(Math.sin(this.t * 3)) * 3); if (this.face < 0) g.scale(-1, 1); g.drawImage(img, -52, -104); g.restore();
    const pi = a.petMid[sv.pet];
    g.save(); g.translate(this.px, this.py + Math.sin(this.t * 4) * 6); if (this.face < 0) g.scale(-1, 1); g.drawImage(pi, -32, -32); g.restore();
  }
}
const THEMES = {
  menu: { top: [18, 14, 58], bot: [160, 75, 150], hills: [[96, 56, 130], [66, 40, 105], [40, 28, 80]], stars: true, glow: [255, 190, 120], cloud: 50 },
  select: { top: [24, 52, 120], bot: [255, 150, 110], hills: [[130, 75, 135], [86, 54, 115], [52, 38, 92]], stars: true, glow: [255, 225, 140], cloud: 70 },
  char: { top: [40, 120, 150], bot: [200, 245, 215], hills: [[90, 180, 145], [55, 140, 125], [35, 105, 105]], stars: false, glow: [255, 255, 210], cloud: 150 },
  game: { top: [22, 24, 70], bot: [80, 64, 160], hills: [[64, 54, 125], [44, 38, 100], [28, 24, 76]], stars: true, glow: [160, 200, 255], cloud: 45 },
};
class Background {
  constructor(key) {
    const th = this.th = THEMES[key], rg = mkrng(key);
    this.img = IMG['bg_' + key] ? scaleTo(IMG['bg_' + key], W, H) : null; this.px = this.py = 0;
    this.sky = surf(W, H); gradient(this.sky.g, W, H, th.top, th.bot, 16);
    this.layers = th.hills.map((c, li) => {
      const ls = surf(W, H), k1 = li + 2, k2 = li * 2 + 5, p1 = rg() * 6, p2 = rg() * 6, base = H * (0.6 + 0.1 * li), a1 = 40 + li * 8, a2 = 14 + li * 4;
      for (let x = 0; x < W; x += 8) {
        let y = base + a1 * Math.sin(2 * Math.PI * k1 * x / W + p1) + a2 * Math.sin(2 * Math.PI * k2 * x / W + p2); y = Math.floor(y / 8) * 8;
        box(ls, x, y, 8, H - y, c); box(ls, x, y, 8, 6, mix(c, [255, 255, 255], 0.18));
      }
      return ls;
    });
    this.stars = th.stars ? Array.from({ length: 90 }, () => [Math.floor(rg() * W), Math.floor(rg() * H * 0.6), [2, 2, 3, 4][Math.floor(rg() * 4)], rg() * 6]) : [];
    this.glow = surf(360, 360);
    for (let r = 180; r > 40; r -= 10) circ(this.glow.g, 180, 180, r, [...th.glow, 7 / 255]);
    circ(this.glow.g, 180, 180, 44, th.glow); circ(this.glow.g, 170, 170, 26, mix(th.glow, [255, 255, 255], 0.6));
    this.clouds = Array.from({ length: 6 }, () => {
      const cs = surf(140, 44), c = [255, 255, 255, th.cloud / 255]; [[10, 24, 120, 18], [30, 10, 50, 20], [66, 2, 44, 26]].forEach(([x, y, w, h]) => box(cs, x, y, w, h, c));
      return { x: rg() * W, y: 30 + rg() * 270, s: cs, v: 8 + rg() * 14 };
    });
  }
  update(dt) {
    const mx = mouse.x < 0 ? W / 2 : mouse.x, my = mouse.y < 0 ? H / 2 : mouse.y;
    this.px += ((mx - W / 2) / (W / 2) - this.px) * Math.min(1, dt * 3); this.py += ((my - H / 2) / (H / 2) - this.py) * Math.min(1, dt * 3);
    for (const c of this.clouds) c.x = (c.x + c.v * dt) % (W + 200);
  }
  draw(g, t) {
    if (this.img) { g.drawImage(this.img, 0, 0); return; }
    g.drawImage(this.sky, 0, 0); g.drawImage(this.glow, W * 0.78 - 180 + this.px * 10, H * 0.24 - 180 + this.py * 6);
    for (const [x, y, sz, ph] of this.stars) { g.fillStyle = col(mix(this.th.top, [255, 255, 240], 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2 + ph)))); g.fillRect(Math.floor(x + this.px * 5 * sz), Math.floor(y + this.py * 3), sz, sz); }
    for (const c of this.clouds) g.drawImage(c.s, c.x - 170 + this.px * 14, c.y);
    this.layers.forEach((l, i) => { const off = Math.floor(t * (3 + 4 * i) + this.px * (18 + 14 * i)); const o = ((off % W) + W) % W; g.drawImage(l, o - W, 0); g.drawImage(l, o, 0); });
  }
}
// прокручиваемая сетка: колесо, стрелки, свайп пальцем (с инерцией) и ползунок справа
class ScrollList {
  constructor(rect, n, cols, cw, ch, gx, gy, pad = 10, barX = null, sections = null) {
    this.rect = R(...rect); this.n = n; this.cols = cols; this.cw = cw; this.ch = ch; this.gx = gx; this.gy = gy;
    const starts = sections || [[0, null]]; this.pos = []; this.col = []; this.heads = []; let y = pad;
    starts.forEach(([st, title], k) => {
      const end = k + 1 < starts.length ? starts[k + 1][0] : n;
      if (title) { this.heads.push([y, title]); y += 54; }
      for (let q = 0; q < end - st; q++) { this.pos.push(y + Math.floor(q / cols) * (ch + gy)); this.col.push(q % cols); }
      const rows = Math.ceil((end - st) / cols); y += rows * ch + (rows - 1) * gy + 18;
    });
    this.max = Math.max(0, y - 18 + pad - this.rect.h);
    this.scroll = this.target = 0; this.hov = Array(n).fill(0); this.drag = false; this.down = null; this.pressed = false; this.moved = false; this.sy = 0; this.s0 = 0; this.vel = 0; this.lt = 0;
    this.track = R(barX === null ? this.rect.x + this.rect.w + 6 : barX, this.rect.y + 4, 12, this.rect.h - 8);
    this.x0 = this.rect.x + (this.rect.w - (cols * cw + (cols - 1) * gx)) / 2;
  }
  cell(i) { return R(this.x0 + this.col[i] * (this.cw + this.gx), this.rect.y + this.pos[i] - Math.floor(this.scroll), this.cw, this.ch); }
  hit(x, y) { if (!inR(x, y, this.rect)) return null; for (let i = 0; i < this.n; i++) if (inR(x, y, this.cell(i))) return i; return null; }
  thumb() { const h = Math.max(46, Math.floor(this.track.h * this.rect.h / (this.max + this.rect.h))); return R(this.track.x, this.track.y + Math.floor((this.track.h - h) * this.scroll / Math.max(1, this.max)), this.track.w, h); }
  by(d) { this.target = clamp(this.target + d, 0, this.max); }
  dragTo(y) { const th = this.thumb().h; this.target = this.scroll = clamp((y - this.track.y - th / 2) / (this.track.h - th), 0, 1) * this.max; }
  key(k) { const d = { up: -1, w: -1, down: 1, s: 1, pageup: -3, pagedown: 3 }[k]; if (d) this.by(d * 130); }
  wheel(dy, x, y) { if (inR(x, y, { x: this.rect.x - 20, y: this.rect.y, w: this.rect.w + 40, h: this.rect.h })) this.by(dy * 1.1); }
  onDown(x, y) {
    if (this.max && inR(x, y, { x: this.track.x - 14, y: this.track.y, w: this.track.w + 28, h: this.track.h })) { this.drag = true; this.dragTo(y); return; }
    if (inR(x, y, this.rect)) { this.down = this.hit(x, y); this.pressed = true; this.moved = false; this.sy = y; this.s0 = this.scroll; this.vel = 0; this.lt = performance.now(); }
  }
  onMove(x, y) {
    if (this.drag) this.dragTo(y);
    else if (this.pressed) { const dy = y - this.sy; if (Math.abs(dy) > 10) this.moved = true; if (this.moved) { const old = this.scroll, now = performance.now(), dts = Math.max(1, now - this.lt) / 1000; this.target = this.scroll = clamp(this.s0 - dy, 0, this.max); this.vel = lerp(this.vel, (this.scroll - old) / dts, 0.5); this.lt = now; } }
  }
  onUp(x, y) {
    let clicked = null;
    if (this.pressed && !this.drag && !this.moved) { const h = this.hit(x, y); if (h !== null && h === this.down) clicked = h; }
    // инерция: если палец двигался перед отпусканием, запоминаем скорость и чуть-чуть еще едем
    if (this.moved && performance.now() - this.lt < 90) this.vel = clamp(this.vel, -3500, 3500); else this.vel = 0;
    this.down = null; this.drag = false; this.pressed = false; this.moved = false;
    return clicked;
  }
  update(dt, active = true) {
    if (!this.pressed && Math.abs(this.vel) > 20) { this.scroll = this.target = clamp(this.scroll + this.vel * dt, 0, this.max); if (this.scroll <= 0 || this.scroll >= this.max) this.vel = 0; this.vel *= Math.pow(0.03, dt); }
    else if (!this.pressed) this.vel = 0;
    if (!this.drag && !this.moved) this.scroll += (this.target - this.scroll) * Math.min(1, dt * 10);
    const over = active && !this.drag && !this.moved ? this.hit(mouse.x, mouse.y) : null;
    for (let i = 0; i < this.n; i++) this.hov[i] += ((i === over ? 1 : 0) - this.hov[i]) * Math.min(1, dt * 12);
  }
  draw(g, fn) {
    g.save(); g.beginPath(); g.rect(this.rect.x, this.rect.y, this.rect.w, this.rect.h); g.clip();
    for (let i = 0; i < this.n; i++) { const r = this.cell(i); if (r.y + r.h >= this.rect.y && r.y <= this.rect.y + this.rect.h) fn(g, r, i, this.hov[i]); }
    for (const [hy, title] of this.heads) {
      const hr = R(this.x0, this.rect.y + hy - Math.floor(this.scroll), this.cols * this.cw + (this.cols - 1) * this.gx, 40);
      panel(g, hr.x, hr.y, hr.w, hr.h, 210, [14, 12, 50], 12, [255, 215, 90, 190]); text(g, title, 28, hr.x + hr.w / 2, hr.y + 20, { color: [255, 225, 120] });
    }
    g.restore();
    if (this.max) { panel(g, this.track.x, this.track.y, this.track.w, this.track.h, 170, [10, 8, 30], 7, [255, 255, 255, 70]); const t = this.thumb(); fillRR(g, t.x, t.y, t.w, t.h, 7, [255, 215, 90]); }
  }
}
class Slider {
  constructor(rect, v, cb) { this.r = R(...rect); this.v = v; this.cb = cb; this.drag = false; this.hover = 0; }
  area() { return { x: this.r.x - 20, y: this.r.y - 30, w: this.r.w + 40, h: this.r.h + 60 }; }
  set(x) { this.v = clamp((x - this.r.x) / this.r.w, 0, 1); this.cb(this.v); }
  onDown(x, y) { if (inR(x, y, this.area())) { this.drag = true; this.set(x); return true; } return false; }
  onMove(x, y) { if (this.drag) this.set(x); }
  onUp() { const d = this.drag; this.drag = false; return d; }
  update(dt) { this.hover += (((this.drag || inR(mouse.x, mouse.y, this.area())) ? 1 : 0) - this.hover) * Math.min(1, dt * 12); }
  draw(g) {
    const r = this.r;
    fillRR(g, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 14, [14, 10, 34]); fillRR(g, r.x, r.y, r.w, r.h, 9, [60, 56, 110]);
    if (this.v > 0) fillRR(g, r.x, r.y, Math.max(r.h, r.w * this.v), r.h, 9, [255, 205, 60]);
    const kx = r.x + r.w * this.v, ky = r.y + r.h / 2, kr = 16 + 4 * this.hover;
    circ(g, kx, ky + 3, kr + 2, [14, 10, 34]); circ(g, kx, ky, kr, [255, 255, 255]); ring(g, kx, ky, kr - 2, [255, 205, 60], 4);
    text(g, Math.round(this.v * 100) + '%', 40, r.x + r.w + 70, ky, { color: [255, 230, 120] });
  }
}
// ---------- сцены ----------
class Scene {
  constructor(app) { this.app = app; this.buttons = []; this.fx = new Particles(); this.t = 0; }
  enter() { if (this.music) AUD.music(this.music); }
  onDown(x, y) { for (const b of this.buttons) b.onDown(x, y); }
  onUp(x, y) { for (const b of this.buttons.slice()) b.onUp(x, y); }
  onMove() {} onKey() {} onKeyUp() {} onWheel() {}
  update(dt) { this.t += dt; this.app.bgs[this.bg].update(dt); this.buttons.forEach(b => b.update(dt)); this.fx.update(dt); }
  render() {} overlay() {}
  draw(g) { this.app.bgs[this.bg].draw(g, this.t); this.render(g); this.buttons.forEach(b => b.draw(g, this.t)); this.fx.draw(g); this.overlay(g); }
}
class SceneManager {
  constructor() { this.cur = null; this.nxt = null; this.fade = 0; this.phase = 0; }
  go(sc) { if (!this.cur) { this.cur = sc; sc.enter(); return; } if (this.phase === 0) { this.nxt = sc; this.phase = 1; } }
  update(dt) {
    if (this.phase === 1) { this.fade += dt * 6; if (this.fade >= 1) { this.fade = 1; this.cur = this.nxt; this.nxt = null; this.phase = 2; keys.clear(); this.cur.enter(); } }
    else if (this.phase === 2) { this.fade -= dt * 6; if (this.fade <= 0) { this.fade = 0; this.phase = 0; } }
    this.cur.update(dt);
  }
  draw(g) { this.cur.draw(g); if (this.fade > 0) { g.fillStyle = `rgba(0,0,0,${Math.min(1, this.fade)})`; g.fillRect(0, 0, W, H); } }
}
// ---------- сенсорные кнопки (рисуются в боковых панелях игры) ----------
// экранные кнопки для телефона. рисуем их в боковых панелях, чтоб не закрывали игровое поле
const VCS = { list: [], pressed: new Set(), touch: false };
function vcLayout(kind) {
  const L = [], B = (k, x, y, w, h, label) => L.push({ k, x, y, w, h, label });
  if (kind === 'dpad') { B('up', 92, 440, 76, 76, '▲'); B('down', 92, 604, 76, 76, '▼'); B('left', 14, 522, 76, 76, '◀'); B('right', 170, 522, 76, 76, '▶'); }
  if (kind === 'lr' || kind === 'lrj' || kind === 'lrf') { B('left', 24, 560, 100, 100, '◀'); B('right', 136, 560, 100, 100, '▶'); }
  if (kind === 'lrj') B('space', 1056, 540, 188, 130, 'ПРЫЖОК');
  if (kind === 'lrf') B('space', 1056, 540, 188, 130, 'ОГОНЬ');
  if (kind === 'num') ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'backspace', '0', 'enter'].forEach((k, i) => B(k, 1048 + (i % 3) * 70, 360 + Math.floor(i / 3) * 70, 64, 64, k === 'backspace' ? '⌫' : k === 'enter' ? 'OK' : k));
  return L;
}
class MenuScene extends Scene {
  constructor(app) {
    super(app); this.music = 'menu'; this.bg = 'menu';
    this.buttons = [new Button([450, 262, 380, 84], 'Играть', () => app.go('select'), 'green', 44, true), new Button([450, 364, 380, 84], 'Персонаж', () => app.go('char'), 'blue', 44, true),
      new Button([450, 466, 380, 72], 'Настройки', () => app.go('settings'), 'gray', 38, true), new Button([530, 574, 220, 58], 'Выход', () => app.quit(), 'red', 30)];
    this.coins = new CoinCounter(app); this.avatar = new Avatar(app, [110, 470, 250, 200]); this.spawn = 0;
  }
  update(dt) {
    super.update(dt); this.coins.update(dt); this.avatar.update(dt); this.spawn -= dt;
    if (this.spawn <= 0) { this.spawn = 0.12; this.fx.burst(ri(0, W), H + 5, [255, 240, 180], 1, 30, -40, 5, 5); }
  }
  render(g) {
    const s = 'ЧИСЛОМИР'; g.font = fnt(112);
    const ws = [...s].map(c => g.measureText(c).width); let x = W / 2 - ws.reduce((a, b) => a + b, 0) / 2;
    [...s].forEach((ch, i) => {
      const y = 130 + Math.sin(this.t * 3 + i * 0.6) * 9; g.font = fnt(112); g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillStyle = 'rgb(20,14,40)'; g.fillText(ch, x + 5, y + 6); g.fillStyle = col(PAL[i % 6]); g.fillText(ch, x, y); x += ws[i];
    });
    text(g, 'Математические мини-игры', 32, W / 2, 228, { color: [255, 235, 200] });
    this.coins.draw(g, this.t); this.avatar.draw(g);
  }
}
class SelectScene extends Scene {
  constructor(app) {
    super(app); this.music = 'select'; this.bg = 'select';
    this.buttons = [new Button([20, 20, 170, 56], 'Назад', () => app.go('menu'), 'gray', 30)];
    this.list = new ScrollList([0, 92, W, H - 92], GAMES.length, 2, 430, 265, 40, 25, 14, 1160, [[0, 'Развивающие'], [8, 'Приключения персонажа']]);
    this.coins = new CoinCounter(app);
  }
  onDown(x, y) { super.onDown(x, y); this.list.onDown(x, y); }
  onMove(x, y) { this.list.onMove(x, y); }
  onUp(x, y) { super.onUp(x, y); const i = this.list.onUp(x, y); if (i !== null) { AUD.play('click'); this.app.go('game', GAMES[i][0]); } }
  onKey(k) { this.list.key(k); }
  onWheel(dy, x, y) { this.list.wheel(dy, x, y); }
  update(dt) { super.update(dt); this.coins.update(dt); this.list.update(dt); }
  card(g, r, i, h) {
    const rx = r.x - 8 * h, ry = r.y - 6 * h - 4 * h, rw = r.w + 16 * h, rh = r.h + 12 * h;
    fillRR(g, rx, ry + 9, rw, rh, 20, [12, 10, 32]); fillRR(g, rx, ry, rw, rh, 20, mix([50, 44, 98], [92, 80, 175], h)); strokeRR(g, rx, ry, rw, rh, 20, mix([120, 110, 200], [255, 215, 90], h), 4);
    const ix = rx + 15, iy = ry + 20; g.drawImage(this.app.assets.iconsBig[i], ix, iy);
    g.fillStyle = 'rgba(8,6,30,0.72)'; g.fillRect(ix, iy + 167, 400, 58); text(g, GAMES[i][1], 30, ix + 200, iy + 196, { maxw: 380 });
    const cx = ix + 400 - 118, cy = iy + 8; panel(g, cx, cy, 110, 40, 200, [8, 6, 30], 20, [255, 215, 90, 200]);
    g.drawImage(this.app.assets.trophy, cx + 6, cy + 2); text(g, this.app.save.record(GAMES[i][0]), 28, cx + 98, cy + 20, { color: [255, 230, 120], anchor: 'midright' });
  }
  render(g) {
    this.list.draw(g, (gg, r, i, h) => this.card(gg, r, i, h));
    panel(g, 0, 0, W, 92, 230, [14, 12, 50], 0); line(g, 0, 92, W, 92, [120, 110, 200], 2);
    text(g, 'Выбери игру', 48, W / 2, 34); text(g, 'Свайп пальцем, колесо мыши или стрелки — прокрутка', 20, W / 2, 74, { color: [200, 210, 245], shadow: false });
    this.coins.draw(g, this.t);
  }
}
class CharacterScene extends Scene {
  constructor(app) {
    super(app); this.music = 'char'; this.bg = 'char';
    this.buttons = [new Button([20, 20, 170, 56], 'Назад', () => app.go('menu'), 'gray', 30)];
    this.coins = new CoinCounter(app); this.dialog = null; this.pop = 0; this.sp = 0;
    this.lists = { char: new ScrollList([26, 150, 556, 536], CHARS.length, 5, 100, 124, 14, 10), pet: new ScrollList([628, 150, 214, 536], PETS.length, 2, 100, 124, 14, 10) };
    this.panels = { char: R(16, 104, 590, 592), pet: R(614, 104, 262, 592) };
    this.glows = RARITY.map(([, c]) => { const s = surf(420, 420); for (let r = 210; r > 20; r -= 10) circ(s.g, 210, 210, r, [...c, 9 / 255]); return s; });
  }
  ask(kind, i) {
    const price = priceOf(kind, i), d = { kind, i, price, poor: this.app.save.coins < price };
    d.btns = d.poor ? [new Button([540, 410, 200, 62], 'Понятно', () => this.close(), 'blue', 32)] : [new Button([440, 410, 180, 62], 'Да', () => this.confirm(), 'green', 34), new Button([660, 410, 180, 62], 'Нет', () => this.close(), 'red', 34)];
    this.dialog = d;
  }
  close() { this.dialog = null; }
  confirm() {
    const d = this.dialog;
    if (this.app.save.buy(d.kind, d.i, d.price)) { AUD.play('buy'); this.pop = 1; for (let k = 0; k < 3; k++) this.fx.burst(1074, 400, choice([RARITY[rarityOf(d.kind, d.i)][1], ...PAL]), 22, 360, 500, 1.1, 9); }
    this.dialog = null;
  }
  onDown(x, y) { if (this.dialog) { this.dialog.btns.forEach(b => b.onDown(x, y)); return; } super.onDown(x, y); this.lists.char.onDown(x, y); this.lists.pet.onDown(x, y); }
  onMove(x, y) { if (!this.dialog) { this.lists.char.onMove(x, y); this.lists.pet.onMove(x, y); } }
  onUp(x, y) {
    if (this.dialog) { this.dialog.btns.slice().forEach(b => b.onUp(x, y)); return; }
    super.onUp(x, y);
    for (const kind of ['char', 'pet']) {
      const i = this.lists[kind].onUp(x, y); if (i === null) continue;
      if (this.app.save.owns(kind, i)) { this.app.save.select(kind, i); AUD.play('click'); this.pop = 1; this.fx.burst(1074, 420, [255, 235, 140], 14, 220, 300, 0.8); }
      else { AUD.play('click'); this.ask(kind, i); }
    }
  }
  onKey(k) { if (!this.dialog) this.lists[inR(mouse.x, mouse.y, this.panels.pet) ? 'pet' : 'char'].key(k); }
  onWheel(dy, x, y) { if (!this.dialog) { this.lists.char.wheel(dy, x, y); this.lists.pet.wheel(dy, x, y); } }
  update(dt) {
    super.update(dt); this.coins.update(dt); this.pop = Math.max(0, this.pop - dt * 3); this.sp -= dt;
    if (this.sp <= 0) { this.sp = 0.25; this.fx.burst(ri(970, 1180), ri(330, 520), [255, 245, 190], 1, 20, -60, 1.2, 5); }
    Object.values(this.lists).forEach(l => l.update(dt, !this.dialog));
    if (this.dialog) this.dialog.btns.forEach(b => b.update(dt));
  }
  drawCell(kind, g, r, i, hov) {
    const sv = this.app.save, a = this.app.assets, owned = sv.owns(kind, i), sel = sv.d[kind] === i, rar = rarityOf(kind, i);
    const c = rar === 4 ? rainbow(this.t) : RARITY[rar][1];
    const x = r.x - 4 * hov, y = r.y - 4 * hov - 4 * hov, w = r.w + 8 * hov, h = r.h + 8 * hov;
    fillRR(g, x, y + 5, w, h, 12, [12, 10, 32]); fillRR(g, x, y, w, h, 12, mix([40, 36, 78], [70, 64, 130], hov)); strokeRR(g, x, y, w, h, 12, c, rar ? 4 : 3);
    if (sel) strokeRR(g, x - 3, y - 3, w + 6, h + 6, 14, [255, 255, 255], 2);
    const img = owned ? (kind === 'char' ? a.charThumb : a.petThumb)[i] : (kind === 'char' ? a.charSil : a.petSil)[i], cx = x + w / 2;
    g.drawImage(img, cx - img.width / 2, y + 48 - img.height / 2);
    if (owned) {
      text(g, sel ? 'Надет' : (kind === 'char' ? CHARS : PETS)[i].name, 17, cx, y + h - 27, { color: sel ? [255, 225, 110] : [255, 255, 255], maxw: w - 8 });
      circ(g, x + w - 15, y + 15, 10, [60, 190, 90]); g.beginPath(); g.moveTo(x + w - 20, y + 15); g.lineTo(x + w - 16, y + 19); g.lineTo(x + w - 10, y + 11); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
    } else { g.drawImage(a.coinSmall, cx - 32, y + h - 38); text(g, priceOf(kind, i), 20, cx - 8, y + h - 27, { color: [255, 230, 120], anchor: 'midleft' }); }
    text(g, RARITY[rar][0], 14, cx, y + h - 11, { color: c, shadow: false, maxw: w - 8 });
  }
  render(g) {
    const sv = this.app.save, a = this.app.assets;
    text(g, 'Персонажи', 50, W / 2, 46); this.coins.draw(g, this.t);
    [['char', 'Персонаж', CHARS.length, sv.d.owned_chars], ['pet', 'Питомец', PETS.length, sv.d.owned_pets]].forEach(([kind, title, total, owned]) => {
      const p = this.panels[kind]; panel(g, p.x, p.y, p.w, p.h, 150, [10, 14, 40], 20, [255, 255, 255, 60]);
      text(g, `${title}  ${owned.length}/${total}`, 30, p.x + p.w / 2, p.y + 28);
      this.lists[kind].draw(g, (gg, r, i, h) => this.drawCell(kind, gg, r, i, h));
    });
    panel(g, 888, 104, 376, 592, 150, [10, 14, 40], 20, [255, 255, 255, 60]); text(g, 'Витрина', 30, 1076, 132);
    const ci = sv.d.char, pi = sv.d.pet, cx = 1074, by = 470;
    g.drawImage(this.glows[Math.max(rarityOf('char', ci), rarityOf('pet', pi))], cx - 210, by - 330);
    g.fillStyle = 'rgb(70,62,118)'; g.beginPath(); g.ellipse(cx, by + 40, 105, 26, 0, 0, 6.283); g.fill();
    fillRR(g, cx - 105, by + 6, 210, 34, 0, [96, 88, 150]);
    g.fillStyle = 'rgb(150,140,205)'; g.beginPath(); g.ellipse(cx, by + 6, 105, 26, 0, 0, 6.283); g.fill();
    g.fillStyle = 'rgb(185,175,235)'; g.beginPath(); g.ellipse(cx, by + 6, 80, 18, 0, 0, 6.283); g.fill();
    const bob = Math.sin(this.t * 2.5) * 5, sz = 200 * (1 + 0.15 * this.pop);
    g.drawImage(a.chars[ci], cx - 25 - sz / 2, by + 8 + bob - sz, sz, sz);
    const pimg = a.pets[pi]; g.drawImage(pimg, cx + 85 - pimg.width / 2, by - 125 + Math.sin(this.t * 3.3) * 12 - pimg.height / 2);
    const cr = RARITY[rarityOf('char', ci)], pr = RARITY[rarityOf('pet', pi)];
    text(g, CHARS[ci].name, 30, cx - 30, by + 82, { color: [255, 240, 200], maxw: 240 }); text(g, cr[0], 20, cx - 30, by + 108, { color: cr[1] });
    text(g, PETS[pi].name, 24, cx, by + 148, { color: [200, 235, 255], maxw: 300 }); text(g, pr[0], 20, cx, by + 172, { color: pr[1] });
  }
  overlay(g) {
    const d = this.dialog; if (!d) return;
    g.fillStyle = 'rgba(0,0,10,0.63)'; g.fillRect(0, 0, W, H);
    const rar = rarityOf(d.kind, d.i), what = d.kind === 'char' ? 'персонажа' : 'питомца', who = d.kind === 'char' ? 'персонаж' : 'питомец';
    panel(g, 390, 220, 500, 280, 245, [30, 26, 70], 24, [...RARITY[rar][1], 255]);
    text(g, `${RARITY[rar][0]} ${who}`, 26, 640, 256, { color: RARITY[rar][1] });
    if (d.poor) { text(g, 'Недостаточно средств', 40, 640, 320, { color: [255, 130, 120] }); text(g, `Нужно ${d.price} монет`, 28, 640, 370, { color: [255, 230, 150] }); }
    else { text(g, `Купить ${what}?`, 36, 640, 308); text(g, `Купить за ${d.price} монет?`, 36, 640, 360, { color: [255, 230, 120] }); }
    d.btns.forEach(b => b.draw(g, this.t));
  }
}
class SettingsScene extends Scene {
  constructor(app) {
    super(app); this.music = 'menu'; this.bg = 'menu';
    this.buttons = [new Button([20, 20, 170, 56], 'Назад', () => app.go('menu'), 'gray', 30), new Button([440, 440, 400, 76], 'Обнулить прогресс', () => this.ask(1), 'red', 34)];
    this.slider = new Slider([440, 310, 400, 18], app.save.d.volume, v => this.setVol(v)); this.stage = 0; this.btns = []; this.msg = 0;
  }
  setVol(v) { AUD.setVolume(v); this.app.save.d.volume = Math.round(v * 100) / 100; }
  ask(stage) { this.stage = stage; this.btns = [new Button([440, 400, 180, 62], 'Да', () => this.yes(), 'green', 34), new Button([660, 400, 180, 62], 'Нет', () => { this.stage = 0; }, 'red', 34)]; }
  yes() { if (this.stage === 1) this.ask(2); else { this.app.save.reset(); this.stage = 0; this.msg = 3; AUD.play('over'); } }
  onDown(x, y) { if (this.stage) { this.btns.forEach(b => b.onDown(x, y)); return; } super.onDown(x, y); this.slider.onDown(x, y); }
  onMove(x, y) { if (!this.stage) this.slider.onMove(x, y); }
  onUp(x, y) { if (this.stage) { this.btns.slice().forEach(b => b.onUp(x, y)); return; } super.onUp(x, y); if (this.slider.onUp()) { AUD.play('click'); this.app.save.save(); } }
  update(dt) { super.update(dt); this.slider.update(dt); this.msg = Math.max(0, this.msg - dt); this.btns.forEach(b => b.update(dt)); }
  render(g) {
    panel(g, 340, 110, 600, 440, 170, [12, 10, 44], 24, [255, 255, 255, 70]); text(g, 'Настройки', 54, W / 2, 70); text(g, 'Громкость музыки и звуков', 32, W / 2, 250);
    this.slider.draw(g); if (this.msg > 0) text(g, 'Прогресс обнулён', 34, W / 2, 580, { color: [120, 255, 150] });
  }
  overlay(g) {
    if (!this.stage) return;
    g.fillStyle = 'rgba(0,0,10,0.67)'; g.fillRect(0, 0, W, H); panel(g, 390, 230, 500, 260, 245, [30, 26, 70], 24, [255, 110, 110, 255]);
    text(g, this.stage === 1 ? 'Вы уверены?' : 'Точно?', 48, 640, 300, { color: [255, 140, 130] });
    text(g, this.stage === 1 ? 'Весь прогресс будет удалён' : 'Отменить это будет нельзя', 26, 640, 358, { color: [230, 235, 255] });
    this.btns.forEach(b => b.draw(g, this.t));
  }
}
class GameScene extends Scene {
  constructor(app, key) {
    super(app); this.music = 'game'; this.bg = 'game'; this.key = key; this.area = R(260, 100, 760, 610); this.title = GNAME[key];
    this.game = new GAME_CLASSES[key](this);
    this.buttons = [new Button([16, 10, 150, 52], 'Назад', () => this.leave(), 'gray', 30)];
    this.avatar = new Avatar(app, [50, 330, 160, 290]); this.floats = []; this.exit = null; this.over = false; this.hp = 0; this.result = null;
  }
  enter() { super.enter(); VCS.list = vcLayout(this.game.touch); VCS.pressed.clear(); }
  good(pos, pts) { AUD.play('ok'); this.fx.burst(pos[0], pos[1], [255, 220, 90], 14); this.avatar.cheer(); if (this.game.player) this.game.player.cheer(); this.floats.push(['+' + pts, pos[0], pos[1] - 20, 1]); }
  bad(pos) { AUD.play('error'); this.fx.burst(pos[0], pos[1], [255, 80, 80], 14); this.avatar.hurt(); this.hp = 0.5; if (this.game.player) this.game.player.hurt(); }
  note(s, pos) { this.floats.push([s, pos[0], pos[1], 1.4]); }
  // монеты = очки // 2, рекорд запоминаем сразу
  finish() {
    this.over = true; const sc = this.game.score, sv = this.app.save, nw = sv.setRecord(this.key, sc), coins = Math.floor(sc / COIN_DIV);
    if (coins) sv.addCoins(coins); this.result = [sc, nw, coins];
  }
  leave() { if (this.exit === null) { if (!this.over) this.finish(); this.exit = 0; this.result = null; this.app.go('select'); } }
  onDown(x, y) { if (this.exit !== null) return; super.onDown(x, y); if (!this.over) this.game.onDown(x, y); }
  onMove(x, y) { if (this.exit === null && !this.over) this.game.onMove(x, y); }
  onUp(x, y) { if (this.exit !== null) return; super.onUp(x, y); if (!this.over) this.game.onUp(x, y); }
  onKey(k) { if (this.exit !== null) return; if (k === 'escape') { this.leave(); return; } if (!this.over) this.game.onKey(k); }
  onKeyUp(k) { if (!this.over) this.game.onKeyUp(k); }
  update(dt) {
    super.update(dt); this.avatar.update(dt); this.hp = Math.max(0, this.hp - dt);
    for (const f of this.floats) { f[2] -= 50 * dt; f[3] -= dt; } this.floats = this.floats.filter(f => f[3] > 0);
    if (!this.over) this.game.update(dt);
    if (this.game.done && !this.over) { this.finish(); AUD.play('over'); this.exit = 1.1; }
    else if (this.exit !== null && this.result) { this.exit -= dt; if (this.exit <= 0) { const [sc, nw, coins] = this.result; this.result = null; this.app.go('result', this.key, sc, nw, coins); } }
  }
  render(g) {
    const gm = this.game, a = this.area;
    panel(g, 0, 0, W, 76, 175, [8, 6, 30], 0); text(g, this.title, 32, 190, 38, { anchor: 'midleft', maxw: 440 });
    for (let i = 0; i < 3; i++) g.drawImage(i < gm.lives ? this.app.assets.heart : this.app.assets.heartOff, 700 + i * 46, 22 + (this.hp > 0 && i === gm.lives ? Math.sin(this.t * 40) * 4 : 0));
    text(g, 'Очки: ' + gm.score, 40, W - 28, 28, { color: [255, 235, 140], anchor: 'midright' });
    text(g, 'Рекорд: ' + Math.max(this.app.save.record(this.key), gm.score), 22, W - 28, 58, { color: [190, 200, 235], anchor: 'midright' });
    const tf = gm.timerFrac;
    if (tf !== null) { fillRR(g, a.x, 84, a.w, 14, 7, [15, 12, 40]); const fr = clamp(tf, 0, 1); if (fr > 0) fillRR(g, a.x, 84, a.w * fr, 14, 7, mix([240, 70, 60], [90, 220, 100], fr)); strokeRR(g, a.x, 84, a.w, 14, 7, [230, 230, 255], 2); }
    panel(g, 20, 110, 220, 590, 110, [10, 8, 30], 20, [255, 255, 255, 50]);
    const tm = VCS.touch && VCS.list.length;
    if (gm.hero && !tm) {
      text(g, 'Управление', 26, 130, 138); let y = 175;
      for (const ln of gm.controls.flatMap(l => wrap(g, l, 22, 190).concat([''])) ) { if (ln) text(g, ln, 22, 34, y, { color: [225, 230, 255], anchor: 'midleft', shadow: false }); y += ln ? 28 : 12; }
    } else if (!gm.hero && !(tm && VCS.list.some(b => b.x < 260))) { text(g, 'Твой герой', 26, 130, 138); this.avatar.draw(g); }
    else text(g, 'Управление', 26, 130, 138);
    const rp = R(1040, 110, 220, 590); panel(g, rp.x, rp.y, rp.w, rp.h, 110, [10, 8, 30], 20, [255, 255, 255, 50]); text(g, 'Информация', 26, rp.x + rp.w / 2, 138);
    let y = 175; const lim = tm ? (gm.touch === 'num' ? 340 : 520) : 690;
    for (const line of gm.info()) { for (const ln of wrap(g, line, 22, rp.w - 30)) { if (y < lim) text(g, ln, 22, rp.x + 15, y, { color: [225, 230, 255], anchor: 'midleft', shadow: false }); y += 28; } y += 10; }
    gm.draw(g);
    for (const f of this.floats) text(g, f[0], 44, f[1], f[2], { color: [255, 230, 90] });
    if (VCS.touch) VCS.list.forEach((b, i) => {
      const on = VCS.pressed.has(i); fillRR(g, b.x, b.y + 5, b.w, b.h, 22, [14, 10, 34, 0.5]); fillRR(g, b.x, b.y + (on ? 3 : 0), b.w, b.h, 22, on ? [255, 205, 80, 0.85] : [90, 100, 170, 0.62]);
      strokeRR(g, b.x, b.y + (on ? 3 : 0), b.w, b.h, 22, [230, 235, 255, 0.8], 3); text(g, b.label, b.w > 120 ? 30 : b.label.length > 1 ? 28 : 40, b.x + b.w / 2, b.y + b.h / 2 + (on ? 3 : 0));
    });
  }
}
function wrap(g, s, size, maxw) {
  g.font = `${size}px ${FONT}`; const lines = []; let cur = '';
  for (const w of s.split(' ')) { const t = (cur + ' ' + w).trim(); if (g.measureText(t).width <= maxw) cur = t; else { lines.push(cur); cur = w; } }
  lines.push(cur); return lines;
}
class ResultScene extends Scene {
  constructor(app, key, score, nw, coins) {
    super(app); this.music = 'game'; this.bg = 'game'; this.key = key; this.score = score; this.nw = nw; this.coins = coins;
    this.buttons = [new Button([420, 560, 210, 72], 'Ещё раз', () => app.go('game', key), 'green', 34), new Button([650, 560, 210, 72], 'В меню', () => app.go('menu'), 'blue', 34)];
  }
  enter() { super.enter(); VCS.list = []; if (this.nw) AUD.play('win'); for (let i = 0; i < 5; i++) this.fx.burst(ri(300, 980), 160, choice(PAL), 18, 380, 450, 1.3, 9); }
  render(g) {
    panel(g, 340, 100, 600, 440, 215, [22, 18, 60], 26, [255, 215, 90, 255]);
    text(g, 'Игра окончена', 52, W / 2, 150); text(g, GNAME[this.key], 26, W / 2, 198, { color: [190, 200, 240], maxw: 540 });
    text(g, 'Очки: ' + Math.floor(this.score * Math.min(1, this.t)), 64, W / 2, 275, { color: [255, 235, 140] });
    text(g, 'Рекорд: ' + this.app.save.record(this.key), 34, W / 2, 340, { color: [200, 215, 255] });
    if (this.nw) text(g, 'НОВЫЙ РЕКОРД!', Math.floor(40 + 4 * Math.sin(this.t * 8)), W / 2, 395, { color: [120, 255, 150] });
    const w = Math.max(6, Math.floor(44 * Math.abs(Math.cos(this.t * 3)))); g.drawImage(this.app.assets.coin, W / 2 - 110 - w / 2, 443, w, 44);
    text(g, `+${this.coins} монет`, 44, W / 2 + 20, 465, { color: [255, 230, 120] });
  }
}
// ---------- приложение: канвас, ввод пальцем/мышкой/клавой, главный цикл ----------
class App {
  constructor(cv) {
    this.cv = cv; this.g = cv.getContext('2d'); this.save = new Save(); AUD.setVolume(this.save.d.volume);
    this.assets = new Assets(); this.bgs = {}; for (const k in THEMES) this.bgs[k] = new Background(k);
    this.sm = new SceneManager(); this.ptrs = new Map(); this.mainId = null; this.bye = false; this.last = 0; this.running = false;
    VCS.touch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    this.resize(); this.attach();
  }
  go(name, ...a) {
    const C = { menu: MenuScene, select: SelectScene, char: CharacterScene, game: GameScene, result: ResultScene, settings: SettingsScene }[name];
    this.sm.go(new C(this, ...a));
  }
  quit() { this.bye = true; try { window.close(); } catch (e) {} }
  // подгоняем канвас под экран с сохранением пропорций, и еще учитываем dpr чтоб картинка не была мыльная
  resize() {
    const vv = window.visualViewport, vw = vv ? vv.width : window.innerWidth, vh = vv ? vv.height : window.innerHeight;
    const s = Math.min(vw / W, vh / H), cw = Math.floor(W * s), ch = Math.floor(H * s), dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cv.style.width = cw + 'px'; this.cv.style.height = ch + 'px';
    this.cv.width = Math.round(cw * dpr); this.cv.height = Math.round(ch * dpr); this.k = this.cv.width / W;
  }
  pos(e) { const r = this.cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
  keyDown(k) { keys.add(k); if (this.sm.phase === 0) this.sm.cur.onKey(k); }
  keyUp(k) { keys.delete(k); if (this.sm.phase === 0) this.sm.cur.onKeyUp(k); }
  // сверяем какие экранные кнопки сейчас зажаты пальцами и шлем нажатия/отпускания как с клавиатуры
  syncVC() {
    const now = new Set();
    VCS.list.forEach((b, i) => { for (const p of this.ptrs.values()) if (p.owned && inR(p.x, p.y, b)) { now.add(i); break; } });
    for (const i of now) if (!VCS.pressed.has(i)) this.keyDown(VCS.list[i].k);
    for (const i of VCS.pressed) if (!now.has(i) && VCS.list[i]) this.keyUp(VCS.list[i].k);
    VCS.pressed = now;
  }
  down(e) {
    e.preventDefault(); AUD.init();
    const [x, y] = this.pos(e), p = { x, y, owned: false };
    VCS.touch = e.pointerType !== 'mouse'; this.ptrs.set(e.pointerId, p);
    try { this.cv.setPointerCapture(e.pointerId); } catch (err) {}
    // палец который начался на экранной кнопке сцене не отдаем, иначе будут случайные клики по игре
    if (VCS.touch && VCS.list.some(b => inR(x, y, b))) { p.owned = true; this.syncVC(); return; }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.bye) { this.bye = false; return; }
    mouse.x = x; mouse.y = y;
    if (this.sm.phase === 0 && this.mainId === null) { this.mainId = e.pointerId; this.sm.cur.onDown(x, y); }
  }
  move(e) {
    const [x, y] = this.pos(e), p = this.ptrs.get(e.pointerId);
    if (p) { p.x = x; p.y = y; if (p.owned) { this.syncVC(); return; } }
    if (e.pointerType === 'mouse' || e.pointerId === this.mainId) { mouse.x = x; mouse.y = y; if (this.sm.phase === 0) this.sm.cur.onMove(x, y); }
  }
  up(e) {
    const [x, y] = this.pos(e), p = this.ptrs.get(e.pointerId); this.ptrs.delete(e.pointerId);
    if (p && p.owned) { this.syncVC(); return; }
    if (e.pointerId === this.mainId) { this.mainId = null; if (this.sm.phase === 0) this.sm.cur.onUp(x, y); if (e.pointerType !== 'mouse') { mouse.x = -1; mouse.y = -1; } }
  }
  attach() {
    const cv = this.cv, NAMES = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Space: 'space', Enter: 'enter', NumpadEnter: 'enter', Backspace: 'backspace', Escape: 'escape', PageUp: 'pageup', PageDown: 'pagedown' };
    const name = e => NAMES[e.code] || (/^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase() : /^(Digit|Numpad)\d$/.test(e.code) ? e.code.slice(-1) : null);
    cv.addEventListener('pointerdown', e => this.down(e)); cv.addEventListener('pointermove', e => this.move(e));
    cv.addEventListener('pointerup', e => this.up(e)); cv.addEventListener('pointercancel', e => this.up(e));
    cv.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = this.pos(e); if (this.sm.phase === 0) this.sm.cur.onWheel(e.deltaY, x, y); }, { passive: false });
    ['touchstart', 'touchmove', 'gesturestart', 'contextmenu'].forEach(n => document.addEventListener(n, e => e.preventDefault(), { passive: false }));
    window.addEventListener('keydown', e => { const k = name(e); if (!k) return; if (/^(left|right|up|down|space|backspace)$/.test(k)) e.preventDefault(); AUD.init(); if (!e.repeat) this.keyDown(k); });
    window.addEventListener('keyup', e => { const k = name(e); if (k) this.keyUp(k); });
    // айфон включает звук только после настоящего касания, поэтому пробуем разблокировать на любом событии
    ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click'].forEach(n => window.addEventListener(n, () => AUD.init(), { passive: true }));
    window.addEventListener('resize', () => this.resize()); window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); VCS.pressed.clear(); } });
  }
  frame(ts) {
    const dt = Math.min((ts - this.last) / 1000, 0.05) || 0.016; this.last = ts;
    this.sm.update(dt);
    const g = this.g; g.setTransform(this.k, 0, 0, this.k, 0, 0); g.imageSmoothingEnabled = true;
    this.sm.draw(g);
    if (this.bye) { g.fillStyle = 'rgba(0,0,10,0.8)'; g.fillRect(0, 0, W, H); text(g, 'Спасибо за игру!', 60, W / 2, 300); text(g, 'Можно закрыть вкладку. Коснись экрана, чтобы вернуться.', 28, W / 2, 380, { color: [200, 210, 245] }); }
    requestAnimationFrame(t => this.frame(t));
  }
  start() { if (this.running) return; this.running = true; requestAnimationFrame(t => this.frame(t)); }
}
// точка входа: сначала подгружаем свои картинки (если есть), потом рисуем все спрайты и стартуем
function boot() {
  const cv = document.getElementById('game'), loading = document.getElementById('loading');
  const jobs = Object.keys(CUSTOM_ASSETS).map(k => new Promise(res => { const im = new Image(); im.onload = () => { IMG[k] = im; res(); }; im.onerror = res; im.src = CUSTOM_ASSETS[k]; }));
  Promise.all(jobs).then(() => setTimeout(() => {
    const app = new App(cv); window.__app = app; app.go('menu'); app.start();
    if (loading) loading.style.display = 'none';
  }, 30));
}
