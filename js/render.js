// Canvas renderer: draws a live cut-away of every cylinder, registers each
// drawn component for hover/click hit-testing, and draws leader labels.
import { mod, wiebe } from './sim.js';

const DEG = Math.PI / 180;
const HL = '#ffd84d';
const COL = {
  bg: '#0d1520',
  block: '#4f5b69', blockEdge: '#2b333d',
  head: '#5d6a79', cover: '#3f4a57',
  liner: '#7d8896',
  piston: '#b9c2cd', pistonEdge: '#6c7682', rings: '#39424d',
  rod: '#8e99a7', crank: '#727e8d', crankEdge: '#3a434e', journal: '#a7b1bd',
  valve: '#cdb27f', valveEdge: '#7c6845',
  spring: '#3fa7e0', cam: '#d1a24e', camEdge: '#7d5d22', bucket: '#9aa6b3',
  plugCeramic: '#f2efe6', plugMetal: '#9ea7b1',
  cavity: '#141c26', port: '#1b2531',
  oil: 'rgba(214,150,30,0.55)', coolant: 'rgba(40,140,235,0.35)',
  fin: '#46515e', chain: '#9ba5b0', gasket: '#c0563b',
  carb: '#8792a0', filter: '#5f6b3a', reed: '#c8794a',
};

const V = (x, y) => ({ x, y });
const add = (a, b) => V(a.x + b.x, a.y + b.y);
const sub = (a, b) => V(a.x - b.x, a.y - b.y);
const mul = (a, k) => V(a.x * k, a.y * k);
const rot = (a, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return V(a.x * c - a.y * s, a.x * s + a.y * c); };
const len = (a) => Math.hypot(a.x, a.y);
const norm = (a) => mul(a, 1 / (len(a) || 1));
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const bez = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return V(u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y);
};

export class Renderer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = { labels: true, flow: true, focus: -1, selected: null, hovered: null };
    this.hits = [];
    this.setEngine(engine);
  }

  setEngine(engine) {
    this.engine = engine;
    this.flow = {};
    this.lastTheta = null;
    this.layoutDirty = true;
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = r.width; this.H = r.height;
    this.canvas.width = Math.max(1, Math.round(r.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * this.dpr));
    this.layoutDirty = true;
  }

  // ----- geometry shared by all cylinders -----
  computeGeom() {
    const e = this.engine, p = e.params, d = e.def;
    const B = p.bore, r = e.r, l = e.l;
    const four = d.cycle === 4, diesel = d.fuel === 'diesel';
    const g = { B, r, l, four, diesel, half: B / 2 };
    g.ch = (four ? 0.36 : 0.42) * B;
    g.deckY = -(r + l + g.ch + 0.015 * B);
    g.roofH = four ? (diesel ? 0.02 * B : 0.16 * B) : 0.17 * B;
    g.roofY = g.deckY - g.roofH;
    g.wall = 0.15 * B;
    g.cylBottomY = -(l - r) + 0.08 * B;
    g.webR = r + (four ? 0.22 : 0.25) * B;
    g.caseHalf = r + 0.5 * B;
    g.caseBottom = r + 0.32 * B;
    g.sumpBottom = r + 0.9 * B;
    g.ohc = d.valvetrain === 'SOHC' ? 'sohc' : 'dohc';
    if (four) {
      g.a = diesel ? 0 : Math.atan(g.roofH / g.half);
      g.seatY = diesel ? g.deckY - 0.004 * B : (g.deckY + g.roofY) / 2;
      g.Lv = (diesel ? 1.05 : 0.95) * B;
      g.lift = 0.12 * B;
      g.camR = 0.12 * B;
      g.dirIn = V(-Math.sin(g.a), -Math.cos(g.a));
      g.seatIn = V(-B / 4, g.seatY);
      const tip = add(g.seatIn, mul(g.dirIn, g.Lv));
      if (g.ohc === 'dohc') {
        g.camIn = add(g.seatIn, mul(g.dirIn, g.Lv + 0.1 * B + g.camR));
        g.headTop = g.camIn.y - g.camR - 0.22 * B;
      } else {
        g.cam = V(0, tip.y - 0.05 * B);
        g.headTop = g.cam.y - g.camR - 0.3 * B;
      }
    } else {
      g.headTop = g.roofY - 0.42 * B;
      const P = d.ports;
      g.exTopY = -(e.l + e.r - e.pistonX(P.exhaustOpen)) - g.ch;
      g.trTopY = -(e.l + e.r - e.pistonX(P.transferOpen)) - g.ch;
      g.portBotY = -(e.l - e.r) - g.ch + 0.02 * B;
    }
    // local-frame extents for fitting
    g.ext = four ? { x0: -1.25 * B, x1: 1.25 * B, y0: g.headTop - 0.05 * B, y1: g.sumpBottom }
      : { x0: -1.55 * B, x1: 2.2 * B, y0: g.headTop - 0.05 * B, y1: g.sumpBottom };
    this.g = g;

    // cylinder placement (world mm, crank centre of each)
    const n = e.n, inline = e.cyls.every(c => c.bank === 0);
    g.inline = inline;
    g.pitch = (four ? 2.8 : 2.5) * B;
    this.place = e.cyls.map((c, i) => ({
      x: inline ? (i - (n - 1) / 2) * g.pitch : 0, y: 0, bank: c.bank * DEG, mirror: c.mirror,
    }));
  }

  fit() {
    const g = this.g, focus = this.opts.focus;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    this.place.forEach((pl, i) => {
      if (focus >= 0 && g.inline && i !== focus) return;
      const corners = [V(g.ext.x0, g.ext.y0), V(g.ext.x1, g.ext.y0), V(g.ext.x0, g.ext.y1), V(g.ext.x1, g.ext.y1)];
      for (const c of corners) {
        const w = add(rot(c, pl.bank), V(pl.x, pl.y));
        x0 = Math.min(x0, w.x); x1 = Math.max(x1, w.x); y0 = Math.min(y0, w.y); y1 = Math.max(y1, w.y);
      }
    });
    if (!g.inline) { y1 = Math.max(y1, g.sumpBottom); }
    const showLabels = this.labelsActive();
    const side = showLabels ? Math.min(170, this.W * 0.22) : 16;
    const top = 34, bottom = 12;
    const sw = (this.W - side * 2) / (x1 - x0), sh = (this.H - top - bottom) / (y1 - y0);
    this.scale = Math.max(0.05, Math.min(sw, sh));
    this.offX = this.W / 2 - (x0 + x1) / 2 * this.scale;
    this.offY = top + (this.H - top - bottom) / 2 - (y0 + y1) / 2 * this.scale;
    this.layoutDirty = false;
  }

  labelsActive() {
    return this.opts.labels && (this.engine.n === 1 || (this.opts.focus >= 0 && this.g && this.g.inline)) && this.W > 420;
  }

  // ----- part helper: fill/stroke + register for hit testing -----
  part(id, build, fill, stroke = null, lw = 1, opt = {}) {
    const ctx = this.ctx;
    const p = new Path2D();
    build(p);
    if (fill) { ctx.fillStyle = fill; ctx.fill(p, opt.rule || 'nonzero'); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw * this.px; ctx.stroke(p); }
    this.hilite(id, p, 'fill');
    if (id) this.hits.push({ id, path: p, m: ctx.getTransform(), kind: 'fill' });
    return p;
  }
  // a part that is a thick stroked line (ports, pipes, chains)
  strokePart(id, build, color, width, opt = {}) {
    const ctx = this.ctx;
    const p = new Path2D();
    build(p);
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = opt.cap || 'round'; ctx.lineJoin = 'round';
    if (opt.dash) { ctx.setLineDash(opt.dash); ctx.lineDashOffset = opt.dashOffset || 0; }
    if (opt.alpha != null) ctx.globalAlpha = opt.alpha;
    ctx.stroke(p);
    ctx.restore();
    if (id) {
      this.hits.push({ id, path: p, m: ctx.getTransform(), kind: 'stroke', width: Math.max(width, 6 * this.px) });
      this.hilite(id, p, 'stroke', width);
    }
    return p;
  }
  hilite(id, p, kind, width) {
    if (!id) return;
    const { selected, hovered } = this.opts;
    if (id !== selected && id !== hovered) return;
    const ctx = this.ctx;
    ctx.save();
    const sel = id === selected;
    ctx.shadowColor = HL; ctx.shadowBlur = sel ? 14 : 6;
    if (kind === 'fill') {
      if (sel) { ctx.fillStyle = 'rgba(255,216,77,0.28)'; ctx.fill(p); }
      ctx.strokeStyle = HL; ctx.lineWidth = (sel ? 2.2 : 1.4) * this.px; ctx.stroke(p);
    } else {
      ctx.strokeStyle = sel ? 'rgba(255,216,77,0.55)' : 'rgba(255,216,77,0.3)';
      ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke(p);
    }
    ctx.restore();
  }
  anchor(id, x, y) {
    if (!this.collectAnchors || this.anchors[id]) return;
    const pt = this.ctx.getTransform().transformPoint(new DOMPoint(x, y));
    this.anchors[id] = { x: pt.x / this.dpr, y: pt.y / this.dpr };
  }

  // ----- main draw -----
  draw(opts = {}) {
    Object.assign(this.opts, opts);
    if (this.layoutDirty || this._lastFocus !== this.opts.focus || this._lastLabels !== this.opts.labels) {
      this.computeGeom(); this.fit();
      this._lastFocus = this.opts.focus; this._lastLabels = this.opts.labels;
    }
    const e = this.engine, ctx = this.ctx, g = this.g, st = e.state;
    // track crank travel for flow animation
    const th = st.theta;
    let dth = this.lastTheta == null ? 0 : mod(th - this.lastTheta, 1440);
    if (dth > 720) dth = 0;
    this.lastTheta = th;
    this.dth = dth;

    this.hits = [];
    this.anchors = {};
    this.phaseTags = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawGrid();

    const s = this.scale * this.dpr;
    ctx.setTransform(s, 0, 0, s, this.offX * this.dpr, this.offY * this.dpr);
    this.base = ctx.getTransform();
    this.px = 1 / this.scale;

    const focus = g.inline ? this.opts.focus : -1;
    const visible = this.place.map((_, i) => focus < 0 || i === focus);
    this.collectAnchors = this.labelsActive();

    // shared crankcase / sump
    this.drawCrankcase(visible);
    // crank webs
    if (g.inline) {
      e.cyls.forEach((c, i) => { if (visible[i]) this.withCyl(i, () => this.drawCrank(i)); });
    } else {
      this.withCyl(0, () => this.drawCrank(0, true));
    }
    // timing chain (behind the cylinder)
    if (g.four && (e.n === 1 || focus >= 0)) {
      const ti = focus >= 0 ? focus : 0;
      this.withCyl(ti, () => this.drawTimingDrive(ti));
    }
    // cylinders
    e.cyls.forEach((c, i) => {
      if (!visible[i]) return;
      this.withCyl(i, () => this.drawCylinder(i));
      this.collectAnchors = false; // only label first visible cylinder
    });
    if (!g.inline) this.withCyl(0, () => this.drawCrankPinCap(0));
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawPhaseTags();
    if (this.labelsActive()) this.drawLabels();
  }

  withCyl(i, fn) {
    const ctx = this.ctx, pl = this.place[i];
    ctx.save();
    ctx.setTransform(this.base);
    ctx.translate(pl.x, pl.y);
    ctx.rotate(pl.bank);
    fn();
    ctx.restore();
  }

  drawGrid() {
    const ctx = this.ctx, d = this.dpr;
    ctx.save();
    ctx.strokeStyle = 'rgba(120,170,230,0.06)';
    ctx.lineWidth = 1;
    const step = 28 * d;
    ctx.beginPath();
    for (let x = 0; x < this.canvas.width; x += step) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, this.canvas.height); }
    for (let y = 0; y < this.canvas.height; y += step) { ctx.moveTo(0, y + 0.5); ctx.lineTo(this.canvas.width, y + 0.5); }
    ctx.stroke();
    ctx.restore();
  }

  // ---------- crankcase, sump & oil ----------
  drawCrankcase(visible) {
    const e = this.engine, g = this.g, ctx = this.ctx, B = g.B;
    const idx = visible.map((v, i) => v ? i : -1).filter(i => i >= 0);
    let xa, xb;
    if (g.inline) {
      xa = this.place[idx[0]].x - g.caseHalf - 0.12 * B;
      xb = this.place[idx[idx.length - 1]].x + g.caseHalf + 0.12 * B;
    } else { xa = -g.caseHalf - 0.25 * B; xb = g.caseHalf + 0.25 * B; }
    const top = g.inline ? g.cylBottomY : -(g.webR + 0.12 * B);
    const wallT = 0.07 * B;
    ctx.save(); ctx.setTransform(this.base);
    const two = !g.four;
    const sumpB = two ? g.caseBottom + 0.12 * B : g.sumpBottom;
    // outer casing
    this.part('crankcase', p => {
      if (two) p.roundRect(xa + 0.25 * B, top, xb - xa - 0.5 * B, g.caseBottom + 0.12 * B - top, 0.35 * B);
      else p.roundRect(xa, top, xb - xa, g.caseBottom - top, [0, 0, 0.1 * B, 0.1 * B]);
    }, COL.block, COL.blockEdge, 1.2);
    // inner cavity
    this.part(null, p => {
      if (two) p.roundRect(xa + 0.25 * B + wallT, top + wallT, xb - xa - 0.5 * B - 2 * wallT, g.caseBottom + 0.12 * B - top - 2 * wallT, 0.3 * B);
      else p.rect(xa + wallT, top, xb - xa - 2 * wallT, g.caseBottom - top + 0.02 * B);
    }, COL.cavity);
    if (two) {
      // crankcase charge (2T: pumped fresh mixture)
      const c = e.cycleAngle(0);
      const comp = 0.5 - 0.5 * Math.cos(c * DEG); // high when piston down
      ctx.save();
      ctx.globalAlpha = 0.15 + 0.3 * comp;
      ctx.fillStyle = '#4aa3ff';
      const pth = new Path2D();
      pth.roundRect(xa + 0.25 * B + wallT, top + wallT, xb - xa - 0.5 * B - 2 * wallT, g.caseBottom + 0.12 * B - top - 2 * wallT, 0.3 * B);
      ctx.fill(pth);
      ctx.restore();
      this.anchor('crankcase', xb - 0.3 * B, g.caseBottom * 0.6);
    } else {
      // sump
      this.part('oilSump', p => {
        p.moveTo(xa + 0.08 * B, g.caseBottom);
        p.lineTo(xb - 0.08 * B, g.caseBottom);
        p.lineTo(xb - 0.2 * B, sumpB);
        p.lineTo(xa + 0.2 * B, sumpB);
        p.closePath();
      }, '#3c4651', COL.blockEdge, 1.2);
      this.part(null, p => {
        const t = 0.05 * B;
        p.moveTo(xa + 0.08 * B + t, g.caseBottom);
        p.lineTo(xb - 0.08 * B - t, g.caseBottom);
        p.lineTo(xb - 0.2 * B - t, sumpB - t);
        p.lineTo(xa + 0.2 * B + t, sumpB - t);
        p.closePath();
      }, COL.cavity);
      // oil with gentle slosh
      const lvl = g.caseBottom + 0.3 * B + Math.sin(e.state.theta * DEG * 2) * 0.01 * B;
      this.part('oil', p => {
        const t = 0.05 * B;
        p.moveTo(xa + 0.2 * B, lvl);
        p.lineTo(xb - 0.2 * B, lvl);
        p.lineTo(xb - 0.2 * B - t, sumpB - t);
        p.lineTo(xa + 0.2 * B + t, sumpB - t);
        p.closePath();
      }, COL.oil);
      // oil pump + pickup
      const px = (idx.length > 1 ? this.place[idx[0]].x : 0) + 0.55 * B;
      this.strokePart('oilPump', p => { p.moveTo(px, g.caseBottom - 0.05 * B); p.lineTo(px, sumpB - 0.18 * B); }, '#8a7a5a', 0.06 * B, { cap: 'butt' });
      this.part('oilPump', p => p.roundRect(px - 0.13 * B, g.caseBottom - 0.2 * B, 0.26 * B, 0.17 * B, 0.03 * B), '#8a7a5a', COL.blockEdge, 1);
      this.part('oilPump', p => p.ellipse(px, sumpB - 0.15 * B, 0.1 * B, 0.04 * B, 0, 0, Math.PI * 2), '#8a7a5a');
      this.anchor('oilSump', xb - 0.25 * B, sumpB - 0.05 * B);
      this.anchor('oil', xa + 0.45 * B, lvl + 0.1 * B);
      this.anchor('oilPump', px, g.caseBottom - 0.1 * B);
      this.anchor('crankcase', xb - 0.05 * B, top + (g.caseBottom - top) * 0.6);
    }
    ctx.restore();
  }

  // ---------- crankshaft ----------
  drawCrank(i, shared = false) {
    const e = this.engine, g = this.g, B = g.B, ctx = this.ctx;
    const phi = e.geomAngle(i) * DEG;
    const r = g.r;
    const pin = V(r * Math.sin(phi), -r * Math.cos(phi));
    if (!g.four) {
      // full-circle flywheels
      this.part('crankshaft', p => p.arc(0, 0, g.webR, 0, Math.PI * 2), COL.crank, COL.crankEdge, 1.2);
      // counterweight cut-outs (lightening) opposite pin
      ctx.save(); ctx.rotate(phi);
      this.part('counterweight', p => { p.moveTo(0, 0); p.arc(0, 0, g.webR * 0.92, Math.PI * 0.25 + Math.PI / 2 - Math.PI / 2, Math.PI * 0.75); p.closePath(); }, '#5d6876');
      ctx.restore();
    } else {
      ctx.save(); ctx.rotate(phi);
      // counterweight (opposite pin)
      this.part('counterweight', p => {
        p.moveTo(0, 0);
        p.arc(0, 0, g.webR, Math.PI / 2 - 1.15, Math.PI / 2 + 1.15);
        p.closePath();
      }, '#66717f', COL.crankEdge, 1);
      // web
      this.part('crankshaft', p => {
        p.roundRect(-0.2 * B, -r - 0.17 * B, 0.4 * B, r + 0.38 * B, 0.18 * B);
      }, COL.crank, COL.crankEdge, 1.2);
      ctx.restore();
    }
    this.part('crankshaft', p => p.arc(0, 0, 0.13 * B, 0, Math.PI * 2), COL.journal, COL.crankEdge, 1);
    this.anchor('crankshaft', 0.1 * B, 0.1 * B);
    this.anchor('counterweight', -Math.sin(phi) * g.webR * 0.75, Math.cos(phi) * g.webR * 0.75);
    if (shared) this._pin = pin;
  }
  drawCrankPinCap(i) {
    const e = this.engine, g = this.g, B = g.B;
    const phi = e.geomAngle(i) * DEG;
    const pin = V(g.r * Math.sin(phi), -g.r * Math.cos(phi));
    this.part('crankshaft', p => p.arc(pin.x, pin.y, 0.11 * B, 0, Math.PI * 2), COL.journal, COL.crankEdge, 1);
  }

  // ---------- one cylinder ----------
  drawCylinder(i) {
    const e = this.engine, g = this.g, B = g.B, ctx = this.ctx, st = e.state;
    const c = e.cycleAngle(i);
    const phi = mod(c, 360);
    const x = e.pistonX(phi);
    const pinY = -(g.l + g.r - x);
    const crownY = pinY - g.ch;
    const phiR = phi * DEG;
    const crankPin = V(g.r * Math.sin(phiR), -g.r * Math.cos(phiR));

    // connecting rod
    this.drawRod(crankPin, V(0, pinY));
    // block & cylinder (walls first so piston covers 2T ports)
    this.drawBlock(i, c);
    // bore cavity + gas
    this.drawChamberGas(i, c, crownY);
    // piston
    this.drawPiston(pinY, crownY);
    // head
    if (g.four) this.drawHead4T(i, c);
    else this.drawHead2T(i, c);

    // phase tag (screen space later)
    const tagPt = ctx.getTransform().transformPoint(new DOMPoint(0, g.headTop - 0.08 * B));
    this.phaseTags.push({ x: tagPt.x / this.dpr, y: tagPt.y / this.dpr, ...this.phaseInfo(c), n: i + 1 });
  }

  phaseInfo(c) {
    const e = this.engine;
    if (e.def.cycle === 4) {
      if (c < 180) return { label: 'INTAKE', color: '#4aa3ff' };
      if (c < 360) return { label: 'COMPRESSION', color: '#46d39a' };
      if (c < 540) return { label: 'POWER', color: '#ff7a3d' };
      return { label: 'EXHAUST', color: '#a0a8b4' };
    }
    const P = e.def.ports;
    if (c < P.exhaustOpen) return { label: 'POWER', color: '#ff7a3d' };
    if (c < P.transferOpen) return { label: 'EXHAUST', color: '#a0a8b4' };
    if (c < 360 - P.transferOpen) return { label: 'TRANSFER', color: '#4aa3ff' };
    if (c < 360 - P.exhaustOpen) return { label: 'EXHAUST (spill)', color: '#a0a8b4' };
    return { label: 'COMPRESSION', color: '#46d39a' };
  }

  drawRod(big, small) {
    const ctx = this.ctx, B = this.g.B;
    const d = sub(small, big), L = len(d);
    const ang = Math.atan2(d.y, d.x) - Math.PI / 2; // rod axis along +y in rod frame
    ctx.save();
    ctx.translate(big.x, big.y);
    ctx.rotate(ang);
    const rb = 0.2 * B, rs = 0.12 * B;
    this.part('conrod', p => {
      p.moveTo(-0.13 * B, 0.1 * B);
      p.lineTo(-0.075 * B, L - 0.05 * B);
      p.lineTo(0.075 * B, L - 0.05 * B);
      p.lineTo(0.13 * B, 0.1 * B);
      p.closePath();
      p.moveTo(rb, 0); p.arc(0, 0, rb, 0, Math.PI * 2);
      p.moveTo(rs, L); p.arc(0, L, rs, 0, Math.PI * 2);
    }, COL.rod, '#525c68', 1);
    // big-end bearing shell + bolts
    this.part('rodBearing', p => { p.arc(0, 0, rb * 0.72, 0, Math.PI * 2); }, '#c9a65a');
    this.part(null, p => { p.arc(0, 0, rb * 0.55, 0, Math.PI * 2); }, COL.journal);
    ctx.restore();
    this.anchor('conrod', (big.x + small.x) / 2 + 0.08 * B, (big.y + small.y) / 2);
  }

  drawPiston(pinY, crownY) {
    const g = this.g, B = g.B, h = g.half;
    const w = h - 0.012 * B;
    const skirt = pinY + (g.four ? 0.3 : 0.34) * B;
    this.part('piston', p => {
      if (g.diesel) {
        p.moveTo(-w, skirt); p.lineTo(-w, crownY); p.lineTo(-0.27 * B, crownY);
        p.quadraticCurveTo(-0.24 * B, crownY + 0.17 * B, 0, crownY + 0.1 * B);
        p.quadraticCurveTo(0.24 * B, crownY + 0.17 * B, 0.27 * B, crownY);
        p.lineTo(w, crownY); p.lineTo(w, skirt);
      } else if (!g.four) {
        p.moveTo(-w, skirt); p.lineTo(-w, crownY + 0.02 * B);
        p.quadraticCurveTo(0, crownY - 0.05 * B, w, crownY + 0.02 * B);
        p.lineTo(w, skirt);
      } else {
        p.moveTo(-w, skirt); p.lineTo(-w, crownY); p.lineTo(w, crownY); p.lineTo(w, skirt);
      }
      p.lineTo(w - 0.06 * B, skirt); p.lineTo(w - 0.06 * B, pinY + 0.05 * B);
      p.lineTo(-w + 0.06 * B, pinY + 0.05 * B); p.lineTo(-w + 0.06 * B, skirt);
      p.closePath();
    }, COL.piston, COL.pistonEdge, 1);
    // rings
    const n = g.four ? 3 : 2;
    this.part('rings', p => {
      for (let k = 0; k < n; k++) {
        const y = crownY + (0.06 + 0.055 * k) * B;
        p.rect(-w - 0.004 * B, y, 0.06 * B, 0.022 * B);
        p.rect(w - 0.056 * B, y, 0.06 * B, 0.022 * B);
      }
    }, COL.rings);
    this.part('wristPin', p => p.arc(0, pinY, 0.1 * B, 0, Math.PI * 2), '#d7dde4', '#6c7682', 1);
    this.anchor('piston', w * 0.6, crownY + 0.22 * B);
    this.anchor('rings', -w, crownY + 0.08 * B);
    this.anchor('wristPin', 0, pinY);
  }

  // ---------- block, liner, water jacket / fins ----------
  drawBlock(i, c) {
    const g = this.g, B = g.B, h = g.half, e = this.engine, ctx = this.ctx;
    const top = g.deckY, bot = g.cylBottomY;
    const wl = h + g.wall;
    // bore background (dark)
    this.part(null, p => p.rect(-h, top, B, bot - top), COL.cavity);
    if (g.four) {
      this.part('block', p => {
        p.rect(-wl, top, g.wall, bot - top);
        p.rect(h, top, g.wall, bot - top);
      }, COL.block, COL.blockEdge, 1.2);
    } else {
      // 2T: left wall holds transfer duct, right wall exhaust port
      const lw = 0.32 * B;
      this.part('block', p => {
        p.rect(-h - lw, top, lw, bot - top);
        p.moveTo(h, top); p.lineTo(h + g.wall, top); p.lineTo(h + g.wall, bot); p.lineTo(h, bot); p.closePath();
      }, COL.block, COL.blockEdge, 1.2);
      this.drawTwoStrokePorts(i, c);
    }
    // liner
    const lt = 0.03 * B;
    this.part('cylinder', p => {
      if (g.four) {
        p.rect(-h - lt, top, lt, bot - top);
        p.rect(h, top, lt, bot - top);
      } else {
        // liner with port windows
        p.rect(-h - lt, top, lt, g.trTopY - top);
        p.rect(-h - lt, g.portBotY, lt, bot - g.portBotY);
        p.rect(h, top, lt, g.exTopY - top);
        p.rect(h, g.portBotY, lt, bot - g.portBotY);
      }
    }, COL.liner);
    // gasket
    this.part('headGasket', p => {
      const lw = g.four ? g.wall : 0.32 * B;
      p.rect(-h - lw, top - 0.022 * B, lw, 0.022 * B);
      p.rect(h, top - 0.022 * B, g.wall, 0.022 * B);
    }, COL.gasket);
    // cooling
    if (e.def.cooling === 'liquid') {
      const jt = top + 0.06 * B, jb = top + (bot - top) * 0.55;
      this.part('waterJacket', p => {
        if (g.four) p.rect(-wl + 0.035 * B, jt, g.wall - 0.07 * B, jb - jt);
        p.rect(h + 0.04 * B, jt, g.wall - 0.075 * B, (g.four ? jb : g.exTopY - 0.04 * B) - jt);
      }, COL.coolant);
      this.anchor('waterJacket', h + g.wall * 0.5, jt + (jb - jt) * 0.5);
    } else {
      this.part('fins', p => {
        for (let y = top + 0.04 * B; y < bot - 0.05 * B; y += 0.075 * B) {
          p.rect(-wl - 0.2 * B, y, 0.2 * B, 0.03 * B);
          p.rect(wl, y, 0.2 * B, 0.03 * B);
        }
      }, COL.fin);
      this.anchor('fins', wl + 0.18 * B, top + (bot - top) * 0.4);
    }
    this.anchor('block', -wl + 0.03 * B, top + (bot - top) * 0.75);
    this.anchor('cylinder', -h - 0.015 * B, top + (bot - top) * 0.45);
    this.anchor('headGasket', -h - g.wall * 0.5, top - 0.01 * B);
  }

  // ---------- combustion chamber gas ----------
  gasState(i, c) {
    const e = this.engine, st = e.state, fired = st.firing;
    const adv = st.advanceNow;
    if (e.def.cycle === 4) {
      const ev = e.valveEvents();
      const diesel = e.def.fuel === 'diesel';
      const fresh = diesel ? [150, 210, 255] : [74, 163, 255];
      const s = 360 - adv;
      if (c < ev.ivc) return { rgb: fresh, a: 0.28 + 0.1 * Math.sin(c / ev.ivc * Math.PI), flame: 0 };
      if (c < s || !fired) {
        if (c < 360 || !fired && c < ev.evo) {
          const k = clamp((c - ev.ivc) / (360 - ev.ivc), 0, 1);
          const kk = c < 360 ? k : clamp(1 - (c - 360) / 180, 0, 1);
          const hot = diesel ? [lerp(150, 255, kk * 0.7), lerp(210, 170, kk), lerp(255, 120, kk)] : fresh;
          return { rgb: hot, a: 0.3 + 0.3 * kk, flame: 0 };
        }
      }
      if (c < ev.evo && fired) {
        const xb = wiebe(c, s, diesel ? 70 : 55);
        const after = clamp((c - 380) / 160, 0, 1);
        return { rgb: [255, lerp(200, 70, after), lerp(80, 30, after)], a: 0.25 + 0.55 * xb * (1 - after * 0.6), flame: xb, flameOrigin: diesel ? 'center' : 'plug' };
      }
      // exhaust
      const k = clamp((c - ev.evo) / (720 - ev.evo), 0, 1);
      const base = fired ? [150, 140, 130] : fresh;
      return { rgb: base, a: 0.45 - 0.25 * k, flame: 0 };
    }
    // two-stroke
    const P = e.def.ports;
    const EO = P.exhaustOpen, TO = P.transferOpen, TC = 360 - TO, EC = 360 - EO;
    const cc = c < 180 ? c + 360 : c;
    const s = 360 - adv;
    if (cc >= s && cc < EO + 360 && fired) {
      const xb = wiebe(cc, s, 55);
      const after = clamp((cc - 380) / 80, 0, 1);
      return { rgb: [255, lerp(200, 70, after), lerp(80, 30, after)], a: 0.25 + 0.55 * xb * (1 - after * 0.5), flame: xb, flameOrigin: 'plug' };
    }
    if (c >= EO && c < TO) return { rgb: fired ? [150, 140, 130] : [74, 163, 255], a: 0.4, flame: 0 };
    if (c >= TO && c < TC) {
      const k = (c - TO) / (TC - TO);
      return { rgb: [lerp(150, 74, k), lerp(140, 163, k), lerp(130, 255, k)], a: 0.35, flame: 0, mix: k };
    }
    const k = clamp((cc - EC) / (s - EC), 0, 1);
    return { rgb: [74, 163, 255], a: 0.3 + 0.3 * k, flame: 0 };
  }

  chamberPath(crownY) {
    const g = this.g, h = g.half;
    const p = new Path2D();
    if (g.four) {
      p.moveTo(-h, crownY); p.lineTo(-h, g.deckY); p.lineTo(0, g.roofY); p.lineTo(h, g.deckY); p.lineTo(h, crownY); p.closePath();
    } else {
      p.moveTo(-h, crownY); p.lineTo(-h, g.deckY);
      p.quadraticCurveTo(0, g.roofY - g.roofH * 0.9, h, g.deckY);
      p.lineTo(h, crownY); p.closePath();
    }
    return p;
  }

  drawChamberGas(i, c, crownY) {
    const ctx = this.ctx, g = this.g, B = g.B;
    const gs = this.gasState(i, c);
    const p = this.chamberPath(crownY + 0.05 * B);
    ctx.save();
    ctx.fillStyle = COL.cavity; ctx.fill(p);
    ctx.fillStyle = `rgba(${gs.rgb.map(Math.round).join(',')},${gs.a.toFixed(3)})`;
    ctx.fill(p);
    if (gs.flame > 0.001) {
      ctx.clip(p);
      const o = gs.flameOrigin === 'center' ? V(0, g.roofY + 0.12 * B) : V(0, g.roofY + 0.03 * B);
      const R = 0.05 * B + gs.flame * 1.1 * B;
      const grd = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, R);
      const fade = gs.a;
      grd.addColorStop(0, `rgba(255,255,220,${0.9 * fade})`);
      grd.addColorStop(0.35, `rgba(255,200,60,${0.85 * fade})`);
      grd.addColorStop(0.8, `rgba(255,90,20,${0.6 * fade})`);
      grd.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(-g.half, g.roofY - 0.1 * B, B, R + 0.3 * B);
    }
    ctx.restore();
    this.hits.push({ id: 'combustionChamber', path: p, m: ctx.getTransform(), kind: 'fill' });
    this.hilite('combustionChamber', p, 'fill');
    this.anchor('combustionChamber', 0.18 * B, (g.deckY + crownY) / 2 + 0.02 * B);
  }

  // ---------- 4-stroke cylinder head ----------
  drawHead4T(i, c) {
    const e = this.engine, g = this.g, B = g.B, h = g.half, ctx = this.ctx, st = e.state;
    const pl = this.place[i];
    const wl = h + g.wall;
    const liftIn = e.valveLift('in', c), liftEx = e.valveLift('ex', c);
    ctx.save();
    if (pl.mirror) ctx.scale(-1, 1);
    // head casting
    this.part('head', p => {
      p.moveTo(-wl, g.deckY - 0.022 * B);
      p.lineTo(-wl, g.headTop + 0.18 * B);
      p.lineTo(wl, g.headTop + 0.18 * B);
      p.lineTo(wl, g.deckY - 0.022 * B);
      p.lineTo(h, g.deckY - 0.022 * B);
      p.lineTo(0, g.roofY - 0.022 * B);
      p.lineTo(-h, g.deckY - 0.022 * B);
      p.closePath();
    }, COL.head, COL.blockEdge, 1.2);
    // cam cover
    this.part('camCover', p => {
      p.moveTo(-wl, g.headTop + 0.18 * B);
      p.lineTo(-wl + 0.05 * B, g.headTop + 0.03 * B);
      p.quadraticCurveTo(0, g.headTop - 0.06 * B, wl - 0.05 * B, g.headTop + 0.03 * B);
      p.lineTo(wl, g.headTop + 0.18 * B);
      p.closePath();
    }, COL.cover, COL.blockEdge, 1.2);
    // cam carrier cavity
    this.part(null, p => {
      p.moveTo(-wl + 0.06 * B, g.headTop + 0.17 * B);
      p.lineTo(-wl + 0.08 * B, g.headTop + 0.07 * B);
      p.quadraticCurveTo(0, g.headTop - 0.0 * B, wl - 0.08 * B, g.headTop + 0.07 * B);
      p.lineTo(wl - 0.06 * B, g.headTop + 0.17 * B);
      const yb = g.ohc === 'dohc' ? g.camIn.y + g.camR + 0.05 * B : g.cam.y + g.camR + 0.05 * B;
      p.lineTo(wl - 0.06 * B, yb + 0.15 * B);
      p.lineTo(-wl + 0.06 * B, yb + 0.15 * B);
      p.closePath();
    }, '#1e2833');
    // water jacket / fins in head
    if (e.def.cooling === 'liquid') {
      this.part('waterJacket', p => {
        p.ellipse(-wl + 0.09 * B, g.seatY - 0.12 * B, 0.05 * B, 0.08 * B, 0, 0, Math.PI * 2);
        p.ellipse(wl - 0.09 * B, g.seatY - 0.12 * B, 0.05 * B, 0.08 * B, 0, 0, Math.PI * 2);
        p.ellipse(0, g.roofY - 0.22 * B, 0.12 * B, 0.05 * B, 0, 0, Math.PI * 2);
      }, COL.coolant);
    } else {
      this.part('fins', p => {
        for (let y = g.deckY - 0.08 * B; y > g.headTop + 0.25 * B; y -= 0.075 * B) {
          p.rect(-wl - 0.22 * B, y, 0.22 * B, 0.03 * B);
          p.rect(wl, y, 0.22 * B, 0.03 * B);
        }
      }, COL.fin);
    }
    // ports + runners
    this.drawPortSide('in', liftIn, i, c);
    ctx.save(); ctx.scale(-1, 1); this.drawPortSide('ex', liftEx, i, c); ctx.restore();
    // ignition / injection in chamber
    if (g.diesel) this.drawDieselInjector(i, c); else this.drawSparkPlug(i, c);
    // valvetrain
    this.drawValve('in', liftIn, c);
    ctx.save(); ctx.scale(-1, 1); this.drawValve('ex', liftEx, c); ctx.restore();
    if (g.ohc === 'sohc') this.drawSOHC(liftIn, liftEx, c);
    ctx.restore();
    if (!pl.mirror) {
      this.anchor('head', -wl + 0.04 * B, g.deckY - 0.12 * B);
      this.anchor('camCover', wl * 0.4, g.headTop + 0.04 * B);
    }
  }

  // port centreline (left side, local frame), from runner end -> valve throat
  portGeom() {
    const g = this.g, B = g.B, h = g.half;
    const wl = h + g.wall;
    const S = g.seatIn, dir = g.dirIn;
    const throat = add(S, mul(dir, 0.1 * B));
    const exitY = g.seatY - (g.diesel ? 0.42 : 0.38) * B;
    const P3 = V(-wl, exitY);
    const P1 = add(S, mul(dir, 0.35 * B));
    const P2 = V(-wl + 0.18 * B, exitY);
    const end = V(-1.2 * B, exitY);
    const endEx = V(-1.1 * B, exitY);
    return { throat, P1, P2, P3, end, endEx, exitY, width: 0.27 * B };
  }
  portPoint(pg, t) { // t 0 = runner end, 1 = throat
    const k = 0.42;
    if (t < k) { const u = t / k; return V(lerp(pg.end.x, pg.P3.x, u), pg.exitY); }
    return bez(pg.P3, pg.P2, pg.P1, pg.throat, (t - k) / (1 - k));
  }

  drawPortSide(kind, lift, i, c) {
    const e = this.engine, g = this.g, B = g.B, ctx = this.ctx, st = e.state;
    const pg0 = this.portGeom();
    const isIn = kind === 'in';
    const pg = isIn ? pg0 : { ...pg0, end: pg0.endEx };
    const portId = isIn ? 'intakePort' : 'exhaustPort';
    const runId = isIn ? 'intakeManifold' : 'exhaustHeader';
    // runner pipe
    this.strokePart(runId, p => { p.moveTo(pg.end.x, pg.exitY); p.lineTo(pg.P3.x + 0.02 * B, pg.exitY); }, isIn ? '#6b7786' : '#8a6b55', pg.width + 0.07 * B, { cap: 'butt' });
    this.strokePart(null, p => { p.moveTo(pg.end.x, pg.exitY); p.lineTo(pg.P3.x + 0.04 * B, pg.exitY); }, COL.port, pg.width, { cap: 'butt' });
    // port in head
    this.strokePart(portId, p => { p.moveTo(pg.P3.x, pg.P3.y); p.bezierCurveTo(pg.P2.x, pg.P2.y, pg.P1.x, pg.P1.y, pg.throat.x, pg.throat.y); }, COL.port, pg.width);
    // gas tint + flow particles
    const gasCol = isIn ? (g.diesel ? '150,210,255' : '74,163,255') : (st.firing ? '200,150,110' : '74,163,255');
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.35 * lift;
    this.strokePart(null, p => { p.moveTo(pg.end.x, pg.exitY); p.lineTo(pg.P3.x, pg.P3.y); p.bezierCurveTo(pg.P2.x, pg.P2.y, pg.P1.x, pg.P1.y, pg.throat.x, pg.throat.y); }, `rgba(${gasCol},0.5)`, pg.width * 0.8);
    ctx.restore();
    if (this.opts.flow) {
      const key = i + kind;
      this.flow[key] = mod((this.flow[key] || 0) + lift * this.dth / 160, 1);
      if (lift > 0.02) {
        ctx.fillStyle = `rgba(${isIn ? (g.diesel ? '200,235,255' : '140,200,255') : (st.firing ? '255,180,120' : '140,200,255')},${0.35 + 0.6 * lift})`;
        const N = 9;
        for (let k = 0; k < N; k++) {
          let t = mod(this.flow[key] + k / N, 1);
          if (!isIn) t = 1 - t;
          const pt = this.portPoint(pg, t);
          const off = ((k * 37) % 7 - 3) / 3 * pg.width * 0.25;
          ctx.beginPath(); ctx.arc(pt.x, pt.y + off, 0.022 * B, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    // intake extras: throttle / injector / carb / filter
    if (isIn) {
      const tx = -1.0 * B;
      const ind = e.def.induction;
      if (ind === 'carb') {
        this.part('carburetor', p => {
          p.roundRect(tx - 0.13 * B, pg.exitY - 0.24 * B, 0.26 * B, 0.48 * B, 0.03 * B);
        }, COL.carb, '#4b5562', 1);
        this.part('carburetor', p => p.roundRect(tx - 0.11 * B, pg.exitY + 0.16 * B, 0.22 * B, 0.18 * B, 0.04 * B), '#77818e', '#4b5562', 1);
        // venturi bore
        this.part(null, p => {
          p.moveTo(tx - 0.13 * B, pg.exitY - pg.width / 2);
          p.quadraticCurveTo(tx, pg.exitY - pg.width * 0.2, tx + 0.13 * B, pg.exitY - pg.width / 2);
          p.lineTo(tx + 0.13 * B, pg.exitY + pg.width / 2);
          p.quadraticCurveTo(tx, pg.exitY + pg.width * 0.2, tx - 0.13 * B, pg.exitY + pg.width / 2);
          p.closePath();
        }, COL.port);
        // fuel in float bowl
        this.part(null, p => p.rect(tx - 0.09 * B, pg.exitY + 0.24 * B, 0.18 * B, 0.08 * B), 'rgba(240,200,60,0.55)');
        this.anchor('carburetor', tx, pg.exitY + 0.3 * B);
      } else if (ind === 'efi') {
        // port fuel injector aimed at the back of the valve
        const ip = this.portPoint(pg, 0.48);
        const ang = -0.6;
        ctx.save(); ctx.translate(ip.x, ip.y - pg.width / 2 - 0.02 * B); ctx.rotate(ang);
        this.part('injector', p => { p.roundRect(-0.045 * B, -0.28 * B, 0.09 * B, 0.26 * B, 0.02 * B); p.rect(-0.02 * B, -0.03 * B, 0.04 * B, 0.06 * B); }, '#2f3a46', '#7f8c99', 1);
        this.part('injector', p => p.rect(-0.06 * B, -0.34 * B, 0.12 * B, 0.07 * B), '#3a6db0');
        ctx.restore();
        const injOn = c > 600 || c < 120; // sequential injection timed before / during intake
        if (injOn && st.firing && st.thrEff > 0.02) {
          ctx.save();
          ctx.translate(ip.x, ip.y - pg.width / 2);
          ctx.rotate(ang);
          ctx.fillStyle = 'rgba(255,220,90,0.55)';
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-0.06 * B, 0.22 * B); ctx.lineTo(0.06 * B, 0.22 * B); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        this.anchor('injector', ip.x - 0.08 * B, ip.y - pg.width / 2 - 0.15 * B);
      }
      if (ind !== 'di' || true) {
        // throttle butterfly (not on diesel)
        if (ind === 'efi' || (ind === 'carb')) {
          const bx = ind === 'carb' ? tx + 0.08 * B : tx;
          const ang = (1 - st.thrEff) * 80 * DEG;
          ctx.save(); ctx.translate(bx, pg.exitY); ctx.rotate(ang);
          this.part('throttle', p => p.rect(-0.014 * B, -pg.width * 0.47, 0.028 * B, pg.width * 0.94), '#c5ccd5', '#58626e', 0.8);
          ctx.restore();
          this.part('throttle', p => p.arc(bx, pg.exitY, 0.025 * B, 0, Math.PI * 2), '#58626e');
          this.anchor('throttle', bx, pg.exitY - pg.width * 0.4);
        }
      }
      // air filter at runner end
      this.part('airFilter', p => p.roundRect(-1.25 * B, pg.exitY - 0.24 * B, 0.12 * B, 0.48 * B, 0.03 * B), COL.filter, '#3a4122', 1);
      this.part(null, p => { for (let y = -0.2; y < 0.2; y += 0.06) p.rect(-1.24 * B, pg.exitY + y * B, 0.1 * B, 0.015 * B); }, '#7b874a');
      this.anchor('airFilter', -1.22 * B, pg.exitY - 0.2 * B);
      this.anchor('intakePort', pg.P2.x, pg.P2.y - 0.05 * B);
      this.anchor('intakeManifold', -1.06 * B - (e.def.induction === 'carb' ? 0 : 0.05 * B), pg.exitY + 0.12 * B);
    } else {
      // (mirrored frame) exhaust — anchors computed in local mirrored frame
      this.anchor('exhaustPort', pg.P2.x, pg.P2.y - 0.05 * B);
      this.anchor('exhaustHeader', -1.1 * B, pg.exitY + 0.1 * B);
    }
  }

  drawValve(kind, lift, c) {
    const g = this.g, B = g.B, ctx = this.ctx;
    const isIn = kind === 'in';
    const dir = g.dirIn, S = g.seatIn;
    const dv = (isIn ? 0.38 : 0.32) * B;
    const off = mul(dir, -lift * g.lift);
    const face = add(S, off);
    const ang = Math.atan2(dir.y, dir.x) + Math.PI / 2; // local frame with +y along -dir (down into cyl)
    // valve guide + seat inserts
    ctx.save(); ctx.translate(S.x, S.y); ctx.rotate(ang);
    this.part(null, p => { p.rect(-dv / 2 - 0.02 * B, -0.03 * B, 0.05 * B, 0.04 * B); p.rect(dv / 2 - 0.03 * B, -0.03 * B, 0.05 * B, 0.04 * B); }, '#8c8c8c');
    this.part('valveGuide', p => p.rect(-0.05 * B, -g.Lv * 0.52, 0.1 * B, g.Lv * 0.25), '#9a7c58');
    ctx.restore();
    ctx.save(); ctx.translate(face.x, face.y); ctx.rotate(ang);
    const id = isIn ? 'intakeValve' : 'exhaustValve';
    this.part(id, p => {
      p.moveTo(-dv / 2, 0.015 * B);
      p.lineTo(-dv / 2, -0.01 * B);
      p.quadraticCurveTo(-0.04 * B, -0.05 * B, -0.03 * B, -0.12 * B);
      p.lineTo(-0.03 * B, -g.Lv);
      p.lineTo(0.03 * B, -g.Lv);
      p.lineTo(0.03 * B, -0.12 * B);
      p.quadraticCurveTo(0.04 * B, -0.05 * B, dv / 2, -0.01 * B);
      p.lineTo(dv / 2, 0.015 * B);
      p.closePath();
    }, isIn ? COL.valve : '#c79a72', COL.valveEdge, 0.8);
    // retainer
    const retY = -g.Lv + 0.1 * B;
    this.part('valveSpring', p => p.rect(-0.12 * B, retY - 0.03 * B, 0.24 * B, 0.03 * B), '#7f8b98');
    ctx.restore();
    // spring between fixed seat and moving retainer (draw in seat frame)
    ctx.save(); ctx.translate(S.x, S.y); ctx.rotate(ang);
    const yFix = -g.Lv * 0.47;
    const yRet = -g.Lv + 0.1 * B - lift * g.lift;
    this.strokePart('valveSpring', p => {
      const coils = 7, w = 0.1 * B;
      p.moveTo(-w, yFix);
      for (let k = 0; k <= coils * 2; k++) {
        const y = lerp(yFix, yRet, k / (coils * 2));
        p.lineTo(k % 2 ? w : -w, y);
      }
    }, COL.spring, 0.025 * B, { cap: 'round' });
    if (g.ohc === 'dohc') {
      // bucket tappet
      const by = -g.Lv - lift * g.lift;
      this.part('bucket', p => p.roundRect(-0.12 * B, by - 0.1 * B, 0.24 * B, 0.12 * B, 0.015 * B), COL.bucket, '#56616d', 0.8);
    }
    ctx.restore();
    if (g.ohc === 'dohc') this.drawCamDOHC(kind, c);
    if (isIn && !this.place[0].mirror) {
      const tip = add(face, mul(dir, 0.04 * B));
      this.anchor('intakeValve', tip.x, tip.y);
      const sp = add(S, mul(dir, g.Lv * 0.6));
      this.anchor('valveSpring', sp.x - 0.08 * B, sp.y);
      const gd = add(S, mul(dir, g.Lv * 0.4));
      this.anchor('valveGuide', gd.x, gd.y);
      if (g.ohc === 'dohc') { const bt = add(S, mul(dir, g.Lv + 0.05 * B)); this.anchor('bucket', bt.x - 0.1 * B, bt.y); }
    } else if (!isIn) {
      const tip = add(face, mul(dir, 0.04 * B));
      this.anchor('exhaustValve', tip.x, tip.y);
    }
  }

  // cam lobe polygon: base circle + lift profile; contact direction 'toward'
  camProfile(p, center, toward, kind, c, scale) {
    const e = this.engine, g = this.g;
    const ev = e.valveEvents();
    const open = kind === 'in' ? ev.ivo : ev.evo;
    const dur = kind === 'in' ? ev.inDur : ev.exDur;
    const peak = open + dur / 2;
    const t = mod(c - peak + 360, 720) - 360; // crank deg from peak
    const baseAng = Math.atan2(toward.y, toward.x);
    for (let u = -180; u <= 180; u += 4) {
      const crankC = peak + 2 * u;
      const lift = e.valveLift(kind, mod(crankC, 720));
      const R = g.camR + lift * g.lift * scale;
      const a = baseAng + (t / 2 - u) * DEG;
      const pt = V(center.x + R * Math.cos(a), center.y + R * Math.sin(a));
      if (u === -180) p.moveTo(pt.x, pt.y); else p.lineTo(pt.x, pt.y);
    }
    p.closePath();
  }

  drawCamDOHC(kind, c) {
    const g = this.g, B = g.B, e = this.engine;
    const C = g.camIn;
    const toward = mul(g.dirIn, -1);
    // sprocket phantom
    this.strokePart('camSprocket', p => p.arc(C.x, C.y, 0.3 * B, 0, Math.PI * 2), 'rgba(200,210,220,0.18)', 0.035 * B, { dash: [0.03 * B, 0.025 * B], dashOffset: -e.state.theta / 2 * DEG * 0.3 * B });
    this.part('camshaft', p => this.camProfile(p, C, toward, kind, c, 1), COL.cam, COL.camEdge, 0.8);
    this.part('camshaft', p => p.arc(C.x, C.y, 0.05 * B, 0, Math.PI * 2), '#8a6a2c');
    if (kind === 'in' && !this.place[0].mirror) this.anchor('camshaft', C.x, C.y - g.camR);
    if (kind === 'in' && !this.place[0].mirror) this.anchor('camSprocket', C.x - 0.26 * B, C.y - 0.14 * B);
  }

  drawSOHC(liftIn, liftEx, c) {
    const g = this.g, B = g.B, ctx = this.ctx;
    const C = g.cam;
    // rockers (each side), drawn in left orientation then mirrored for exhaust
    const rocker = (lift, kind) => {
      const tip = add(g.seatIn, mul(g.dirIn, g.Lv));
      const P = V(-0.3 * B, C.y - 0.2 * B);
      const contactDir = norm(V(-0.55, -0.85));
      const C0 = add(C, mul(contactDir, g.camR + 0.01 * B));
      const PV = len(sub(tip, P)), PC = len(sub(C0, P));
      const delta = -(lift * g.lift) / PV;
      const rp = (q) => add(P, rot(sub(q, P), delta));
      const a = rp(C0), b = rp(V(tip.x, tip.y - 0.02 * B));
      this.strokePart('rocker', p => { p.moveTo(a.x, a.y - 0.03 * B); p.lineTo(P.x, P.y - 0.05 * B); p.lineTo(b.x, b.y - 0.05 * B); }, '#a3aebb', 0.09 * B);
      this.part('rocker', p => p.arc(b.x, b.y - 0.03 * B, 0.045 * B, 0, Math.PI * 2), '#6f7b88');
      this.part('rocker', p => p.arc(P.x, P.y - 0.05 * B, 0.055 * B, 0, Math.PI * 2), '#5a6571', '#2c333b', 0.8);
      return { PC, PV, contactDir };
    };
    const rIn = rocker(liftIn, 'in');
    ctx.save(); ctx.scale(-1, 1); const rEx = rocker(liftEx, 'ex'); ctx.restore();
    // single camshaft with two lobes (lobe lift multiplied by rocker ratio)
    this.strokePart('camSprocket', p => p.arc(C.x, C.y, 0.3 * B, 0, Math.PI * 2), 'rgba(200,210,220,0.18)', 0.035 * B, { dash: [0.03 * B, 0.025 * B], dashOffset: -this.engine.state.theta / 2 * DEG * 0.3 * B });
    const k = rIn.PC / rIn.PV;
    this.part('camshaft', p => this.camProfile(p, C, rIn.contactDir, 'in', c, k), COL.cam, COL.camEdge, 0.8);
    this.part('camshaft', p => this.camProfile(p, C, V(-rEx.contactDir.x, rEx.contactDir.y), 'ex', c, k), 'rgba(209,162,78,0.85)', COL.camEdge, 0.8);
    this.part('camshaft', p => p.arc(C.x, C.y, 0.05 * B, 0, Math.PI * 2), '#8a6a2c');
    this.anchor('camshaft', C.x + 0.05 * B, C.y - g.camR);
    this.anchor('rocker', -0.3 * B, C.y - 0.25 * B);
    this.anchor('camSprocket', C.x + 0.27 * B, C.y + 0.12 * B);
  }

  drawSparkPlug(i, c) {
    const e = this.engine, g = this.g, B = g.B, ctx = this.ctx, st = e.state;
    const y0 = g.four ? g.roofY : g.roofY - g.roofH * 0.45;
    const sohc = g.ohc === 'sohc' && g.four;
    ctx.save();
    if (sohc) ctx.globalAlpha = 0.9;
    this.part('sparkPlug', p => {
      p.rect(-0.06 * B, y0 - 0.2 * B, 0.12 * B, 0.2 * B);   // threaded body
      p.rect(-0.09 * B, y0 - 0.3 * B, 0.18 * B, 0.1 * B);   // hex
    }, COL.plugMetal, '#59626c', 0.8);
    this.part('sparkPlug', p => {
      p.roundRect(-0.045 * B, y0 - (sohc ? 0.48 : 0.62) * B, 0.09 * B, (sohc ? 0.18 : 0.32) * B, 0.02 * B);
    }, COL.plugCeramic, '#9a968a', 0.8);
    // electrodes
    this.part('sparkPlug', p => { p.rect(-0.012 * B, y0, 0.024 * B, 0.03 * B); p.rect(0.02 * B, y0, 0.015 * B, 0.05 * B); p.rect(-0.012 * B, y0 + 0.04 * B, 0.047 * B, 0.012 * B); }, '#ddd');
    ctx.restore();
    // spark!
    const adv = st.advanceNow;
    const cc = g.four ? c : (c < 180 ? c + 360 : c);
    const s = 360 - adv;
    if (st.firing && cc >= s && cc < s + 9) {
      ctx.save();
      ctx.shadowColor = '#9fd8ff'; ctx.shadowBlur = 20;
      ctx.strokeStyle = '#e8f6ff'; ctx.lineWidth = 0.012 * B;
      ctx.beginPath();
      ctx.moveTo(0, y0 + 0.03 * B); ctx.lineTo(0.012 * B, y0 + 0.034 * B); ctx.lineTo(-0.004 * B, y0 + 0.037 * B); ctx.lineTo(0.01 * B, y0 + 0.04 * B);
      ctx.stroke();
      const grd = ctx.createRadialGradient(0, y0 + 0.035 * B, 0, 0, y0 + 0.035 * B, 0.14 * B);
      grd.addColorStop(0, 'rgba(200,235,255,0.95)'); grd.addColorStop(1, 'rgba(120,190,255,0)');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(0, y0 + 0.035 * B, 0.14 * B, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (!this.place[i].mirror) this.anchor('sparkPlug', 0.05 * B, y0 - (sohc ? 0.42 : 0.5) * B);
  }

  drawDieselInjector(i, c) {
    const e = this.engine, g = this.g, B = g.B, ctx = this.ctx, st = e.state;
    const y0 = g.roofY;
    this.part('diInjector', p => {
      p.roundRect(-0.055 * B, y0 - 0.75 * B, 0.11 * B, 0.72 * B, 0.02 * B);
      p.rect(-0.025 * B, y0 - 0.04 * B, 0.05 * B, 0.05 * B);
    }, '#38424e', '#8693a0', 1);
    this.part('diInjector', p => p.rect(-0.07 * B, y0 - 0.85 * B, 0.14 * B, 0.1 * B), '#b0402f');
    // glow plug (angled)
    ctx.save(); ctx.translate(-0.2 * B, y0 - 0.02 * B); ctx.rotate(0.5);
    this.part('glowPlug', p => { p.rect(-0.025 * B, -0.42 * B, 0.05 * B, 0.42 * B); p.rect(-0.012 * B, 0, 0.024 * B, 0.06 * B); }, '#9aa3ad', '#59626c', 0.7);
    if (st.starter || st.rpm < 300 && st.ignition) { this.part(null, p => p.rect(-0.012 * B, 0.0, 0.024 * B, 0.06 * B), '#ff6a2a'); }
    ctx.restore();
    // injection spray
    const s = 360 - st.advanceNow - 4, dur = 8 + 18 * st.thrEff;
    if (st.firing && c >= s && c < s + dur) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,230,120,0.85)'; ctx.lineWidth = 0.02 * B; ctx.lineCap = 'round';
      const L = 0.3 * B * Math.min(1, (c - s) / 4 + 0.3);
      for (const a of [-1.05, -0.55, 0.55, 1.05]) {
        ctx.beginPath(); ctx.moveTo(0, y0 + 0.01 * B); ctx.lineTo(Math.sin(a) * L, y0 + 0.01 * B + Math.cos(a) * L * 0.55); ctx.stroke();
      }
      ctx.restore();
    }
    if (!this.place[i].mirror) {
      this.anchor('diInjector', 0.05 * B, y0 - 0.6 * B);
      this.anchor('glowPlug', -0.3 * B, y0 - 0.2 * B);
    }
  }

  // ---------- 2-stroke specifics ----------
  drawTwoStrokePorts(i, c) {
    const e = this.engine, g = this.g, B = g.B, h = g.half, ctx = this.ctx, st = e.state;
    const ps = e.portState(c);
    const lw = 0.32 * B;
    // transfer duct (left wall, from crankcase up to transfer window)
    const duct = new Path2D();
    const x0 = -h - lw + 0.07 * B, x1 = -h - 0.04 * B;
    duct.moveTo(x1, g.trTopY);
    duct.lineTo(x0 + 0.04 * B, g.trTopY + 0.02 * B);
    duct.quadraticCurveTo(x0 - 0.02 * B, g.trTopY + 0.06 * B, x0, g.trTopY + 0.15 * B);
    duct.lineTo(x0, g.cylBottomY + 0.05 * B);
    duct.lineTo(x1 - 0.05 * B, g.cylBottomY + 0.05 * B);
    duct.lineTo(x1 - 0.05 * B, g.portBotY);
    duct.lineTo(x1, g.portBotY);
    duct.closePath();
    this.ctx.fillStyle = COL.port; ctx.fill(duct);
    ctx.fillStyle = `rgba(74,163,255,${0.2 + 0.4 * ps.transfer})`; ctx.fill(duct);
    this.hits.push({ id: 'transferPort', path: duct, m: ctx.getTransform(), kind: 'fill' });
    this.hilite('transferPort', duct, 'fill');
    // exhaust port (right wall) leading to expansion chamber
    const ex = new Path2D();
    const exMid = (g.exTopY + g.portBotY) / 2;
    ex.moveTo(h, g.exTopY);
    ex.quadraticCurveTo(h + g.wall * 0.6, g.exTopY - 0.02 * B, h + g.wall + 0.01 * B, g.exTopY - 0.04 * B);
    ex.lineTo(h + g.wall + 0.01 * B, g.portBotY - 0.06 * B);
    ex.quadraticCurveTo(h + g.wall * 0.5, g.portBotY - 0.04 * B, h, g.portBotY);
    ex.closePath();
    ctx.fillStyle = COL.port; ctx.fill(ex);
    ctx.fillStyle = `rgba(${st.firing ? '170,150,130' : '74,163,255'},${0.2 + 0.5 * ps.exhaust})`; ctx.fill(ex);
    this.hits.push({ id: 'exhaustPort2T', path: ex, m: ctx.getTransform(), kind: 'fill' });
    this.hilite('exhaustPort2T', ex, 'fill');
    // expansion chamber
    const y = (g.exTopY + g.portBotY) / 2 - 0.05 * B;
    const xs = h + g.wall;
    this.part('expansionChamber', p => {
      const r0 = 0.15 * B;
      p.moveTo(xs, y - r0);
      p.lineTo(xs + 0.35 * B, y - r0 - 0.02 * B);
      p.lineTo(xs + 1.0 * B, y - 0.38 * B);
      p.lineTo(xs + 1.25 * B, y - 0.38 * B);
      p.lineTo(xs + 1.6 * B, y - 0.12 * B);
      p.lineTo(xs + 1.75 * B, y - 0.06 * B);
      p.lineTo(xs + 1.75 * B, y + 0.06 * B);
      p.lineTo(xs + 1.6 * B, y + 0.12 * B);
      p.lineTo(xs + 1.25 * B, y + 0.38 * B);
      p.lineTo(xs + 1.0 * B, y + 0.38 * B);
      p.lineTo(xs + 0.35 * B, y + r0 + 0.02 * B);
      p.lineTo(xs, y + r0);
      p.closePath();
    }, '#7a5f4b', '#3e2f25', 1.2);
    this.part(null, p => {
      const r0 = 0.11 * B;
      p.moveTo(xs - 0.01 * B, y - r0);
      p.lineTo(xs + 0.35 * B, y - r0 - 0.02 * B);
      p.lineTo(xs + 1.0 * B, y - 0.33 * B);
      p.lineTo(xs + 1.25 * B, y - 0.33 * B);
      p.lineTo(xs + 1.58 * B, y - 0.08 * B);
      p.lineTo(xs + 1.76 * B, y - 0.03 * B);
      p.lineTo(xs + 1.76 * B, y + 0.03 * B);
      p.lineTo(xs + 1.58 * B, y + 0.08 * B);
      p.lineTo(xs + 1.25 * B, y + 0.33 * B);
      p.lineTo(xs + 1.0 * B, y + 0.33 * B);
      p.lineTo(xs + 0.35 * B, y + r0 + 0.02 * B);
      p.lineTo(xs - 0.01 * B, y + r0);
      p.closePath();
    }, COL.port);
    // pressure-wave pulse travelling in pipe
    const pulse = mod(c - e.def.ports.exhaustOpen, 360) / 140;
    if (st.firing && pulse < 1.3) {
      const px = xs + Math.min(pulse, 1) * 1.6 * B * (pulse < 1 ? 1 : (2.3 - pulse) / 1);
      const grd = ctx.createRadialGradient(px, y, 0, px, y, 0.3 * B);
      grd.addColorStop(0, `rgba(255,170,110,${0.45 * (1 - Math.max(0, pulse - 0.6))})`);
      grd.addColorStop(1, 'rgba(255,170,110,0)');
      ctx.save(); ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(px, y, 0.3 * B, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    // flow particles
    if (this.opts.flow) {
      this.flow[i + 'tr'] = mod((this.flow[i + 'tr'] || 0) + ps.transfer * this.dth / 90, 1);
      this.flow[i + 'ex'] = mod((this.flow[i + 'ex'] || 0) + ps.exhaust * this.dth / 90, 1);
      if (ps.transfer > 0.02) {
        ctx.fillStyle = `rgba(140,200,255,${0.4 + 0.5 * ps.transfer})`;
        for (let k = 0; k < 7; k++) {
          const t = mod(this.flow[i + 'tr'] + k / 7, 1);
          const yy = lerp(g.cylBottomY, g.trTopY + 0.05 * B, t);
          const xx = lerp(x0 + 0.06 * B, x1 - 0.02 * B, t > 0.8 ? (t - 0.8) * 5 : 0);
          ctx.beginPath(); ctx.arc(xx, yy, 0.022 * B, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (ps.exhaust > 0.02) {
        ctx.fillStyle = `rgba(${st.firing ? '255,180,120' : '140,200,255'},${0.4 + 0.5 * ps.exhaust})`;
        for (let k = 0; k < 8; k++) {
          const t = mod(this.flow[i + 'ex'] + k / 8, 1);
          const xx = lerp(h - 0.1 * B, xs + 1.5 * B, t);
          const yy = lerp(exMid, y, Math.min(1, t * 3)) + ((k * 13) % 5 - 2) * 0.03 * B;
          ctx.beginPath(); ctx.arc(xx, yy, 0.022 * B, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    this.anchor('transferPort', x0 + 0.02 * B, (g.trTopY + g.cylBottomY) / 2);
    this.anchor('exhaustPort2T', h + g.wall * 0.7, exMid);
    this.anchor('expansionChamber', xs + 1.12 * B, y - 0.36 * B);
    this.drawReedIntake(i, c, ps);
  }

  drawReedIntake(i, c, ps) {
    const e = this.engine, g = this.g, B = g.B, ctx = this.ctx, st = e.state;
    // intake tract enters crankcase from the left, below the transfer duct
    const y = 0.05 * B;
    const xr = -(g.caseHalf + 0.25 * B) + 0.25 * B; // crankcase outer wall x
    const tractW = 0.3 * B;
    this.strokePart('intakeManifold', p => { p.moveTo(-1.5 * B, y); p.lineTo(xr + 0.05 * B, y); }, '#6b7786', tractW + 0.07 * B, { cap: 'butt' });
    this.strokePart(null, p => { p.moveTo(-1.5 * B, y); p.lineTo(xr + 0.09 * B, y); }, COL.port, tractW, { cap: 'butt' });
    ctx.save(); ctx.globalAlpha = 0.25 + 0.4 * ps.reed;
    this.strokePart(null, p => { p.moveTo(-1.5 * B, y); p.lineTo(xr + 0.09 * B, y); }, 'rgba(74,163,255,0.6)', tractW * 0.8, { cap: 'butt' });
    ctx.restore();
    // reed block (V shape) with petals
    const rx = xr + 0.02 * B;
    this.part('reedValve', p => {
      p.moveTo(rx - 0.18 * B, y - tractW / 2); p.lineTo(rx, y - 0.025 * B); p.lineTo(rx, y + 0.025 * B); p.lineTo(rx - 0.18 * B, y + tractW / 2);
      p.lineTo(rx - 0.2 * B, y + tractW / 2); p.lineTo(rx - 0.02 * B, y); p.lineTo(rx - 0.2 * B, y - tractW / 2); p.closePath();
    }, '#4a525c', '#2c333b', 0.8);
    const open = ps.reed * 0.55;
    ctx.save(); ctx.translate(rx - 0.19 * B, y - tractW / 2); ctx.rotate(-Math.atan2(tractW / 2, 0.19 * B) * 0 + Math.atan2(tractW / 2 - 0.025 * B, 0.19 * B) - open);
    this.part('reedValve', p => p.rect(0, -0.012 * B, 0.21 * B, 0.014 * B), COL.reed);
    ctx.restore();
    ctx.save(); ctx.translate(rx - 0.19 * B, y + tractW / 2); ctx.rotate(-Math.atan2(tractW / 2 - 0.025 * B, 0.19 * B) + open);
    this.part('reedValve', p => p.rect(0, -0.002 * B, 0.21 * B, 0.014 * B), COL.reed);
    ctx.restore();
    // carburettor with slide
    const cx = -1.05 * B;
    this.part('carburetor', p => p.roundRect(cx - 0.14 * B, y - 0.36 * B, 0.28 * B, 0.62 * B, 0.03 * B), COL.carb, '#4b5562', 1);
    this.part(null, p => p.rect(cx - 0.15 * B, y - tractW / 2, 0.3 * B, tractW), COL.port);
    this.part('carburetor', p => p.roundRect(cx - 0.12 * B, y + 0.2 * B, 0.24 * B, 0.18 * B, 0.04 * B), '#77818e', '#4b5562', 1);
    this.part(null, p => p.rect(cx - 0.1 * B, y + 0.28 * B, 0.2 * B, 0.08 * B), 'rgba(240,200,60,0.55)');
    const slideY = y - tractW / 2 - st.thrEff * tractW * 0.9;
    this.part('throttle', p => p.rect(cx - 0.07 * B, slideY - 0.28 * B, 0.14 * B, 0.28 * B + tractW * 0.5), '#c5ccd5', '#58626e', 0.8);
    this.part('throttle', p => p.rect(cx - 0.008 * B, slideY - 0.02 * B, 0.016 * B, tractW * 0.45 + 0.02 * B), '#8a8f99'); // needle
    // air filter
    this.part('airFilter', p => p.roundRect(-1.55 * B, y - 0.28 * B, 0.13 * B, 0.56 * B, 0.03 * B), COL.filter, '#3a4122', 1);
    if (this.opts.flow) {
      this.flow[i + 'rd'] = mod((this.flow[i + 'rd'] || 0) + ps.reed * this.dth / 90, 1);
      if (ps.reed > 0.02) {
        ctx.fillStyle = `rgba(140,200,255,${0.4 + 0.5 * ps.reed})`;
        for (let k = 0; k < 7; k++) {
          const t = mod(this.flow[i + 'rd'] + k / 7, 1);
          ctx.beginPath(); ctx.arc(lerp(-1.4 * B, rx + 0.25 * B, t), y + ((k * 13) % 5 - 2) * 0.03 * B, 0.022 * B, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    this.anchor('reedValve', rx - 0.1 * B, y + tractW / 2 + 0.03 * B);
    this.anchor('carburetor', cx, y + 0.34 * B);
    this.anchor('throttle', cx, slideY - 0.2 * B);
    this.anchor('airFilter', -1.5 * B, y - 0.26 * B);
    this.anchor('intakeManifold', -0.75 * B, y + tractW / 2);
  }

  drawHead2T(i, c) {
    const e = this.engine, g = this.g, B = g.B, h = g.half;
    const lw = 0.32 * B;
    this.part('head', p => {
      p.moveTo(-h - lw, g.deckY - 0.022 * B);
      p.lineTo(-h - lw, g.headTop + 0.06 * B);
      p.quadraticCurveTo(0, g.headTop - 0.06 * B, h + g.wall, g.headTop + 0.06 * B);
      p.lineTo(h + g.wall, g.deckY - 0.022 * B);
      p.lineTo(h, g.deckY - 0.022 * B);
      p.quadraticCurveTo(0, g.roofY - g.roofH * 0.9 - 0.02 * B, -h, g.deckY - 0.022 * B);
      p.closePath();
    }, COL.head, COL.blockEdge, 1.2);
    this.part('waterJacket', p => {
      p.ellipse(-h * 0.7, g.roofY - 0.12 * B, 0.16 * B, 0.05 * B, -0.2, 0, Math.PI * 2);
      p.ellipse(h * 0.7, g.roofY - 0.12 * B, 0.16 * B, 0.05 * B, 0.2, 0, Math.PI * 2);
    }, COL.coolant);
    this.drawSparkPlug(i, c);
    this.anchor('head', -h - lw + 0.05 * B, g.deckY - 0.12 * B);
  }

  // ---------- timing chain & sprockets ----------
  drawTimingDrive(i) {
    const e = this.engine, g = this.g, B = g.B, ctx = this.ctx;
    const pl = this.place[i];
    const crankR = 0.15 * B, camR = 0.3 * B;
    const cams = g.ohc === 'dohc' ? [g.camIn, V(-g.camIn.x, g.camIn.y)] : [g.cam];
    // chain loop: crank -> right cam(s) -> left cam -> crank
    const pts = [];
    const left = cams[0], right = cams[cams.length - 1];
    const sgn = pl.mirror ? -1 : 1;
    const pathPts = [V(-crankR, 0.0), V(left.x - camR, left.y), V(left.x, left.y - camR), V(right.x, right.y - camR), V(right.x + camR, right.y), V(crankR, 0)];
    ctx.save();
    const dashOff = -e.state.theta * DEG * crankR;
    this.strokePart('timingChain', p => {
      p.moveTo(pathPts[0].x, pathPts[0].y);
      p.lineTo(pathPts[1].x, pathPts[1].y);
      p.arc(left.x, left.y, camR, Math.PI, Math.PI * 1.5);
      if (cams.length > 1) p.lineTo(pathPts[3].x, pathPts[3].y);
      p.arc(right.x, right.y, camR, Math.PI * 1.5, Math.PI * 2);
      p.lineTo(pathPts[5].x, pathPts[5].y);
      p.arc(0, 0, crankR, 0, Math.PI);
    }, 'rgba(170,180,190,0.55)', 0.035 * B, { dash: [0.035 * B, 0.025 * B], dashOffset: dashOff });
    ctx.restore();
    // crank sprocket with timing mark
    const th = e.geomAngle(i) * DEG;
    this.part('crankSprocket', p => p.arc(0, 0, crankR, 0, Math.PI * 2), 'rgba(160,170,180,0.35)', 'rgba(200,210,220,0.6)', 1);
    this.part(null, p => p.arc(Math.sin(th) * crankR * 0.7, -Math.cos(th) * crankR * 0.7, 0.025 * B, 0, Math.PI * 2), '#ff5d5d');
    // cam timing marks (rotate at half speed)
    const c = e.cycleAngle(i);
    for (const cc of cams) {
      const a = c / 2 * DEG;
      this.part(null, p => p.arc(cc.x + Math.sin(a) * camR * 0.82, cc.y - Math.cos(a) * camR * 0.82, 0.03 * B, 0, Math.PI * 2), '#ff5d5d');
    }
    this.anchor('timingChain', pathPts[0].x - 0.02 * B, (pathPts[0].y + pathPts[1].y) / 2);
    this.anchor('crankSprocket', crankR * 0.7, crankR * 0.7);
  }

  // ---------- screen-space overlays ----------
  drawPhaseTags() {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const t of this.phaseTags) {
      const txt = (this.engine.n > 1 ? `#${t.n} ` : '') + t.label;
      const w = ctx.measureText(txt).width + 14;
      const y = Math.max(12, t.y - 4);
      ctx.fillStyle = t.color + '33';
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(t.x - w / 2, y - 9, w, 18, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = t.color;
      ctx.fillText(txt, t.x, y + 0.5);
    }
    ctx.restore();
  }

  drawLabels() {
    const ctx = this.ctx;
    const names = this.labelNames || {};
    const items = Object.entries(this.anchors).filter(([id]) => names[id]).map(([id, p]) => ({ id, ...p, name: names[id] }));
    const cx = this.W / 2;
    const left = items.filter(it => it.x < cx).sort((a, b) => a.y - b.y);
    const right = items.filter(it => it.x >= cx).sort((a, b) => a.y - b.y);
    ctx.save();
    ctx.font = '12px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    const place = (arr, side) => {
      if (!arr.length) return;
      const top = 30, bot = side === 'L' ? this.H - 46 : this.H - (this.W > 900 ? 132 : 112);
      const minGap = Math.max(11, Math.min(17, (bot - top) / Math.max(1, arr.length - 1)));
      ctx.font = minGap < 14 ? '10.5px system-ui, sans-serif' : '12px system-ui, sans-serif';
      // initial y = anchor y, then resolve overlaps
      const ys = arr.map(a => clamp(a.y, top, bot));
      for (let k = 1; k < ys.length; k++) ys[k] = Math.max(ys[k], ys[k - 1] + minGap);
      const over = ys[ys.length - 1] - bot;
      if (over > 0) {
        ys[ys.length - 1] = bot;
        for (let k = ys.length - 2; k >= 0; k--) ys[k] = Math.min(ys[k], ys[k + 1] - minGap);
        for (let k = 0; k < ys.length; k++) ys[k] = Math.max(ys[k], k ? ys[k - 1] + minGap * 0.98 : top);
      }
      const tx = side === 'L' ? 10 : this.W - 10;
      arr.forEach((a, k) => {
        const sel = a.id === this.opts.selected || a.id === this.opts.hovered;
        ctx.strokeStyle = sel ? HL : 'rgba(170,200,235,0.35)';
        ctx.lineWidth = 1;
        const ex = side === 'L' ? tx + ctx.measureText(a.name).width + 6 : tx - ctx.measureText(a.name).width - 6;
        ctx.beginPath(); ctx.moveTo(ex, ys[k]); ctx.lineTo(ex + (side === 'L' ? 12 : -12), ys[k]); ctx.lineTo(a.x, a.y); ctx.stroke();
        ctx.fillStyle = sel ? HL : 'rgba(170,200,235,0.9)';
        ctx.beginPath(); ctx.arc(a.x, a.y, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.textAlign = side === 'L' ? 'left' : 'right';
        ctx.fillStyle = sel ? HL : '#cfdbea';
        ctx.fillText(a.name, tx, ys[k]);
        this.hits.push({ id: a.id, label: true, x0: side === 'L' ? tx : ex, x1: side === 'L' ? ex : tx, y: ys[k] });
      });
    };
    place(left, 'L'); place(right, 'R');
    ctx.restore();
  }

  hitTest(x, y) {
    const ctx = this.ctx, d = this.dpr;
    for (let k = this.hits.length - 1; k >= 0; k--) {
      const h = this.hits[k];
      if (h.label) { if (x >= h.x0 - 2 && x <= h.x1 + 2 && Math.abs(y - h.y) < 8) return h.id; continue; }
      ctx.save();
      ctx.setTransform(h.m);
      let hit;
      if (h.kind === 'stroke') { ctx.lineWidth = h.width; hit = ctx.isPointInStroke(h.path, x * d, y * d); }
      else hit = ctx.isPointInPath(h.path, x * d, y * d);
      ctx.restore();
      if (hit) return h.id;
    }
    return null;
  }
}
