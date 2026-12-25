/* A small game for people who look under the hood.
   The page asks for this file only after someone types play() or stack() in the Console,
   or adds #play or #stack to the address. It borrows the keys while a game runs and gives them back after it. */
(() => {
  // # wall   o gap   b loose brick   p you
  const messes = [
    ['.........', '..p......', '..b.bb...', '.#o#o#o#.', '.######o.', '.#######.'],
    ['.........', '...b..p..', '.....bb..', '.#o#o#o#.', '.o######.', '.#######.'],
    ['.........', '..p.b....', '..b...b..', '.#o#o#o#.', '.######o.', '.#######.']
  ];
  const W = 9, H = 6, moves = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0] };
  const byKey = { ArrowUp: 'w', ArrowLeft: 'a', ArrowDown: 's', ArrowRight: 'd', KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyZ: 'z', KeyR: 'r', Escape: 'quit' };
  const note = [...document.childNodes].find(n => n.nodeType === 8); // the comment at the top of the code
  const noteText = note && note.data;
  const links = 'https://www.linkedin.com/in/valerii-ilnitskii/\nhttps://www.behance.net/voxelbender\nhttps://voxelbender.github.io/Portfolio/Valerii_Ilnitskii_CV.pdf';

  const log = document.currentScript?.log || console.log; // the page kept it before any extension could silence it

  let game = null, next = 0;

  /* rules */
  const load = n => {
    const g = { n, wall: new Set(), gaps: new Set(), loose: new Set(), me: 0, steps: 0, past: [] };
    messes[n].forEach((row, y) => [...row].forEach((c, x) => {
      const i = y * W + x;
      if (c === '#') g.wall.add(i);
      if (c === 'o') g.gaps.add(i);
      if (c === 'b') g.loose.add(i);
      if (c === 'p') g.me = i;
    }));
    return g;
  };
  const beside = (i, [dx, dy]) => {
    const x = i % W + dx, y = Math.floor(i / W) + dy;
    return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x;
  };
  const step = way => {
    const g = game, to = beside(g.me, way);
    if (to < 0 || g.wall.has(to)) return;
    const before = { wall: new Set(g.wall), gaps: new Set(g.gaps), loose: new Set(g.loose), me: g.me };
    if (g.loose.has(to)) {
      const on = beside(to, way);
      if (on < 0 || g.wall.has(on) || g.loose.has(on)) return;
      g.loose.delete(to);
      if (g.gaps.delete(on)) g.wall.add(on); // it fits: part of the wall now
      else g.loose.add(on);
    }
    g.past.push(before);
    g.me = to;
    g.steps++;
    if (!g.loose.size && g.gaps.has(g.me)) win(); else draw();
  };
  const back = () => { const p = game.past.pop(); if (p) { Object.assign(game, p); game.steps--; } draw(); };
  const again = () => { game = load(game.n); draw(); };

  /* drawing: in colour in the Console, in plain characters in the comment at the top of the code.
     A brick is 5 characters wide and 2 lines high: studs, then body. */
  const mono = 'Consolas,Menlo,"DejaVu Sans Mono",monospace;';
  const plate = 'background:#e7ff00;color:#0a0a0b;padding:2px 8px;font:700 15px/1.6 ' + mono;
  const plain = 'font:13px/1.6 ' + mono;
  const floor = '#0a0a0b';
  const paint = { // stud, light edge, body, shade, letters
    wall: ['#5b5b63', '#54545c', '#3b3b41', '#26262a', '#3b3b41'],
    loose: ['#fff', '#fff', '#d2d2d7', '#8b8b92', '#d2d2d7'],
    me: ['#f3ff7a', '#f6ffa0', '#e7ff00', '#a3b400', '#0a0a0b']
  };
  const size = () => { // the wall must fit a narrow panel without wrapping
    const panel = outerWidth - innerWidth;
    return panel > 150 ? Math.max(8, Math.min(17, Math.floor((panel - 55) / (W * 5 * .61)))) : 14;
  };

  const kind = i => i === game.me ? 'me' : game.wall.has(i) ? 'wall' : game.loose.has(i) ? 'loose' : game.gaps.has(i) ? 'gap' : 'floor';
  const built = i => game.wall.has(i) || (game.done && i === game.me);
  const chars = {
    me: [' ▄ ▄ ', '[YOU]'], wall: [' ▄ ▄ ', '[▒▒▒]'], loose: [' ▄ ▄ ', '/░░░/'],
    gap: ['     ', '└ ─ ┘'], floor: ['     ', '     ']
  };
  const asCode = () => {
    const lines = [];
    for (let l = 0; l < H * 2; l++) {
      let line = '    ';
      for (let x = 0; x < W; x++) line += chars[kind((l >> 1) * W + x)][l % 2];
      lines.push(line.trimEnd());
    }
    return lines.join('\n').replace(/^\n+/, '');
  };

  // one wave across the finished wall: each brick carries a tiny picture that lights up once, a little later than its neighbour
  // (the id keeps it fresh: a cached picture would already have finished playing)
  const glow = i => {
    const t = `begin='${(.3 + (i % W + Math.floor(i / W)) * .07).toFixed(2)}s' dur='.55s'`;
    return `url("data:image/svg+xml,` + encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' id='n${Date.now()}'><rect width='100%' height='100%' opacity='0'><animate attributeName='opacity' ${t} values='0;.95;.5;0'/><animate attributeName='fill' ${t} values='#fff;#fff;#e7ff00;#e7ff00'/></rect></svg>`).replace(/'/g, '%27') + '") 0 0/100% 100%,';
  };
  const inColour = wave => {
    const px = size(), high = Math.max(15, Math.round(px * 1.25));
    const base = `padding:0 1px;margin:0 -1px;font:700 ${px}px/${high}px ${mono}`;
    let text = '';
    const styles = [];
    const put = (s, style) => { text += '%c' + s; styles.push(style); };
    for (let l = 0; l < H * 2; l++) {
      for (let x = 0; x < W; x++) {
        const i = (l >> 1) * W + x, k = kind(i), top = l % 2 === 0;
        if (!paint[k]) { put(k === 'gap' ? (top ? '┌───┐' : '└───┘') : '     ', base + `background:${floor};color:#6b6b73`); continue; }
        const [stud, light, body, shade, ink] = paint[k];
        const above = i - W;
        const covered = built(i) && above >= 0 && built(above); // no studs between two stacked bricks
        const lit = wave && k === 'wall' ? glow(i) : '';
        const side = `linear-gradient(90deg,transparent calc(100% - 3px),${shade} 0),`;
        if (top && !covered) put(' ▄ ▄ ', base + `background:${floor};color:${stud}`);
        else if (top) put('     ', base + `background:${lit}${side}linear-gradient(${light} 2px,${body} 0);background-color:${body}`);
        else put(k === 'me' ? ' YOU ' : '     ', base + `color:${ink};background:${lit}${side}linear-gradient(${covered ? body : light} 2px,${body} 0,${body} 70%,${shade} 0);background-color:${body}`);
      }
      if (l < H * 2 - 1) text += '\n';
    }
    return [text, styles];
  };
  // no console.clear() between frames: it blinks, and leaves an empty Console if the next line is late or lost.
  // Each frame pushes the last one out of sight instead.
  let frames = 0, mirror = 0;
  const tidy = () => { if (frames > 150) { frames = 0; console.clear(); } };
  const print = (text, ...styles) => {
    clearInterval(mirror);
    frames++;
    log('%c \n' + text, `padding:${Math.max(900, outerHeight)}px 0 0;font:1px/1px ${mono}`, ...styles);
  };
  const show = (title, help, after = '', wave = false) => {
    const [text, styles] = inColour(wave);
    tidy();
    print('%c' + title + '%c\n' + help + '\n' + text + '%c\n' + after, plate, plain, ...styles, plain);
    if (note) note.data = '\n\n' + asCode() + '\n\n    ' + (title + (after || '\n\nPush the loose bricks into the gaps,\nthen take the last gap yourself.\nZ back, R restart, Esc quit. Steps: ' + game.steps)).replace(/\n(?=.)/g, '\n    ') + '\n\n';
  };
  const draw = () => game.tower ? drawTower() : show(
    sheet ? 'Click the page once, then use the arrow keys' : 'Arrow keys are live',
    'You are the lime brick. Push the loose bricks into the gaps, then take the last gap yourself.\n' +
    'Z back, R restart, Esc quit. Steps: ' + game.steps + '\n' +
    'Or stay here: type w, a, s or d and press Enter.\n');

  /* stack(): the same wall without an end. A brick slides, Space drops it, whatever hangs over is lost. */
  const wide = W * 5, layers = 5, tall = layers * 2 + 4, full = 12;
  const towerKeys = { Space: 'drop', KeyR: 'r', Escape: 'quit' };
  const tint = { // light edge, body, shade, stud
    wall: ['#54545c', '#3b3b41', '#26262a', '#5b5b63'], good: ['#7f8d00', '#5d6700', '#3b4200', '#98a900'],
    me: ['#f6ffa0', '#e7ff00', '#a3b400', '#f3ff7a'], loose: ['#fff', '#d2d2d7', '#8b8b92', '#fff']
  };
  const best = n => { // kept in this browser only
    try { const b = Math.max(n, +localStorage.getItem('under-the-hood') || 0); if (n) localStorage.setItem('under-the-hood', b); return b; } catch { return n; }
  };
  const newTower = () => {
    const g = { tower: [{ x: 16, w: full, look: 'wall' }], lost: null, streak: 0, over: 0 };
    slide(g);
    return g;
  };
  const slide = g => {
    const top = g.tower[g.tower.length - 1], n = g.tower.length;
    const from = Math.max(0, top.x - 15), to = Math.min(wide - top.w, top.x + 15);
    g.me = { from, to, w: top.w, at: n % 2 ? from : to, dir: n % 2 ? 1 : -1, was: null, moved: 0 };
  };
  // the Console shows every frame at 80 ms and starts to skip them below that, so later speed comes from longer steps
  const pace = () => Math.max(80, 112 - 2 * game.tower.length);
  let clock = 0;
  const tick = () => {
    if (!game || !game.tower || game.over || sheet) return;
    const m = game.me;
    m.was = m.at;
    m.at += m.dir * (1 + Math.min(1, Math.max(0, game.tower.length - 16) / 40));
    if (m.at >= m.to) { m.at = m.to; m.dir = -1; }
    if (m.at <= m.from) { m.at = m.from; m.dir = 1; }
    m.moved = Date.now();
    if (game.lost && ++game.lost.fall > 9) game.lost = null;
    drawTower();
    clock = setTimeout(tick, pace());
  };
  const drop = () => {
    const g = game, m = g.me, top = g.tower[g.tower.length - 1];
    if (g.over) { if (Date.now() - g.over > 600) startTower(); return; }
    // what the eye saw is a moment older than what the page knows: the previous position counts too, if it was better
    const seen = [Math.round(m.at)];
    if (m.was !== null && Date.now() - m.moved < 35) seen.push(Math.round(m.was));
    const x = seen.sort((a, b) => Math.abs(a - top.x) - Math.abs(b - top.x))[0], off = x - top.x;
    if (Math.abs(off) >= top.w) return fall(x);
    const w = top.w - Math.abs(off);
    g.streak = off ? 0 : g.streak + 1;
    const grown = !off && g.streak % 3 === 0 && w < full ? 1 : 0; // three clean ones in a row win a little width back
    g.tower.push({ x: Math.max(x, top.x), w: w + grown, look: off ? 'wall' : 'good' });
    g.lost = off ? { x: off > 0 ? top.x + top.w : x, w: Math.abs(off), fall: 0 } : null;
    clearTimeout(clock);
    tidy();
    slide(g);
    tick();
  };
  const fall = x => {
    clearTimeout(clock);
    game.over = Date.now();
    game.lost = { x, w: game.me.w, fall: 3 };
    drawTower();
  };
  const startTower = () => { clearTimeout(clock); game = newTower(); if (sheet) drawTower(); else tick(); };

  const towerGrid = () => {
    const { tower, me, lost, over } = game;
    const grid = [...Array(tall)].map(() => Array(wide).fill(null));
    const shown = tower.slice(-layers), top = tall - shown.length * 2;
    const stud = (c, x) => (c - x) % 5 === 1 || (c - x) % 5 === 3;
    const brick = (b, look, line, above) => {
      for (let c = b.x; c < b.x + b.w; c++) {
        const under = above && c >= above.x && c < above.x + above.w;
        if (grid[line]) grid[line][c] = under ? [look, 'top'] : stud(c, b.x) ? [look, 'stud'] : null;
        if (grid[line + 1]) grid[line + 1][c] = [look, under ? 'low' : 'body', c === b.x ? '[' : c === b.x + b.w - 1 ? ']' : ''];
      }
    };
    if (lost && lost.fall < 10) brick(lost, 'loose', Math.min(tall - 2, top - 1 + lost.fall));
    shown.forEach((b, n) => brick(b, b.look, tall - (n + 1) * 2, shown[n + 1]));
    if (!over) {
      const x = Math.round(me.at), line = top - 3;
      brick({ x, w: me.w }, 'me', line);
      if (me.w > 4) [...'YOU'].forEach((c, n) => { grid[line + 1][x + ((me.w - 3) >> 1) + n][2] = c; });
    }
    return grid;
  };
  const drawTower = () => {
    const g = game, grid = towerGrid(), n = g.tower.length - 1;
    const px = size(), high = Math.max(15, Math.round(px * 1.25));
    const base = `padding:0 1px;margin:0 -1px;font:700 ${px}px/${high}px ${mono}`;
    const paints = { // each part of a brick on its own line
      stud: t => `color:${t[3]};background:${floor}`,
      top: t => `background:linear-gradient(${t[0]} 2px,${t[1]} 0)`,
      low: t => `background:linear-gradient(${t[1]} 70%,${t[2]} 0)`,
      body: t => `color:#0a0a0b;background:linear-gradient(${t[0]} 2px,${t[1]} 0,${t[1]} 70%,${t[2]} 0)`
    };
    let text = '', code = '';
    const styles = [], dust = { wall: '▒', good: '▓', me: '█', loose: '░' };
    grid.forEach((row, l) => {
      let last = null, line = '';
      for (const cell of row) {
        const key = cell && cell[1] !== 'stud' ? cell[0] + cell[1] : cell ? cell[0] + 'stud' : 'floor';
        if (key !== last) { text += '%c'; styles.push(base + (cell ? paints[cell[1]](tint[cell[0]]) : 'background:' + floor)); last = key; }
        const letter = cell && /[A-Z]/.test(cell[2]) ? cell[2] : '';
        text += !cell ? ' ' : cell[1] === 'stud' ? '▄' : letter || ' ';
        line += !cell ? ' ' : cell[1] === 'stud' ? '▄' : cell[1] === 'top' ? ' ' : cell[2] || dust[cell[0]];
      }
      text += l < tall - 1 ? '\n' : '';
      code += ('    ' + line).trimEnd() + '\n';
    });
    const top = best(g.over ? n : 0);
    const title = g.over ? (n && n === top ? 'Your best wall: ' : 'It fell. Height: ') + n : sheet ? 'Click the page once, then press Space' : 'Height ' + n + (g.streak > 1 ? '   clean x' + g.streak : '');
    const record = top && !(g.over && n === top) ? 'Best: ' + top + '. ' : '';
    const help = g.over ? record + 'Space builds again, Esc gives the keys back.' : 'Space drops the brick. What hangs over is lost. R start over, Esc quit. ' + record;
    print('%c' + title + '%c\n' + help + '\n\n' + text + '%c' + (g.over ? '\n\nThe mess never ends. Keep building.\n\n' + links : ''), plate, plain, ...styles, plain);
    if (note) note.data = '\n\n' + code + '\n    ' + title + '\n    ' + help + '\n\n';
  };

  /* the opening: a loop of characters. A mess gathers into a wall, the last brick closes it, a wave runs across, all of it drifts apart again.
     Every value repeats after `loop` seconds, so the end meets the start. */
  const cols = 64, rows = 21, loop = 13;
  const glyphs = (() => {
    let seed = 11;
    const any = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const list = [], long = 9;
    for (let r = 0; r < 7; r++) for (let b = 0; b < (r % 2 ? 5 : 6); b++) { // rows count from the ground, every second one is shifted by half a brick
      const x0 = 5 + b * long + (r % 2 ? 4 : 0), y0 = 15 - r * 2, last = r === 3 && b === 2;
      [' (_) (_) ', '[=======]', '[#######]'].forEach((line, l) => [...line].forEach((c, n) => {
        if (c === ' ' || (l === 0 && r < 6)) return;
        list.push({ c, x: x0 + n, y: y0 + l, last, l });
      }));
    }
    return list.map(g => {
      const out = Math.sqrt(any()) * 1.02, turn = any() * 6.283;
      return { ...g, out, turn, laps: any() < .8 ? 1 : 2, sway: any() * 6.283, dim: .22 + any() * .6, late: any() };
    });
  })();
  const ease = v => (v = Math.max(0, Math.min(1, v)), v * v * v * (v * (v * 6 - 15) + 10));
  const rise = g => g.last ? 6.3 + g.late * .25 : 3.1 + (17 - g.y) / 15 * 1.7 + g.late * .7; // when it starts to fly home
  const leave = g => 10 + (g.x / cols + g.y / rows) * .8 + g.late * .5;
  const home = (g, t) => ease((t - rise(g)) / 1.5) - ease((t - leave(g)) / 1.9);
  const where = (g, t) => {
    const w = t / loop * 6.283, a = g.turn + w * g.laps, k = home(g, t);
    const breathe = g.out * (1 + .16 * Math.sin(w * 2 + g.sway));
    const x = cols / 2 + Math.cos(a) * breathe * cols * .4 + 2 * Math.sin(w * 3 + g.sway);
    const y = rows / 2 + Math.sin(a + .5 * Math.sin(w + g.sway)) * breathe * rows * .4;
    return [x + (g.x + .5 - x) * k, y + (g.y + .5 - y) * k];
  };
  const film = () => {
    const keys = 53, at = [...Array(keys)].map((_, n) => n / (keys - 1) * loop);
    const f = v => +v.toFixed(3);
    const body = glyphs.map(g => {
      const path = at.map(t => { const [x, y] = where(g, t % loop); return Math.round(x * 10) + ',' + Math.round(y * 20); }).join(';');
      const hit = 8.05 + (Math.abs(g.x - 31) * .5 + Math.abs(g.y - 10.5)) * .045; // the wave starts at the last brick
      const own = g.last ? '#e7ff00' : g.l === 2 ? '#6d6d78' : '#c9c9d2';
      const wave = `<animate attributeName='fill' dur='${loop}s' repeatCount='indefinite' keyTimes='0;${[hit, hit + .12, hit + .34, hit + .8].map(v => f(v / loop)).join(';')};1' values='${own};${own};#fff;#e7ff00;${own};${own}'/>`;
      const fade = `<animate attributeName='opacity' dur='${loop}s' repeatCount='indefinite' keyTimes='0;${[rise(g), rise(g) + 1.4, leave(g), leave(g) + 1.7].map(v => f(v / loop)).join(';')};1' values='${[g.dim, g.dim, 1, 1, g.dim, g.dim].map(v => g.last ? 1 : f(v)).join(';')}'/>`;
      return `<text fill='${own}'>${g.c}<animateTransform attributeName='transform' type='translate' dur='${loop}s' repeatCount='indefinite' values='${path}'/>${wave}${g.last ? '' : fade}</text>`;
    }).join('');
    return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${cols * 10} ${rows * 20}' font-family='Consolas,Menlo,monospace' font-weight='700' font-size='17' text-anchor='middle'><rect width='100%' height='100%' fill='${floor}'/>${body}</svg>`;
  };
  const asLetters = t => {
    const grid = [...Array(rows)].map(() => Array(cols).fill(' '));
    for (const g of glyphs) { const [x, y] = where(g, t % loop); if (grid[y | 0]?.[x | 0] === ' ' || g.last) (grid[y | 0] || [])[x | 0] = g.c; }
    return grid.map(l => ('    ' + l.join('')).trimEnd()).join('\n');
  };
  const intro = () => {
    // other browsers may not show pictures in their Console, and some people prefer no motion: they get the wall itself
    if (!/Chrome\//.test(navigator.userAgent) || matchMedia('(prefers-reduced-motion: reduce)').matches) return draw();
    const panel = outerWidth - innerWidth, wide = Math.round(Math.max(300, Math.min(900, outerHeight * .8, panel > 150 ? panel - 60 : 640)));
    const picture = `display:inline-block;font:1px/1px ${mono};padding:${Math.round(wide * rows * 2 / cols)}px ${wide >> 1}px 0 ${wide >> 1}px;background:url("data:image/svg+xml,${film().replace(/[#%<>]/g, encodeURIComponent)}") 0 0/100% 100%`;
    print('%c %c\n\n%cNow pick a game on the page%c\nPuzzle or Endless tower. Esc quits.', picture, plain, plate, plain);
    const from = Date.now();
    const copy = () => { if (note) note.data = '\n\n' + asLetters((Date.now() - from) / 1000) + '\n\n    Now pick a game on the page: Puzzle or Endless tower. Esc quits.\n\n'; };
    copy();
    mirror = setInterval(copy, 120);
  };

  /* the page: a sheet with both games to choose from. It also catches the first click, so nothing opens by accident.
     While a game runs it shrinks to a small bar at the top. */
  let sheet = null, bar = null;
  const button = (text, on, run) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.style.cssText = 'font:500 15px/1.2 Jost,system-ui,sans-serif;padding:11px 20px;margin:0;border-radius:999px;cursor:pointer;border:1px solid ' +
      (on ? '#e7ff00;background:#e7ff00;color:#0a0a0b' : '#77777e;background:#0a0a0b;color:#ececec');
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); b.blur(); run(); });
    return b;
  };
  const choose = name => { // the same game goes on, the other one starts at once
    if (game && !game.over && (name === 'stack') === !!game.tower) return uncover();
    start(name === 'stack' ? newTower : () => load(next), true);
  };
  const line = text => {
    const p = document.createElement('p');
    p.style.cssText = 'margin:0;flex-basis:100%;font:400 16px/1.45 Jost,system-ui,sans-serif;color:#ececec;text-align:center';
    p.textContent = text;
    return p;
  };
  const place = (css, ...parts) => {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;z-index:2147483647;display:flex;flex-wrap:wrap;gap:10px;justify-content:center;' + css;
    el.append(...parts);
    // some pages keep a dialog open on top of everything (the last one is on top): this has to sit inside it
    ([...document.querySelectorAll('dialog[open]')].pop() || document.body).append(el);
    return el;
  };
  const clearPage = () => { sheet?.remove(); bar?.remove(); sheet = bar = null; };
  const cover = () => {
    if (sheet) return;
    clearPage();
    sheet = place('inset:0;align-content:center;padding:24px;background:rgba(10,10,11,.94);cursor:pointer',
      line('Pick a game, then watch the code panel: the Console, or the very top of Elements.'),
      button('Puzzle: arrow keys', !game.tower, () => choose('play')),
      button('Endless tower: Space', !!game.tower, () => choose('stack')),
      line('Esc quits.'));
    sheet.addEventListener('click', () => uncover());
  };
  const showBar = () => {
    clearPage();
    const tower = game && game.tower, won = !game;
    bar = place('top:16px;left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100vw - 32px);gap:6px',
      button(won ? 'Next puzzle' : 'Puzzle', !tower, () => choose('play')),
      button('Endless tower', !!tower, () => choose('stack')),
      button(won ? 'Close' : 'Quit', false, () => game ? quit() : clearPage()));
  };
  const uncover = () => {
    if (!sheet) return;
    showBar();
    if (game) game.tower ? tick() : draw();
  };
  const away = () => {
    if (game.over) return quit();
    if (sheet) return; // already waiting: the loop goes on
    clearTimeout(clock);
    cover();
    draw();
  };

  /* keys: borrowed by play() and stack(), given back by quit() */
  const press = e => {
    const k = (game.tower ? towerKeys : byKey)[e.code];
    if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat && k === 'drop') return;
    const covered = sheet;
    uncover();
    if (!(covered && k === 'drop')) act[k]();
  };
  const act = { z: () => back(), r: () => game.tower ? startTower() : again(), drop: () => drop(), quit: () => quit() };
  for (const k in moves) act[k] = () => step(moves[k]);
  const typed = [];
  const borrow = () => {
    addEventListener('keydown', press, true);
    addEventListener('blur', away);
    for (const k of game.tower ? ['r'] : ['w', 'a', 's', 'd', 'z', 'r']) if (!(k in window)) {
      Object.defineProperty(window, k, { configurable: true, get() { setTimeout(() => game && act[k](), 30); } });
      typed.push(k);
    }
    if (!('quit' in window)) { window.quit = () => { setTimeout(quit, 30); }; typed.push('quit'); }
  };
  const giveBack = () => {
    clearTimeout(clock);
    clearInterval(mirror);
    removeEventListener('keydown', press, true);
    removeEventListener('blur', away);
    typed.splice(0).forEach(k => delete window[k]);
    clearPage();
  };

  const quit = () => {
    if (!game) return;
    game = null;
    giveBack();
    if (note) note.data = noteText;
    frames = 0;
    console.clear();
    log('%cThe keys are yours again.%c\nThe mess will wait. play() brings it back, stack() never ends.', plate, plain);
  };
  const win = () => {
    const { steps } = game;
    giveBack();
    game.done = true;
    next = (game.n + 1) % messes.length;
    show('You found it.', '', '\nEvery mess has a structure. This one took you ' + steps + ' steps.\nNow bring me a good one.\n\nValerii Ilnitskii, Creative & Design Director\n' + links + '\n\n' + (next ? 'play() has another mess for you.' : 'That was the last of my messes. The mess itself never ends: stack()'), !matchMedia('(prefers-reduced-motion: reduce)').matches);
    game = null;
    showBar();
  };

  const start = (make, chosen) => {
    if (game) giveBack();
    clearPage();
    game = make();
    borrow();
    if (chosen) { showBar(); return game.tower ? tick() : draw(); }
    cover();
    setTimeout(() => game && intro(), 60); // after the Console has printed its own "undefined"
  };
  window.play = () => start(() => load(next));
  window.stack = () => start(newTower);
})();
