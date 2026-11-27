import { ENGINES, ENGINE_ORDER } from './engines.js';
import { Engine, mod } from './sim.js';
import { Renderer } from './render.js';
import { Charts } from './charts.js';
import { EngineAudio } from './audio.js';
import { PARTS, SYSTEMS, partIdsForEngine } from './parts.js';
import { LESSONS, QUIZ } from './learn.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem('engineLab.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('engineLab.' + k, JSON.stringify(v)); } catch { /* ignore */ } },
};

// ---------- state ----------
let engineId = ENGINES[store.get('engine', 'single4t')] ? store.get('engine', 'single4t') : 'single4t';
const engine = new Engine(ENGINES[engineId]);
const canvas = $('#engineCanvas');
const renderer = new Renderer(canvas, engine);
const charts = new Charts(engine);
const audio = new EngineAudio();
let playing = true;
let speed = 1;
let selected = null;
let hovered = null;
let focus = -1;
let activeTab = 'controls';
const isWide = () => window.matchMedia('(min-width: 901px)').matches;

// label names for renderer
renderer.labelNames = Object.fromEntries(Object.entries(PARTS).map(([k, v]) => [k, v.name]));

// ---------- engine selection ----------
const sel = $('#engineSelect');
const groups = { Motorcycle: document.createElement('optgroup'), Car: document.createElement('optgroup') };
groups.Motorcycle.label = 'Motorcycle'; groups.Car.label = 'Car';
for (const id of ENGINE_ORDER) {
  const d = ENGINES[id];
  const o = document.createElement('option');
  o.value = id; o.textContent = `${d.name} — ${d.vehicle === 'Car' ? (engineCC(d) / 1000).toFixed(1) + ' L' : Math.round(engineCC(d)) + ' cc'}`;
  groups[d.vehicle].appendChild(o);
}
sel.append(groups.Motorcycle, groups.Car);
sel.addEventListener('change', () => loadEngine(sel.value));

function engineCC(d) { return Math.PI / 4 * d.bore * d.bore * d.stroke * d.cyl.length / 1000; }

function loadEngine(id, keepState = false) {
  engineId = id;
  store.set('engine', id);
  sel.value = id;
  engine.setDef(ENGINES[id]);
  if (!keepState) {
    engine.state.throttle = 0; engine.state.load = 0;
    $('#throttle').value = 0; $('#load').value = 0;
  }
  engine.state.theta = 0;
  engine.warmStart();
  renderer.setEngine(engine);
  focus = -1;
  buildFocus();
  buildSpec();
  syncControls();
  buildPartList();
  if (selected && !partIdsForEngine(engine.def).has(selected) && PARTS[selected]?.drawn !== false) selectPart(null);
  audio.configure(engine);
  charts.cacheKey = '';
}

function buildFocus() {
  const wrap = $('#focusWrap'), fs = $('#focusSelect');
  const inline = engine.cyls.every(c => c.bank === 0);
  wrap.hidden = !(engine.n > 1 && inline);
  fs.innerHTML = '<option value="-1">All cylinders</option>' + engine.cyls.map((c, i) => `<option value="${i}">Cylinder ${i + 1}</option>`).join('');
  fs.value = String(focus);
}
$('#focusSelect').addEventListener('change', (e) => { focus = +e.target.value; });

function buildSpec() {
  const d = engine.def;
  const cc = engine.vdTotal;
  const chips = [
    d.cycle === 4 ? 'Four-stroke' : 'Two-stroke',
    d.fuel === 'diesel' ? 'Diesel (CI)' : 'Petrol (SI)',
    `${d.cyl.length} cyl`,
    d.valvetrain + (d.valvesPerCyl ? ` · ${d.valvesPerCyl * d.cyl.length} valves` : ''),
    d.cooling === 'air' ? 'Air-cooled' : 'Liquid-cooled',
    { carb: 'Carburettor', efi: 'Port fuel injection', di: 'Common-rail direct injection' }[d.induction],
    `Firing: ${d.firingOrder}`,
  ];
  $('#specCard').innerHTML = `<div class="spec">
    <h2>${d.name}</h2>
    <div class="sub">${d.example}</div>
    <p>${d.blurb}</p>
    <div class="chips">${chips.map(c => `<span class="chip">${c}</span>`).join('')}</div>
  </div>`;
  $('#throttleLabel').textContent = d.fuel === 'diesel' ? 'Accelerator (fuel)' : 'Throttle';
  $('#advLabel').textContent = d.fuel === 'diesel' ? 'Injection timing (BTDC)' : 'Ignition advance (BTDC)';
  $('#timingCard').hidden = d.cycle !== 4;
}

// ---------- controls ----------
function setFill(input) {
  const min = +input.min || 0, max = +input.max || 100;
  input.style.setProperty('--fill', ((input.value - min) / (max - min) * 100) + '%');
}
function bindRange(id, fn) {
  const el = $('#' + id);
  el.addEventListener('input', () => { fn(+el.value); setFill(el); });
  return el;
}

bindRange('throttle', v => { engine.state.throttle = v / 100; $('#throttleVal').textContent = v + '%'; });
bindRange('load', v => { engine.state.load = v / 100; $('#loadVal').textContent = v + '%'; });
bindRange('advance', v => { engine.params.advance = v; $('#advVal').textContent = v + '°'; if (engine.params.autoAdvance) engine.computeCurves(); });
$('#autoAdv').addEventListener('change', (e) => { engine.params.autoAdvance = e.target.checked; engine.computeCurves(); });
const geo = (k, unit, digits = 1) => bindRange(k, v => {
  engine.params[k] = v;
  if (k === 'stroke') { // keep rod ratio sensible
    const rod = $('#rod');
    rod.min = (v * 1.45).toFixed(1); rod.max = (v * 2.6).toFixed(1);
    if (engine.params.rod < v * 1.45) { engine.params.rod = v * 1.45; rod.value = engine.params.rod; }
    setFill(rod); $('#rodVal').textContent = engine.params.rod.toFixed(1) + ' mm';
  }
  engine.derive(); renderer.layoutDirty = true; charts.cacheKey = '';
  $('#' + k + 'Val').textContent = v.toFixed(digits) + unit;
  updateDerived();
});
geo('bore', ' mm'); geo('stroke', ' mm'); geo('rod', ' mm'); geo('cr', ':1');
for (const k of ['ivo', 'ivc', 'evo', 'evc']) {
  bindRange(k, v => {
    engine.params.timing[k] = v; engine.computeCurves(); charts.cacheKey = '';
    $('#' + k + 'Val').textContent = v + '°';
  });
}
$('#labelsTog').addEventListener('change', e => { renderer.opts.labels = e.target.checked; renderer.layoutDirty = true; });
$('#flowTog').addEventListener('change', e => { renderer.opts.flow = e.target.checked; });
$('#resetBtn').addEventListener('click', () => { loadEngine(engineId, true); toast('Engine reset to factory specification'); });

function syncControls() {
  const p = engine.params, d = engine.def;
  const set = (id, v, min, max, step) => {
    const el = $('#' + id);
    if (min != null) el.min = min; if (max != null) el.max = max; if (step != null) el.step = step;
    el.value = v; setFill(el);
  };
  set('bore', p.bore, (d.bore * 0.7).toFixed(1), (d.bore * 1.3).toFixed(1));
  set('stroke', p.stroke, (d.stroke * 0.7).toFixed(1), (d.stroke * 1.3).toFixed(1));
  set('rod', p.rod, (p.stroke * 1.45).toFixed(1), (p.stroke * 2.6).toFixed(1));
  set('cr', p.cr, d.fuel === 'diesel' ? 12 : 6, d.fuel === 'diesel' ? 24 : 15);
  set('advance', p.advance, 0, d.fuel === 'diesel' ? 25 : 50);
  $('#autoAdv').checked = p.autoAdvance;
  $('#boreVal').textContent = p.bore.toFixed(1) + ' mm';
  $('#strokeVal').textContent = p.stroke.toFixed(1) + ' mm';
  $('#rodVal').textContent = p.rod.toFixed(1) + ' mm';
  $('#crVal').textContent = p.cr.toFixed(1) + ':1';
  $('#advVal').textContent = p.advance + '°';
  if (p.timing) for (const k of ['ivo', 'ivc', 'evo', 'evc']) { set(k, p.timing[k]); $('#' + k + 'Val').textContent = p.timing[k] + '°'; }
  const th = $('#throttle'); setFill(th); $('#throttleVal').textContent = th.value + '%';
  const ld = $('#load'); setFill(ld); $('#loadVal').textContent = ld.value + '%';
  updateDerived();
}

function updateDerived() {
  const p = engine.params, e = engine;
  const eta = (1 - 1 / Math.pow(p.cr, 0.4)) * 100;
  const sq = p.bore / p.stroke;
  e.computeCurves();
  $('#derived').innerHTML = `
    <span>Displacement</span><b>${e.vdTotal >= 1000 ? (e.vdTotal / 1000).toFixed(2) + ' L' : e.vdTotal.toFixed(0) + ' cc'}</b>
    <span>Bore/stroke</span><b>${sq.toFixed(2)} ${sq > 1.05 ? '(over)' : sq < 0.95 ? '(under)' : '(square)'}</b>
    <span>Rod ratio</span><b>${(p.rod / p.stroke).toFixed(2)}</b>
    <span>Ideal Otto η</span><b>${eta.toFixed(1)}%</b>
    <span>Peak torque</span><b>${e.curves.peakT.toFixed(0)} Nm</b>
    <span>Peak power</span><b>${(e.curves.peakP * 1.341).toFixed(0)} hp</b>`;
}

// start/stop
$('#startBtn').addEventListener('click', () => {
  const st = engine.state;
  if (st.ignition && !st.stalled) { engine.stop(); }
  else { engine.start(); if (!playing) setPlaying(true); }
});

// transport
function setPlaying(p) { playing = p; $('#playBtn').textContent = p ? '❚❚' : '▶︎'; $('#playBtn').classList.toggle('primary', !p); }
$('#playBtn').addEventListener('click', () => setPlaying(!playing));
const step = (deg) => { setPlaying(false); engine.state.theta = mod(engine.state.theta + deg, 1440); };
$('#stepBack').addEventListener('click', () => step(-5));
$('#stepFwd').addEventListener('click', () => step(5));
function setSpeed(s) {
  speed = s;
  $$('#speedSeg button').forEach(b => b.classList.toggle('on', +b.dataset.speed === s));
}
$$('#speedSeg button').forEach(b => b.addEventListener('click', () => setSpeed(+b.dataset.speed)));

// keyboard
window.addEventListener('keydown', (e) => {
  if (e.target.matches('input[type=search], input[type=text], select')) return;
  if (e.code === 'Space') { e.preventDefault(); setPlaying(!playing); }
  else if (e.code === 'ArrowRight') step(e.shiftKey ? 30 : 5);
  else if (e.code === 'ArrowLeft') step(e.shiftKey ? -30 : -5);
  else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
    if (e.target.matches('input[type=range]')) return;
    e.preventDefault();
    const t = $('#throttle'); t.value = +t.value + (e.code === 'ArrowUp' ? 10 : -10); t.dispatchEvent(new Event('input'));
  }
});

// sound
$('#soundBtn').addEventListener('click', async () => {
  const b = $('#soundBtn');
  if (audio.enabled) { audio.disable(); b.setAttribute('aria-pressed', 'false'); return; }
  try { await audio.enable(); audio.configure(engine); b.setAttribute('aria-pressed', 'true'); }
  catch (err) { toast('Sound not available in this browser'); console.warn(err); }
});

// ---------- tabs ----------
function switchTab(t) {
  activeTab = t;
  $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  $$('.tab-body').forEach(el => { el.hidden = el.id !== 'tab-' + t; });
  if (t === 'data') charts.cacheKey = '';
}
$$('.tabs button').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
function pulseTab(t) {
  const b = $(`.tabs button[data-tab="${t}"]`);
  if (!b || activeTab === t) return;
  b.animate([{ background: 'rgba(255,176,32,.35)' }, { background: 'transparent' }], { duration: 700, iterations: 3 });
}

// ---------- parts ----------
function buildPartList() {
  const ids = partIdsForEngine(engine.def);
  const q = ($('#partSearch').value || '').toLowerCase();
  const html = SYSTEMS.map(([sys, label]) => {
    const items = Object.entries(PARTS).filter(([id, p]) => p.system === sys && (ids.has(id) || p.drawn === false))
      .filter(([id, p]) => !q || p.name.toLowerCase().includes(q) || p.what.toLowerCase().includes(q));
    if (!items.length) return '';
    return `<div class="part-group"><h4>${label}</h4><div class="part-btns">${items.map(([id, p]) =>
      `<button class="part-btn ${p.drawn === false ? 'off' : ''} ${id === selected ? 'on' : ''}" data-part="${id}" title="${p.drawn === false ? 'Not shown in the cut-away' : 'Highlight in drawing'}">${p.name}</button>`).join('')}</div></div>`;
  }).join('');
  $('#partList').innerHTML = html || '<p class="muted">No matching components.</p>';
}
$('#partSearch').addEventListener('input', buildPartList);
$('#partList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-part]');
  if (b) selectPart(b.dataset.part, true);
});

function selectPart(id, fromList = false) {
  selected = id;
  const box = $('#partDetail');
  if (!id || !PARTS[id]) {
    box.innerHTML = '<p class="muted">Tap or hover any component in the drawing — or pick one below — to learn what it does.</p>';
  } else {
    const p = PARTS[id];
    const sys = SYSTEMS.find(s => s[0] === p.system)?.[1] || '';
    box.innerHTML = `<div class="sys">${sys}</div><h2>${p.name}</h2>
      <dl>
        <dt>What it is</dt><dd>${p.what}</dd>
        <dt>How it works</dt><dd>${p.how}</dd>
        ${p.material ? `<dt>Made of</dt><dd>${p.material}</dd>` : ''}
        ${p.failure ? `<dt>When it goes wrong</dt><dd>${p.failure}</dd>` : ''}
        ${p.fact ? `<dt>Did you know?</dt><dd>${p.fact}</dd>` : ''}
      </dl>
      ${p.drawn === false ? '<div class="note">This component is not shown in the cut-away drawing.</div>' : ''}`;
  }
  $$('.part-btn').forEach(b => b.classList.toggle('on', b.dataset.part === id));
  if (fromList && isWide()) box.scrollIntoView({ block: 'nearest' });
  if (fromList && !isWide()) box.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

// canvas interaction
const tip = $('#tooltip');
function canvasPoint(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  const { x, y } = canvasPoint(e);
  const id = renderer.hitTest(x, y);
  hovered = id;
  if (id && PARTS[id]) {
    tip.hidden = false;
    tip.innerHTML = `<b>${PARTS[id].name}</b>${PARTS[id].what}`;
    const wr = $('#canvasWrap').getBoundingClientRect();
    const tx = Math.min(x + 14, wr.width - 250), ty = Math.min(y + 14, wr.height - 70);
    tip.style.left = Math.max(6, tx) + 'px'; tip.style.top = Math.max(6, ty) + 'px';
    canvas.style.cursor = 'pointer';
  } else { tip.hidden = true; canvas.style.cursor = 'crosshair'; }
});
canvas.addEventListener('pointerleave', () => { hovered = null; tip.hidden = true; });
canvas.addEventListener('click', (e) => {
  const { x, y } = canvasPoint(e);
  const id = renderer.hitTest(x, y);
  selectPart(id);
  if (id) {
    if (isWide()) switchTab('parts');
    else {
      tip.hidden = false;
      tip.innerHTML = `<b>${PARTS[id].name}</b>${PARTS[id].what}<br><span style="color:#4aa3ff">See Parts tab for more ›</span>`;
      const wr = $('#canvasWrap').getBoundingClientRect();
      tip.style.left = Math.max(6, Math.min(x - 100, wr.width - 250)) + 'px';
      tip.style.top = Math.max(6, Math.min(y + 16, wr.height - 90)) + 'px';
      clearTimeout(tip._t); tip._t = setTimeout(() => { tip.hidden = true; }, 3500);
      buildPartList();
    }
  }
});

// ---------- lessons ----------
let done = new Set(store.get('lessonsDone', []));
function buildLessonList() {
  $('#lessonList').innerHTML = '<p class="muted" style="margin-top:0">Short guided lessons. Each step drives the simulator for you — read, watch, then experiment.</p>' +
    LESSONS.map(l => `<button class="lesson-item ${done.has(l.id) ? 'done' : ''}" data-lesson="${l.id}"><span><b>${l.title}</b><br><span class="lvl">${l.level} · ${l.steps.length} steps</span></span></button>`).join('');
}
$('#lessonList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-lesson]');
  if (b) openLesson(b.dataset.lesson, 0);
});
function openLesson(id, k) {
  const l = LESSONS.find(x => x.id === id);
  const s = l.steps[k];
  $('#lessonList').hidden = true;
  const v = $('#lessonView'); v.hidden = false;
  v.innerHTML = `<div class="lesson">
    <button class="back-link" data-back>‹ All lessons</button>
    <h2>${l.title}</h2>
    <div class="step"><h3>${s.h}</h3><p>${s.p}</p></div>
    <div class="nav">
      <button class="btn" data-prev ${k === 0 ? 'disabled' : ''}>‹ Back</button>
      <div class="dots">${l.steps.map((_, i) => `<i class="${i === k ? 'on' : ''}"></i>`).join('')}</div>
      ${k < l.steps.length - 1 ? '<button class="btn primary" data-next>Next ›</button>' : '<button class="btn primary" data-finish>Finish ✓</button>'}
    </div>
    <button class="btn wide ghost" style="margin-top:10px" data-replay>↻ Show me again</button>
  </div>`;
  v.onclick = (e) => {
    if (e.target.closest('[data-back]')) closeLesson();
    else if (e.target.closest('[data-prev]')) openLesson(id, k - 1);
    else if (e.target.closest('[data-next]')) openLesson(id, k + 1);
    else if (e.target.closest('[data-replay]')) act(s.act || {});
    else if (e.target.closest('[data-finish]')) { done.add(id); store.set('lessonsDone', [...done]); closeLesson(); toast('Lesson complete!'); }
  };
  act(s.act || {});
}
function closeLesson() { $('#lessonView').hidden = true; $('#lessonList').hidden = false; buildLessonList(); }

function act(a) {
  if (a.engine && a.engine !== engineId) loadEngine(a.engine);
  if (a.focus != null) { focus = engine.n > 1 ? a.focus : -1; $('#focusSelect').value = String(focus); }
  if (a.speed != null) setSpeed(a.speed);
  if (a.throttle != null) { const t = $('#throttle'); t.value = Math.round(a.throttle * 100); t.dispatchEvent(new Event('input')); }
  if (a.load != null) { const t = $('#load'); t.value = Math.round(a.load * 100); t.dispatchEvent(new Event('input')); }
  if (a.autoAdvance != null) { $('#autoAdv').checked = a.autoAdvance; engine.params.autoAdvance = a.autoAdvance; engine.computeCurves(); }
  if (a.advance != null) { const t = $('#advance'); t.value = a.advance; t.dispatchEvent(new Event('input')); }
  if (a.cr != null) { const t = $('#cr'); t.value = a.cr; t.dispatchEvent(new Event('input')); }
  if (a.theta != null) {
    const c0 = engine.cyls[0];
    engine.state.theta = mod(a.theta + c0.fireAt - (engine.def.cycle === 4 ? 360 : 0), engine.cycleDeg);
    renderer.lastTheta = null;
  }
  if (a.play != null) setPlaying(a.play);
  if ('part' in a) selectPart(a.part);
  if (a.tab) pulseTab(a.tab);
  if (!engine.state.ignition || engine.state.stalled) engine.warmStart();
}

// ---------- quiz ----------
let quiz = null;
function newQuiz() {
  const order = QUIZ.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, 10);
  quiz = { order, k: 0, score: 0, answered: false };
  renderQuiz();
}
function renderQuiz() {
  const v = $('#quizView');
  if (!quiz) {
    const best = store.get('quizBest', null);
    v.innerHTML = `<div class="quiz"><div class="card"><h3>Engine quiz</h3><p>10 random questions about how engines work. Try the lessons first!</p>
      ${best != null ? `<p class="muted">Best score: ${best}/10</p>` : ''}
      <button class="btn primary wide" data-start>Start quiz</button></div></div>`;
    v.querySelector('[data-start]').onclick = newQuiz;
    return;
  }
  if (quiz.k >= quiz.order.length) {
    const best = Math.max(store.get('quizBest', 0), quiz.score); store.set('quizBest', best);
    v.innerHTML = `<div class="quiz"><div class="card" style="text-align:center"><div class="score">${quiz.score}/10</div>
      <p>${quiz.score >= 9 ? 'Master mechanic! 🏆' : quiz.score >= 6 ? 'Nice work — you know your engines.' : 'Keep learning — try the lessons and play with the simulator.'}</p>
      <button class="btn primary wide" data-again>Try again</button></div></div>`;
    v.querySelector('[data-again]').onclick = newQuiz;
    return;
  }
  const item = QUIZ[quiz.order[quiz.k]];
  v.innerHTML = `<div class="quiz">
    <div class="progress"><span>Question ${quiz.k + 1} / ${quiz.order.length}</span><span>Score ${quiz.score}</span></div>
    <div class="q">${item.q}</div>
    ${item.a.map((t, i) => `<button class="opt" data-i="${i}">${t}</button>`).join('')}
    <div class="why" hidden></div>
    <button class="btn primary wide" data-next hidden>Next ›</button></div>`;
  v.onclick = (e) => {
    const o = e.target.closest('.opt');
    if (o && !quiz.answered) {
      quiz.answered = true;
      const i = +o.dataset.i;
      if (i === item.c) quiz.score++;
      v.querySelectorAll('.opt').forEach((b, j) => { if (j === item.c) b.classList.add('right'); else if (j === i) b.classList.add('wrong'); });
      const w = v.querySelector('.why'); w.hidden = false; w.textContent = (i === item.c ? '✓ Correct. ' : '✗ Not quite. ') + item.why;
      v.querySelector('[data-next]').hidden = false;
    }
    if (e.target.closest('[data-next]')) { quiz.k++; quiz.answered = false; renderQuiz(); }
  };
}

// ---------- readouts ----------
function stat(label, val) { return `<div class="stat"><small>${label}</small><b>${val}</b></div>`; }
function strokeName() { return renderer.phaseInfo(engine.cycleAngle(0)).label.toLowerCase(); }
function updateReadouts() {
  const st = engine.state, d = engine.def;
  const c = engine.cycleAngle(0);
  $('#crankRead').textContent = `${c.toFixed(0)}°`;
  $('#strokeRead').textContent = `cyl 1 · ${strokeName()}`;
  const hp = st.power * 1.341;
  $('#quickStats').innerHTML =
    stat('RPM', Math.round(st.rpm)) +
    stat('Torque', `${Math.max(0, st.torque).toFixed(d.cyl.length > 2 ? 0 : 1)} Nm`) +
    stat('Power', `${Math.max(0, hp).toFixed(1)} hp`) +
    (d.fuel === 'diesel' ? stat('Fuel qty', `${(st.thrEff * 100).toFixed(0)}%`) : stat('Manifold', `${st.map.toFixed(2)} bar`)) +
    stat(d.fuel === 'diesel' ? 'Injection' : 'Spark adv', `${st.advanceNow.toFixed(0)}°`);
  $('#badgeLimiter').hidden = !st.limiter;
  $('#badgeKnock').hidden = !(st.knock > 0.15 && st.firing);
  $('#badgeStalled').hidden = !st.stalled;
  $('#badgeOff').hidden = st.ignition || st.rpm > 30;
  $('#badgeStarter').hidden = !st.starter;
  const sb = $('#startBtn');
  const running = st.ignition && !st.stalled;
  sb.textContent = running ? 'Stop' : 'Start';
  sb.classList.toggle('on', running);
  if (activeTab === 'data') {
    const pv = engine.pistonDX(mod(c, 360)) * st.rpm * 2 * Math.PI / 60 / 1000;
    const sp = 2 * engine.params.stroke / 1000 * st.rpm / 60;
    const fireHz = st.rpm / 60 * engine.n / (d.cycle === 4 ? 2 : 1);
    const eta = (1 - 1 / Math.pow(engine.params.cr, 0.4)) * 100;
    $('#dataStats').innerHTML =
      stat('RPM', Math.round(st.rpm)) +
      stat('Torque', `${st.torque.toFixed(1)} Nm`) +
      stat('Power', `${st.power.toFixed(1)} kW`) +
      stat('IMEP', `${st.imep.toFixed(1)} bar`) +
      stat('Mean pist. spd', `${sp.toFixed(1)} m/s`) +
      stat('Piston now', `${pv.toFixed(1)} m/s`) +
      stat('Firing freq', `${fireHz.toFixed(1)} Hz`) +
      stat('Ideal eff.', `${eta.toFixed(0)}%`) +
      stat(d.fuel === 'diesel' ? 'Boost' : 'MAP', `${st.map.toFixed(2)} bar`) +
      stat('Idle valve', `${(st.idleValve * 100).toFixed(0)}%`);
  }
}

// ---------- main loop ----------
let last = performance.now();
let chartT = 0, readT = 0;
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (playing) {
    let simDt = dt * speed;
    const stepMax = 1 / 900;
    let n = Math.min(40, Math.ceil(simDt / stepMax));
    const h = simDt / n;
    for (let i = 0; i < n; i++) engine.update(h);
  }
  renderer.draw({ selected, hovered, focus });
  charts.drawTach($('#tach'));
  audio.update(engine, playing ? speed : 0);
  readT += dt;
  if (readT > 0.1) { readT = 0; updateReadouts(); }
  chartT += dt;
  if (activeTab === 'data' && chartT > 0.066) {
    chartT = 0;
    charts.drawPV($('#pvChart'));
    charts.drawPressureTorque($('#tqChart'));
    charts.drawCurves($('#curveChart'));
    charts.drawTiming($('#timingChart'));
  }
  requestAnimationFrame(frame);
}

// ---------- misc ----------
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(t._t); t._t = setTimeout(() => { t.hidden = true; }, 2200);
}
const ro = new ResizeObserver(() => renderer.resize());
ro.observe($('#canvasWrap'));

// PWA install
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; $('#installBtn').hidden = false; });
$('#installBtn').addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null; $('#installBtn').hidden = true;
});
window.addEventListener('appinstalled', () => { $('#installBtn').hidden = true; toast('Engine Lab installed!'); });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW failed', err)));
}

// boot
loadEngine(engineId);
buildLessonList();
renderQuiz();
renderer.resize();
requestAnimationFrame(frame);
window.__engine = engine; // handy for debugging in the console
