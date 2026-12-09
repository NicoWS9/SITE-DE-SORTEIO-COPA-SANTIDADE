import logoUrl from './assets/logo.png';
import { createStage } from './stage.js';
import { clock, tick, tween, wait, ease } from './clock.js';
import { setSound, sfx, unlock } from './audio.js';
import { TEAMS, official } from './teams.js';
import { LIMITS, clamp, drawOne, groupSizes, letter, nextGroup, parseList, randomInt } from './draw.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const body = document.body;
$('logo').src = logoUrl;
const icon = document.createElement('link');
icon.rel = 'icon'; icon.href = logoUrl; document.head.append(icon);

/* ---------- estado (sobrevive a recarregar a página) ---------- */
const KEY = 'sorteio-copa-santidade-2';
const PALETTE = ['#2f6bff', '#d3222f', '#12924c', '#f0a41c', '#7b3fd6', '#0fa3b8', '#e8622a', '#d63a8c', '#5f7f1f', '#1c4fa8', '#9c2540', '#8a6a45'];
const blank = (i) => ({ name: '', color: PALETTE[i % PALETTE.length] });
const inscritos = () => TEAMS.map(({ name, color }) => ({ name, color }));
let S = { T: 12, G: 4, P: 3, order: 'rotate', suspense: true, sound: true, phase: 'setup', teams: inscritos(), picks: [] };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* sem armazenamento */ }
for (let i = S.teams.length; i < LIMITS.teams[1]; i++) S.teams.push(blank(i));
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* idem */ } };
const nameOf = (i) => S.teams[i].name.trim() || `Time ${i + 1}`;
const crestOf = (i) => official(S.teams[i].name)?.crest;
const inkOn = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? '#10131f' : '#ffffff';
};
const sizes = () => groupSizes(S.T, S.G);

/* ---------- cena ---------- */
let stage, sheets;
try {
  stage = createStage($('scene'), { calm, onHit: (v) => sfx.clack(v) });
  sheets = stage.sprites();
} catch (e) {
  // Sem WebGL o sorteio continua funcionando, só sem o 3D.
  console.warn('3D indisponível', e);
  const none = async () => null;
  stage = { setBalls() {}, update() {}, take() {}, setMix: none, eject: none, heroIn: none, crack: none, beat: none, burst: none, heroOut: none, dim: none, cheer: none };
}

/* ---------- camada de cima: bolas voando e confete ---------- */
const fx = $('fx'), fc = fx.getContext('2d');
const flights = new Set();
let confetti = [], fxDirty = false;
function fly(from, el, ms) {
  const to = el.getBoundingClientRect();
  const end = { x: to.left + to.width / 2, y: to.top + to.height / 2, r: Math.max(9, to.height * 0.45) };
  const f = { from, end, k: 0, spin: Math.random() * 24, lift: 60 + Math.random() * 90 };
  flights.add(f);
  return tween(ms, (k) => { f.k = k; }).then(() => flights.delete(f));
}
function throwConfetti(n, x = innerWidth / 2, y = innerHeight * 0.55, power = 1) {
  if (calm) return;
  const colors = ['#f0c04a', '#2f6bff', '#d3222f', '#17a558', '#ffffff', '#7cc4ff'];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = (350 + Math.random() * 900) * power;
    confetti.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: Math.random() * 7, w: 6 + Math.random() * 7, s: 4 + Math.random() * 8, c: colors[i % colors.length], t: 0 });
  }
}
function drawFx(dt) {
  const d = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
  if (fx.width !== w || fx.height !== h) { fx.width = w; fx.height = h; }
  if (!flights.size && !confetti.length && !fxDirty) return;
  fxDirty = flights.size + confetti.length > 0;
  fc.setTransform(d, 0, 0, d, 0, 0);
  fc.clearRect(0, 0, innerWidth, innerHeight);
  for (const f of flights) {
    const k = ease.io(f.k), r = f.from.r + (f.end.r - f.from.r) * k;
    const x = f.from.x + (f.end.x - f.from.x) * k;
    const y = f.from.y + (f.end.y - f.from.y) * k - Math.sin(k * Math.PI) * f.lift;
    const n = Math.floor(f.spin + f.k * 40) % sheets.frames;
    fc.drawImage(sheets.sheets[f.from.way], n * sheets.size, 0, sheets.size, sheets.size, x - r, y - r, r * 2, r * 2);
  }
  confetti = confetti.filter((p) => p.y < innerHeight + 20 && p.t < 7);
  for (const p of confetti) {
    p.t += dt; p.vx *= 1 - 1.6 * dt; p.vy += (620 - p.vy * 1.9) * dt;
    p.x += (p.vx + Math.sin(p.t * 4 + p.a) * 50) * dt; p.y += p.vy * dt;
    fc.save(); fc.translate(p.x, p.y); fc.rotate(p.a + p.t * 2); fc.scale(1, Math.cos(p.t * p.s));
    fc.fillStyle = p.c; fc.fillRect(-p.w / 2, -p.w / 3, p.w, p.w * 0.66); fc.restore();
  }
}

let last = performance.now();
requestAnimationFrame(function loop(t) {
  const real = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t;
  const dt = real * clock.speed;
  tick(dt);
  stage.update(dt, $('stage').getBoundingClientRect(), real);
  drawFx(real);
  requestAnimationFrame(loop);
});

/* ---------- configuração ---------- */
const FIELDS = [['T', 'Times'], ['G', 'Grupos'], ['P', 'Por grupo']];
$('steppers').innerHTML = FIELDS.map(([k, label]) => `<div class="stepper"><label for="n${k}">${label}</label>
  <input id="n${k}" type="number" inputmode="numeric"><button type="button" data-k="${k}" data-d="-1" aria-label="Menos: ${label}">−</button><button type="button" data-k="${k}" data-d="1" aria-label="Mais: ${label}">+</button></div>`).join('');

const range = (k) => (k === 'T' ? LIMITS.teams : k === 'G' ? [LIMITS.groups[0], Math.min(LIMITS.groups[1], Math.floor(S.T / 2))] : [2, 24]);
function setField(k, v) {
  S[k] = clamp(Math.round(v) || range(k)[0], ...range(k));
  if (k === 'T') S.G = clamp(S.G, ...range('G'));
  if (k !== 'P') S.P = Math.ceil(S.T / S.G); // mexer em "por grupo" é uma escolha; o resto se ajusta
  renderSetup();
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function describe() {
  const big = Math.ceil(S.T / S.G), small = Math.floor(S.T / S.G), nBig = S.T % S.G;
  return nBig ? `${plural(nBig, 'grupo', 'grupos')} com ${big} times e ${S.G - nBig} com ${small}.` : `${S.G} grupos com ${big} times cada.`;
}
function renderSetup() {
  FIELDS.forEach(([k]) => {
    const i = $(`n${k}`);
    [i.min, i.max] = range(k); i.value = S[k];
    document.querySelectorAll(`[data-k=${k}]`).forEach((b) => { b.disabled = S[k] === range(k)[b.dataset.d < 0 ? 0 : 1]; });
  });
  const st = $('status'), room = S.G * S.P, fit = Math.ceil(S.T / S.G), need = Math.ceil(S.T / S.P);
  st.replaceChildren();
  const fix = (text, k, v) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text; b.onclick = () => { S[k] = v; renderSetup(); };
    st.append(b);
  };
  const bad = room < S.T;
  st.className = bad ? 'error' : '';
  if (bad) {
    st.append(`${S.G} grupos de ${S.P} têm ${room} vagas para ${S.T} times.`);
    if (need <= range('G')[1]) fix(`Usar ${need} grupos`, 'G', need);
    fix(`Usar só ${room} times`, 'T', room);
  } else if (S.P > fit) {
    st.append(`Sobram ${room - S.T} vagas. Vai ficar: ${describe()}`);
    if (room <= LIMITS.teams[1]) fix(`Usar ${room} times`, 'T', room);
  } else st.append(describe());
  const seen = S.teams.slice(0, S.T).map((t) => t.name.trim().toLowerCase()).filter(Boolean);
  const dup = seen.find((n, i) => seen.indexOf(n) !== i);
  if (dup) st.append(` Atenção: "${dup}" aparece mais de uma vez.`);
  $('start').disabled = bad;
  document.querySelector(`[name=order][value=${S.order}]`).checked = true;

  const list = $('teams');
  while (list.children.length > S.T) list.lastChild.remove();
  for (let i = list.children.length; i < S.T; i++) {
    const li = document.createElement('li');
    li.innerHTML = `<img alt=""><input type="text" id="team${i}" maxlength="40" placeholder="Time ${i + 1}" aria-label="Nome do time ${i + 1}" enterkeyhint="next"><input type="color" aria-label="Cor do time ${i + 1}">`;
    const [, text, color] = li.children;
    color.oninput = () => { S.teams[i].color = color.value; save(); };
    text.oninput = () => { S.teams[i].name = text.value; save(); };
    text.onchange = renderSetup;
    text.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $(`team${i + 1}`)?.focus(); } };
    text.onpaste = (e) => {
      const names = parseList(e.clipboardData.getData('text'));
      if (names.length < 2) return;
      e.preventDefault();
      names.slice(0, LIMITS.teams[1] - i).forEach((n, j) => { S.teams[i + j].name = n.slice(0, 40); S.teams[i + j].color = official(n)?.color ?? S.teams[i + j].color; });
      const total = Math.min(LIMITS.teams[1], i + names.length);
      setField('T', i === 0 ? total : Math.max(S.T, total));
      toast(i + names.length > LIMITS.teams[1] ? `O limite é ${LIMITS.teams[1]} times. O resto da lista ficou de fora.` : `${names.length} times adicionados`);
    };
    list.append(li);
  }
  [...list.children].forEach((li, i) => { const [img, text, color] = li.children, crest = crestOf(i);
    img.hidden = !crest; if (crest) img.src = crest;
    color.value = S.teams[i].color; if (text.value !== S.teams[i].name) text.value = S.teams[i].name;
  });
  if (S.phase === 'setup') stage.setBalls(S.T, S.T);
  save();
}
$('steppers').onclick = (e) => { const b = e.target.closest('button'); if (b) { unlock(); sfx.tick(); setField(b.dataset.k, S[b.dataset.k] + +b.dataset.d); } };
FIELDS.forEach(([k]) => { $(`n${k}`).onchange = (e) => setField(k, +e.target.value); });
$('order').onchange = (e) => { S.order = e.target.value; save(); };
function replaceTeams(teams, text) {
  const { T, G, P, teams: old } = S;
  S.teams = Array.from({ length: LIMITS.teams[1] }, (_, i) => teams[i] ?? blank(i));
  if (teams.length) setField('T', teams.length); else renderSetup();
  toast(text, 'Desfazer', () => { Object.assign(S, { T, G, P, teams: old }); renderSetup(); });
}
$('clear').onclick = () => replaceTeams([], 'Nomes apagados');
$('restore').onclick = () => replaceTeams(inscritos(), 'Os 12 inscritos estão na lista');
$('setup').onsubmit = (e) => {
  e.preventDefault();
  if ($('start').disabled) return;
  unlock();
  S.phase = 'draw'; S.picks = []; S.P = Math.ceil(S.T / S.G); save();
  enterDraw();
  $('next').focus({ preventScroll: true });
};

/* ---------- quadro dos grupos ---------- */
const slotEl = (p) => $(`s${p.group}-${p.slot}`);
function buildBoard() {
  $('groups').innerHTML = sizes().map((n, g) => `<section class="group" id="g${g}"><h2>Grupo ${letter(g)}</h2><ol>${
    Array.from({ length: n }, (_, s) => `<li class="slot" id="s${g}-${s}"><span>${s + 1}</span></li>`).join('')}</ol></section>`).join('');
  layoutBoard();
}
function layoutBoard() {
  if (S.phase !== 'draw') return;
  const el = $('groups'), narrow = innerWidth <= 860;
  const cols = narrow ? 2 : S.G <= 2 ? 1 : S.G <= 8 ? 2 : 3;
  const rows = Math.ceil(S.G / cols), lines = rows * (Math.ceil(S.T / S.G) + 0.75);
  const row = narrow ? 44 : clamp((el.clientHeight - 8 - (rows - 1) * 14) / lines - 1, 24, 104);
  el.classList.toggle('wrap', row >= 44);
  el.style.setProperty('--cols', cols);
  el.style.setProperty('--row', `${row}px`);
  document.querySelectorAll('.slot.full span').forEach(fit);
}
/** Diminui a letra até o nome caber. */
function fit(span) {
  span.style.fontSize = '';
  let size = parseFloat(getComputedStyle(span).fontSize);
  while (size > 13 && (span.scrollWidth > span.clientWidth || span.offsetHeight > span.parentElement.clientHeight)) span.style.fontSize = `${(size -= 1)}px`;
}
function fill(p, pop = true) {
  const el = slotEl(p), span = el.querySelector('span'), crest = crestOf(p.team);
  if (crest && !el.querySelector('img')) { const img = new Image(); img.src = crest; img.alt = ''; el.prepend(img); }
  el.classList.remove('next');
  el.classList.add('full');
  el.classList.toggle('pop', pop);
  el.style.setProperty('--team', S.teams[p.team].color);
  span.textContent = nameOf(p.team); span.title = nameOf(p.team);
  fit(span);
}
function refresh() {
  const n = S.T - S.picks.length, done = !n;
  document.querySelectorAll('.slot.next').forEach((e) => e.classList.remove('next'));
  if (!done) {
    const g = nextGroup(sizes(), S.picks, S.order);
    if (g !== null) $(`s${g}-${S.picks.filter((p) => p.group === g).length}`).classList.add('next');
  }
  body.classList.toggle('done', done);
  $('left').textContent = done ? 'Grupos definidos' : n === S.T ? `${S.T} times no globo` : n === 1 ? 'Falta 1 time' : `Faltam ${n} times`;
  $('all').textContent = n === S.T ? 'Sortear todos' : 'Sortear o resto';
  $('copy').hidden = $('image').hidden = !done;
}
function enterDraw() {
  body.dataset.phase = 'draw';
  buildBoard();
  S.picks.forEach((p) => fill(p, false));
  stage.setBalls(S.T - S.picks.length, S.T);
  refresh();
}
addEventListener('resize', layoutBoard);

/* ---------- sorteio ---------- */
let busy = false;
async function run(job) {
  if (busy || S.phase !== 'draw' || S.picks.length >= S.T) return;
  unlock();
  busy = true; body.classList.add('busy'); $('skip').hidden = false; $('reset').disabled = true;
  try { await job(S.suspense); } finally {
    stage.setBalls(S.T - S.picks.length, S.T); // a cena sempre termina igual ao resultado
    clock.speed = 1; busy = false;
    body.classList.remove('busy', 'hush'); $('skip').hidden = true; $('reset').disabled = false;
    refresh();
  }
  if (S.picks.length === S.T) finale();
}
function pick() {
  const p = drawOne(sizes(), S.picks, S.order);
  S.picks.push(p);
  return p;
}

async function drawNext(suspense) {
  const p = pick(); save();
  let stop = () => {};
  if (suspense) { body.classList.add('hush'); stage.dim(true, 600); stop = sfx.roll(3.6); }
  await stage.setMix(1, suspense ? 500 : 200);
  await wait(suspense ? 2300 : 550);
  const out = stage.eject();
  stage.setMix(0, 500);
  const ball = await out;
  sfx.pop(); sfx.whoosh();
  if (ball) await stage.heroIn(ball, suspense ? 1050 : 620);
  stop();
  if (suspense) {
    for (let n = 0; n < 3; n++) {
      sfx.heart();
      stage.crack([0.015, 0.045, 0.09][n], 500);
      await stage.beat(n);
      await wait(180 + n * 130);
    }
    await wait(350);
  }
  sfx.reveal(suspense);
  stage.burst(suspense ? 700 : 420);
  if (suspense) { stage.cheer(3200); const r = $('stage').getBoundingClientRect(); throwConfetti(90, r.left + r.width / 2, r.top + r.height / 2, 0.8); }
  await showRibbon(p, suspense);
  body.classList.remove('hush');
  await chooseGroup(p, suspense);
  await wait(suspense ? 1700 : 650);
  stage.heroOut(550);
  if (suspense) stage.dim(false, 900);
  await ribbonToSlot(p);
  $(`g${p.group}`).classList.remove('hot');
}

async function showRibbon(p, suspense) {
  const rib = $('ribbon'), span = rib.firstChild, color = S.teams[p.team].color;
  rib.style.setProperty('--team', color); rib.style.setProperty('--on', inkOn(color));
  span.textContent = nameOf(p.team);
  rib.style.transform = 'scaleX(0)'; rib.style.opacity = 1; rib.hidden = false;
  const max = rib.clientHeight * 0.72;
  span.style.fontSize = `${max}px`;
  span.style.fontSize = `${Math.min(max, (max * (rib.clientWidth - 90)) / span.offsetWidth)}px`;
  $('live').textContent = `${nameOf(p.team)}, grupo ${letter(p.group)}`;
  const img = $('crest'), crest = crestOf(p.team);
  $('stage').classList.toggle('has-crest', !!crest);
  if (crest) {
    img.src = crest; await img.decode().catch(() => {});
    img.style.transform = 'scale(0)'; img.hidden = false;
    await tween(suspense ? 800 : 380, (k) => { img.style.transform = `scale(${Math.max(0, ease.back(k))}) rotate(${calm ? 0 : (1 - ease.out(k)) * -25}deg)`; });
  }
  await tween(suspense ? 620 : 320, (k) => { rib.style.transform = `scaleX(${ease.back(k)})`; });
}
async function chooseGroup(p, suspense) {
  const dest = $('dest');
  const light = (g) => document.querySelectorAll('.group').forEach((e, i) => e.classList.toggle('hot', i === g));
  if (S.order === 'random') {
    // Só entram na roleta os grupos que tinham vaga antes deste time.
    const before = S.picks.slice(0, -1);
    const open = sizes().map((_, g) => g).filter((g) => before.filter((x) => x.group === g).length < sizes()[g]);
    if (open.length > 1) {
      const steps = open.length * Math.ceil((suspense ? 16 : 7) / open.length) + open.indexOf(p.group);
      dest.hidden = false;
      for (let i = 0; i <= steps; i++) {
        const g = open[i % open.length];
        light(g); dest.textContent = `Grupo ${letter(g)}`; sfx.tick();
        await wait((suspense ? 55 : 40) + (suspense ? 330 : 120) * (i / steps) ** 4);
      }
    }
  }
  light(p.group);
  slotEl(p).scrollIntoView({ block: 'nearest' });
  dest.textContent = `Grupo ${letter(p.group)}`; dest.hidden = false;
  sfx.land(p.group);
}
async function ribbonToSlot(p) {
  const rib = $('ribbon'), a = rib.getBoundingClientRect(), b = slotEl(p).getBoundingClientRect();
  $('dest').hidden = true;
  sfx.whoosh();
  const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
  // O painel fica por cima do palco; durante o voo a faixa precisa passar na frente dele.
  $('stage').style.zIndex = 4;
  const img = $('crest'), c = img.getBoundingClientRect(), to = b.height * 0.88;
  const cx = b.left + b.height * 0.56 - c.left - c.width / 2, cy = b.top + b.height / 2 - c.top - c.height / 2;
  await tween(560, (k) => {
    const e = ease.io(k);
    if (!img.hidden) img.style.transform = `translate(${cx * e}px, ${cy * e - Math.sin(e * Math.PI) * 70}px) scale(${1 + (to / c.height - 1) * e})`;
    rib.style.transform = `translate(${dx * e}px, ${dy * e - Math.sin(e * Math.PI) * 50}px) scale(${1 + (b.width / a.width - 1) * e}, ${1 + (b.height / a.height - 1) * e})`;
  });
  rib.hidden = img.hidden = true; $('stage').style.zIndex = '';
  fill(p); sfx.land(p.slot);
}

async function drawAll(suspense) {
  const batch = [];
  while (S.picks.length < S.T) batch.push(pick());
  save();
  document.querySelectorAll('.slot.next').forEach((e) => e.classList.remove('next'));
  $('left').textContent = 'Sorteando…';
  let stop = () => {};
  if (suspense) { body.classList.add('hush'); stage.dim(true, 700); stop = sfx.roll(5.4); }
  await stage.setMix(1, suspense ? 700 : 250);
  await wait(suspense ? 1700 : 900);
  if (suspense) {
    const c = $('count');
    for (const n of [3, 2, 1]) {
      c.textContent = n; sfx.count();
      await tween(900, (k) => { c.style.transform = `scale(${1.5 - 0.5 * ease.out(Math.min(1, k * 2.5))})`; c.style.opacity = Math.min(1, k * 8) * (1 - ease.in(k)); });
    }
    c.textContent = '';
    body.classList.remove('hush');
    stage.dim(false, 400);
  }
  stop();
  sfx.reveal(suspense); stage.cheer(3000);
  const gap = suspense ? 420 : Math.min(130, 2600 / batch.length);
  const landings = [];
  for (const [i, p] of batch.entries()) {
    landings.push((async () => {
      const ball = await stage.eject(true);
      sfx.pop();
      const el = slotEl(p);
      if (innerWidth <= 860) el.scrollIntoView({ block: 'nearest' });
      if (ball) {
        await new Promise(requestAnimationFrame);
        const from = stage.project(ball);
        stage.take(ball);
        await fly(from, el, suspense ? 800 : 620);
      }
      fill(p); sfx.land(i);
    })());
    await wait(gap);
  }
  stage.setMix(0, 600);
  await Promise.all(landings);
  await wait(300);
}

async function finale() {
  $('live').textContent = 'Grupos definidos';
  sfx.finale(); stage.cheer(6000);
  for (let i = 0; i < 4; i++) { throwConfetti(110, innerWidth * [0.2, 0.8, 0.5, 0.35][i], innerHeight * 0.75, 1.25); await wait(420); }
}

$('next').onclick = () => run(drawNext);
$('all').onclick = () => run(drawAll);
$('skip').onclick = () => { clock.speed = 7; };

/* ---------- opções ---------- */
// Depois de um clique de mouse, o Espaço volta a ser do sorteio.
function dropFocus(el) { if (!el.matches(':focus-visible')) el.blur(); }
function bindSwitch(id, apply = () => {}) {
  const el = $(id);
  el.checked = S[id]; apply(S[id]);
  el.onchange = () => { S[id] = el.checked; apply(S[id]); save(); dropFocus(el); };
}
bindSwitch('suspense');
bindSwitch('sound', setSound);
const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch(() => {});
$('full').onclick = () => { dropFocus($('full')); toggleFull(); };
document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia'; });

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || $('confirm').open || e.target.matches('input:not([type=checkbox], [type=radio])')) return;
  const k = e.key.toLowerCase();
  if (k === 's' && !busy) $('suspense').click();
  else if (k === 'm') $('sound').click();
  else if (k === 'f') toggleFull();
  else if (k === ' ' && S.phase === 'draw' && !e.target.matches('button, input')) { e.preventDefault(); run(drawNext); }
});

$('reset').onclick = async () => {
  if (S.picks.length) {
    const d = $('confirm');
    d.returnValue = 'no'; d.showModal();
    await new Promise((r) => d.addEventListener('close', r, { once: true }));
    if (d.returnValue !== 'yes') return;
  }
  S.phase = 'setup'; S.picks = [];
  confetti = []; fxDirty = true;
  body.dataset.phase = 'setup'; body.classList.remove('done');
  renderSetup();
};

let toastT;
function toast(text, action, fn) {
  const t = $('toast');
  t.textContent = text;
  t.style.pointerEvents = action ? 'auto' : '';
  if (action) {
    const b = document.createElement('button');
    b.textContent = action; b.style.cssText = 'margin-left:14px;color:#fff';
    b.onclick = () => { fn(); t.classList.remove('on'); t.style.pointerEvents = ''; };
    t.append(b);
  }
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.classList.remove('on'); t.style.pointerEvents = ''; }, action ? 6000 : 2600);
}

/* ---------- compartilhar ---------- */
const result = () => sizes().map((n, g) => ({ title: `Grupo ${letter(g)}`, teams: S.picks.filter((p) => p.group === g).sort((a, b) => a.slot - b.slot).map((p) => p.team) }));
$('copy').onclick = async () => {
  const text = `*II Copa Santidade: grupos*\n\n${result().map((g) => `*${g.title}*\n${g.teams.map((t, i) => `${i + 1}. ${nameOf(t)}`).join('\n')}`).join('\n\n')}`;
  try { await navigator.clipboard.writeText(text); toast('Grupos copiados. É só colar no WhatsApp.'); } catch { toast('O navegador não deixou copiar. Use "Baixar imagem".'); }
};
$('image').onclick = async () => {
  const W = 1080, H = 1350, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = W; c.height = H;
  const bg = x.createRadialGradient(W / 2, 100, 0, W / 2, 100, 1100);
  bg.addColorStop(0, '#1b3f9c'); bg.addColorStop(1, '#071331');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  const logo = $('logo'); await logo.decode();
  x.drawImage(logo, 60, 44, 192, 192);
  const font = (w, s) => { x.font = `${w} ${s}px "Saira Condensed"`; };
  x.textBaseline = 'middle'; x.fillStyle = '#fff';
  font(800, 92); x.fillText('Grupos definidos', 290, 142);
  const groups = result(), cols = S.G > 8 ? 3 : 2, rows = Math.ceil(S.G / cols), gap = 24, top = 270;
  const lines = Math.ceil(S.T / S.G) + 1, w = (W - 120 - gap * (cols - 1)) / cols;
  const row = Math.min(150, (H - top - 60 - gap * (rows - 1)) / rows / lines);
  const pics = new Map();
  await Promise.all(S.picks.map(async ({ team }) => {
    if (!crestOf(team)) return;
    const img = new Image(); img.src = crestOf(team); await img.decode(); pics.set(team, img);
  }));
  groups.forEach((g, i) => {
    const gx = 60 + (i % cols) * (w + gap), gy = top + Math.floor(i / cols) * (row * lines + gap);
    x.save(); x.beginPath(); x.roundRect(gx, gy, w, row * (g.teams.length + 1), 18); x.clip();
    x.fillStyle = '#f0c04a'; x.fillRect(gx, gy, w, row);
    x.fillStyle = '#1b1503'; font(800, row * 0.62); x.fillText(g.title, gx + 22, gy + row * 0.54);
    g.teams.forEach((t, j) => {
      const y = gy + row * (j + 1), grad = x.createLinearGradient(gx, 0, gx + w, 0);
      x.fillStyle = '#0c1b42'; x.fillRect(gx, y, w, row);
      grad.addColorStop(0, `${S.teams[t].color}a8`); grad.addColorStop(1, `${S.teams[t].color}20`);
      x.fillStyle = grad; x.fillRect(gx, y, w, row - 2);
      const pic = pics.get(t), left = pic ? row * 1.08 : 22, room = w - left - 18;
      if (pic) x.drawImage(pic, gx + row * 0.06, y + row * 0.05, row * 0.9, row * 0.9);
      let size = row * (pic ? 0.4 : 0.54);
      for (font(600, size); size > 14 && x.measureText(nameOf(t)).width > room; ) font(600, --size);
      x.fillStyle = '#fff'; x.fillText(nameOf(t), gx + left, y + row * 0.53, room);
    });
    x.restore();
  });
  c.toBlob((b) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = 'grupos-copa-santidade.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
};

/* ---------- início ---------- */
renderSetup();
if (S.phase === 'draw') enterDraw();
document.fonts?.ready.then(layoutBoard);
