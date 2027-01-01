/* A small spiking network with no time steps. Between inputs, a leaky integrate-and-fire neuron follows a known curve,
   so its next spike can be worked out directly: t = -tau * ln((threshold - I) / (v - I)). NEMUS uses the same equation. */
window.Spikes = class {
  constructor(net) {
    const un = (s, k) => Float32Array.from(atob(s), c => ((c.charCodeAt(0) << 24) >> 24) * k), N = this.N = net.hidden;
    this.W = un(net.W, net.kW); this.V = un(net.V, net.kV); this.B = net.B; this.C = net.C;
    this.tau = net.tau; this.ref = net.ref; this.tauOut = net.tauOut; this.th = net.th;
    this.I = new Float32Array(N); this.v = new Float32Array(N); this.t0 = new Float64Array(N); this.next = new Float64Array(N).fill(Infinity);
    this.u = new Float32Array(10); this.ut = 0; this.now = 0; this.events = 0; this.onspike = null; this.rest();
  }
  rest() { this.I.fill(0); this.v.fill(0); this.t0.fill(this.now); this.next.fill(Infinity); this.u.fill(0); this.ut = this.now; this.awake = false; }
  predict(j) {
    const I = this.I[j], v = this.v[j];
    this.next[j] = I <= 1 ? Infinity : v >= 1 ? this.now : Math.max(this.now, this.t0[j]) - this.tau * Math.log((1 - I) / (v - I));
  }
  /* x: 196 pixel brightnesses. The picture is a steady current into every hidden neuron. */
  see(x) {
    this.awake = true;
    for (let j = 0; j < this.N; j++) {
      let I = this.B[j]; for (let i = 0; i < 196; i++) if (x[i]) I += x[i] * this.W[i * this.N + j];
      const dt = this.now - this.t0[j]; if (dt > 0) { this.v[j] = this.I[j] + (this.v[j] - this.I[j]) * Math.exp(-dt / this.tau); this.t0[j] = this.now; }
      this.I[j] = I; this.events++; this.predict(j);
    }
  }
  run(until) {
    for (;;) {
      let j = -1, t = until; for (let k = 0; k < this.N; k++) if (this.next[k] < t) { t = this.next[k]; j = k; }
      if (j < 0) { this.now = until; return; }
      this.now = t; this.v[j] = 0; this.t0[j] = t + this.ref; this.events++; this.predict(j); if (this.onspike) this.onspike(t, j, -1);
      const d = Math.exp(-(t - this.ut) / this.tauOut); this.ut = t;
      for (let k = 0; k < 10; k++) {
        this.u[k] = Math.max(-2 * this.th, this.u[k] * d + this.V[j * 10 + k]); this.events++;
        if (this.u[k] >= this.th) { this.u[k] = 0; if (this.onspike) this.onspike(t, -1, k); }
      }
    }
  }
};
