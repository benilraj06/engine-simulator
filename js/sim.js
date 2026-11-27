// Engine physics: slider-crank kinematics, valve events, a simplified
// thermodynamic cycle (Wiebe heat release) and crankshaft dynamics.

const DEG = Math.PI / 180;
export const mod = (a, n) => ((a % n) + n) % n;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GAMMA_N = 1.32; // polytropic exponent

export class Engine {
  constructor(def) {
    this.state = {
      theta: 0,          // crank angle, degrees (0..1440)
      rpm: 0,
      throttle: 0,       // driver input 0..1
      load: 0,           // dyno brake 0..1
      ignition: false,
      starter: false,
      limiter: false,
      stalled: false,
      idleValve: 0.04,
      idleInteg: 0,
      thrEff: 0,
      map: 1,            // manifold pressure (bar)
      torque: 0,         // brake torque (Nm)
      power: 0,          // kW
      imep: 0,
      knock: 0,
      advanceNow: 0,
      firing: false,
    };
    this.setDef(def);
  }

  setDef(def) {
    this.def = JSON.parse(JSON.stringify(def));
    this.params = {
      bore: def.bore, stroke: def.stroke, rod: def.rod, cr: def.cr,
      advance: def.advance, autoAdvance: true,
      timing: def.timing ? { ...def.timing } : null,
    };
    this.derive();
  }

  derive() {
    const p = this.params, d = this.def;
    this.r = p.stroke / 2;
    this.l = p.rod;
    this.area = Math.PI * (p.bore / 2) ** 2;                 // mm^2
    this.vd = this.area * p.stroke / 1000;                   // cc per cylinder
    this.vc = this.vd / (p.cr - 1);                          // clearance cc
    this.n = d.cyl.length;
    this.vdTotal = this.vd * this.n;
    this.cycleDeg = d.cycle === 4 ? 720 : 360;
    this.cyls = d.cyl.map((c, i) => ({
      index: i, bank: c.bank, fireAt: c.fireAt,
      alpha: mod(c.bank - c.fireAt, 360),
      mirror: c.bank < 0,
    }));
    this.computeCurves();
  }

  // ---------- kinematics ----------
  // piston displacement from TDC (mm) at geometric angle phi (deg)
  pistonX(phiDeg) {
    const r = this.r, l = this.l, f = phiDeg * DEG;
    const s = Math.sin(f);
    return r + l - (r * Math.cos(f) + Math.sqrt(l * l - r * r * s * s));
  }
  // dx/dphi in mm per radian
  pistonDX(phiDeg) {
    const r = this.r, l = this.l, f = phiDeg * DEG;
    const s = Math.sin(f), c = Math.cos(f);
    return r * s * (1 + (r * c) / Math.sqrt(l * l - r * r * s * s));
  }
  volume(phiDeg) { return this.vc + this.area * this.pistonX(phiDeg) / 1000; }

  // cycle angle for cylinder i: 4T 0..720 (0 = intake TDC, 360 = firing TDC);
  // 2T 0..360 (0 = firing TDC)
  cycleAngle(i, theta = this.state.theta) {
    const c = this.cyls[i];
    return this.def.cycle === 4 ? mod(theta - c.fireAt + 360, 720) : mod(theta - c.fireAt, 360);
  }
  geomAngle(i, theta = this.state.theta) { return mod(this.cycleAngle(i, theta), 360); }

  // ---------- valve events (4T) ----------
  valveEvents() {
    const t = this.params.timing;
    return {
      ivo: mod(-t.ivo, 720), ivc: 180 + t.ivc,
      evo: 540 - t.evo, evc: mod(720 + t.evc, 720),
      inDur: t.ivo + 180 + t.ivc, exDur: t.evo + 180 + t.evc,
    };
  }
  // normalised 0..1 lift
  valveLift(kind, c) {
    const e = this.valveEvents();
    const open = kind === 'in' ? e.ivo : e.evo;
    const dur = kind === 'in' ? e.inDur : e.exDur;
    const u = mod(c - open, 720) / dur;
    if (u >= 1) return 0;
    const s = Math.sin(Math.PI * u);
    return s * s;
  }

  // ---------- 2T ports ----------
  portState(c) {
    const P = this.def.ports;
    const exO = P.exhaustOpen, exC = 360 - P.exhaustOpen;
    const trO = P.transferOpen, trC = 360 - P.transferOpen;
    const frac = (o, cl) => (c > o && c < cl) ? Math.sin(Math.PI * (c - o) / (cl - o)) : 0;
    let reed = 0;
    const ro = P.reedOpen, rc = P.reedClose;
    const span = mod(rc - ro, 360), u = mod(c - ro, 360);
    if (u < span) reed = Math.sin(Math.PI * u / span);
    return { exhaust: frac(exO, exC), transfer: frac(trO, trC), reed };
  }

  // ---------- thermodynamics ----------
  currentAdvance() {
    const p = this.params, d = this.def, st = this.state;
    if (!p.autoAdvance) return p.advance;
    const x = clamp(st.rpm / (d.redline * 0.6), 0, 1);
    if (d.fuel === 'diesel') return 2 + 8 * x;
    // typical ECU map: more advance with rpm, less with load
    return clamp(8 + (p.advance + 6) * x - 8 * st.thrEff, 4, 45);
  }

  // gas state used for one cycle evaluation
  cycleInputs(thrEff, rpm, fired, adv) {
    const d = this.def;
    const x = (rpm - d.torquePeakRpm) / d.redline;
    const ve = d.vePeak * (1 - (x < 0 ? 0.9 : 1.6) * x * x);
    let pin, R, burn;
    if (d.fuel === 'diesel') {
      pin = 1.0 * ve;
      R = 2.9 * thrEff;
      burn = 70;
    } else {
      const t = clamp(thrEff, 0, 1);
      pin = (0.1 + 0.9 * (1 - (1 - t) ** 2.4)) * ve;
      R = 4.0;
      burn = 50 + 12 * clamp(rpm / d.redline, 0, 1);
    }
    return { pin, R: fired ? R : 0, burn, adv, pexh: d.cycle === 4 ? 1.1 : 1.05, ve };
  }

  // pressure (bar abs) at cycle angle c for given inputs
  pressure(c, g) {
    if (this.def.cycle === 4) {
      const e = this.valveEvents();
      const ivc = e.ivc, evo = e.evo;
      const s = 360 - g.adv;
      if (c < ivc) return g.pin;
      if (c < evo) {
        const pm = g.pin * (this.volume(ivc) / this.volume(c)) ** GAMMA_N;
        return pm * (1 + g.R * wiebe(c, s, g.burn));
      }
      const pe = this.pressure(evo - 1e-6, g);
      return g.pexh + (pe - g.pexh) * Math.exp(-(c - evo) / 18);
    } else {
      const P = this.def.ports;
      const EO = P.exhaustOpen, EC = 360 - EO;
      const cc = c < 180 ? c + 360 : c;   // 180..540
      const ptrap = g.pin * 1.35; // crankcase pumping + tuned expansion chamber
      const s = 360 - g.adv;
      if (cc >= EC && cc < EO + 360) {
        const pm = ptrap * (this.volume(EC) / this.volume(cc)) ** GAMMA_N;
        return pm * (1 + g.R * wiebe(cc, s, g.burn));
      }
      if (cc >= EO + 360) {
        const pe = this.pressure(mod(EO - 1e-6, 360), g);
        return g.pexh + (pe - g.pexh) * Math.exp(-(cc - EO - 360) / 10);
      }
      return g.pexh;
    }
  }

  // net indicated work per cycle (J) for one cylinder
  cycleWork(g, step = 2) {
    let W = 0;
    const N = this.cycleDeg;
    let vPrev = this.volume(0), pPrev = this.pressure(0, g);
    for (let c = step; c <= N; c += step) {
      const cc = c === N ? N - 1e-6 : c;
      const v = this.volume(mod(cc, 360)), p = this.pressure(cc, g);
      W += 0.5 * (p + pPrev) * (v - vPrev);
      vPrev = v; pPrev = p;
    }
    return W * 0.1; // bar*cc -> J
  }

  fmep(rpm) {
    const sp = 2 * this.params.stroke / 1000 * rpm / 60; // mean piston speed m/s
    const base = this.def.cycle === 2 ? 0.35 : 0.5;
    return base + 0.03 * sp + 0.004 * sp * sp;            // bar
  }

  // brake torque (Nm) as a function of throttle & rpm (mean value)
  torqueAt(thrEff, rpm, fired = true, adv = null) {
    if (adv == null) adv = this.currentAdvance();
    const g = this.cycleInputs(thrEff, rpm, fired, adv);
    const W = this.cycleWork(g, 3);
    const revs = this.def.cycle === 4 ? 2 : 1;
    const ind = W * this.n / (2 * Math.PI * revs);
    const fric = this.fmep(rpm) * 1e5 * this.vdTotal * 1e-6 / (2 * Math.PI * revs);
    return { brake: ind - fric, ind, fric, imep: W / (this.vd * 0.1) };
  }

  // gas torque on crank vs crank angle (Nm), all cylinders, for charting
  gasTorqueTrace(thrEff, rpm, adv, fired = true, step = 4) {
    const g = this.cycleInputs(thrEff, rpm, fired, adv);
    const out = [];
    for (let th = 0; th < this.cycleDeg; th += step) {
      let T = 0;
      for (let i = 0; i < this.n; i++) {
        const c = this.cycleAngle(i, th);
        const p = this.pressure(c, g);
        T += (p - 1) * 1e5 * this.area * 1e-6 * this.pistonDX(mod(c, 360)) * 1e-3;
      }
      out.push([th, T]);
    }
    return out;
  }

  // ---------- dynamics ----------
  update(dt) {
    const st = this.state, d = this.def;
    // idle air control (PI controller like a real ECU idle valve)
    if (st.ignition && !st.stalled) {
      const err = (d.idle - st.rpm) / d.idle;
      st.idleInteg = clamp(st.idleInteg + err * dt, -0.3, 0.6);
      st.idleValve = clamp(0.03 + 0.25 * err + 0.35 * st.idleInteg, 0, 0.35);
    }
    st.thrEff = clamp(st.throttle + (1 - st.throttle) * st.idleValve, 0, 1);

    // rev limiter with hysteresis
    if (st.rpm > d.redline) st.limiter = true;
    else if (st.rpm < d.redline - 300) st.limiter = false;

    const fired = st.ignition && !st.stalled && st.rpm > 120 && !st.limiter;
    st.firing = fired;
    st.advanceNow = this.currentAdvance();
    const T = this.torqueAt(st.thrEff, Math.max(st.rpm, 1), fired, st.advanceNow);
    st.imep = T.imep;
    const g = this.cycleInputs(st.thrEff, st.rpm, fired, st.advanceNow);
    st.map = d.fuel === 'diesel' ? 1.0 : g.pin / g.ve;

    // simple knock index: high peak pressure with lots of advance
    if (fired && d.fuel === 'petrol') {
      let pk = 0;
      const e = d.cycle === 4 ? 360 : 360;
      for (let c = e - 10; c <= e + 40; c += 2) pk = Math.max(pk, this.pressure(d.cycle === 4 ? c : mod(c, 360), g));
      st.peakP = pk;
      st.knock = clamp((pk - 85) / 25 + (st.advanceNow - 38) / 10 * (st.thrEff > 0.6 ? 1 : 0), 0, 1);
    } else { st.knock = 0; st.peakP = 0; }

    const starterT = st.starter ? Math.max(0, (d.cycle === 4 && this.n >= 4 ? 120 : 30) * (1 - st.rpm / 400)) : 0;
    const loadT = st.load * this.peakTorque * 1.3 * (st.rpm / d.redline) ** 2;
    const brake = T.ind - (st.rpm > 1 ? T.fric : 0);
    let net = brake + starterT - loadT;
    if (st.rpm < 5 && net < 0) net = 0;
    const omega = st.rpm * 2 * Math.PI / 60 + net / d.inertia * dt;
    st.rpm = Math.max(0, omega * 60 / (2 * Math.PI));
    if (st.starter && st.rpm > 380 && st.ignition) st.starter = false;
    if (st.ignition && !st.starter && st.rpm < 90 && !st.stalled && this._ranOnce) st.stalled = true;
    if (st.rpm > 300) this._ranOnce = true;

    st.torque = brake;
    st.power = brake * st.rpm * 2 * Math.PI / 60 / 1000;
    st.theta = mod(st.theta + st.rpm * 6 * dt, 1440);
  }

  start() {
    const st = this.state;
    st.ignition = true; st.stalled = false; st.starter = true; this._ranOnce = false;
    st.idleInteg = 0.2;
  }
  stop() { const st = this.state; st.ignition = false; st.starter = false; }
  // Put engine straight into idle (used on load / preset change)
  warmStart() {
    const st = this.state;
    st.ignition = true; st.stalled = false; st.starter = false; this._ranOnce = true;
    st.rpm = this.def.idle; st.idleInteg = 0.15;
  }

  computeCurves() {
    const d = this.def, pts = [];
    let pk = 0, pkP = 0, pkTr = 0, pkPr = 0;
    for (let rpm = Math.max(500, d.idle * 0.7); rpm <= d.redline; rpm += d.redline / 60) {
      const adv = this._autoAdvFor(1, rpm);
      const T = this.torqueAt(1, rpm, true, adv).brake;
      const P = T * rpm * 2 * Math.PI / 60 / 1000;
      pts.push([rpm, T, P]);
      if (T > pk) { pk = T; pkTr = rpm; }
      if (P > pkP) { pkP = P; pkPr = rpm; }
    }
    this.curves = { pts, peakT: pk, peakTrpm: pkTr, peakP: pkP, peakPrpm: pkPr };
    this.peakTorque = pk;
    return this.curves;
  }
  _autoAdvFor(thr, rpm) {
    const p = this.params, d = this.def;
    if (!p.autoAdvance) return p.advance;
    const x = clamp(rpm / (d.redline * 0.6), 0, 1);
    if (d.fuel === 'diesel') return 2 + 8 * x;
    return clamp(8 + (p.advance + 6) * x - 8 * thr, 4, 45);
  }
}

export function wiebe(c, start, dur) {
  if (c <= start) return 0;
  const u = (c - start) / dur;
  return 1 - Math.exp(-5 * u * u * u);
}
