// Small canvas charts: P-V diagram, pressure/torque vs crank angle,
// torque & power curve, circular valve-timing diagram, tachometer.
import { mod } from './sim.js';

const DEG = Math.PI / 180;
const C = {
  grid: 'rgba(150,180,215,0.12)', axis: 'rgba(170,195,225,0.5)', text: '#9fb3c8',
  a: '#4aa3ff', b: '#ff8a3d', c: '#46d39a', d: '#c58cff', mark: '#ffd84d',
};

function prep(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const r = canvas.getBoundingClientRect();
  const w = Math.max(10, r.width), h = Math.max(10, r.height);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.font = '10px system-ui, sans-serif';
  return { ctx, w, h };
}

function frame(ctx, w, h, pad, xr, yr, xl, yl, xt = 4, yt = 4, fmtX = v => v.toFixed(0), fmtY = v => v.toFixed(0)) {
  const X = v => pad.l + (v - xr[0]) / (xr[1] - xr[0]) * (w - pad.l - pad.r);
  const Y = v => h - pad.b - (v - yr[0]) / (yr[1] - yr[0]) * (h - pad.t - pad.b);
  ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.fillStyle = C.text;
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (let k = 0; k <= xt; k++) {
    const v = xr[0] + (xr[1] - xr[0]) * k / xt, x = X(v);
    ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, h - pad.b); ctx.stroke();
    ctx.fillText(fmtX(v), x, h - pad.b + 3);
  }
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (let k = 0; k <= yt; k++) {
    const v = yr[0] + (yr[1] - yr[0]) * k / yt, y = Y(v);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
    ctx.fillText(fmtY(v), pad.l - 4, y);
  }
  ctx.fillStyle = C.text; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.fillText(xl, (pad.l + w - pad.r) / 2, h - 1);
  ctx.save(); ctx.translate(10, (pad.t + h - pad.b) / 2); ctx.rotate(-Math.PI / 2); ctx.textBaseline = 'top'; ctx.fillText(yl, 0, -8); ctx.restore();
  return { X, Y };
}

function niceMax(v) {
  if (v <= 0) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  const m = v / e;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e;
}

export class Charts {
  constructor(engine) { this.engine = engine; this.cache = null; this.cacheKey = ''; }

  // Recompute cycle traces when inputs change noticeably
  traces() {
    const e = this.engine, st = e.state;
    const fired = st.firing || !st.ignition ? st.firing : false;
    const key = [e.def.id, st.thrEff.toFixed(2), Math.round(st.rpm / 100), st.advanceNow.toFixed(0), fired, e.params.bore, e.params.stroke, e.params.cr, e.params.rod, JSON.stringify(e.params.timing)].join('|');
    if (key === this.cacheKey && this.cache) return this.cache;
    const g = e.cycleInputs(st.thrEff, Math.max(st.rpm, 300), fired, st.advanceNow);
    const pv = [];
    let pmax = 0;
    for (let c = 0; c < e.cycleDeg; c += 2) {
      const p = e.pressure(c, g), v = e.volume(mod(c, 360));
      pv.push([c, v, p]);
      pmax = Math.max(pmax, p);
    }
    const tq = e.gasTorqueTrace(st.thrEff, Math.max(st.rpm, 300), st.advanceNow, fired, 4);
    let tmax = 0, tmin = 0;
    for (const [, t] of tq) { tmax = Math.max(tmax, t); tmin = Math.min(tmin, t); }
    this.cache = { pv, pmax, tq, tmax, tmin, g };
    this.cacheKey = key;
    return this.cache;
  }

  drawPV(canvas, logScale = false) {
    const { ctx, w, h } = prep(canvas);
    const e = this.engine, t = this.traces();
    const vmax = e.vc + e.vd;
    const pad = { l: 34, r: 8, t: 8, b: 26 };
    const ymax = niceMax(t.pmax * 1.05);
    const { X, Y } = frame(ctx, w, h, pad, [0, vmax], [0, ymax], 'Cylinder volume (cc)', 'Pressure (bar)', 4, (ymax / 4) % 1 ? 5 : 4);
    // phase-colored loop
    const ph = (c) => e.def.cycle === 4 ? (c < 180 ? C.a : c < 360 ? C.c : c < 540 ? C.b : '#a0a8b4')
      : (c < e.def.ports.exhaustOpen ? C.b : c < 360 - e.def.ports.exhaustOpen ? '#a0a8b4' : C.c);
    ctx.lineWidth = 2;
    for (let k = 1; k < t.pv.length; k++) {
      const [c0, v0, p0] = t.pv[k - 1], [, v1, p1] = t.pv[k];
      ctx.strokeStyle = ph(c0);
      ctx.beginPath(); ctx.moveTo(X(v0), Y(p0)); ctx.lineTo(X(v1), Y(p1)); ctx.stroke();
    }
    // current point (cyl 1)
    const c = e.cycleAngle(0);
    const p = e.pressure(c, t.g), v = e.volume(mod(c, 360));
    ctx.fillStyle = C.mark; ctx.beginPath(); ctx.arc(X(v), Y(p), 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.text; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText(`cyl 1: ${p.toFixed(1)} bar`, w - pad.r - 2, pad.t + 2);
    ctx.fillText(`peak ${t.pmax.toFixed(0)} bar`, w - pad.r - 2, pad.t + 14);
  }

  drawPressureTorque(canvas) {
    const { ctx, w, h } = prep(canvas);
    const e = this.engine, t = this.traces();
    const N = e.cycleDeg;
    const pad = { l: 38, r: 8, t: 8, b: 26 };
    const tmax = niceMax(Math.max(t.tmax, -t.tmin) * 1.05);
    const { X, Y } = frame(ctx, w, h, pad, [0, N], [-tmax, tmax], 'Crank angle (°)', 'Gas torque (Nm)', N / 180, 4, v => v.toFixed(0), v => v.toFixed(0));
    ctx.strokeStyle = C.axis; ctx.beginPath(); ctx.moveTo(pad.l, Y(0)); ctx.lineTo(w - pad.r, Y(0)); ctx.stroke();
    // mean torque line
    const mean = t.tq.reduce((s, [, v]) => s + v, 0) / t.tq.length;
    ctx.setLineDash([4, 3]); ctx.strokeStyle = C.c;
    ctx.beginPath(); ctx.moveTo(pad.l, Y(mean)); ctx.lineTo(w - pad.r, Y(mean)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,138,61,0.18)';
    ctx.beginPath(); ctx.moveTo(X(0), Y(0));
    for (const [a, v] of t.tq) ctx.lineTo(X(a), Y(v));
    ctx.lineTo(X(N), Y(0)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = C.b; ctx.lineWidth = 1.6; ctx.beginPath();
    t.tq.forEach(([a, v], k) => k ? ctx.lineTo(X(a), Y(v)) : ctx.moveTo(X(a), Y(v)));
    ctx.stroke();
    const th = mod(e.state.theta, N);
    ctx.strokeStyle = C.mark; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(X(th), pad.t); ctx.lineTo(X(th), h - pad.b); ctx.stroke();
    ctx.fillStyle = C.text; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText(`mean ${mean.toFixed(0)} Nm · ${e.n} cyl`, w - pad.r - 2, pad.t + 2);
  }

  drawCurves(canvas) {
    const { ctx, w, h } = prep(canvas);
    const e = this.engine, cv = e.curves, st = e.state;
    const pad = { l: 36, r: 36, t: 8, b: 26 };
    const tmax = niceMax(cv.peakT * 1.15), pmax = niceMax(cv.peakP * 1.15);
    const red = e.def.redline;
    const { X, Y } = frame(ctx, w, h, pad, [0, red], [0, tmax], 'Engine speed (rpm)', 'Torque (Nm)', 4, 4, v => (v / 1000).toFixed(1) + 'k');
    const Yp = v => h - pad.b - v / pmax * (h - pad.t - pad.b);
    ctx.fillStyle = C.d; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (let k = 0; k <= 4; k++) ctx.fillText((pmax * k / 4).toFixed(0), w - pad.r + 4, Yp(pmax * k / 4));
    ctx.save(); ctx.translate(w - 6, h / 2); ctx.rotate(Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText('Power (kW)', 0, 0); ctx.restore();
    // redline zone
    ctx.fillStyle = 'rgba(255,60,60,0.08)'; ctx.fillRect(X(red * 0.94), pad.t, X(red) - X(red * 0.94), h - pad.t - pad.b);
    const line = (col, f) => { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); cv.pts.forEach((pt, k) => { const x = X(pt[0]), y = f(pt); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); };
    line(C.b, pt => Y(Math.max(0, pt[1])));
    line(C.d, pt => Yp(Math.max(0, pt[2])));
    // live point
    if (st.rpm > 50) {
      ctx.fillStyle = C.mark;
      ctx.beginPath(); ctx.arc(X(Math.min(st.rpm, red)), Y(clampv(st.torque, 0, tmax)), 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = C.mark; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(Math.min(st.rpm, red)), pad.t); ctx.lineTo(X(Math.min(st.rpm, red)), h - pad.b); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.fillStyle = C.b; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(`Torque (WOT) ${cv.peakT.toFixed(0)} Nm @ ${Math.round(cv.peakTrpm / 100) * 100}`, pad.l + 4, pad.t + 2);
    ctx.fillStyle = C.d;
    ctx.fillText(`Power ${cv.peakP.toFixed(1)} kW (${(cv.peakP * 1.341).toFixed(0)} hp) @ ${Math.round(cv.peakPrpm / 100) * 100}`, pad.l + 4, pad.t + 14);
  }

  drawTiming(canvas) {
    const { ctx, w, h } = prep(canvas);
    const e = this.engine;
    const cx = w / 2, cy = h / 2 + 4, R = Math.min(w, h) / 2 - 22;
    // angle: 0 at top (TDC), clockwise
    const P = (a, r) => [cx + Math.sin(a * DEG) * r, cy - Math.cos(a * DEG) * r];
    ctx.lineWidth = 1; ctx.strokeStyle = C.grid;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = C.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('TDC', ...P(0, R + 12)); ctx.fillText('BDC', ...P(180, R + 12));
    const arc = (a0, a1, r, col, lw = 9) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.arc(cx, cy, r, (a0 - 90) * DEG, (a1 - 90) * DEG); ctx.stroke();
    };
    const st = e.state;
    if (e.def.cycle === 4) {
      const ev = e.valveEvents();
      // two spirals: inner = 1st rev (intake/compression), outer = 2nd (power/exhaust)
      // intake: ivo (-ivo deg) .. 180+ivc
      const T = e.params.timing;
      arc(-T.ivo, 180 + T.ivc, R - 30, C.a);
      arc(180 - T.evo, 360 + T.evc, R - 12, '#a0a8b4');
      // compression arc and power arc thin
      arc(180 + T.ivc, 360 - st.advanceNow, R - 30, 'rgba(70,211,154,0.5)', 3);
      arc(0, 180 - T.evo, R - 12, 'rgba(255,138,61,0.6)', 3);
      // spark
      const sp = P(-st.advanceNow, R - 30);
      ctx.fillStyle = e.def.fuel === 'diesel' ? '#ffe27a' : '#9fd8ff';
      ctx.beginPath(); ctx.arc(sp[0], sp[1], 4, 0, Math.PI * 2); ctx.fill();
      ctx.font = '9.5px system-ui, sans-serif';
      ctx.fillStyle = C.a; ctx.fillText(`IVO ${T.ivo}° BTDC`, cx - R * 0.55, cy - R - 2);
      ctx.fillText(`IVC ${T.ivc}° ABDC`, cx - R * 0.55, cy + R + 4);
      ctx.fillStyle = '#b8c0cc'; ctx.fillText(`EVC ${T.evc}° ATDC`, cx + R * 0.55, cy - R - 2);
      ctx.fillText(`EVO ${T.evo}° BBDC`, cx + R * 0.55, cy + R + 4);
      ctx.fillStyle = '#9fd8ff';
      ctx.fillText(`${e.def.fuel === 'diesel' ? 'Inject' : 'Spark'} ${st.advanceNow.toFixed(0)}° BTDC`, cx, cy + 16);
      ctx.fillStyle = C.text;
      ctx.fillText(`overlap ${T.ivo + T.evc}°`, cx, cy + 28);
      // pointer for cyl 1 (cycle angle/360 → which ring)
      const c = e.cycleAngle(0);
      const ring = c < 360 ? R - 30 : R - 12;
      const [px, py] = P(c, ring + 10);
      ctx.strokeStyle = C.mark; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();
      ctx.fillStyle = C.mark; ctx.beginPath(); ctx.arc(px, py, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e6eef8'; ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText(`${c.toFixed(0)}° / 720`, cx, cy - 8);
    } else {
      const Pp = e.def.ports;
      arc(Pp.exhaustOpen, 360 - Pp.exhaustOpen, R - 10, '#a0a8b4');
      arc(Pp.transferOpen, 360 - Pp.transferOpen, R - 26, C.a);
      arc(Pp.reedOpen, Pp.reedClose + 360, R - 42, '#c8794a');
      const sp = P(-st.advanceNow, R - 10);
      ctx.fillStyle = '#9fd8ff'; ctx.beginPath(); ctx.arc(sp[0], sp[1], 4, 0, Math.PI * 2); ctx.fill();
      ctx.font = '9.5px system-ui, sans-serif';
      ctx.fillStyle = '#b8c0cc'; ctx.fillText(`Exhaust ${360 - 2 * Pp.exhaustOpen}°`, cx + R * 0.6, cy + R + 4);
      ctx.fillStyle = C.a; ctx.fillText(`Transfer ${360 - 2 * Pp.transferOpen}°`, cx - R * 0.6, cy + R + 4);
      ctx.fillStyle = '#c8794a'; ctx.fillText('Reed (crankcase intake)', cx, cy + 16);
      const c = e.cycleAngle(0);
      const [px, py] = P(c, R + 2);
      ctx.strokeStyle = C.mark; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();
      ctx.fillStyle = '#e6eef8'; ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText(`${c.toFixed(0)}° / 360`, cx, cy - 8);
    }
  }

  drawTach(canvas) {
    const { ctx, w, h } = prep(canvas);
    const e = this.engine, st = e.state, red = e.def.redline;
    const max = Math.ceil(red * 1.15 / 1000) * 1000;
    const cx = w / 2, cy = h * 0.58, R = Math.min(w / 2, h * 0.55) - 6;
    const a0 = -225, a1 = 45;
    const A = v => (a0 + (a1 - a0) * v / max) * DEG;
    ctx.lineCap = 'butt';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(150,180,215,0.15)';
    ctx.beginPath(); ctx.arc(cx, cy, R, A(0), A(max)); ctx.stroke();
    ctx.strokeStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(cx, cy, R, A(red), A(max)); ctx.stroke();
    ctx.fillStyle = C.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '9px system-ui, sans-serif';
    const step = max > 10000 ? 2000 : 1000;
    for (let v = 0; v <= max; v += step) {
      const a = A(v);
      ctx.strokeStyle = C.axis; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (R - 5), cy + Math.sin(a) * (R - 5)); ctx.lineTo(cx + Math.cos(a) * (R - 11), cy + Math.sin(a) * (R - 11)); ctx.stroke();
      ctx.fillText(String(v / 1000), cx + Math.cos(a) * (R - 19), cy + Math.sin(a) * (R - 19));
    }
    const a = A(Math.min(st.rpm, max));
    ctx.strokeStyle = st.limiter ? '#ff4d4d' : C.mark; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8)); ctx.stroke();
    ctx.fillStyle = '#dfe8f3'; ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = '600 15px ui-monospace, monospace';
    ctx.fillStyle = '#eef4fb';
    ctx.fillText(Math.round(st.rpm).toString(), cx, cy + R * 0.45);
    ctx.font = '9px system-ui, sans-serif'; ctx.fillStyle = C.text;
    ctx.fillText('rpm ×1000', cx, cy + R * 0.45 + 13);
  }
}

function clampv(v, a, b) { return Math.max(a, Math.min(b, v)); }
