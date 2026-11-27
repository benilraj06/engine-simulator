// Engine sound wrapper around the AudioWorklet.
export class EngineAudio {
  constructor() { this.ctx = null; this.node = null; this.gain = null; this.enabled = false; }

  async enable() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('Web Audio not supported');
      this.ctx = new AC();
      await this.ctx.audioWorklet.addModule(new URL('./audio-worklet.js', import.meta.url));
      this.node = new AudioWorkletNode(this.ctx, 'engine-sound', { outputChannelCount: [2] });
      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0.0;
      this.node.connect(this.gain).connect(this.ctx.destination);
    }
    await this.ctx.resume();
    this.gain.gain.setTargetAtTime(0.7, this.ctx.currentTime, 0.1);
    this.enabled = true;
  }
  disable() {
    if (!this.ctx) return;
    this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    this.enabled = false;
  }
  configure(engine) {
    if (!this.node) return;
    const d = engine.def;
    // firing angles in crank degrees within one cycle
    const fires = d.cyl.map(c => ((c.fireAt % engine.cycleDeg) + engine.cycleDeg) % engine.cycleDeg);
    const tone = d.fuel === 'diesel' ? 70 : (engine.vd > 400 ? 75 : engine.vd > 200 ? 100 : 140);
    this.node.port.postMessage({ fires, cycle: engine.cycleDeg, tone, diesel: d.fuel === 'diesel', angle: engine.state.theta % engine.cycleDeg });
  }
  update(engine, timeScale) {
    if (!this.node || !this.enabled) return;
    const st = engine.state;
    this.node.port.postMessage({ rpm: st.rpm * timeScale, throttle: st.thrEff, firing: st.firing, knock: st.knock });
  }
}
