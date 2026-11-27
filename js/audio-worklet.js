// AudioWorklet: synthesises engine sound from individual firing pulses so that
// uneven firing (V-twin, 270° twin) and slow motion sound authentic.
class EngineSound extends AudioWorkletProcessor {
  constructor() {
    super();
    this.angle = 0;
    this.rpm = 0;
    this.targetRpm = 0;
    this.fires = [0];
    this.cycle = 720;
    this.throttle = 0;
    this.firing = false;
    this.vol = 0.8;
    this.pulses = [];
    this.lp1 = 0; this.lp2 = 0; this.hp = 0; this.prev = 0;
    this.body = 0; this.bodyV = 0;
    this.tone = 110;
    this.mech = 0;
    this.diesel = false;
    this.knock = 0;
    this.port.onmessage = (ev) => {
      const d = ev.data;
      if (d.rpm != null) this.targetRpm = d.rpm;
      if (d.fires) this.fires = d.fires;
      if (d.cycle) this.cycle = d.cycle;
      if (d.throttle != null) this.throttle = d.throttle;
      if (d.firing != null) this.firing = d.firing;
      if (d.tone) this.tone = d.tone;
      if (d.diesel != null) this.diesel = d.diesel;
      if (d.knock != null) this.knock = d.knock;
      if (d.angle != null) this.angle = d.angle;
    };
  }
  process(inputs, outputs) {
    const out = outputs[0];
    const ch0 = out[0];
    const sr = sampleRate;
    for (let i = 0; i < ch0.length; i++) {
      this.rpm += (this.targetRpm - this.rpm) * 0.0008;
      const dA = this.rpm * 6 / sr;
      const prevA = this.angle;
      this.angle = (this.angle + dA) % this.cycle;
      // detect firing (or compression pulse when not firing)
      for (const f of this.fires) {
        const crossed = prevA <= this.angle ? (prevA < f && this.angle >= f) : (prevA < f || this.angle >= f);
        if (crossed && this.rpm > 20) {
          const amp = this.firing ? (0.35 + 0.65 * this.throttle) * (0.85 + Math.random() * 0.3) : 0.12;
          const decay = this.firing ? Math.exp(-1 / (sr * (0.006 + 0.01 * (1 - Math.min(1, this.rpm / 8000))))) : Math.exp(-1 / (sr * 0.004));
          this.pulses.push({ a: amp, d: decay, ph: 0, f: this.tone * (0.9 + Math.random() * 0.2), noise: this.firing ? (this.diesel ? 0.9 : 0.55) : 0.2 });
          if (this.firing && this.knock > 0.2 && Math.random() < this.knock) this.pulses.push({ a: 0.25 * this.knock, d: Math.exp(-1 / (sr * 0.003)), ph: 0, f: 6500, noise: 0.1 });
        }
      }
      let s = 0;
      for (let k = this.pulses.length - 1; k >= 0; k--) {
        const p = this.pulses[k];
        p.ph += p.f / sr;
        s += p.a * (Math.sin(2 * Math.PI * p.ph) * (1 - p.noise) + (Math.random() * 2 - 1) * p.noise);
        p.a *= p.d;
        if (p.a < 0.002) this.pulses.splice(k, 1);
      }
      // exhaust body resonance (simple damped oscillator)
      const fRes = 140 + this.rpm * 0.02;
      const w = 2 * Math.PI * fRes / sr;
      this.bodyV += (s - this.body) * w * w * 0.9 - this.bodyV * 0.06;
      this.body += this.bodyV;
      let y = s * 0.6 + this.body * 0.5;
      // intake / mechanical hiss
      const hiss = (Math.random() * 2 - 1) * (0.015 + 0.05 * this.throttle) * Math.min(1, this.rpm / 3000);
      y += hiss;
      // low-pass
      const cut = 0.08 + 0.25 * this.throttle + Math.min(0.3, this.rpm / 30000);
      this.lp1 += (y - this.lp1) * cut;
      this.lp2 += (this.lp1 - this.lp2) * cut;
      // DC block
      this.hp = 0.995 * (this.hp + this.lp2 - this.prev);
      this.prev = this.lp2;
      const v = Math.tanh(this.hp * 1.6) * 0.6;
      for (let c = 0; c < out.length; c++) out[c][i] = v;
    }
    return true;
  }
}
registerProcessor('engine-sound', EngineSound);
