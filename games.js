// Числомир — Часть 2: все 14 мини-игр и запуск. Общий код (сцены, кнопки, графика) лежит в engine.js

// пример на + - × для разных уровней, возвращает [a, знак, b, ответ]
function arith(level, ops) {
  const m = Math.min(level, 8), op = choice(ops); let a, b, r;
  if (op === '+') { a = ri(5 + 3 * m, 20 + 8 * m); b = ri(5 + 3 * m, 20 + 8 * m); r = a + b; }
  else if (op === '×') { a = ri(2, 4 + m); b = ri(2, 5 + m); r = a * b; }
  else { a = ri(20 + 6 * m, 60 + 10 * m); b = ri(5, a - 5); r = a - b; }
  return [a, op, b, r];
}
// неправильные варианты ответа: рядом с верным, без повторов и без минусов
function wrongs(ans, n, extra = []) {
  let c = [-1, 1, -2, 2, -10, 10, 3, -3, ...extra, ...extra.map(e => -e)].map(d => ans + d);
  c = shuffle([...new Set(c)].filter(v => v >= 0 && v !== ans));
  let k = 20; while (c.length < n) { if (!c.includes(ans + k)) c.push(ans + k); k++; }
  return c.slice(0, n);
}
const NUM_RULES = [['кратные 3', n => n % 3 === 0], ['чётные', n => n % 2 === 0], ['кратные 5', n => n % 5 === 0], ['больше 50', n => n > 50], ['меньше 30', n => n < 30], ['нечётные', n => n % 2 === 1]];
function randNum(fn, want) { for (;;) { const n = ri(1, 99); if (fn(n) === want) return n; } }
// выражение, которое равно T (для сравнения чисел и монет)
function exprFor(T, lv) {
  const k = choice(['n', ...(lv >= 2 ? ['+', '-'] : []), ...(lv >= 3 ? ['×'] : [])]);
  if (k === '+' && T >= 3) { const x = ri(1, T - 1); return `${x} + ${T - x}`; }
  if (k === '-') { const y = ri(1, Math.max(1, Math.floor(T / 2) + 3)); return `${T + y} - ${y}`; }
  if (k === '×') { const ds = []; for (let d = 2; d <= 12; d++) if (T % d === 0 && T / d >= 2) ds.push(d); if (ds.length) { const d = choice(ds); return `${d} × ${T / d}`; } }
  return String(T);
}
// кружок с числом, им рисуются почти все цели в играх
function ball(g, x, y, label, c, r = 28) {
  circ(g, x, y + 4, r + 3, [14, 10, 34]); circ(g, x, y, r + 1, mix(c, [0, 0, 30], 0.35)); circ(g, x, y - 2, r - 2, c);
  circ(g, x - r / 3, y - r / 2, Math.max(3, r / 6), [255, 255, 255]);
  text(g, label, String(label).length < 4 ? Math.floor(r * 1.1) : Math.floor(r * 0.8), x, y, { maxw: r * 2 - 6 });
}
class MiniGame {
  constructor(sc) { this.sc = sc; this.area = sc.area; this.score = 0; this.lives = 3; this.level = 1; this.done = false; this.touch = 'none'; this.hero = false; this.controls = []; }
  get timerFrac() { return null; }
  good(pos, pts) { this.score += pts; this.sc.good(pos, pts); }
  bad(pos) { this.lives--; this.sc.bad(pos); if (this.lives <= 0) this.done = true; }
  info() { return []; }
  onKey() {} onKeyUp() {} onDown() {} onMove() {} onUp() {} update() {} draw() {}
}
// ---------- 1. сортировка чисел ----------
class SortGame extends MiniGame {
  constructor(sc) { super(sc); this.t = 0; this.newLevel(); }
  newLevel() {
    const n = Math.min(4 + this.level, 12), a = this.area;
    this.limit = this.time = Math.max(5, 2.5 + n * 1.2 - this.level * 0.35);
    const vals = sample(Array.from({ length: 20 + this.level * 10 }, (_, i) => i + 1), n);
    const left = a.x + 65, right = a.x + a.w - 65, top = a.y + 70, bottom = a.y + a.h - 70; this.items = [];
    for (const v of vals) {
      let x = 0, y = 0;
      for (let k = 0; k < 300; k++) { x = ri(left, right); y = ri(top + 20, bottom); if (this.items.every(i => Math.hypot(x - i.x, y - i.y) >= 92)) break; }
      this.items.push({ v, x, y, ph: rnd(0, 6), bad: 0, c: choice(PAL) });
    }
  }
  get timerFrac() { return this.time / this.limit; }
  info() { return ['Кликай числа от меньшего к большему.', `Уровень: ${this.level}`, `Осталось: ${this.items.length}`, 'Ошибка отнимает жизнь.']; }
  onDown(x, y) {
    const hit = this.items.filter(i => Math.hypot(x - i.x, y - i.y - Math.sin(this.t * 2 + i.ph) * 4) <= 44);
    if (!hit.length) return;
    const it = hit[hit.length - 1];
    if (it.v === Math.min(...this.items.map(i => i.v))) {
      this.items.splice(this.items.indexOf(it), 1); this.good([it.x, it.y], POINTS.sort);
      if (!this.items.length) { this.score += SORT_LEVEL_BONUS; this.sc.note(`Уровень ${this.level}! +${SORT_LEVEL_BONUS}`, [this.area.x + this.area.w / 2, this.area.y + this.area.h / 2]); this.level++; this.newLevel(); }
    } else { it.bad = 0.45; this.bad([it.x, it.y]); }
  }
  update(dt) {
    this.t += dt; this.time -= dt; this.items.forEach(i => i.bad = Math.max(0, i.bad - dt));
    if (this.time <= 0 && !this.done) { this.bad([this.area.x + this.area.w / 2, this.area.y + this.area.h / 2]); this.sc.note('Время вышло!', [this.area.x + this.area.w / 2, this.area.y + this.area.h / 2]); this.newLevel(); }
  }
  draw(g) {
    for (const i of this.items) {
      const x = i.x + Math.sin(this.t * 60) * 5 * i.bad, y = i.y + Math.sin(this.t * 2 + i.ph) * 4;
      ball(g, x, y, i.v, mix(i.c, [255, 60, 60], Math.min(1, i.bad * 3)), 36);
    }
  }
}
// ---------- 2. числовая змейка (стрелки, WASD, кнопки на экране и свайпы по полю) ----------
class SnakeGame extends MiniGame {
  constructor(sc) {
    super(sc); this.touch = 'dpad'; this.C = 22; this.R = 17; this.S = 34; const a = this.area;
    this.ox = a.x + Math.floor((a.w - this.C * this.S) / 2); this.oy = a.y + Math.floor((a.h - this.R * this.S) / 2);
    this.next = 1; this.acc = 0; this.t = 0; this.items = []; this.sw = null; this.resetSnake(); this.spawnItems();
  }
  resetSnake() { const my = Math.floor(this.R / 2); this.body = [[6, my], [5, my], [4, my]]; this.dir = [1, 0]; this.queue = []; this.grow = 0; }
  freeCell() {
    const [hx, hy] = this.body[0];
    for (;;) {
      const c = [ri(0, this.C - 1), ri(0, this.R - 1)];
      if (!this.body.some(b => eq(b, c)) && !this.items.some(i => eq(i.pos, c)) && Math.abs(c[0] - hx) + Math.abs(c[1] - hy) > 3) return c;
    }
  }
  pool() { const o = []; for (let v = Math.max(1, this.next - 3); v < this.next + 10; v++) if (v !== this.next) o.push(v); return o; }
  decoy() { const have = this.items.map(i => i.v); return choice(this.pool().filter(v => !have.includes(v))); }
  spawnItems() { this.items = []; for (const v of [this.next, ...sample(this.pool(), 3)]) this.items.push({ pos: this.freeCell(), v }); }
  info() { return [`Следующее число: ${this.next}`, 'Стрелки, WASD, кнопки или свайп по полю — поворот.', 'Чужое число или стена — минус жизнь.']; }
  turn(d) {
    const last = this.queue.length ? this.queue[this.queue.length - 1] : this.dir;
    if ((d[0] + last[0] !== 0 || d[1] + last[1] !== 0) && !eq(d, last) && this.queue.length < 2) this.queue.push(d);
  }
  onKey(k) { const d = { up: [0, -1], w: [0, -1], down: [0, 1], s: [0, 1], left: [-1, 0], a: [-1, 0], right: [1, 0], d: [1, 0] }[k]; if (d) this.turn(d); }
  onDown(x, y) { this.sw = [x, y]; }
  onMove(x, y) {
    if (!this.sw) return; const dx = x - this.sw[0], dy = y - this.sw[1];
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 28) { this.turn(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]); this.sw = [x, y]; }
  }
  onUp() { this.sw = null; }
  cellPx(c) { return [this.ox + c[0] * this.S + this.S / 2, this.oy + c[1] * this.S + this.S / 2]; }
  update(dt) {
    this.t += dt; this.acc += dt; const step = Math.max(0.085, 0.19 - 0.004 * this.score);
    while (this.acc >= step && !this.done) { this.acc -= step; this.step(); }
    if (this.done) this.acc = 0;
  }
  step() {
    if (this.queue.length) this.dir = this.queue.shift();
    const [hx, hy] = this.body[0], head = [hx + this.dir[0], hy + this.dir[1]], solid = this.grow ? this.body : this.body.slice(0, -1);
    if (head[0] < 0 || head[0] >= this.C || head[1] < 0 || head[1] >= this.R || solid.some(b => eq(b, head))) {
      this.bad(this.cellPx(this.body[0])); if (!this.done) { this.resetSnake(); this.spawnItems(); } return;
    }
    this.body.unshift(head);
    for (const it of this.items) if (eq(it.pos, head)) {
      if (it.v === this.next) { this.good(this.cellPx(head), POINTS.snake); this.next++; this.grow++; this.spawnItems(); }
      else { this.bad(this.cellPx(head)); this.items.splice(this.items.indexOf(it), 1); this.items.push({ pos: this.freeCell(), v: this.decoy() }); }
      break;
    }
    if (this.grow > 0) this.grow--; else this.body.pop();
  }
  draw(g) {
    const S = this.S, n = this.body.length;
    for (let y = 0; y < this.R; y++) for (let x = 0; x < this.C; x++) { g.fillStyle = (x + y) % 2 ? 'rgb(28,38,70)' : 'rgb(34,46,82)'; g.fillRect(this.ox + x * S, this.oy + y * S, S, S); }
    strokeRR(g, this.ox - 3, this.oy - 3, this.C * S + 6, this.R * S + 6, 4, [230, 230, 255], 3);
    for (let i = n - 1; i >= 0; i--) { const [x, y] = this.body[i]; fillRR(g, this.ox + x * S + 2, this.oy + y * S + 2, S - 4, S - 4, 9, mix([130, 255, 150], [40, 150, 95], i / Math.max(1, n - 1))); }
    const [hx, hy] = this.cellPx(this.body[0]), [dx, dy] = this.dir;
    for (const s of [-1, 1]) { const ex = hx + dx * 7 + (-dy) * 7 * s, ey = hy + dy * 7 + dx * 7 * s; circ(g, ex, ey, 5, [255, 255, 255]); circ(g, ex + dx * 2, ey + dy * 2, 2, [20, 16, 40]); }
    for (const it of this.items) {
      const [px, py] = this.cellPx(it.pos), r = 15 + Math.floor(Math.sin(this.t * 5 + it.v) * 2);
      circ(g, px, py + 3, r + 2, [14, 10, 34]); circ(g, px, py, r, PAL[it.v % 6]); circ(g, px - 5, py - 6, 3, [255, 255, 255]); text(g, it.v, 20, px, py + 1);
    }
  }
}
// ---------- общая основа для игр с вариантами ответа ----------
class QuizGame extends MiniGame {
  get shuffleOpts() { return true; }
  get bsize() { return 46; }
  label(o) { return String(o); }
  get timerFrac() { return this.time / this.limit; }
  begin() { this.solved = 0; this.fb = null; this.lock = 0; this.t = 0; this.buttons = []; this.newQuestion(); }
  newQuestion() {
    const [q, opts, corr] = this.makeQuestion(); this.q = q; this.opts = opts;
    if (this.shuffleOpts) shuffle(this.opts);
    this.ci = this.opts.findIndex(o => eq(o, corr)); this.limit = this.time = this.timeLimit(); this.fb = null; this.lock = 0;
    this.buttons = this.layout().map((r, i) => new Button(r, this.label(this.opts[i]), () => this.answer(i), 'blue', this.bsize));
  }
  answer(i) {
    if (this.lock > 0 || this.done || i >= this.buttons.length) return;
    const ok = i === this.ci; this.fb = [i, this.ci];
    const b = this.buttons[i], pos = b ? [b.r.x + b.r.w / 2, b.r.y + b.r.h / 2] : [this.area.x + this.area.w / 2, this.area.y + this.area.h / 2];
    if (ok) { this.solved++; this.lock = 0.7; this.good(pos, this.pts()); this.onCorrect(); }
    else { this.lock = 1.1; this.bad(pos); this.onWrong(); if (i < 0) this.sc.note('Время вышло!', pos); }
  }
  onCorrect() {} onWrong() {}
  onKey(k) { if (/^[1-4]$/.test(k)) this.answer(+k - 1); }
  onDown(x, y) { this.buttons.forEach(b => b.onDown(x, y)); }
  onUp(x, y) { this.buttons.slice().forEach(b => b.onUp(x, y)); }
  update(dt) {
    this.t += dt; this.buttons.forEach(b => b.update(dt));
    if (this.lock > 0) { this.lock -= dt; if (this.lock <= 0 && !this.done) this.newQuestion(); }
    else if (!this.done) { this.time -= dt; if (this.time <= 0) this.answer(-1); }
  }
  drawButtons(g) {
    this.buttons.forEach((b, i) => { b.tint = this.fb ? (i === this.fb[1] ? BTN.green : i === this.fb[0] ? BTN.red : null) : null; b.draw(g, this.t); });
  }
  distract(corr, cands, n = 3) {
    const c = shuffle([...new Set(cands)].filter(x => x !== corr)), out = c.slice(0, n);
    while (out.length < n) { const x = corr + ri(-12, 12); if (x !== corr && !out.includes(x)) out.push(x); }
    return [...out, corr];
  }
}
// ---------- 3. башня примеров ----------
class TowerGame extends QuizGame {
  constructor(sc) { super(sc); this.blocks = 0; this.drop = 0; this.cam = 0; this.ts = 0; this.BL = [[230, 100, 90], [240, 170, 70], [240, 215, 90], [110, 200, 120], [90, 170, 235], [170, 120, 225]]; this.begin(); }
  pts() { return POINTS.tower; }
  timeLimit() { return Math.max(5, 11 - 0.5 * this.level); }
  layout() { const a = this.area; return [0, 1, 2, 3].map(i => [a.x + 280 + (i % 2) * 235, a.y + 250 + Math.floor(i / 2) * 120, 225, 110]); }
  info() { return [`Этаж: ${this.blocks}`, `Уровень: ${this.level}`, 'Реши пример — башня растёт.', 'Можно жать клавиши 1–4.']; }
  makeQuestion() {
    const m = Math.min(this.level, 8), op = choice(['+', '×', ...(this.level >= 3 ? ['-'] : [])]); let a, b, corr;
    if (op === '+') { a = ri(5 + 3 * m, 20 + 8 * m); b = ri(5 + 3 * m, 20 + 8 * m); corr = a + b; }
    else if (op === '×') { a = ri(2, 4 + m); b = ri(2, 5 + m); corr = a * b; }
    else { a = ri(20 + 6 * m, 60 + 10 * m); b = ri(5, a - 5); corr = a - b; }
    const c = [-1, 1, -2, 2, -10, 10].map(d => corr + d); if (op === '×') c.push(corr + a, corr - a, corr + b, corr - b);
    return [[a, op, b], this.distract(corr, c.filter(v => v >= 0)), corr];
  }
  onCorrect() { this.blocks++; this.drop = 320; this.level = 1 + Math.floor(this.solved / 5); }
  onWrong() { this.ts = 0.5; }
  update(dt) {
    super.update(dt); this.drop = Math.max(0, this.drop - 700 * dt); this.ts = Math.max(0, this.ts - dt);
    const vis = Math.floor((this.area.h - 110) / 30); this.cam += (Math.max(0, (this.blocks - vis + 2) * 30) - this.cam) * Math.min(1, dt * 5);
  }
  draw(g) {
    const a = this.area, gx = a.x + 135, gy = a.y + a.h - 26 + Math.floor(this.cam);
    if (gy < a.y + a.h + 10) { box0(g, a.x, gy, 250, 40, [60, 150, 80]); box0(g, a.x, gy, 250, 6, [90, 190, 100]); }
    for (let i = 0; i < this.blocks; i++) {
      const y = gy - (i + 1) * 30 - (i === this.blocks - 1 ? Math.floor(this.drop) : 0);
      if (y < a.y - 30 || y > a.y + a.h) continue;
      const x = gx + Math.sin(this.t * 1.5 + i * 0.3) * Math.min(i, 15) * 0.5 + Math.sin(this.t * 60) * 6 * this.ts, c = this.BL[i % 6], rx = Math.floor(x) - 75;
      box0(g, rx, y, 150, 30, c); box0(g, rx, y, 150, 6, mix(c, [255, 255, 255], 0.4)); box0(g, rx, y + 25, 150, 5, mix(c, [0, 0, 40], 0.3));
      for (let k = 0; k < 3; k++) box0(g, rx + 22 + k * 42, y + 10, 16, 12, (i + k) % 2 ? [255, 235, 140] : [50, 50, 90]);
      strokeRR(g, rx, y, 150, 30, 0, [30, 25, 50], 2);
      if (i === this.blocks - 1) { line(g, rx + 75, y, rx + 75, y - 34, [60, 50, 70], 3); poly(g, [[rx + 77, y - 34], [rx + 103, y - 26], [rx + 77, y - 18]], [230, 60, 60]); }
    }
    const px = a.x + 280, py = a.y + 30; panel(g, px, py, 460, 170, 160, [10, 8, 40], 22, [255, 255, 255, 80]);
    const [qa, op, qb] = this.q;
    if (this.fb) text(g, `${qa} ${op} ${qb} = ${this.opts[this.ci]}`, 72, px + 230, py + 85, { color: this.fb[0] === this.fb[1] ? [120, 255, 150] : [255, 130, 120], maxw: 440 });
    else text(g, `${qa} ${op} ${qb} = ?`, 84, px + 230, py + 85, { maxw: 440 });
    this.drawButtons(g);
  }
}
const box0 = (g, x, y, w, h, c) => { g.fillStyle = col(c); g.fillRect(x, y, w, h); };
// ---------- 4. логическая последовательность ----------
class SequenceGame extends QuizGame {
  constructor(sc) { super(sc); this.begin(); }
  pts() { return POINTS.seq; }
  timeLimit() { return Math.max(7, 15 - 0.4 * this.solved); }
  layout() { const a = this.area; return [0, 1, 2, 3].map(i => [a.x + 70 + (i % 2) * 320, a.y + 330 + Math.floor(i / 2) * 130, 300, 115]); }
  info() { return [`Решено: ${this.solved}`, `Уровень: ${this.level}`, 'Найди закономерность и выбери следующее число.', 'Клавиши 1–4 тоже работают.']; }
  makeQuestion() {
    const lv = this.level = 1 + Math.floor(this.solved / 4);
    const k = choice(['arith', 'arith', 'geo', ...(lv >= 2 ? ['alt', 'sq'] : []), ...(lv >= 3 ? ['fib'] : [])]); let seq;
    if (k === 'arith') { const d = ri(2, 4 + lv * 2) * (lv >= 4 ? choice([1, -1]) : 1), a = ri(1, 15) + (d < 0 ? Math.abs(d) * 5 : 0); seq = Array.from({ length: 6 }, (_, i) => a + d * i); }
    else if (k === 'geo') { const r = ri(2, 3 + (lv >= 5 ? 1 : 0)), a = ri(1, 4); seq = Array.from({ length: 6 }, (_, i) => a * Math.pow(r, i)); }
    else if (k === 'alt') { const s = ri(5, 20), p = ri(3, 9), q = ri(1, p - 1); seq = [s]; for (let i = 0; i < 5; i++) seq.push(seq[seq.length - 1] + (i % 2 === 0 ? p : -q)); }
    else if (k === 'sq') { const n0 = ri(1, 6); seq = Array.from({ length: 6 }, (_, i) => (n0 + i) * (n0 + i)); }
    else { seq = [ri(1, 4), ri(1, 5)]; for (let i = 0; i < 4; i++) seq.push(seq[seq.length - 1] + seq[seq.length - 2]); }
    const corr = seq[5], st = seq[5] - seq[4]; this.seq = seq.slice(0, 5);
    return [this.seq, this.distract(corr, [-1, 1, -2, 2, 3, -3, st, -st, seq[4] + 1].map(d => corr + d)), corr];
  }
  draw(g) {
    const a = this.area; text(g, 'Какое число следующее?', 38, a.x + a.w / 2, a.y + 40);
    for (let i = 0; i < 6; i++) {
      const last = i === 5; let rx = a.x + 30 + i * 120, ry = a.y + 100;
      let c = last ? [255, 215, 90] : [240, 235, 255]; if (last && this.fb) c = this.fb[0] === this.fb[1] ? [120, 235, 140] : [255, 130, 120];
      fillRR(g, rx, ry + 7, 100, 110, 14, [12, 8, 36]); if (last && !this.fb) ry -= Math.sin(this.t * 4) * 5;
      fillRR(g, rx, ry, 100, 110, 14, c); strokeRR(g, rx, ry, 100, 110, 14, [60, 40, 110], 3);
      const v = last ? (this.fb ? this.opts[this.ci] : '?') : this.seq[i];
      text(g, v, String(v).length < 4 ? 46 : 36, rx + 50, ry + 55, { color: [50, 30, 90], shadow: false });
      if (i < 5) poly(g, [[rx + 103, ry + 47], [rx + 115, ry + 55], [rx + 103, ry + 63]], [255, 255, 255]);
    }
    this.drawButtons(g);
  }
}
// ---------- 5. быстрый счёт (цифры можно вводить экранной клавиатурой) ----------
class CalcGame extends MiniGame {
  constructor(sc) { super(sc); this.touch = 'num'; this.solved = 0; this.t = 0; this.newQuestion(); }
  get timerFrac() { return this.time / this.limit; }
  newQuestion() {
    this.level = 1 + Math.floor(this.solved / 4); const [a, op, b, ans] = arith(this.level, ['+', '×', ...(this.level >= 2 ? ['-'] : [])]);
    this.q = [a, op, b]; this.ans = ans; this.limit = this.time = Math.max(4.5, 10 - 0.4 * this.solved); this.typed = ''; this.fb = null; this.lock = 0;
  }
  info() { return [`Решено: ${this.solved}`, `Уровень: ${this.level}`, 'Вводи ответ цифрами, ОК — отправить.', 'Чем быстрее ответ, тем больше очков (1–3).']; }
  submit() {
    if (this.lock > 0 || this.done || !this.typed) return;
    const pos = [this.area.x + this.area.w / 2, this.area.y + 340];
    if (+this.typed === this.ans) { this.solved++; this.fb = 'ok'; this.lock = 0.6; this.good(pos, POINTS.calc + Math.min(2, Math.floor(3 * this.time / this.limit))); }
    else { this.fb = 'bad'; this.lock = 1.2; this.bad(pos); }
  }
  onKey(k) {
    if (this.lock > 0 || this.done) return;
    if (k === 'backspace') this.typed = this.typed.slice(0, -1);
    else if (k === 'enter') this.submit();
    else if (/^\d$/.test(k) && this.typed.length < 5) { this.typed += k; if (this.typed.length >= String(this.ans).length) this.submit(); }
  }
  update(dt) {
    this.t += dt;
    if (this.lock > 0) { this.lock -= dt; if (this.lock <= 0 && !this.done) this.newQuestion(); return; }
    this.time -= dt;
    if (this.time <= 0 && !this.done) { this.fb = 'bad'; this.lock = 1.2; this.bad([this.area.x + this.area.w / 2, this.area.y + this.area.h / 2]); this.sc.note('Время вышло!', [this.area.x + this.area.w / 2, this.area.y + this.area.h / 2]); }
  }
  draw(g) {
    const a = this.area; panel(g, a.x + 60, a.y + 50, 640, 200, 160, [10, 8, 40], 22, [255, 255, 255, 80]);
    text(g, `${this.q[0]} ${this.q[1]} ${this.q[2]} =`, 96, a.x + 380, a.y + 150);
    const bx = a.x + 230, by = a.y + 290, c = { ok: [160, 255, 170], bad: [255, 150, 140] }[this.fb] || [250, 246, 255];
    fillRR(g, bx, by + 7, 300, 120, 18, [12, 8, 36]); fillRR(g, bx, by, 300, 120, 18, c); strokeRR(g, bx, by, 300, 120, 18, [60, 40, 110], 4);
    text(g, this.typed + ((this.t * 2) % 2 < 1 && !this.fb ? '|' : ''), 80, bx + 150, by + 60, { color: [50, 30, 90], shadow: false });
    if (this.fb === 'bad') text(g, `Ответ: ${this.ans}`, 46, a.x + 380, a.y + 460, { color: [120, 255, 150] });
    else text(g, VCS.touch ? 'Жми цифры справа' : 'Печатай цифры на клавиатуре', 28, a.x + 380, a.y + 460, { color: [200, 210, 245] });
  }
}
// ---------- 6. память (пары) ----------
const MATH_PAIRS = [['2×6', '12'], ['3×7', '21'], ['9+8', '17'], ['5×5', '25'], ['40÷5', '8'], ['6×7', '42'], ['15+9', '24'], ['8×8', '64']];
class MemoryGame extends MiniGame {
  constructor(sc) { super(sc); this.t = 0; this.clear = 0; this.newLevel(); }
  get timerFrac() { return this.time / this.limit; }
  newLevel() {
    const a = this.area, pairs = { 1: 6, 2: 8 }[this.level] || 10;
    const chosen = sample([...MATH_PAIRS.map(p => ['m', p]), ...['circle', 'square', 'triangle', 'star', 'diamond'].map(k => ['s', k])], pairs), cards = [];
    chosen.forEach(([kind, v], pid) => {
      const c = PAL[pid % 6], faces = kind === 'm' ? [['t', v[0], c], ['t', v[1], c]] : [['s', v, c], ['s', v, c]];
      faces.forEach(f => cards.push({ pid, face: f }));
    });
    shuffle(cards);
    const n = cards.length, cols = n <= 16 ? 4 : 5, rows = Math.ceil(n / cols);
    const x0 = a.x + Math.floor((a.w - (cols * 120 + (cols - 1) * 14)) / 2), y0 = a.y + 10 + Math.floor((a.h - 10 - (rows * 120 + (rows - 1) * 14)) / 2);
    cards.forEach((c, i) => Object.assign(c, { rect: R(x0 + (i % cols) * 134, y0 + Math.floor(i / cols) * 134, 120, 120), f: 0, open: false, done: false }));
    this.cards = cards; this.sel = []; this.mis = 0; this.moves = 0; this.pairs = pairs; this.limit = this.time = pairs * 7 + 10;
  }
  info() { return ['Найди пары: пример и его ответ или две одинаковые фигуры.', `Уровень: ${this.level}`, `Ходов: ${this.moves}`, 'Не успел за время — минус жизнь.']; }
  onDown(x, y) {
    if (this.mis > 0 || this.sel.length >= 2 || this.clear > 0) return;
    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i];
      if (inR(x, y, c.rect) && !c.open) {
        c.open = true; this.sel.push(i); AUD.play('click');
        if (this.sel.length === 2) {
          this.moves++; const [p, q] = this.sel.map(j => this.cards[j]);
          if (p.pid === q.pid) { p.done = q.done = true; this.sel = []; this.good([q.rect.x + 60, q.rect.y + 60], POINTS.memory); if (this.cards.every(k => k.done)) this.clear = 0.8; }
          else this.mis = 0.9;
        }
        break;
      }
    }
  }
  update(dt) {
    this.t += dt; for (const c of this.cards) c.f += ((c.open ? 1 : 0) - c.f) * Math.min(1, dt * 14);
    if (this.clear > 0) {
      this.clear -= dt;
      if (this.clear <= 0) {
        const bonus = Math.floor(Math.max(0, this.pairs - (this.moves - this.pairs)) / 2) + Math.floor(4 * this.time / this.limit);
        this.score += bonus; this.sc.note(`Уровень ${this.level}! +${bonus}`, [this.area.x + this.area.w / 2, this.area.y + this.area.h / 2]); this.level++; this.newLevel();
      }
      return;
    }
    if (this.mis > 0) { this.mis -= dt; if (this.mis <= 0) { this.sel.forEach(j => this.cards[j].open = false); this.sel = []; } }
    this.time -= dt;
    if (this.time <= 0 && !this.done) { this.bad([this.area.x + this.area.w / 2, this.area.y + this.area.h / 2]); this.sc.note('Время вышло!', [this.area.x + this.area.w / 2, this.area.y + this.area.h / 2]); if (!this.done) this.newLevel(); }
  }
  draw(g) {
    for (const c of this.cards) {
      const r = c.rect, k = Math.abs(Math.cos(c.f * Math.PI)), w = Math.max(6, Math.floor(r.w * k)), x = r.x + (r.w - w) / 2;
      fillRR(g, x, r.y + 6, w, r.h, 14, [14, 10, 34]);
      if (c.f < 0.5) { fillRR(g, x, r.y, w, r.h, 14, [70, 100, 215]); strokeRR(g, x, r.y, w, r.h, 14, [30, 45, 130], 4); if (k > 0.8) text(g, '?', 64, r.x + 60, r.y + 60, { color: [190, 210, 255] }); }
      else {
        fillRR(g, x, r.y, w, r.h, 14, c.done ? [225, 255, 225] : [250, 246, 255]); strokeRR(g, x, r.y, w, r.h, 14, c.done ? [90, 210, 120] : [80, 60, 140], 4);
        const [kind, v, cc] = c.face;
        if (k > 0.8) { if (kind === 's') drawShape(g, v, r.x + 60, r.y + 60, 32, cc); else text(g, v, v.length < 3 ? 52 : 40, r.x + 60, r.y + 60, { color: mix(cc, [0, 0, 40], 0.45), shadow: false }); }
      }
    }
  }
}
// ---------- 7. дроби и доли ----------
class FracGame extends QuizGame {
  constructor(sc) { super(sc); this.mode = 'a'; this.begin(); }
  pts() { return POINTS.frac; }
  timeLimit() { return Math.max(7, 14 - 0.3 * this.solved); }
  label(o) { return this.mode === 'b' ? '' : `${o[0]}/${o[1]}`; }
  layout() {
    const a = this.area;
    return this.mode === 'a' ? [0, 1, 2, 3].map(i => [a.x + 70 + (i % 2) * 320, a.y + 350 + Math.floor(i / 2) * 115, 300, 100]) : [0, 1, 2, 3].map(i => [a.x + 120 + (i % 2) * 270, a.y + 235 + Math.floor(i / 2) * 185, 250, 170]);
  }
  info() { return [`Решено: ${this.solved}`, `Уровень: ${this.level}`, 'Дробь: сколько частей закрашено / на сколько частей поделён круг.', 'Клавиши 1–4 тоже работают.']; }
  makeQuestion() {
    const lv = this.level = 1 + Math.floor(this.solved / 4), range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
    const n = choice(lv === 1 ? [2, 3, 4] : lv === 2 ? range(2, 6) : lv < 5 ? range(2, 8) : range(3, 12)), k = ri(1, n - 1), corr = [k, n];
    this.mode = lv < 2 || Math.random() < 0.5 ? 'a' : 'b';
    const cands = [[k - 2, n], [k - 1, n], [k + 1, n], [k + 2, n], [k, n - 1], [k, n + 1], [k, n + 2], [n - k, n]]; let out = [];
    for (const c of cands) if (c[0] >= 1 && c[0] < c[1] && c[0] * n !== k * c[1] && !out.some(o => eq(o, c))) out.push(c);
    out = shuffle(out).slice(0, 3);
    while (out.length < 3) { const n2 = ri(2, Math.max(5, n)), c = [ri(1, n2 - 1), n2]; if (c[0] * n !== k * c[1] && !out.some(o => eq(o, c))) out.push(c); }
    return [corr, [...out, corr], corr];
  }
  draw(g) {
    const a = this.area, [k, n] = this.q;
    if (this.mode === 'a') { text(g, 'Какая часть круга закрашена?', 38, a.x + a.w / 2, a.y + 36); drawPie(g, a.x + a.w / 2, a.y + 205, 122, k, n); }
    else { text(g, 'Найди круг с такой долей:', 38, a.x + a.w / 2, a.y + 36); text(g, `${k}/${n}`, 120, a.x + a.w / 2, a.y + 135); }
    this.drawButtons(g);
    if (this.mode === 'b') this.buttons.forEach((b, i) => drawPie(g, b.r.x + b.r.w / 2, b.r.y + b.r.h / 2, 62, this.opts[i][0], this.opts[i][1]));
  }
}
// ---------- 8. сравнение чисел ----------
class CmpGame extends QuizGame {
  constructor(sc) { super(sc); this.begin(); }
  get shuffleOpts() { return false; }
  get bsize() { return 90; }
  pts() { return POINTS.cmp; }
  timeLimit() { return Math.max(2.8, 6.5 - 0.25 * this.solved); }
  layout() { const a = this.area; return [0, 1, 2].map(i => [a.x + 15 + i * 250, a.y + 390, 230, 140]); }
  info() { return [`Решено: ${this.solved}`, `Уровень: ${this.level}`, 'Нажми <, = или > (клавиши 1–3 или стрелки влево, вниз, вправо).']; }
  makeQuestion() {
    const lv = this.level = 1 + Math.floor(this.solved / 5), L = ri(8, 30 + 12 * Math.min(lv, 8)); let rel = choice(['<', '=', '>', '<', '>']);
    const d = ri(1, Math.max(2, 12 - 2 * lv)); let Rr = rel === '=' ? L : rel === '<' ? L + d : L - d;
    if (Rr < 1) { Rr = L + d; rel = '<'; }
    return [[exprFor(L, lv), exprFor(Rr, lv)], ['<', '=', '>'], rel];
  }
  onKey(k) { const i = { left: 0, down: 1, right: 2 }[k]; if (i !== undefined) this.answer(i); else super.onKey(k); }
  draw(g) {
    const a = this.area, [l, r] = this.q; panel(g, a.x + 15, a.y + 60, 730, 240, 160, [10, 8, 40], 22, [255, 255, 255, 80]);
    text(g, l, l.length < 5 ? 76 : 56, a.x + 170, a.y + 180, { maxw: 290 }); text(g, r, r.length < 5 ? 76 : 56, a.x + 590, a.y + 180, { maxw: 290 });
    const sign = this.fb ? this.opts[this.ci] : '?', c = !this.fb ? [255, 215, 90] : this.fb[0] === this.fb[1] ? [120, 255, 150] : [255, 130, 120];
    text(g, sign, 110, a.x + a.w / 2, a.y + 180, { color: c }); this.drawButtons(g);
  }
}
// ================= игры с персонажем =================
// герой игрока: бегает, прыгает, стреляет, радуется. рисуется выбранным в магазине спрайтом
class Player {
  constructor(app, x, y, size = 64) {
    this.size = size; this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.face = 1; this.t = 0; this.air = false; this.shootT = 0; this.hurtT = 0; this.cheerT = 0;
    this.img = scaleTo(app.assets.chars[app.save.d.char], size, size);
    this.flip = surf(size, size); this.flip.g.translate(size, 0); this.flip.g.scale(-1, 1); this.flip.g.drawImage(this.img, 0, 0);
  }
  center() { return [this.x, this.y - this.size * 0.45]; }
  cheer() { this.cheerT = 0.4; }
  hurt() { this.hurtT = 0.6; }
  update(dt) {
    this.t += dt; this.shootT = Math.max(0, this.shootT - dt); this.hurtT = Math.max(0, this.hurtT - dt); this.cheerT = Math.max(0, this.cheerT - dt);
    if (this.vx > 20) this.face = 1; else if (this.vx < -20) this.face = -1;
  }
  draw(g, ox = 0, oy = 0) {
    const sz = this.size, moving = Math.hypot(this.vx, this.vy) > 30;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(this.x + ox, this.y + oy, sz * 0.4, 7, 0, 0, 6.283); g.fill();
    if (this.hurtT > 0 && Math.floor(this.t * 20) % 2) return;
    const bob = moving && !this.air ? Math.abs(Math.sin(this.t * 16)) * 4 : 0, hop = this.cheerT > 0 ? Math.sin((0.4 - this.cheerT) / 0.4 * Math.PI) * 14 : 0, shake = this.hurtT > 0 ? Math.sin(this.t * 60) * 5 : 0;
    g.save(); g.translate(this.x + ox + shake, this.y + oy - bob - hop);
    if (this.air) g.scale(0.9, 1.12); else if (moving) g.rotate(Math.sin(this.t * 16) * 6 * Math.PI / 180);
    g.drawImage(this.face > 0 ? this.img : this.flip, -sz / 2, -sz); g.restore();
    if (this.shootT > 0) circ(g, this.x + ox, this.y + oy - sz, 9, [255, 235, 100]);
  }
}
// питомец просто летает рядом с героем, без подсказок
class Pet {
  constructor(app, player) { this.p = player; this.t = 0; this.img = scaleTo(app.assets.pets[app.save.d.pet], 54, 54); this.x = player.x + 55; this.y = player.y - 80; }
  update(dt) {
    this.t += dt; const p = this.p, gx = p.x - p.face * p.size * 0.85, gy = p.y - p.size * 1.05 + Math.sin(this.t * 3.2) * 8;
    this.x += (gx - this.x) * Math.min(1, dt * 3); this.y += (gy - this.y) * Math.min(1, dt * 3);
  }
  draw(g, ox = 0, oy = 0) { g.drawImage(this.img, this.x + ox - 27, this.y + oy - 27); }
}
class HeroGame extends MiniGame {
  constructor(sc, psize = 64) {
    super(sc); this.hero = true; this.t = 0; this.target = null; this.down = false; this.clickMove = false; this.topPad = 70;
    const a = this.area; this.player = new Player(sc.app, a.x + a.w / 2, a.y + a.h - 40, psize); this.pet = new Pet(sc.app, this.player);
  }
  onKey() { this.target = null; }
  onDown(x, y) { this.down = true; if (this.clickMove) this.target = [x, y]; }
  onMove(x, y) { if (this.down && this.clickMove) this.target = [x, y]; }
  onUp() { this.down = false; }
  axis() { return [(held('right', 'd') ? 1 : 0) - (held('left', 'a') ? 1 : 0), (held('down', 's') ? 1 : 0) - (held('up', 'w') ? 1 : 0)]; }
  tick(dt) { this.t += dt; this.player.update(dt); this.pet.update(dt); }
  // свободное движение по полю: клавишами или за пальцем (чем дальше палец, тем быстрее бежим)
  move2d(dt, speed = 250) {
    const p = this.player, a = this.area; let [vx, vy] = this.axis(), sp = speed;
    if (!vx && !vy && this.target) {
      const c = p.center(), dx = this.target[0] - c[0], dy = this.target[1] - c[1], d = Math.hypot(dx, dy);
      if (d > 6) { vx = dx / d; vy = dy / d; sp = Math.min(speed * clamp(d / 120, 0.6, 2.4), d / dt); } else this.target = null;
    }
    const l = Math.hypot(vx, vy); if (l) { vx /= l; vy /= l; }
    p.vx = vx * sp; p.vy = vy * sp; p.x = clamp(p.x + p.vx * dt, a.x + 30, a.x + a.w - 30); p.y = clamp(p.y + p.vy * dt, a.y + this.topPad + p.size, a.y + a.h - 8);
  }
  banner(g, s, c = [255, 255, 255]) { const a = this.area; panel(g, a.x + 20, a.y + 8, a.w - 40, 56, 170, [10, 8, 40], 18, [255, 255, 255, 80]); text(g, s, 34, a.x + a.w / 2, a.y + 36, { color: c, maxw: a.w - 60 }); }
  drawActors(g, ox = 0, oy = 0) { this.player.draw(g, ox, oy); this.pet.draw(g, ox, oy); }
  place(n, dist = 90, top = 120, avoid = null) {
    const a = this.area, pts = [];
    for (let tries = 0; tries < 2000 && pts.length < n; tries++) {
      const q = [ri(a.x + 50, a.x + a.w - 50), ri(a.y + top, a.y + a.h - 50)], d = tries < 800 ? dist : dist * 0.6;
      if (pts.every(o => Math.hypot(q[0] - o[0], q[1] - o[1]) > d) && (!avoid || Math.hypot(q[0] - avoid[0], q[1] - avoid[1]) > 110)) pts.push(q);
    }
    return pts;
  }
}
// ---------- 9. прыжки с примерами (платформер, на весь раунд 60 секунд) ----------
class JumpGame extends HeroGame {
  constructor(sc) {
    super(sc); this.touch = 'lrj'; this.controls = ['←/→ или A/D — идти', 'Пробел, ↑ или W — прыжок', 'Прыгни на платформу с верным ответом'];
    const a = this.area; this.floor = a.y + a.h - 70; this.solved = 0; this.slide = 0; this.pen = false; this.limit = this.time = 60;
    this.cur = R(a.x + 30, this.floor, 700, 26); this.player.x = a.x + a.w / 2; this.player.y = this.floor; this.newRow();
  }
  get timerFrac() { return this.time / this.limit; }
  newRow() {
    const lv = this.level = 1 + Math.floor(this.solved / 5), [x, op, y, ans] = arith(lv, ['+', '×', ...(lv >= 2 ? ['-'] : [])]);
    this.q = `${x} ${op} ${y} = ?`; this.ans = ans; const vals = shuffle([ans, ...wrongs(ans, 2, [x, y])]), a = this.area;
    this.plats = vals.map((v, i) => ({ r: R([a.x + 120, a.x + a.w / 2, a.x + a.w - 120][i] - 80, this.floor - 170 - 19, 160, 38), v, fall: 0, wrong: false, dead: false }));
  }
  info() { return [`Решено: ${this.solved}`, `Уровень: ${this.level}`, 'Неверная платформа рассыпается, а ты теряешь жизнь.', 'Раунд — 60 секунд.']; }
  land(pl) {
    const r = pl.r, p = this.player;
    if (pl.v === this.ans) { this.solved++; this.good([r.x + r.w / 2, r.y + r.h / 2], POINTS.jump); this.slide = -(this.floor - r.y); p.y = this.floor; this.newRow(); }
    else { pl.wrong = true; pl.fall = 0.4; this.pen = true; this.bad([r.x + r.w / 2, r.y + r.h / 2]); }
  }
  update(dt) {
    this.tick(dt); const p = this.player, a = this.area; this.time -= dt;
    if (this.time <= 0) { this.done = true; return; }
    this.slide += (0 - this.slide) * Math.min(1, dt * 7); p.vx = this.axis()[0] * 290;
    if (held('space', 'up', 'w') && !p.air) { p.vy = -880; AUD.play('jump'); }
    p.vy += 2000 * dt; const old = p.y; p.x = clamp(p.x + p.vx * dt, a.x + 20, a.x + a.w - 20); p.y += p.vy * dt; p.air = true;
    for (const pl of this.plats) if (pl.wrong && !pl.dead) { pl.fall -= dt; if (pl.fall <= 0) pl.dead = true; }
    if (p.vy >= 0) {
      for (const [r, pl] of [[this.cur, null], ...this.plats.filter(q => !q.dead).map(q => [q.r, q])]) {
        if (r.x - 8 <= p.x && p.x <= r.x + r.w + 8 && old <= r.y + 4 && p.y >= r.y) {
          p.y = r.y; p.vy = 0; p.air = false;
          if (pl === null) this.pen = false; else if (!pl.wrong) this.land(pl);
          break;
        }
      }
    }
    if (p.y > a.y + a.h + 40) { if (!this.pen) this.bad([p.x, p.y]); this.pen = false; p.x = this.cur.x + this.cur.w / 2; p.y = this.cur.y; p.vx = p.vy = 0; }
  }
  plank(g, r, c, v) {
    fillRR(g, r.x, r.y + 6, r.w, r.h, 10, [14, 10, 34]); fillRR(g, r.x, r.y, r.w, r.h, 10, c); fillRR(g, r.x + 6, r.y + 3, r.w - 12, 5, 3, mix(c, [255, 255, 255], 0.4)); strokeRR(g, r.x, r.y, r.w, r.h, 10, mix(c, [0, 0, 40], 0.45), 3);
    if (v !== null) text(g, v, 32, r.x + r.w / 2, r.y + r.h / 2);
  }
  draw(g) {
    const s = Math.floor(this.slide); this.banner(g, this.q); this.plank(g, R(this.cur.x, this.cur.y + s, this.cur.w, this.cur.h), [110, 170, 80], null);
    this.plats.forEach((pl, i) => {
      if (pl.dead) return; let x = pl.r.x, y = pl.r.y + s; if (pl.wrong) { y += (0.4 - pl.fall) * 300; x += Math.sin(this.t * 50) * 4; }
      this.plank(g, R(x, y, pl.r.w, pl.r.h), PAL[(i + 1) % 6], pl.v);
    });
    this.drawActors(g, 0, s);
  }
}
// ---------- 10. ловец чисел ----------
class CatchGame extends HeroGame {
  constructor(sc) {
    super(sc); this.touch = 'lr'; this.controls = ['←/→ или A/D — бег', 'Или веди героя пальцем / мышью', 'Лови числа по правилу сверху'];
    const a = this.area; this.floor = a.y + a.h - 20; this.items = []; this.spawn = 0.5; this.caught = 0; this.ri = 0; this.mx = null; this.limit = this.time = 60; this.player.x = a.x + a.w / 2; this.player.y = this.floor;
  }
  get timerFrac() { return this.time / this.limit; }
  rule() { return NUM_RULES[this.ri]; }
  info() { return [`Правило: ${this.rule()[0]}`, `Поймано: ${this.caught}`, 'Неверное или пропущенное верное число — минус жизнь.']; }
  onKey(k) { this.mx = null; }
  onDown(x, y) { this.down = true; this.mx = x; }
  onMove(x, y) { if (this.down || !VCS.touch) this.mx = x; }
  update(dt) {
    this.tick(dt); const p = this.player, a = this.area, ax = this.axis()[0];
    if (ax) p.vx = ax * 380; else if (this.mx !== null && Math.abs(this.mx - p.x) > 6) p.vx = clamp((this.mx - p.x) * 9, -560, 560); else p.vx = 0;
    p.x = clamp(p.x + p.vx * dt, a.x + 40, a.x + a.w - 40); this.time -= dt;
    if (this.time <= 0) { this.done = true; return; }
    this.spawn -= dt; const fn = this.rule()[1];
    if (this.spawn <= 0) { this.spawn = Math.max(0.7, 1.35 - 0.012 * this.score); this.items.push({ x: ri(a.x + 40, a.x + a.w - 40), y: a.y + 70, v: randNum(fn, Math.random() < 0.45), vy: rnd(120, 170) + this.score * 2 }); }
    const br = R(p.x - 40, p.y - p.size - 10, 80, p.size + 20);
    for (const it of this.items.slice()) {
      it.y += it.vy * dt;
      if (inR(it.x, it.y, br)) {
        this.items.splice(this.items.indexOf(it), 1);
        if (fn(it.v)) { this.caught++; this.good([it.x, it.y], POINTS.catch); if (this.caught % 8 === 0) { this.ri = (this.ri + 1) % NUM_RULES.length; this.sc.note('Новое правило: ' + this.rule()[0], [a.x + a.w / 2, a.y + a.h / 2]); } }
        else this.bad([it.x, it.y]);
      } else if (it.y > this.floor + 30) {
        this.items.splice(this.items.indexOf(it), 1);
        if (fn(it.v)) { this.bad([it.x, this.floor]); this.sc.note('Пропустил!', [a.x + a.w / 2, a.y + a.h / 2]); }
      }
    }
  }
  draw(g) { this.banner(g, 'Лови: ' + this.rule()[0], [255, 235, 120]); for (const it of this.items) ball(g, it.x, it.y, it.v, PAL[it.v % 6], 26); this.drawActors(g); }
}
// ---------- 11. собери по порядку ----------
class OrderGame extends HeroGame {
  constructor(sc) {
    super(sc); this.clickMove = true; this.touch = 'dpad'; this.controls = ['Стрелки/WASD или палец — бег', 'Собирай числа по порядку 1→2→3…', 'Чужое число — штраф']; this.inv = 0; this.newLevel();
  }
  newLevel() {
    const a = this.area; this.n = Math.min(5 + this.level, 12); this.next = 1; this.limit = this.time = this.n * 3.5 + 8;
    this.items = this.place(this.n, 90, 90, [a.x + a.w / 2, a.y + a.h - 40]).map((q, i) => ({ x: q[0], y: q[1], v: i + 1 }));
    this.player.x = a.x + a.w / 2; this.player.y = a.y + a.h - 40; this.target = null;
  }
  get timerFrac() { return this.time / this.limit; }
  info() { return [`Следующее число: ${this.next}`, `Уровень: ${this.level}`, 'Время на уровень ограничено.']; }
  update(dt) {
    this.tick(dt); this.inv = Math.max(0, this.inv - dt); this.move2d(dt, 270); this.time -= dt; const a = this.area;
    if (this.time <= 0) { this.bad([a.x + a.w / 2, a.y + a.h / 2]); this.sc.note('Время вышло!', [a.x + a.w / 2, a.y + a.h / 2]); if (!this.done) this.newLevel(); return; }
    const c = this.player.center();
    for (const it of this.items.slice()) {
      if (Math.hypot(it.x - c[0], it.y - c[1]) < 42) {
        if (it.v === this.next) {
          this.items.splice(this.items.indexOf(it), 1); this.next++; this.good([it.x, it.y], POINTS.order); AUD.play('coin');
          if (this.next > this.n) { this.score += 2; this.sc.note(`Уровень ${this.level}! +2`, [a.x + a.w / 2, a.y + a.h / 2]); this.level++; this.newLevel(); return; }
        } else if (this.inv <= 0) {
          this.inv = 1; this.bad([it.x, it.y]); const ax = c[0] - it.x, ay = c[1] - it.y, l = Math.hypot(ax, ay);
          if (l) { this.player.x += ax / l * 70; this.player.y += ay / l * 70; }
        }
      }
    }
  }
  draw(g) { this.banner(g, `Собери по порядку: следующее — ${this.next}`); for (const it of this.items) ball(g, it.x, it.y, it.v, PAL[it.v % 6], 28); this.drawActors(g); }
}
// ---------- 12. стрелок по ответам (палец двигает героя и стреляет сам, плюс кнопка огня) ----------
class ShootGame extends HeroGame {
  constructor(sc) {
    super(sc); this.touch = 'lrf'; this.controls = ['←/→ или A/D (или мышь) — двигаться', 'Пробел или клик — выстрел', 'Стреляй только по верному ответу'];
    const a = this.area; this.floor = a.y + a.h - 20; this.bullets = []; this.cd = 0; this.solved = 0; this.mx = null; this.player.x = a.x + a.w / 2; this.player.y = this.floor; this.newQuestion();
  }
  newQuestion() {
    const a = this.area, lv = this.level = 1 + Math.floor(this.solved / 4), [x, op, y, ans] = arith(lv, ['+', '×', ...(lv >= 2 ? ['-'] : [])]);
    this.q = `${x} ${op} ${y} = ?`; this.ans = ans; this.bullets = [];
    this.targets = shuffle([ans, ...wrongs(ans, 3, [x, y])]).map((v, i) => ({ x: a.x + 95 + i * 190, y: a.y + 130 - ri(0, 50), v, vy: 38 + lv * 5 + rnd(0, 10), ph: rnd(0, 6) }));
  }
  tx(t) { return t.x + Math.sin(this.t * 1.5 + t.ph) * 25; }
  info() { return [`Решено: ${this.solved}`, `Уровень: ${this.level}`, 'Верная мишень долетела до тебя — минус жизнь.']; }
  shoot() { if (this.cd <= 0 && !this.done) { this.bullets.push([this.player.x, this.player.y - 70]); this.cd = 0.28; this.player.shootT = 0.15; AUD.play('shoot'); } }
  onKey(k) { this.mx = null; if (k === 'space') this.shoot(); }
  onDown(x, y) { this.down = true; this.mx = x; if (!VCS.touch) this.shoot(); }
  onMove(x, y) { if (this.down || !VCS.touch) this.mx = x; }
  update(dt) {
    this.tick(dt); const p = this.player, a = this.area, ax = this.axis()[0];
    if (ax) p.vx = ax * 400; else if (this.mx !== null && Math.abs(this.mx - p.x) > 6) p.vx = clamp((this.mx - p.x) * 9, -560, 560); else p.vx = 0;
    p.x = clamp(p.x + p.vx * dt, a.x + 40, a.x + a.w - 40); this.cd -= dt;
    if (held('space') || (this.down && VCS.touch)) this.shoot();
    for (const b of this.bullets) b[1] -= 720 * dt; this.bullets = this.bullets.filter(b => b[1] > a.y + 60);
    for (const t of this.targets) t.y += t.vy * dt;
    for (const b of this.bullets.slice()) {
      const hit = this.targets.find(t => Math.hypot(b[0] - this.tx(t), b[1] - t.y) < 42); if (!hit) continue;
      this.bullets.splice(this.bullets.indexOf(b), 1); this.targets.splice(this.targets.indexOf(hit), 1); const pos = [this.tx(hit), hit.y];
      if (hit.v === this.ans) { this.solved++; this.good(pos, POINTS.shoot); this.newQuestion(); break; }
      this.bad(pos);
    }
    for (const t of this.targets.slice()) if (t.y > this.floor - 70) {
      this.targets.splice(this.targets.indexOf(t), 1);
      if (t.v === this.ans) { this.bad([this.tx(t), t.y]); if (!this.done) this.newQuestion(); break; }
    }
  }
  draw(g) {
    this.banner(g, this.q); for (const t of this.targets) ball(g, this.tx(t), t.y, t.v, PAL[t.v % 6], 36);
    for (const b of this.bullets) fillRR(g, b[0] - 3, b[1] - 10, 6, 20, 3, [255, 235, 100]);
    this.drawActors(g);
  }
}
// ---------- 13. прыжки: таблица умножения (тыкаешь пальцем прямо по камню) ----------
class MultJumpGame extends HeroGame {
  constructor(sc) {
    super(sc); this.touch = 'none'; this.controls = ['Клавиши 1, 2, 3 (или A, S, D) или тап по камню', 'Выбери камень с верным ответом', 'Неверный — герой падает в воду'];
    const a = this.area; this.ground = a.y + 430; this.x0 = a.x + 110; this.solved = 0; this.state = 'wait'; this.st = 0; this.sel = null; this.scroll = 0; this.newQuestion();
  }
  stone(i) { return R(this.area.x + 290 + i * 150, this.ground + 20, 120, 44); }
  get timerFrac() { return this.time / this.limit; }
  newQuestion() {
    const lv = this.level = 1 + Math.floor(this.solved / 4), x = ri(2, Math.min(9, 4 + lv)), y = ri(2, lv < 3 ? 9 : 12);
    this.q = `${x} × ${y} = ?`; this.ans = x * y; this.opts = shuffle([this.ans, ...wrongs(this.ans, 2, [x, y])]); this.limit = this.time = Math.max(4.5, 9 - 0.3 * this.solved);
    this.state = 'wait'; this.st = 0; this.sel = null; this.player.x = this.x0; this.player.y = this.ground; this.player.air = false; this.player.vx = this.player.vy = 0;
  }
  info() { return [`Решено: ${this.solved}`, `Уровень: ${this.level}`, 'Таблица умножения: успей за время.']; }
  choose(i) { if (this.state === 'wait') { this.sel = i; this.state = 'jump'; this.st = 0; AUD.play('jump'); } }
  onKey(k) { const i = { '1': 0, '2': 1, '3': 2, a: 0, s: 1, d: 2 }[k]; if (i !== undefined) this.choose(i); }
  onDown(x, y) {
    let best = -1, bd = 1e9;
    for (let i = 0; i < 3; i++) { const r = this.stone(i), d = Math.abs(x - (r.x + r.w / 2)); if (d < 85 && y > this.ground - 150 && d < bd) { best = i; bd = d; } }
    if (best >= 0) this.choose(best);
  }
  onMove() {} onUp() {}
  update(dt) {
    this.tick(dt); const p = this.player, a = this.area;
    if (this.state === 'wait') {
      this.time -= dt;
      if (this.time <= 0) { this.state = 'slip'; this.st = 0; this.bad([p.x, p.y]); this.sc.note('Время вышло!', [a.x + a.w / 2, a.y + a.h / 2]); }
    } else if (this.state === 'jump') {
      this.st += dt / 0.75; const r = this.stone(this.sel), t = Math.min(1, this.st);
      p.x = lerp(this.x0, r.x + r.w / 2, t); p.y = lerp(this.ground, r.y, t) - 4 * 130 * t * (1 - t); p.air = true; p.vx = 200;
      if (this.st >= 1) {
        p.air = false; p.vx = 0; this.st = 0;
        if (this.opts[this.sel] === this.ans) { this.state = 'ok'; this.solved++; this.good([r.x + r.w / 2, r.y], POINTS.mult); } else { this.state = 'fall'; this.bad([r.x + r.w / 2, r.y]); }
      }
    } else if (this.state === 'ok') { this.st += dt; this.scroll += 260 * dt; if (this.st > 0.7) this.newQuestion(); }
    else if (this.state === 'fall') { this.st += dt; p.y += 420 * dt * this.st; if (this.st > 1 && !this.done) this.newQuestion(); }
    else if (this.state === 'slip') { this.st += dt; if (this.st > 0.8 && !this.done) this.newQuestion(); }
  }
  draw(g) {
    const a = this.area, gr = this.ground; this.banner(g, this.q);
    for (let i = 0; i < 6; i++) { const x = ((i * 170 - this.scroll) % 1020 + 1020) % 1020 + a.x - 120; box0(g, x + 14, gr - 50, 10, 50, [90, 60, 40]); circ(g, x + 19, gr - 62, 24, [60, 160, 80]); }
    box0(g, a.x, gr + 70, a.w, a.y + a.h - gr - 70, [60, 120, 220]);
    for (let i = 0; i < 12; i++) { const o = (this.t * 20) % 70; line(g, a.x + i * 70 - o, gr + 90, a.x + i * 70 + 30 - o, gr + 90, [150, 200, 255], 3); }
    box0(g, a.x, gr, 190, a.y + a.h - gr, [130, 100, 70]); box0(g, a.x, gr, 190, 10, [80, 180, 90]);
    this.opts.forEach((v, i) => {
      let r = this.stone(i); if (this.state === 'fall' && this.sel === i) r = R(r.x, r.y + this.st * 70, r.w, r.h);
      fillRR(g, r.x, r.y + 5, r.w, r.h, 14, [20, 16, 40]); fillRR(g, r.x, r.y, r.w, r.h, 14, [150, 155, 175]); fillRR(g, r.x + 8, r.y + 4, r.w - 16, 6, 3, [210, 215, 230]);
      text(g, v, 34, r.x + r.w / 2, r.y + r.h / 2, { color: [40, 40, 70], shadow: false }); text(g, i + 1, 22, r.x + r.w / 2, r.y - 14, { color: [255, 255, 200] });
    });
    this.drawActors(g);
  }
}
// ---------- 14. монеты-ответы ----------
class CoinsGame extends HeroGame {
  constructor(sc) {
    super(sc); this.clickMove = true; this.touch = 'dpad'; this.controls = ['Стрелки/WASD или палец — бег', 'Собирай только монеты по условию сверху', 'Неверная монета — минус жизнь']; this.inv = 0; this.newRound();
  }
  newRound() {
    const a = this.area, lv = this.level, kind = choice(['<', '>', '=']), N = ri(20, 80); this.cond = [kind, N];
    const nOk = Math.min(3 + Math.floor(lv / 2), 6), nBad = Math.min(4 + lv, 8); this.coins = [];
    for (const ok of [...Array(nOk).fill(true), ...Array(nBad).fill(false)]) {
      let label;
      if (kind === '=') label = exprFor(ok ? N : N + choice([-1, 1]) * ri(1, 9), 3);
      else if (kind === '<') label = String(ok ? ri(1, N - 1) : ri(N + 1, 99));
      else label = String(ok ? ri(N + 1, 99) : ri(1, N - 1));
      this.coins.push({ label, ok });
    }
    this.place(this.coins.length, 95, 90, [a.x + a.w / 2, a.y + a.h - 40]).forEach((q, i) => { this.coins[i].x = q[0]; this.coins[i].y = q[1]; });
    this.coins = this.coins.filter(c => c.x !== undefined); this.limit = this.time = 20 + nOk * 3; this.player.x = a.x + a.w / 2; this.player.y = a.y + a.h - 40; this.target = null;
  }
  get timerFrac() { return this.time / this.limit; }
  condText() { const [k, N] = this.cond; return { '<': `Собери числа МЕНЬШЕ ${N}`, '>': `Собери числа БОЛЬШЕ ${N}`, '=': `Собери примеры, равные ${N}` }[k]; }
  info() { return [`Осталось верных: ${this.coins.filter(c => c.ok).length}`, `Раунд: ${this.level}`, 'Неверная монета — минус жизнь.']; }
  update(dt) {
    this.tick(dt); this.inv = Math.max(0, this.inv - dt); this.move2d(dt, 270); this.time -= dt; const a = this.area;
    if (this.time <= 0) { this.bad([a.x + a.w / 2, a.y + a.h / 2]); this.sc.note('Время вышло!', [a.x + a.w / 2, a.y + a.h / 2]); if (!this.done) this.newRound(); return; }
    const c0 = this.player.center();
    for (const c of this.coins.slice()) {
      if (Math.hypot(c.x - c0[0], c.y - c0[1]) < 44) {
        if (c.ok) {
          this.coins.splice(this.coins.indexOf(c), 1); this.good([c.x, c.y], POINTS.coins); AUD.play('coin');
          if (!this.coins.some(k => k.ok)) { this.score += 3; this.sc.note('Раунд пройден! +3', [a.x + a.w / 2, a.y + a.h / 2]); this.level++; this.newRound(); return; }
        } else if (this.inv <= 0) { this.coins.splice(this.coins.indexOf(c), 1); this.inv = 0.8; this.bad([c.x, c.y]); }
      }
    }
  }
  draw(g) {
    this.banner(g, this.condText(), [255, 235, 120]);
    for (const c of this.coins) {
      const x = c.x, y = c.y + Math.sin(this.t * 3 + c.x) * 3;
      circ(g, x, y + 4, 36, [14, 10, 34]); circ(g, x, y, 34, [190, 120, 20]); circ(g, x, y, 30, [255, 205, 50]); ring(g, x, y, 24, [255, 240, 150], 2);
      text(g, c.label, c.label.length < 5 ? 26 : 20, x, y, { color: [80, 45, 0], shadow: false, maxw: 52 });
    }
    this.drawActors(g);
  }
}
const GAME_CLASSES = { sort: SortGame, snake: SnakeGame, tower: TowerGame, seq: SequenceGame, calc: CalcGame, memory: MemoryGame, frac: FracGame, cmp: CmpGame, jump: JumpGame, catch: CatchGame, order: OrderGame, shoot: ShootGame, mult: MultJumpGame, coins: CoinsGame };
// запускаем когда страница готова
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
