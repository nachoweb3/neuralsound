// NeuralSound public site: interactive "Caja de Ritmos" demo.
// The eyes of each obsidian step open, blink and grow in time with the sound.
(() => {
  "use strict";

  const KIT = [
    { name: "Bombo", pitch: 36, color: "#ff9569" },
    { name: "Caja", pitch: 38, color: "#ff7498" },
    { name: "Palmas", pitch: 39, color: "#cc93ff" },
    { name: "Hi-hat", pitch: 42, color: "#5aead3" },
    { name: "Abierto", pitch: 46, color: "#5bc2ff" },
    { name: "Tom alto", pitch: 45, color: "#ffd267" },
    { name: "Tom bajo", pitch: 41, color: "#a4a0ff" },
    { name: "Cencerro", pitch: 56, color: "#92df89" }
  ];

  // 0 = rest, 1 = hit, 2 = accent.
  const PATTERN = [
    [2, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
    [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
    [0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]
  ];

  const BPM = 112;
  const SWING = 0.08;
  const STEPS = 16;
  const BAR = 4 * 60 / BPM;
  const STEP = BAR / STEPS;

  const pad = document.getElementById("pad");
  const playButton = document.getElementById("pad-play");
  const playLabel = document.getElementById("pad-play-label");
  const playIcon = playButton?.querySelector(".play-icon");
  if (!pad || !playButton) return;

  const rows = PATTERN.map((row) => row.slice());
  const cells = [];
  const headNums = [];

  // The same one-shot percussion synthesiser as the studio's drum machine.
  function drumWave(pitch, rate) {
    const kick = pitch === 36 || pitch === 35, snare = pitch === 38 || pitch === 40;
    const clap = pitch === 39, hat = [42, 44, 46].includes(pitch), tom = [41, 43, 45, 47, 48, 50].includes(pitch);
    const length = kick ? .46 : tom ? .33 : pitch === 46 ? .38 : hat ? .085 : clap ? .25 : .21;
    const out = new Float32Array(Math.ceil(rate * length));
    let seed = 1987 + pitch, last = 0, phase = 0, low = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      const high = (noise - last) * .5;
      last = noise;
      low += .32 * (noise - low);
      const f = kick ? 48 + 144 * Math.exp(-t * 45)
        : tom ? 110 * 2 ** ((pitch - 41) / 12) + 64 * Math.exp(-t * 24)
        : snare ? 186
        : 440 * 2 ** ((pitch - 69) / 12);
      phase += 2 * Math.PI * f / rate;
      const tone = Math.sin(phase);
      let sample;
      if (kick) sample = .94 * tone * Math.exp(-t * 10) + .14 * high * Math.exp(-t * 250);
      else if (snare) sample = .48 * tone * Math.exp(-t * 32) + .64 * (noise - low) * Math.exp(-t * 19);
      else if (clap) sample = (noise - low) * .79 * Math.exp(-Math.max(t - .033, 0) * 20) * (t < .033 ? Math.exp(-(t % .011) * 220) : 1);
      else if (hat) sample = high * .58 * Math.exp(-t * 5 / length);
      else if (tom) sample = .73 * tone * Math.exp(-t * 14);
      else sample = (.43 * tone + .28 * Math.sin(phase * 1.52) + .18 * high) * Math.exp(-t * 32);
      out[i] = Math.max(-1, Math.min(1, sample)) * Math.min(1, t * 1200, (length - t) * 200);
    }
    return out;
  }

  // Build the grid: one header row with step numbers, then one row per instrument.
  const head = document.createElement("div");
  head.className = "pad-row";
  const headSpacer = document.createElement("span");
  headSpacer.setAttribute("aria-hidden", "true");
  head.append(headSpacer);
  for (let i = 0; i < STEPS; i++) {
    const num = document.createElement("span");
    num.className = "pad-num";
    num.textContent = String(i + 1).padStart(2, "0");
    head.append(num);
    headNums.push(num);
  }
  pad.append(head);

  KIT.forEach((drum, lane) => {
    const row = document.createElement("div");
    row.className = "pad-row";
    const name = document.createElement("span");
    name.className = "pad-name";
    name.textContent = drum.name;
    name.style.setProperty("--hit", drum.color);
    row.append(name);
    for (let step = 0; step < STEPS; step++) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "pad-cell";
      cell.dataset.step = String(step);
      cell.tabIndex = -1;
      cell.style.setProperty("--hit", drum.color);
      cell.setAttribute("aria-label", drum.name + " · paso " + (step + 1));
      row.append(cell);
      cells.push(cell);
    }
    pad.append(row);
  });

  function cellAt(lane, step) { return cells[lane * STEPS + step]; }

  function paintCell(lane, step) {
    const cell = cellAt(lane, step);
    const hit = rows[lane][step];
    cell.dataset.hit = String(hit);
    cell.setAttribute("aria-pressed", String(hit > 0));
    cell.setAttribute("aria-label", KIT[lane].name + " · paso " + (step + 1) + " · " + (hit === 2 ? "acento" : hit === 1 ? "activo" : "silencio"));
  }
  rows.forEach((row, lane) => row.forEach((_, step) => paintCell(lane, step)));

  const timers = new WeakMap();
  function blink(cell) {
    if (!cell) return;
    clearTimeout(timers.get(cell));
    cell.classList.remove("eye-blink");
    void cell.offsetWidth;
    cell.classList.add("eye-blink");
    timers.set(cell, setTimeout(() => {
      cell.classList.remove("eye-blink");
      timers.delete(cell);
    }, 320));
  }

  // ---------- Audio ----------

  let ctx = null;
  let master = null;
  let buffers = null;
  let source = null;
  let startedAt = 0;
  let frame = 0;
  let previous = -1;

  function ensureAudio() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    const nsBus = window.NSAudio;
    ctx = (nsBus && nsBus.context && nsBus.context()) || new AudioCtx();
    master = ctx.createGain();
    master.gain.value = .5;
    master.connect((nsBus && nsBus.input && nsBus.input()) || ctx.destination);
    buffers = new Map();
    for (const drum of KIT) {
      const data = drumWave(drum.pitch, ctx.sampleRate);
      const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buffer.copyToChannel(data, 0);
      buffers.set(drum.pitch, buffer);
    }
    return ctx;
  }

  function voice(pitch, when) {
    const src = ctx.createBufferSource();
    src.buffer = buffers.get(pitch);
    src.connect(master);
    src.start(when);
    return src;
  }

  function oneShot(lane) {
    if (!ensureAudio()) return;
    if (ctx.state === "suspended") ctx.resume();
    voice(KIT[lane].pitch, ctx.currentTime + .005);
  }

  function renderBar() {
    const length = Math.round(ctx.sampleRate * BAR);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    rows.forEach((row, lane) => row.forEach((hit, step) => {
      if (!hit) return;
      const at = Math.round((step + (step % 2 ? SWING : 0)) * STEP * ctx.sampleRate);
      const sound = buffers.get(KIT[lane].pitch).getChannelData(0);
      const velocity = hit === 2 ? 119 : 82;
      for (let i = 0; i < sound.length; i++) out[(at + i) % length] += sound[i] * velocity / 127 * .45;
    }));
    return buffer;
  }

  function clearCurrent() {
    pad.querySelectorAll(".current").forEach((el) => el.classList.remove("current"));
    pad.querySelectorAll(".eye-blink").forEach((el) => {
      clearTimeout(timers.get(el));
      timers.delete(el);
      el.classList.remove("eye-blink");
    });
  }

  function stop() {
    if (source) {
      try { source.stop(); } catch { /* already stopped */ }
      source.disconnect();
      source = null;
    }
    cancelAnimationFrame(frame);
    clearCurrent();
    playButton.setAttribute("aria-pressed", "false");
    playIcon.textContent = "▶";
    playLabel.textContent = "Escuchar";
    previous = -1;
  }

  function start() {
    const audio = ensureAudio();
    if (!audio) return;
    if (audio.state === "suspended") audio.resume();
    stop();
    const buffer = renderBar();
    const now = audio.currentTime;
    const loop = audio.createBufferSource();
    loop.buffer = buffer;
    loop.loop = true;
    loop.connect(master);
    loop.start(now);
    source = loop;
    startedAt = now;
    playButton.setAttribute("aria-pressed", "true");
    playIcon.textContent = "■";
    playLabel.textContent = "Parar";

    function tick() {
      if (!source) return;
      const pos = (((audio.currentTime - startedAt) % BAR) / BAR) * STEPS;
      let col = Math.floor(pos);
      if (col % 2 && pos - col < SWING) col--;
      if (col !== previous) {
        pad.querySelectorAll(".current").forEach((el) => el.classList.remove("current"));
        headNums.forEach((el, i) => el.classList.toggle("current", i === col));
        let audible = false;
        for (let lane = 0; lane < KIT.length; lane++) {
          const cell = cellAt(lane, col);
          cell.classList.add("current");
          if (rows[lane][col]) {
            blink(cell);
            audible = true;
          }
        }
        if (audible) pad.dataset.lastColumn = String(col);
        previous = col;
      }
      frame = requestAnimationFrame(tick);
    }
    tick();
  }

  playButton.addEventListener("click", () => {
    if (source) stop(); else start();
  });

  // Click a crystal to toggle its hit; Shift + click cycles the accent.
  pad.addEventListener("click", (event) => {
    const cell = event.target.closest(".pad-cell");
    if (!cell || !pad.contains(cell)) return;
    const step = Number(cell.dataset.step);
    const lane = Math.floor(cells.indexOf(cell) / STEPS);
    const old = rows[lane][step];
    rows[lane][step] = event.shiftKey ? (old === 2 ? 1 : 2) : (old ? 0 : 1);
    paintCell(lane, step);
    oneShot(lane);
    blink(cell);
    if (source) {
      // Keep the loop in time with the edited pattern.
      stop();
      start();
    }
  });

  // The little waveform in the DAW card.
  const bars = document.getElementById("daw-bars");
  if (bars) {
    const heights = [3, 7, 12, 6, 10, 15, 8, 4, 9, 13, 6, 11, 16, 7, 5, 10, 14, 8, 4, 12, 6, 9, 3];
    bars.innerHTML = heights.map((h) => `<i style="height:${h}px"></i>`).join("");
  }
})();
