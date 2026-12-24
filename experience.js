// NeuralSound · The Physics of Imagination — experience layer.
// Sound is opt-in for interface ambience; every play control is started by the visitor.
// No dependencies. WebGL orb with static fallback, Web Audio synth, cymatic canvas.
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reducedMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16]; // pentatónica de Do desde C4
  const NOTE_NAMES = ["C", "D", "E", "G", "A", "C", "D", "E"];
  const KEY_HINTS = "ASDFGHJK";
  const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // ================================================================ 1. Bus de audio
  const NSAudio = (() => {
    let ctx = null, bus = null, sfxBus = null, synthBus = null, synthEcho = null;
    let analyser = null, waveBuf = null;
    let volume = 0.55, enabled = false;

    function build() {
      if (ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      bus = ctx.createGain();
      bus.gain.value = volume;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 20; comp.ratio.value = 3;
      comp.attack.value = 0.004; comp.release.value = 0.2;
      bus.connect(comp); comp.connect(ctx.destination);

      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.42; sfxBus.connect(bus);
      const d1 = ctx.createDelay(0.9); d1.delayTime.value = 0.24;
      const fb1 = ctx.createGain(); fb1.gain.value = 0.22;
      const wet1 = ctx.createGain(); wet1.gain.value = 0.22;
      sfxBus.connect(d1); d1.connect(fb1); fb1.connect(d1); d1.connect(wet1); wet1.connect(bus);

      synthBus = ctx.createGain(); synthBus.gain.value = 0.8; synthBus.connect(bus);
      synthEcho = ctx.createDelay(0.9); synthEcho.delayTime.value = 0.32;
      const fb2 = ctx.createGain(); fb2.gain.value = 0.3;
      const wet2 = ctx.createGain(); wet2.gain.value = 0.3;
      synthBus.connect(synthEcho); synthEcho.connect(fb2); fb2.connect(synthEcho); synthEcho.connect(wet2); wet2.connect(bus);

      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.8;
      bus.connect(analyser);
      waveBuf = new Float32Array(analyser.fftSize);
      return ctx;
    }
    function ensure() {
      const c = build();
      if (c && c.state === "suspended") { const p = c.resume(); if (p && p.catch) p.catch(() => {}); }
      return c;
    }
    function tone(freq, t0, dur, opts) {
      if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      const dest = (opts && opts.dest) || sfxBus;
      o.type = (opts && opts.type) || "sine";
      o.frequency.setValueAtTime(freq, t0);
      const gain = (opts && opts.gain) || 0.08;
      const attack = (opts && opts.attack) || 0.008;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(dest);
      o.start(t0); o.stop(t0 + dur + 0.06);
    }
    const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    function chime(kind, arg) {
      const c = ensure(); if (!c) return;
      const t = c.currentTime + 0.02;
      if (kind === "tick") tone(PENTA[(Math.random() * 4) | 0], t, 0.085, { gain: 0.04 });
      else if (kind === "compose") [523.25, 659.25, 783.99].forEach((f, i) => tone(f, t + i * 0.07, 0.22, { gain: 0.065 }));
      else if (kind === "play") { tone(587.33, t, 0.16, { gain: 0.055 }); tone(880, t + 0.05, 0.2, { gain: 0.045 }); }
      else if (kind === "save") { tone(587.33, t, 0.14, { gain: 0.055 }); tone(783.99, t + 0.09, 0.22, { gain: 0.055 }); }
      else if (kind === "export") [880, 659.25, 523.25].forEach((f, i) => tone(f, t + i * 0.06, 0.18, { gain: 0.05 }));
      else if (kind === "section") {
        const f = PENTA[(((arg | 0) % 5) + 5) % 5] / 2;
        tone(f, t, 0.95, { gain: 0.048, attack: 0.06 });
        tone(f * 2, t, 0.6, { gain: 0.016, attack: 0.07 });
      }
    }
    return {
      ensure,
      context: () => build(),
      ready: () => !!ctx,
      input: () => { build(); return bus; },
      synthBus: () => { build(); return synthBus; },
      echoIn: () => { build(); return synthEcho; },
      enabled: () => enabled,
      setEnabled(v) { enabled = !!v; },
      setVolume(v) {
        volume = Math.max(0, Math.min(1, v));
        if (bus) bus.gain.setTargetAtTime(volume, ctx.currentTime, 0.04);
      },
      chime,
      // chime() llama a ensure(): el primer clic con Sound ON crea y reanuda el contexto.
      sfx(kind, arg) { if (enabled) chime(kind, arg); },
      level() {
        if (!analyser) return 0;
        analyser.getFloatTimeDomainData(waveBuf);
        let sum = 0;
        for (let i = 0; i < waveBuf.length; i += 4) sum += waveBuf[i] * waveBuf[i];
        return Math.min(1, Math.sqrt(sum / (waveBuf.length / 4)) * 3.4);
      },
    };
  })();
  window.NSAudio = NSAudio;

  // ================================================================ 2. Controles de sonido
  const soundBtn = $("#sound-toggle");
  const soundLabel = $("#sound-label");
  const volInput = $("#sound-volume");

  function syncSoundUI() {
    const on = NSAudio.enabled();
    if (soundBtn) soundBtn.setAttribute("aria-pressed", String(on));
    if (soundLabel) soundLabel.textContent = on ? "Sound ON" : "Sound OFF";
  }
  try { if (localStorage.getItem("ns-sound") === "on") NSAudio.setEnabled(true); } catch (e) { /* private mode */ }
  if (volInput) {
    NSAudio.setVolume(Number(volInput.value) / 100);
    volInput.addEventListener("input", () => NSAudio.setVolume(Number(volInput.value) / 100));
  }
  syncSoundUI();
  if (soundBtn) soundBtn.addEventListener("click", () => {
    NSAudio.ensure();
    const next = !NSAudio.enabled();
    NSAudio.setEnabled(next);
    try { localStorage.setItem("ns-sound", next ? "on" : "off"); } catch (e) { /* ignore */ }
    syncSoundUI();
    if (next) NSAudio.chime("compose");
  });

  // Interface ticks: only when Sound ON and the control has no sound of its own.
  document.addEventListener("click", (e) => {
    if (!NSAudio.enabled()) return;
    const el = e.target.closest("button, a, summary");
    if (!el || el.id === "sound-toggle") return;
    if (el.closest(".prompt-box, .hero-listen, #playground, #diferencia")) return;
    let kind = "tick";
    const href = el.getAttribute("href") || "";
    if (el.tagName === "A" && (href.indexOf("/entrar") !== -1 || href.indexOf("#precios") !== -1)) kind = "compose";
    else if (el.tagName === "SUMMARY") kind = "save";
    NSAudio.sfx(kind);
  }, true);

  if ("IntersectionObserver" in window) {
    const sections = $$("main > section[id]");
    const last = new WeakMap();
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const i = sections.indexOf(en.target);
        const now = performance.now();
        if (last.has(en.target) && now - last.get(en.target) < 1600) continue;
        last.set(en.target, now);
        NSAudio.sfx("section", i);
      }
    }, { threshold: 0.3 });
    sections.forEach((s) => io.observe(s));
  }

  // ================================================================ 3. Orbe WebGL del hero
  (function initOrb() {
    const canvas = $("#orb");
    const hero = canvas && canvas.closest(".hero");
    if (!canvas || !hero) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!gl) return;

    const VS = "attribute vec2 a; varying vec2 v; void main(){ v = a; gl_Position = vec4(a, 0.0, 1.0); }";
    const FS = [
      "precision highp float;",
      "uniform vec2 uRes; uniform float uTime; uniform float uLevel; uniform vec2 uPointer;",
      "varying vec2 v;",
      "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }",
      "void main(){",
      "  vec2 frag = (v * 0.5 + 0.5) * uRes;",
      "  vec2 uv = frag / uRes;",
      "  float aspect = uRes.x / max(uRes.y, 1.0);",
      "  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);",
      "  float wide = smoothstep(1.15, 1.55, aspect);",
      "  float t = uTime; float lvl = uLevel;",
      "  vec2 c = vec2(mix(0.115 * aspect, 0.205 * aspect, wide), mix(0.025, 0.045, wide));",
      "  c += uPointer * mix(0.012, 0.020, wide);",
      "  float R = mix(0.30, 0.265, wide);",
      "  vec3 col = mix(vec3(0.016, 0.016, 0.034), vec3(0.028, 0.020, 0.062), smoothstep(0.0, 1.0, uv.y));",
      "  col += vec3(0.30, 0.17, 0.80) * 0.20 * exp(-length((p - c) * vec2(0.72, 1.0)) * 2.3);",
      "  col += vec3(0.20, 0.45, 0.90) * 0.055 * exp(-length(p - vec2(-aspect * 0.32, 0.22)) * 2.1);",
      "  vec2 gp = floor(frag / 22.0);",
      "  float hs = hash(gp); vec2 pf = fract(frag / 22.0) - 0.5;",
      "  col += vec3(0.72, 0.68, 1.0) * step(0.977, hs) * smoothstep(0.42, 0.0, length(pf)) * (0.35 + 0.65 * hash(gp + floor(t * 0.4))) * 0.55;",
      "  float wy = c.y - R - 0.035;",
      "  if (p.y < wy) {",
      "    float dy = wy - p.y;",
      "    float dx = (p.x - c.x) / (R * 1.25);",
      "    float d = sqrt(dx * dx + dy * dy * 26.0);",
      "    float rip = sin(d * 26.0 - t * (1.8 + lvl * 2.0)) * exp(-d * 2.6) * exp(-dy * 5.5);",
      "    col += vec3(0.45, 0.30, 1.0) * rip * 0.24 * (0.6 + 0.6 * lvl);",
      "    col += vec3(0.72, 0.46, 1.0) * exp(-abs(dx) * 9.0) * exp(-dy * 5.2) * 0.42;",
      "    col += vec3(0.30, 0.55, 1.0) * exp(-abs(dx) * 22.0) * exp(-dy * 9.0) * 0.30;",
      "    col *= mix(0.55, 1.0, smoothstep(0.55, 0.0, dy));",
      "  }",
      "  vec2 q = p - c; float r = length(q);",
      "  if (r < R + 0.02) {",
      "    float rr = min(r / R, 1.0);",
      "    float z = sqrt(max(1.0 - rr * rr, 0.0));",
      "    vec3 n = normalize(vec3(q / R, z + 0.0001));",
      "    float ex = n.x; float ey = n.y;",
      "    float env = ey * 2.3 + 0.42 * sin(ex * 3.2 + t * 0.32) + 0.24 * sin(ex * 6.4 - ey * 5.1 + t * 0.21);",
      "    vec3 chrome = mix(vec3(0.015, 0.015, 0.045), vec3(0.50, 0.54, 0.70), smoothstep(-0.85, 0.15, env));",
      "    chrome = mix(chrome, vec3(0.48, 0.25, 1.0), smoothstep(-0.05, 0.85, env) * 0.72);",
      "    chrome += vec3(0.36, 0.75, 1.0) * smoothstep(0.45, 1.0, 0.5 + 0.5 * sin(ex * 4.2 + ey * 3.4 + t * 0.55)) * 0.30;",
      "    vec3 L = normalize(vec3(-0.45, 0.62, 0.65));",
      "    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));",
      "    chrome += vec3(1.0) * pow(max(dot(n, H), 0.0), 46.0) * 1.25;",
      "    chrome += vec3(0.42, 0.60, 1.0) * pow(1.0 - z, 2.3) * 0.50;",
      "    float th = atan(q.y, q.x);",
      "    float rib = smoothstep(0.03, 0.0, abs(sin(th * 3.0 + rr * 15.0 - t * 0.45 + sin(th * 2.0 + t * 0.2) * 1.4)));",
      "    chrome = mix(chrome, vec3(0.78, 0.82, 0.95) * (0.5 + 0.5 * z), rib * 0.35 * smoothstep(0.30, 0.48, rr));",
      "    float rc = r / (R * 0.62);",
      "    if (rc < 1.02) {",
      "      float b1 = sin(th * 6.0 + t * 0.5) * sin(rc * 15.0 - t * (1.1 + lvl * 2.6));",
      "      float b2 = sin(th * 10.0 - t * 0.35 + 1.3) * sin(rc * 23.0 + t * 0.8);",
      "      float pat = smoothstep(0.18, 0.95, abs(b1)) * 0.62 + smoothstep(0.32, 0.95, abs(b2)) * 0.38;",
      "      float mask = 1.0 - smoothstep(0.88, 1.0, rc);",
      "      float glow = exp(-rc * 2.1) * (0.85 + 0.55 * lvl + 0.12 * sin(t * 2.0));",
      "      vec3 core = vec3(0.06, 0.03, 0.14);",
      "      core += vec3(0.48, 0.25, 1.0) * (0.22 + pat * (1.0 + 0.9 * lvl));",
      "      core += vec3(0.82, 0.66, 1.0) * glow * 0.62;",
      "      chrome = mix(chrome * 0.30, core, mask * 0.94);",
      "      float e = (rc - 1.0) / 0.05;",
      "      chrome += vec3(0.68, 0.52, 1.0) * exp(-e * e) * (0.55 + 0.45 * lvl);",
      "    }",
      "    float edge = smoothstep(R + 0.02, R - 0.012, r);",
      "    col = mix(col, chrome, edge);",
      "  }",
      "  vec2 o = p - c; float ca = cos(-0.42); float sa = sin(-0.42);",
      "  vec2 ro = vec2(o.x * ca - o.y * sa, (o.x * sa + o.y * ca) / 0.30);",
      "  float rd = abs(length(ro) - R * 1.45);",
      "  float ring = smoothstep(0.011, 0.0, rd);",
      "  float front = smoothstep(-0.02, 0.10, o.y * 0.9 + o.x * 0.35);",
      "  col += vec3(0.72, 0.64, 1.0) * ring * (0.45 + 0.55 * front) * (0.6 + 0.5 * lvl);",
      "  float vig = smoothstep(1.35, 0.35, length((uv - 0.5) * vec2(1.05, 1.15)));",
      "  col *= mix(0.62, 1.0, vig);",
      "  col += (hash(frag + fract(t) * 13.0) - 0.5) * 0.018;",
      "  gl_FragColor = vec4(max(col, 0.0), 1.0);",
      "}"
    ].join("\n");

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        if (window.console) console.warn("NS orb shader:", gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    }
    const vs = compile(gl.VERTEX_SHADER, VS);
    const fs = compile(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      if (window.console) console.warn("NS orb link:", gl.getProgramInfoLog(prog));
      return;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTime = gl.getUniformLocation(prog, "uTime");
    const uLevel = gl.getUniformLocation(prog, "uLevel");
    const uPointer = gl.getUniformLocation(prog, "uPointer");

    let w = 0, h = 0, visible = true, raf = 0, start = performance.now();
    let ptrX = 0, ptrY = 0, smX = 0, smY = 0, smLevel = 0;
    const dprCap = window.innerWidth < 720 ? 1 : 1.5;
    const STILL_T = 1.8; // instante fijo del orbe cuando hay movimiento reducido

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      const nw = Math.max(2, Math.round(rect.width * dpr));
      const nh = Math.max(2, Math.round(rect.height * dpr));
      if (nw !== w || nh !== h) {
        w = nw; h = nh;
        canvas.width = w; canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    }
    function paint(t, lvl, px, py) {
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uLevel, lvl);
      gl.uniform2f(uPointer, px, py);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function draw(now) {
      raf = 0;
      if (!visible || reducedMQ.matches || document.hidden) return;
      resize();
      const t = (now - start) / 1000;
      smX += (ptrX - smX) * 0.06; smY += (ptrY - smY) * 0.06;
      const target = NSAudio.level();
      smLevel += (target - smLevel) * 0.12;
      paint(t, smLevel, smX, smY);
      raf = requestAnimationFrame(draw);
    }
    function still() {
      // Movimiento reducido: un solo fotograma fijo del orbe, sin bucle de animación.
      cancelAnimationFrame(raf); raf = 0;
      resize();
      paint(STILL_T, 0, 0, 0);
    }
    function kick() { if (!raf && visible && !reducedMQ.matches && !document.hidden) raf = requestAnimationFrame(draw); }

    hero.classList.add("has-webgl");
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      ptrX = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
      ptrY = -((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
    }, { passive: true });
    hero.addEventListener("pointerleave", () => { ptrX = 0; ptrY = 0; }, { passive: true });
    window.addEventListener("resize", () => { resize(); if (reducedMQ.matches) still(); else draw(performance.now()); }, { passive: true });
    document.addEventListener("visibilitychange", kick);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) kick();
      }, { threshold: 0.02 }).observe(hero);
    }
    if (reducedMQ.addEventListener) {
      reducedMQ.addEventListener("change", () => {
        // Con movimiento reducido queda un fotograma fijo; al quitarlo, vuelve la animación.
        if (reducedMQ.matches) still();
        else kick();
      });
    }
    // Paint the first frame immediately (static frame when motion is reduced).
    resize();
    if (reducedMQ.matches) still(); else draw(performance.now());
  })();

  // ================================================================ 3b. Sakura de código en el header
  (function initSakura() {
    const canvas = $("#sakura-code");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = 380, H = 240, TAU = Math.PI * 2;
    const FONT = 'ui-monospace, "Cascadia Mono", "SFMono-Regular", Menlo, Consolas, monospace';
    const DIGITS = "0101010101010137";

    function rng(seed) {
      let a = seed >>> 0;
      return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function petalPath(c, R) {
      c.beginPath();
      c.moveTo(0, -R * 0.27);
      c.bezierCurveTo(-R * 0.22, -R * 0.36, -R * 0.33, -R * 0.6, -R * 0.29, -R * 0.75);
      c.quadraticCurveTo(-R * 0.18, -R * 0.9, -R * 0.055, -R * 0.88);
      c.quadraticCurveTo(-R * 0.015, -R * 0.82, 0, -R * 0.7);
      c.quadraticCurveTo(R * 0.015, -R * 0.82, R * 0.055, -R * 0.88);
      c.quadraticCurveTo(R * 0.18, -R * 0.9, R * 0.29, -R * 0.75);
      c.bezierCurveTo(R * 0.33, -R * 0.6, R * 0.22, -R * 0.36, 0, -R * 0.27);
      c.closePath();
    }

    // Cada flor: 5 pétalos en forma de corazón con muesca, rellenos de dígitos.
    function makeFlower(x, y, R, seed, rot, perPetal) {
      const rand = rng(seed);
      const petals = [];
      for (let p = 0; p < 5; p++) {
        const list = [];
        let guard = 0;
        while (list.length < perPetal && guard++ < 6000) {
          const rr = Math.sqrt(rand()), aa = rand() * TAU;
          const e = rr * Math.cos(aa), side = rr * Math.sin(aa);
          const d = R * (0.62 + 0.36 * e);
          const v = R * 0.31 * side;
          if (d < 0.3 * R) continue;
          if (d > 0.7 * R && Math.abs(v) < (d - 0.7 * R) * 1.05) continue;
          list.push({
            d, v,
            ch: DIGITS[(rand() * DIGITS.length) | 0],
            phase: rand() * TAU,
            speed: 1.5 + rand() * 2.2
          });
        }
        petals.push(list);
      }
      const centre = [];
      for (let i = 0; i < 6; i++) {
        centre.push({
          ang: (i / 6) * TAU + rand() * 0.35,
          r: R * (0.1 + rand() * 0.06),
          ch: rand() < 0.7 ? "0" : "1",
          phase: rand() * TAU,
          speed: 2 + rand() * 2
        });
      }
      return {
        x, y, R, rot, petals, centre,
        phase: rand() * TAU,
        fx: 1.6 + rand() * 2.2,
        fy: 1.2 + rand() * 1.8
      };
    }

    const flowers = [
      makeFlower(322, 60, 54, 7, 0.25, 24),
      makeFlower(246, 146, 44, 19, -0.4, 20),
      makeFlower(184, 82, 33, 31, 0.6, 16),
      makeFlower(304, 182, 27, 43, 1.0, 12),
      makeFlower(120, 154, 21, 57, 0.1, 10)
    ];
    const floaters = [];
    {
      const rand = rng(91);
      for (let i = 0; i < 8; i++) {
        floaters.push({
          x: 70 + rand() * 300, y: 24 + rand() * 198,
          ch: rand() < 0.78 ? "0" : "1",
          phase: rand() * TAU, speed: 0.9 + rand() * 1.6,
          dx: 4 + rand() * 8, dy: 3 + rand() * 8,
          size: 7 + rand() * 3.5
        });
      }
    }

    let scalePx = 1, raf = 0, scrolled = false;
    const start = performance.now();

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const cw = Math.max(2, rect.width), ch = Math.max(2, rect.height || cw * H / W);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const nw = Math.max(2, Math.round(cw * dpr)), nh = Math.max(2, Math.round(ch * dpr));
      if (nw !== canvas.width || nh !== canvas.height) { canvas.width = nw; canvas.height = nh; }
      scalePx = nw / W;
    }

    function paint(t) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scalePx, 0, 0, scalePx, 0, 0);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Dígitos sueltos que flotan como pétalos.
      for (const d of floaters) {
        const x = d.x + Math.sin(t * 0.21 + d.phase) * d.dx;
        const y = d.y + Math.cos(t * 0.17 + d.phase * 1.4) * d.dy;
        const wave = 0.5 + 0.5 * Math.sin(t * d.speed + d.phase);
        const lit = Math.pow(wave, 3);
        ctx.font = "600 " + d.size.toFixed(2) + "px " + FONT;
        ctx.shadowColor = "rgba(255, 80, 155, " + (0.75 * lit).toFixed(3) + ")";
        ctx.shadowBlur = (2 + 6 * lit) * scalePx;
        ctx.fillStyle = "rgba(255, " + Math.round(110 + 80 * lit) + ", " + Math.round(165 + 50 * lit) + ", " + (0.12 + 0.7 * lit).toFixed(3) + ")";
        ctx.fillText(d.ch, x, y);
      }

      for (const f of flowers) {
        const fx = f.x + Math.sin(t * 0.42 + f.phase) * f.fx;
        const fy = f.y + Math.cos(t * 0.36 + f.phase * 1.3) * f.fy;
        const sway = Math.sin(t * 0.5 + f.phase) * 0.055;
        const beat = 0.5 + 0.5 * Math.sin(t * 0.8 + f.phase);
        ctx.save();
        ctx.translate(fx, fy);

        const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, f.R * 1.25);
        halo.addColorStop(0, "rgba(255, 86, 156, " + (0.16 + 0.08 * beat).toFixed(3) + ")");
        halo.addColorStop(0.55, "rgba(255, 69, 145, " + (0.06 + 0.03 * beat).toFixed(3) + ")");
        halo.addColorStop(1, "rgba(255, 69, 145, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath(); ctx.arc(0, 0, f.R * 1.25, 0, TAU); ctx.fill();

        // Contorno muy tenue del pétalo para que se lea la flor de sakura.
        ctx.lineJoin = "round";
        for (let p = 0; p < 5; p++) {
          ctx.save();
          ctx.rotate(f.rot + sway + p * TAU / 5);
          petalPath(ctx, f.R);
          ctx.fillStyle = "rgba(255, 96, 164, " + (0.03 + 0.025 * beat).toFixed(3) + ")";
          ctx.fill();
          ctx.shadowColor = "rgba(255, 72, 150, " + (0.3 + 0.2 * beat).toFixed(3) + ")";
          ctx.shadowBlur = (2 + 3 * beat) * scalePx;
          ctx.lineWidth = Math.max(0.7, f.R * 0.018);
          ctx.strokeStyle = "rgba(255, 136, 188, " + (0.19 + 0.09 * beat).toFixed(3) + ")";
          ctx.stroke();
          ctx.restore();
        }

        ctx.font = "600 " + Math.max(6.3, f.R * 0.19).toFixed(2) + "px " + FONT;
        for (let p = 0; p < 5; p++) {
          const base = f.rot + sway + p * TAU / 5;
          const c = Math.cos(base), s = Math.sin(base);
          const list = f.petals[p];
          for (let i = 0; i < list.length; i++) {
            const g = list[i];
            const px = g.v * c + g.d * s;
            const py = g.v * s - g.d * c;
            const pulse = 0.5 + 0.5 * Math.sin(t * g.speed + g.phase + p * 0.6 + Math.sin(t * 0.3 + f.phase) * 0.9);
            const lit = Math.pow(pulse, 2.1);
            const alpha = 0.16 + 0.84 * lit;
            const tip = g.d / f.R;
            ctx.shadowColor = lit > 0.2 ? "rgba(255, 62, 142, " + (0.06 + 0.62 * lit).toFixed(3) + ")" : "transparent";
            ctx.shadowBlur = lit > 0.2 ? (1.5 + 6 * lit) * scalePx : 0;
            ctx.fillStyle = "rgba(255, " + Math.round(55 + 80 * lit + 18 * tip) + ", " + Math.round(128 + 76 * lit + 12 * tip) + ", " + alpha.toFixed(3) + ")";
            ctx.fillText(g.ch, px, py);
          }
        }

        // Estambres: dígitos pequeños que giran y parpadean en el centro.
        ctx.font = "700 " + Math.max(5.5, f.R * 0.155).toFixed(2) + "px " + FONT;
        for (const st of f.centre) {
          const a = st.ang + t * 0.22;
          const x = Math.cos(a) * st.r, y = Math.sin(a) * st.r;
          const wave = 0.5 + 0.5 * Math.sin(t * st.speed + st.phase + f.phase);
          const lit = Math.pow(wave, 1.8);
          ctx.shadowColor = "rgba(255, 90, 160, " + (0.9 * lit).toFixed(3) + ")";
          ctx.shadowBlur = (2 + 7 * lit) * scalePx;
          ctx.fillStyle = "rgba(255, " + Math.round(150 + 80 * lit) + ", " + Math.round(205 + 35 * lit) + ", " + (0.22 + 0.78 * lit).toFixed(3) + ")";
          ctx.fillText(st.ch, x, y);
        }
        ctx.shadowColor = "rgba(255, 190, 225, " + (0.65 + 0.3 * beat).toFixed(3) + ")";
        ctx.shadowBlur = (4 + 5 * beat) * scalePx;
        ctx.fillStyle = "rgba(255, 228, 242, " + (0.7 + 0.25 * beat).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(0, 0, Math.max(1.1, f.R * 0.036), 0, TAU); ctx.fill();
        ctx.restore();
      }
    }

    function draw(now) {
      raf = 0;
      if (reducedMQ.matches || document.hidden || scrolled) return;
      paint((now - start) / 1000);
      raf = requestAnimationFrame(draw);
    }
    function kick() {
      if (raf || reducedMQ.matches || document.hidden || scrolled) return;
      resize();
      raf = requestAnimationFrame(draw);
    }
    function still() {
      cancelAnimationFrame(raf); raf = 0;
      resize();
      paint(1.35);
    }
    function syncScroll() {
      const next = window.scrollY > 120;
      if (next === scrolled) return;
      scrolled = next;
      canvas.classList.toggle("is-hidden", scrolled);
      if (scrolled) { cancelAnimationFrame(raf); raf = 0; }
      else kick();
    }

    window.addEventListener("resize", () => { if (reducedMQ.matches || scrolled) still(); else { resize(); kick(); } }, { passive: true });
    window.addEventListener("scroll", syncScroll, { passive: true });
    document.addEventListener("visibilitychange", kick);
    if (reducedMQ.addEventListener) reducedMQ.addEventListener("change", () => { if (reducedMQ.matches) still(); else kick(); });

    syncScroll();
    resize();
    if (reducedMQ.matches) still(); else { paint(0.6); kick(); }
  })();

  // ================================================================ 4. La idea → La canción
  // Usa los másters de audio real (config.js → NEURSLSOUND_DEMOS) cuando existen y cargan.
  // Si faltan o fallan, sintetiza en directo con Web Audio como respaldo.
  const Demo = (() => {
    const BEAT = 60 / 112;
    const MEL = [64, 67, 69, 67, 64, 62, 60, 64, 69, 67, 64, 62, 60, 62, 64, 67];
    const CHORDS = [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]];
    const ROOTS = [36, 33, 41, 43];
    const listeners = new Set();
    const masterListeners = new Set();
    let state = null, stopFn = null, timer = 0, noiseBuf = null;

    const DEMO_URLS = (() => {
      const cfg = window.NEURSLSOUND_DEMOS || {};
      const pick = (key, def) => (key in cfg ? (typeof cfg[key] === "string" ? cfg[key].trim() : "") : def);
      return { idea: pick("idea", "/media/demos/idea.mp3"), song: pick("song", "/media/demos/song.mp3") };
    })();
    // state: "checking" (comprobando) · "ready" (audio real) · "off" (usar síntesis)
    const slots = {
      idea: { url: DEMO_URLS.idea, state: "checking", el: null, duration: 0, absUrl: "" },
      song: { url: DEMO_URLS.song, state: "checking", el: null, duration: 0, absUrl: "" },
    };

    function notify() { listeners.forEach((fn) => { try { fn(state); } catch (e) { /* ignore */ } }); }
    function snapshot() {
      const one = (k) => ({ available: slots[k].state === "ready", checked: slots[k].state !== "checking", duration: slots[k].duration });
      return { idea: one("idea"), song: one("song") };
    }
    function bump() { const snap = snapshot(); masterListeners.forEach((fn) => { try { fn(snap); } catch (e) { /* ignore */ } }); }

    function probe(key) {
      const slot = slots[key];
      const off = () => { if (slot.state !== "ready") { slot.state = "off"; bump(); } };
      if (!slot.url) { slot.state = "off"; return; }
      let abs;
      try { abs = new URL(slot.url, location.href); } catch (e) { slot.state = "off"; return; }
      if (!/^https?:$/.test(abs.protocol) || typeof fetch !== "function") { slot.state = "off"; return; }
      slot.absUrl = abs.href;
      // HEAD discreto: si el archivo no está, no pasa nada y no hay petición de audio completa.
      fetch(abs.href, { method: "HEAD", cache: "no-store" })
        .then((res) => {
          const ct = (res.headers.get("content-type") || "").toLowerCase();
          const audioType = !ct || ct.indexOf("audio/") === 0 || ct.indexOf("application/octet-stream") === 0;
          if (!res.ok || !audioType) { slot.state = "off"; bump(); return; }
          const meta = new Audio();
          let settled = false;
          const finish = (ok) => {
            if (settled) return;
            settled = true;
            slot.state = ok ? "ready" : "off";
            slot.duration = ok && isFinite(meta.duration) ? meta.duration : 0;
            meta.removeAttribute("src");
            bump();
          };
          meta.preload = "metadata";
          meta.addEventListener("loadedmetadata", () => finish(true), { once: true });
          meta.addEventListener("error", () => finish(false), { once: true });
          setTimeout(() => finish(false), 5000);
          meta.src = abs.href;
        })
        .catch(off);
    }

    function ensureEl(key) {
      const slot = slots[key];
      if (slot.el) return slot.el;
      const c = NSAudio.ensure();
      if (!c || !slot.absUrl) return null;
      const a = new Audio();
      a.preload = "auto";
      a.src = slot.absUrl;
      try {
        c.createMediaElementSource(a).connect(NSAudio.input());
      } catch (e) { return null; }
      a.addEventListener("ended", () => {
        if (state && state.which === key && state.source === "real") { state = null; notify(); }
      });
      a.addEventListener("error", () => {
        slot.state = "off";
        bump();
        if (state && state.which === key && state.source === "real") { state = null; notify(); playSynth(key); }
      });
      slot.el = a;
      return a;
    }

    function scheduleHum(c, t0, dest) {
      const stops = [];
      for (let i = 0; i < 16; i++) {
        const t = t0 + i * BEAT;
        const f = midiHz(MEL[i]);
        const o = c.createOscillator(), g = c.createGain();
        const o2 = c.createOscillator(), g2 = c.createGain();
        const lfo = c.createOscillator(), lg = c.createGain();
        o.type = "sine"; o.frequency.value = f;
        lfo.frequency.value = 5.3; lg.gain.value = f * 0.009;
        lfo.connect(lg); lg.connect(o.frequency);
        o2.type = "triangle"; o2.frequency.value = f * 2.002; g2.gain.value = 0.16;
        const end = t + BEAT * 1.02;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.24, t + 0.07);
        g.gain.setValueAtTime(0.24, Math.max(t + 0.07, end - 0.09));
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        o.connect(g); g.connect(dest);
        o2.connect(g2); g2.connect(g); 
        o.start(t); o.stop(end + 0.05);
        o2.start(t); o2.stop(end + 0.05);
        lfo.start(t); lfo.stop(end + 0.05);
        stops.push(o, o2, lfo);
      }
      return stops;
    }

    function scheduleSong(c, t0, dest, echo) {
      const stops = [];
      if (!noiseBuf) {
        noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.4), c.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const noiseHit = (t, dur, type, freq, q, gain) => {
        const s = c.createBufferSource(); s.buffer = noiseBuf;
        const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
        const g = c.createGain();
        g.gain.setValueAtTime(gain, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f); f.connect(g); g.connect(dest);
        s.start(t); s.stop(t + dur + 0.02);
        stops.push(s);
      };
      for (let i = 0; i < 16; i++) {
        const t = t0 + i * BEAT;
        const bar = Math.floor(i / 4);
        // bombo
        const k = c.createOscillator(), kg = c.createGain();
        k.type = "sine";
        k.frequency.setValueAtTime(150, t);
        k.frequency.exponentialRampToValueAtTime(46, t + 0.12);
        kg.gain.setValueAtTime(0.85, t);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        k.connect(kg); kg.connect(dest);
        k.start(t); k.stop(t + 0.38); stops.push(k);
        // hats a contratiempo
        noiseHit(t + BEAT * 0.5, 0.045, "highpass", 7600, 0.7, 0.085);
        if (i % 4 === 1 || i % 4 === 3) noiseHit(t, 0.14, "bandpass", 1600, 0.9, 0.14); // palmas
        // bajo (corcheas)
        const rf = midiHz(ROOTS[bar]);
        for (let e = 0; e < 2; e++) {
          const bt = t + e * BEAT * 0.5;
          const b = c.createOscillator(), bg = c.createGain(), bf = c.createBiquadFilter();
          b.type = "sawtooth"; b.frequency.value = rf;
          bf.type = "lowpass"; bf.frequency.value = 360; bf.Q.value = 2;
          const vel = e === 0 ? 0.30 : 0.18;
          bg.gain.setValueAtTime(0.0001, bt);
          bg.gain.exponentialRampToValueAtTime(vel, bt + 0.012);
          bg.gain.exponentialRampToValueAtTime(0.0001, bt + BEAT * 0.46);
          b.connect(bf); bf.connect(bg); bg.connect(dest);
          b.start(bt); b.stop(bt + BEAT * 0.5); stops.push(b);
        }
        // acorde al inicio de cada compás
        if (i % 4 === 0) {
          const chord = CHORDS[bar];
          chord.forEach((m) => {
            const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
            o.type = "sawtooth"; o.frequency.value = midiHz(m); o.detune.value = (Math.random() - 0.5) * 14;
            f.type = "lowpass"; f.frequency.value = 1100; f.Q.value = 1;
            const ct = t, len = BEAT * 4;
            g.gain.setValueAtTime(0.0001, ct);
            g.gain.linearRampToValueAtTime(0.085, ct + 0.12);
            g.gain.setValueAtTime(0.085, ct + len - 0.15);
            g.gain.linearRampToValueAtTime(0.0001, ct + len);
            o.connect(f); f.connect(g); g.connect(dest);
            o.start(ct); o.stop(ct + len + 0.03); stops.push(o);
          });
        }
        // melodía (pluck)
        const mf = midiHz(MEL[i]);
        const p = c.createOscillator(), p2 = c.createOscillator(), pg = c.createGain();
        p.type = "triangle"; p.frequency.value = mf;
        p2.type = "sine"; p2.frequency.value = mf * 2; 
        const pg2 = c.createGain(); pg2.gain.value = 0.25;
        pg.gain.setValueAtTime(0.0001, t);
        pg.gain.exponentialRampToValueAtTime(0.24, t + 0.012);
        pg.gain.exponentialRampToValueAtTime(0.0001, t + BEAT * 0.92);
        p.connect(pg); p2.connect(pg2); pg2.connect(pg); pg.connect(dest);
        const send = c.createGain(); send.gain.value = 0.35; pg.connect(send); send.connect(echo);
        p.start(t); p2.start(t); p.stop(t + BEAT); p2.stop(t + BEAT); stops.push(p, p2);
      }
      return stops;
    }

    function silenceReal() {
      Object.keys(slots).forEach((k) => {
        const a = slots[k].el;
        if (a && !a.paused) { try { a.pause(); } catch (e) { /* ignore */ } }
      });
    }
    function stop() {
      clearTimeout(timer); timer = 0;
      if (stopFn) { try { stopFn(); } catch (e) { /* ignore */ } stopFn = null; }
      silenceReal();
      if (state) { state = null; notify(); }
    }
    function playSynth(which) {
      const c = NSAudio.ensure(); if (!c) return;
      stop();
      const t0 = c.currentTime + 0.08;
      const dest = NSAudio.synthBus();
      const stops = which === "idea" ? scheduleHum(c, t0, dest) : scheduleSong(c, t0, dest, NSAudio.echoIn());
      stopFn = () => { stops.forEach((n) => { try { n.stop(); } catch (e) { /* already stopped */ } }); };
      const dur = (16 * BEAT + (which === "song" ? 0.9 : 0.25)) * 1000;
      state = { which, source: "synth" };
      notify();
      timer = setTimeout(() => { stopFn = null; state = null; notify(); }, dur);
      NSAudio.sfx("play");
    }
    function playReal(which) {
      const slot = slots[which];
      const a = ensureEl(which);
      if (!a) { slot.state = "off"; bump(); playSynth(which); return; }
      if (!NSAudio.ensure()) { playSynth(which); return; }
      stop();
      try { a.currentTime = 0; } catch (e) { /* ignore */ }
      state = { which, source: "real" };
      notify();
      const started = a.play();
      if (started && started.catch) started.catch((err) => {
        if (!(state && state.which === which && state.source === "real")) return;
        // Sin gesto del usuario el navegador bloquea la reproducción: no es un fallo del máster.
        if (err && err.name === "NotAllowedError") { state = null; notify(); return; }
        // Si el audio real no se puede reproducir, entra la síntesis como respaldo.
        slot.state = "off"; bump(); playSynth(which);
      });
    }
    function play(which) {
      if (slots[which] && slots[which].state === "ready") playReal(which);
      else playSynth(which);
    }
    function toggle(which) {
      if (state && state.which === which) stop(); else play(which);
    }
    probe("idea"); probe("song");
    return {
      play, stop, toggle,
      onState(fn) { listeners.add(fn); fn(state); },
      state: () => state,
      masters: snapshot,
      onMasters(fn) { masterListeners.add(fn); fn(snapshot()); },
    };
  })();
  window.NSDemo = Demo;

  const listenBtn = $("#hero-listen");
  // Reproductor del hero: canciones reales del estudio (config.js → NEURSLSOUND_TRACKS).
  // Botón «Escucha NeuralSound», play/pausa, anterior, siguiente y lista de canciones.
  // Si no hay lista, el botón vuelve a la demo corta (Demo.toggle("song")).
  const trackList = (() => {
    const raw = Array.isArray(window.NEURSLSOUND_TRACKS) ? window.NEURSLSOUND_TRACKS : [];
    return raw
      .filter((t) => t && typeof t.src === "string" && t.src.trim())
      .map((t) => ({
        title: String(t.title || "Sin título"),
        tag: String(t.tag || ""),
        lang: String(t.lang || "").toUpperCase(),
        src: t.src.trim(),
        cover: typeof t.cover === "string" ? t.cover.trim() : "",
      }));
  })();
  const Player = (() => {
    const root = $("#listen-player");
    const btn = $("#hero-listen");
    const playBtn = $("#track-toggle");
    const prevBtn = $("#track-prev");
    const nextBtn = $("#track-next");
    const wrap = root ? root.closest(".hero-listen") : null;
    const elTitle = $("#track-title"), elSub = $("#track-sub"), elArt = $("#track-art");
    const bar = $("#track-bar-fill"), timeEl = $("#track-time"), listEl = $("#track-list");
    const note = $("#hero-listen-note"), progress = $("#track-progress");
    if (!root || !btn || !trackList.length) return null;
    let idx = 0, audio = null, playing = false, armTimer = 0;
    const pills = [];

    function fmt(sec) {
      sec = Math.max(0, Math.round(sec || 0));
      return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
    }
    function idleNote() { return trackList.length + " canciones reales · 30 s"; }
    function setPlaying(on) {
      playing = !!on;
      btn.setAttribute("aria-pressed", String(playing));
      const glyph = $(".listen-play", btn);
      if (glyph) glyph.textContent = playing ? "❚❚" : "▶";
      if (playBtn) {
        playBtn.setAttribute("aria-pressed", String(playing));
        playBtn.setAttribute("aria-label", playing ? "Pausar" : "Reproducir");
        playBtn.title = playing ? "Pausar" : "Reproducir";
      }
      if (wrap) wrap.classList.toggle("is-playing", playing);
      if (note) note.textContent = playing ? "sonando · pulsa para pausar" : idleNote();
    }
    function paintProgress() {
      if (!audio) return;
      const d = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 30;
      const p = Math.min(1, Math.max(0, (audio.currentTime || 0) / d));
      if (bar) bar.style.width = (p * 100).toFixed(2) + "%";
      if (timeEl) timeEl.textContent = fmt(audio.currentTime) + " / " + fmt(d);
    }
    function audioEl() {
      if (audio) return audio;
      const c = NSAudio.ensure();
      audio = new Audio();
      audio.preload = "none";
      // El icono se deriva del estado real del elemento (!paused && !ended) en
      // cada evento, no de un booleano que pueda quedar desfasado.
      audio.addEventListener("play", syncPlaying);
      audio.addEventListener("playing", syncPlaying);
      audio.addEventListener("pause", syncPlaying);
      audio.addEventListener("ended", syncPlaying);
      audio.addEventListener("emptied", syncPlaying);
      audio.addEventListener("abort", syncPlaying);
      audio.addEventListener("error", syncPlaying);
      audio.addEventListener("seeking", syncPlaying);
      audio.addEventListener("seeked", syncPlaying);
      audio.addEventListener("waiting", syncPlaying);
      audio.addEventListener("stalled", syncPlaying);
      audio.addEventListener("canplay", syncPlaying);
      // timeupdate (≈4 veces por segundo) es la red de seguridad: si el icono
      // quedara desfasado por cualquier motivo, vuelve al estado real del audio.
      audio.addEventListener("timeupdate", () => { paintProgress(); syncPlaying(); });
      audio.addEventListener("loadedmetadata", paintProgress);
      audio.addEventListener("ended", () => {
        if (trackList.length > 1) select(idx + 1, true);
        else setPlaying(false);
      });
      audio.addEventListener("error", () => {
        setPlaying(false);
        if (note) note.textContent = "no se pudo cargar · prueba otra canción";
      });
      try {
        if (c) c.createMediaElementSource(audio).connect(NSAudio.input());
      } catch (e) { /* sin bus: reproduce en directo */ }
      return audio;
    }
    function paintTrack() {
      const t = trackList[idx];
      if (elTitle) elTitle.textContent = t.title;
      if (elSub) {
        elSub.textContent = "";
        if (t.lang) { const l = document.createElement("span"); l.className = "track-lang"; l.textContent = t.lang; elSub.append(l); }
        if (t.tag) { const g = document.createElement("span"); g.textContent = t.tag; elSub.append(g); }
        const c = document.createElement("span"); c.className = "track-count"; c.textContent = (elSub.childNodes.length ? "· " : "") + (idx + 1) + "/" + trackList.length; elSub.append(c);
      }
      if (elArt) {
        if (t.cover) { elArt.src = t.cover; elArt.alt = ""; elArt.hidden = false; }
        else { elArt.hidden = true; elArt.removeAttribute("src"); }
      }
      pills.forEach((p, i) => p.setAttribute("aria-pressed", String(i === idx)));
      if (bar) bar.style.width = "0%";
      if (timeEl) timeEl.textContent = "0:00 / 0:30";
    }
    // Estado real del audio. La UI y los botones se pintan desde el elemento
    // (!paused && !ended) en cada evento y en cada vuelta de la vigilancia.
    function isOn() { return !!(audio && !audio.paused && !audio.ended); }
    function syncPlaying() {
      const on = isOn();
      // También se repinta si el DOM no coincide (p. ej. cambio externo del botón).
      if (on !== playing || btn.getAttribute("aria-pressed") !== String(on)) setPlaying(on);
    }
    // Vigilancia corta tras cada intento de reproducción: durante ~1,5 s se
    // relee el estado real del elemento hasta que el navegador lo confirma.
    function armSync() {
      clearInterval(armTimer);
      let left = 12;
      armTimer = setInterval(() => {
        syncPlaying();
        if (--left <= 0) { clearInterval(armTimer); armTimer = 0; }
      }, 120);
    }
    function start() {
      const a = audioEl();
      NSAudio.ensure();
      if (!a.getAttribute("src")) a.src = new URL(trackList[idx].src, location.href).href;
      try { Demo.stop(); } catch (e) { /* ignore */ }
      let p = null;
      try { p = a.play(); } catch (e) { /* sin reproducción */ }
      syncPlaying();
      armSync();
      if (p && p.then) p.then(syncPlaying, (err) => {
        // Si el rechazo no impide que suene (p. ej. AbortError por otra llamada),
        // el icono sigue el estado real; solo vuelve a ▶ si de verdad está en pausa.
        syncPlaying();
        if (a.paused || a.ended) {
          const aborted = err && err.name === "AbortError";
          if (note && !aborted) note.textContent = (err && err.name === "NotAllowedError") ? idleNote() : "no se pudo reproducir · prueba otra canción";
        }
      });
    }
    function pause() {
      if (audio && !audio.paused) { try { audio.pause(); } catch (e) { /* ignore */ } }
      syncPlaying();
    }
    function toggle() { if (isOn()) pause(); else start(); }
    function select(i, autoplay) {
      idx = ((i % trackList.length) + trackList.length) % trackList.length;
      const a = audioEl();
      const t = trackList[idx];
      try { a.pause(); } catch (e) { /* ignore */ }
      a.src = new URL(t.src, location.href).href;
      paintTrack();
      if (autoplay) start(); else syncPlaying();
    }
    btn.addEventListener("click", toggle);
    if (playBtn) playBtn.addEventListener("click", toggle);
    if (prevBtn) prevBtn.addEventListener("click", () => select(idx - 1, isOn()));
    if (nextBtn) nextBtn.addEventListener("click", () => select(idx + 1, isOn()));
    // Si el navegador pausa o reanuda el audio por su cuenta (pestaña en segundo
    // plano, caché de ida y vuelta, otra salida de audio), el icono se resincroniza.
    document.addEventListener("visibilitychange", syncPlaying);
    window.addEventListener("pageshow", syncPlaying);
    window.addEventListener("focus", syncPlaying);
    if (progress) progress.hidden = false;
    if (listEl) {
      listEl.textContent = "";
      trackList.forEach((t, i) => {
        const p = document.createElement("button");
        p.type = "button"; p.className = "track-pill"; p.setAttribute("aria-pressed", String(i === 0));
        const num = document.createElement("span"); num.className = "tp-num"; num.textContent = String(i + 1);
        const title = document.createElement("span"); title.className = "tp-title"; title.textContent = t.title;
        p.append(num, title);
        if (t.lang) { const lang = document.createElement("span"); lang.className = "tp-lang"; lang.textContent = t.lang; p.append(lang); }
        p.title = t.title + (t.tag ? " · " + t.tag : "");
        p.addEventListener("click", () => select(i, true));
        listEl.append(p);
        pills.push(p);
      });
    }
    paintTrack();
    setPlaying(false);
    return { pause, toggle, select };
  })();
  window.NSPlayer = Player;
  if (listenBtn && !Player) listenBtn.addEventListener("click", () => Demo.toggle("song"));
  const abButtons = $$(".ab-play");
  abButtons.forEach((btn) => {
    const base = btn.textContent.trim();
    btn.dataset.label = base.replace(/^■\s*/, "").replace(/^▶\s*/, "");
    btn.addEventListener("click", () => Demo.toggle(btn.dataset.play));
  });
  const abNote = $("#ab-note");
  const AB_NOTE_SYNTH = "Síntesis en directo con Web Audio API en tu navegador. En NeuralSound, la canción se genera con IA y se abre en el DAW para mezclarla y exportarla.";
  const AB_NOTE_TAIL = "En NeuralSound, la canción se genera con IA y se abre en el DAW para mezclarla y exportarla.";
  function durationLabel(sec) {
    if (!sec || !isFinite(sec) || sec <= 0) return "";
    const r = Math.round(sec);
    return r >= 60 ? Math.floor(r / 60) + ":" + String(r % 60).padStart(2, "0") : r + " s";
  }
  function listenIdleLabel() {
    const m = Demo.masters().song;
    if (!m.available) return "demo · 8 s";
    const d = durationLabel(m.duration);
    return d ? "audio real · " + d : "audio real";
  }
  Demo.onState((st) => {
    if (Player) {
      // El comparador y el reproductor del hero no suenan a la vez.
      if (st) Player.pause();
    } else if (listenBtn) {
      const on = !!(st && st.which === "song");
      listenBtn.setAttribute("aria-pressed", String(on));
      const glyph = $(".listen-play", listenBtn); if (glyph) glyph.textContent = on ? "❚❚" : "▶";
      const sr = $("small", listenBtn); if (sr) sr.textContent = on ? "sonando · pulsa para parar" : listenIdleLabel();
    }
    abButtons.forEach((btn) => {
      const on = !!(st && st.which === btn.dataset.play);
      btn.setAttribute("aria-pressed", String(on));
      btn.textContent = (on ? "■ " : "▶ ") + btn.dataset.label;
    });
  });
  Demo.onMasters((m) => {
    const cur = Demo.state();
    if (!Player && listenBtn && !(cur && cur.which === "song")) {
      const sr = $("small", listenBtn); if (sr) sr.textContent = listenIdleLabel();
    }
    if (abNote) {
      let text = AB_NOTE_SYNTH;
      if (m.idea.available && m.song.available) text = "Audio real de los másters. " + AB_NOTE_TAIL;
      else if (m.idea.available) text = "La idea es audio real; la canción se sintetiza en directo con Web Audio API. " + AB_NOTE_TAIL;
      else if (m.song.available) text = "La canción es audio real; la idea se sintetiza en directo con Web Audio API. " + AB_NOTE_TAIL;
      if (abNote.textContent !== text) abNote.textContent = text;
    }
  });

  // ================================================================ 5. The Sound Playground
  (function initPlayground() {
    const keysWrap = $("#keys");
    const cymCanvas = $("#cymatic");
    if (!keysWrap) return;

    const COLORS = ["#8f6bff", "#7f7bff", "#5bc0ff", "#6fd3ff", "#9b7dff", "#b18bff", "#7ec4ff", "#a78bff"];
    let voice = "crystal", bright = 0.62, echoAmt = 0.28;
    let pitch = 261.63, pgVisible = false;
    const keyEls = [];

    SCALE.forEach((semi, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "key"; b.dataset.note = String(i);
      b.style.setProperty("--kc", COLORS[i]);
      const dot = document.createElement("span"); dot.className = "key-dot";
      const name = document.createElement("span"); name.className = "key-name"; name.textContent = NOTE_NAMES[i];
      const hint = document.createElement("span"); hint.className = "key-hint"; hint.textContent = KEY_HINTS[i];
      b.append(dot, name, hint);
      b.setAttribute("aria-label", "Nota " + NOTE_NAMES[i] + " · tecla " + KEY_HINTS[i]);
      keysWrap.append(b);
      keyEls.push(b);
    });

    const flashTimers = new WeakMap();
    function flash(i) {
      const el = keyEls[i]; if (!el) return;
      el.classList.add("is-down");
      clearTimeout(flashTimers.get(el));
      flashTimers.set(el, setTimeout(() => el.classList.remove("is-down"), 180));
    }

    function playNote(index) {
      const c = NSAudio.ensure(); if (!c) return;
      const i = ((index % 8) + 8) % 8;
      const t = c.currentTime + 0.01;
      const f = midiHz(60 + SCALE[i]);
      pitch = f;
      const dest = NSAudio.synthBus();
      const b = 0.25 + bright * 0.75;
      if (voice === "crystal") {
        const filt = c.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 1100 + b * 5600; filt.Q.value = 1.1;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
        filt.connect(g); g.connect(dest);
        const send = c.createGain(); send.gain.value = echoAmt * 0.55; g.connect(send); send.connect(NSAudio.echoIn());
        [[1, 1, "sine"], [2, 0.32, "sine"], [3.01, 0.14, "sine"], [4.2, 0.06, "triangle"]].forEach((p) => {
          const o = c.createOscillator(), pg = c.createGain();
          o.type = p[2]; o.frequency.value = f * p[0]; pg.gain.value = p[1];
          o.connect(pg); pg.connect(filt); o.start(t); o.stop(t + 1.7);
        });
      } else if (voice === "titanium") {
        const carrier = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain();
        carrier.type = "sine"; carrier.frequency.value = f;
        mod.type = "sine"; mod.frequency.value = f * 2.76;
        const idx = 340 + b * 980;
        mg.gain.setValueAtTime(idx, t); mg.gain.exponentialRampToValueAtTime(10, t + 0.9);
        mod.connect(mg); mg.connect(carrier.frequency);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.9);
        carrier.connect(g); g.connect(dest);
        const send = c.createGain(); send.gain.value = echoAmt * 0.7; g.connect(send); send.connect(NSAudio.echoIn());
        carrier.start(t); mod.start(t); carrier.stop(t + 2.0); mod.stop(t + 2.0);
      } else {
        const f2 = f / 2;
        const o = c.createOscillator(), sub = c.createOscillator(), filt = c.createBiquadFilter(), g = c.createGain();
        o.type = "sawtooth"; o.frequency.value = f2; sub.type = "sine"; sub.frequency.value = f2;
        filt.type = "lowpass"; filt.Q.value = 4.2;
        filt.frequency.setValueAtTime(190 + b * 1500, t);
        filt.frequency.exponentialRampToValueAtTime(130 + b * 380, t + 0.5);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.38, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.56);
        o.connect(filt); sub.connect(filt); filt.connect(g); g.connect(dest);
        o.start(t); sub.start(t); o.stop(t + 0.6); sub.stop(t + 0.6);
      }
      flash(i);
      NSAudio.sfx("tick");
    }

    keysWrap.addEventListener("pointerdown", (e) => {
      const key = e.target.closest(".key");
      if (!key) return;
      e.preventDefault();
      playNote(Number(key.dataset.note));
    });
    document.addEventListener("keydown", (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const idx = KEY_HINTS.toLowerCase().indexOf(e.key.toLowerCase());
      if (idx === -1) return;
      if (!pgVisible && !(e.target && e.target.closest && e.target.closest(".playground"))) return;
      playNote(idx);
    });

    $$(".synth-modes .mode").forEach((m) => {
      m.addEventListener("click", () => {
        voice = m.dataset.voice;
        $$(".synth-modes .mode").forEach((x) => x.setAttribute("aria-pressed", String(x === m)));
        NSAudio.sfx("tick");
        playNote(2 + Math.floor(Math.random() * 3));
      });
    });
    const brightIn = $("#synth-bright"), echoIn = $("#synth-echo");
    if (brightIn) brightIn.addEventListener("input", () => { bright = Number(brightIn.value) / 100; });
    if (echoIn) echoIn.addEventListener("input", () => { echoAmt = Number(echoIn.value) / 100; });

    // Lienzo cimático: patrón de interferencia reactivo al nivel real del audio
    let c2d = null, off = null, offCtx = null, img = null, CW = 168, CH = 94, phase = 0, smLevel = 0, rafC = 0;
    if (cymCanvas) {
      c2d = cymCanvas.getContext("2d");
      off = document.createElement("canvas"); off.width = CW; off.height = CH;
      offCtx = off.getContext("2d");
      img = offCtx.createImageData(CW, CH);
    }
    function drawCymatic(dt) {
      if (!c2d) return;
      const rect = cymCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const cw = Math.max(2, Math.round(rect.width * dpr)), ch = Math.max(2, Math.round(rect.height * dpr));
      if (cymCanvas.width !== cw || cymCanvas.height !== ch) { cymCanvas.width = cw; cymCanvas.height = ch; }
      const lvlTarget = NSAudio.ready() ? NSAudio.level() : 0;
      smLevel += (lvlTarget - smLevel) * 0.14;
      phase += dt * (0.35 + smLevel * 2.4);
      const dens = 5.5 + Math.log2(Math.max(pitch, 55) / 110) * 1.15;
      const m = 3 + Math.round(dens * 0.75);
      const n = 5 + Math.round(dens * 0.55);
      const amp = 0.32 + smLevel * 1.05;
      const data = img.data;
      let p = 0;
      for (let y = 0; y < CH; y++) {
        const ny = (y / (CH - 1) - 0.5) * 2.1;
        for (let x = 0; x < CW; x++) {
          const nx = (x / (CW - 1) - 0.5) * 2.1;
          const r = Math.sqrt(nx * nx + ny * ny);
          const th = Math.atan2(ny, nx);
          let v = Math.sin(m * th + phase) * Math.sin(r * dens * 2.3 - phase * 1.7)
                + 0.62 * Math.sin(nx * dens * 1.35 + phase * 0.6) * Math.sin(ny * dens * 1.55 - phase * 0.45);
          v = Math.abs(v) * 0.62;
          if (v > 1) v = 1;
          const edge = Math.max(0, Math.min(1, (1.02 - r) / 0.3));
          let a = Math.pow(v, 2.6) * amp * edge;
          if (a > 1) a = 1;
          const mixv = Math.min(1, Math.max(0, v * 1.1 + nx * 0.18));
          const R = 128 + (91 - 128) * mixv + Math.pow(v, 6) * 150;
          const G = 96 + (192 - 96) * mixv + Math.pow(v, 6) * 110;
          const B = 255;
          data[p++] = R; data[p++] = G; data[p++] = B; data[p++] = Math.round(a * 235);
        }
      }
      offCtx.putImageData(img, 0, 0);
      c2d.clearRect(0, 0, cw, ch);
      c2d.imageSmoothingEnabled = true;
      c2d.drawImage(off, 0, 0, cw, ch);
    }
    let lastT = 0;
    function loopCym(now) {
      rafC = 0;
      if (!pgVisible || reducedMQ.matches) return;
      const dt = Math.min(0.05, lastT ? (now - lastT) / 1000 : 0.016);
      lastT = now;
      drawCymatic(dt);
      rafC = requestAnimationFrame(loopCym);
    }
    function kickCym() { if (!rafC && pgVisible && !reducedMQ.matches && c2d) rafC = requestAnimationFrame(loopCym); }
    if (cymCanvas && c2d) {
      cymCanvas.addEventListener("pointerdown", (e) => {
        const rect = cymCanvas.getBoundingClientRect();
        const idx = Math.max(0, Math.min(7, Math.floor(((e.clientX - rect.left) / rect.width) * 8)));
        playNote(idx);
      });
      if ("IntersectionObserver" in window) {
        new IntersectionObserver((entries) => {
          pgVisible = entries[0].isIntersecting;
          if (pgVisible) kickCym(); else { lastT = 0; }
        }, { threshold: 0.12 }).observe(cymCanvas);
      } else { pgVisible = true; kickCym(); }
      if (reducedMQ.matches) { drawCymatic(0.016); }
      if (reducedMQ.addEventListener) reducedMQ.addEventListener("change", () => { if (reducedMQ.matches) drawCymatic(0.016); else kickCym(); });
    }
  })();

  // ================================================================ 6. Prompt-box y ola del hero
  const wave = $(".listen-wave");
  if (wave) {
    let html = "";
    for (let i = 0; i < 44; i++) {
      const v = 20 + Math.round(66 * Math.abs(Math.sin(i * 0.52)) * (0.45 + 0.55 * Math.abs(Math.sin(i * 0.21 + 1.2))));
      html += '<i style="--i:' + i + ';--h:' + v + '%"></i>';
    }
    wave.innerHTML = html;
  }

  const promptForm = $("#prompt-box");
  if (promptForm) {
    const input = $("#hero-prompt");
    const opts = {
      genre: ["Techno", "House", "Trap", "Reggaetón", "Pop", "Rock", "R&B", "Jazz", "Synthwave"],
      voice: ["Voz femenina", "Voz masculina", "Instrumental"],
      bpm: ["96 BPM", "112 BPM", "128 BPM", "140 BPM"],
      model: ["V1 Flash", "ACE-Step 1.5", "YuE2"]
    };
    const chosen = {};
    $$(".pchip", promptForm).forEach((chip) => {
      const key = chip.dataset.chip;
      chip.dataset.label = chip.textContent.trim();
      chip.addEventListener("click", () => {
        const list = opts[key]; if (!list) return;
        const cur = chosen[key];
        const next = cur ? list[(list.indexOf(cur) + 1) % list.length] : list[0];
        chosen[key] = next;
        chip.setAttribute("aria-pressed", "true");
        chip.textContent = chip.dataset.label + " · " + next;
        NSAudio.sfx("tick");
      });
    });
    try { const saved = sessionStorage.getItem("ns-prompt"); if (saved && input) input.value = saved; } catch (e) { /* ignore */ }
    promptForm.addEventListener("submit", (e) => {
      e.preventDefault();
      let text = (input && input.value ? input.value : "").trim();
      const bits = Object.keys(chosen).map((k) => chosen[k]).filter(Boolean);
      if (bits.length) text = (text ? text + " · " : "") + bits.join(" · ");
      try { if (text) sessionStorage.setItem("ns-prompt", text); } catch (err) { /* ignore */ }
      NSAudio.sfx("compose");
      window.location.href = "/entrar/";
    });
  }
})();
