/* Voli Skor — voleybol skorbordu (standalone) */
(() => {
  "use strict";

  const STORAGE_KEY = "voliskor.v1";

  const PRESETS = {
    indoor: { points: 25, finalPoints: 15, setsToWin: 3, winBy2: true, timeouts: 2, serve: true, label: "Salon" },
    beach:  { points: 21, finalPoints: 15, setsToWin: 2, winBy2: true, timeouts: 1, serve: true, label: "Plaj" },
    quick:  { points: 15, finalPoints: 15, setsToWin: 1, winBy2: true, timeouts: 1, serve: true, label: "Hızlı" },
    free:   { points: 999, finalPoints: 999, setsToWin: 99, winBy2: false, timeouts: 0, serve: false, label: "Serbest" },
  };

  const DEFAULT_STATE = () => ({
    settings: {
      teamA: "Takım A",
      teamB: "Takım B",
      colorA: "#2563eb",
      colorB: "#e11d48",
      points: 25,
      finalPoints: 15,
      setsToWin: 3,
      winBy2: true,
      timeouts: 2,
      serve: true,
      sound: true,
      wakeLock: true,
      preset: "indoor",
    },
    match: {
      a: 0, b: 0,           // güncel set sayıları
      setsA: 0, setsB: 0,   // kazanılan setler
      setNumber: 1,
      serving: "A",         // servis atan takım
      toA: 0, toB: 0,       // kullanılan mola
      finished: false,
      history: [],          // undo yığını (snapshot'lar)
      sidesSwapped: false,  // görsel taraf değişimi
    },
  });

  let state = load();

  // ---- DOM ----
  const $ = (id) => document.getElementById(id);
  const el = {
    setsA: $("setsA"), setsB: $("setsB"), setLabel: $("setLabel"),
    sideA: $("sideA"), sideB: $("sideB"),
    nameA: $("nameA"), nameB: $("nameB"),
    scoreA: $("scoreA"), scoreB: $("scoreB"),
    minusA: $("minusA"), minusB: $("minusB"),
    plusA: $("plusA"), plusB: $("plusB"),
    toA: $("toA"), toB: $("toB"), dotsA: $("dotsA"), dotsB: $("dotsB"),
    centerStatus: $("centerStatus"),
    undoBtn: $("undoBtn"), resetBtn: $("resetBtn"), settingsBtn: $("settingsBtn"),
    overlay: $("overlay"),
    inpNameA: $("inpNameA"), inpNameB: $("inpNameB"),
    inpColorA: $("inpColorA"), inpColorB: $("inpColorB"),
    inpPoints: $("inpPoints"), inpFinalPoints: $("inpFinalPoints"),
    inpSetsToWin: $("inpSetsToWin"), inpTimeouts: $("inpTimeouts"),
    inpWinBy2: $("inpWinBy2"), inpServe: $("inpServe"),
    inpSound: $("inpSound"), inpWake: $("inpWake"),
    presetChips: $("presetChips"),
    resetMatchBtn: $("resetMatchBtn"), closeSettings: $("closeSettings"),
    fullscreenBtn: $("fullscreenBtn"),
    nameOverlay: $("nameOverlay"), nameEditTitle: $("nameEditTitle"),
    nameEditInput: $("nameEditInput"), nameCancel: $("nameCancel"), nameSave: $("nameSave"),
    banner: $("banner"), bannerWinner: $("bannerWinner"), bannerScore: $("bannerScore"),
    bannerClose: $("bannerClose"), bannerNew: $("bannerNew"),
    toast: $("toast"),
  };

  // ---- Persistence ----
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return DEFAULT_STATE();
      const parsed = JSON.parse(raw);
      const base = DEFAULT_STATE();
      return {
        settings: { ...base.settings, ...(parsed.settings || {}) },
        match: { ...base.match, ...(parsed.match || {}) },
      };
    } catch { return DEFAULT_STATE(); }
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  }

  // ---- Rules helpers ----
  function isFinalSet() {
    const s = state.settings;
    return (state.match.setNumber >= (s.setsToWin * 2 - 1));
  }
  function currentTarget() {
    const s = state.settings;
    return isFinalSet() ? s.finalPoints : s.points;
  }
  function setPointWinner() {
    const { a, b } = state.match;
    const target = currentTarget();
    const s = state.settings;
    const lead = Math.abs(a - b);
    const top = Math.max(a, b);
    if (top < target) return null;
    if (s.winBy2 && lead < 2) return null;
    return a > b ? "A" : "B";
  }

  // ---- Actions ----
  function snapshot() {
    state.match.history.push(JSON.stringify({
      a: state.match.a, b: state.match.b,
      setsA: state.match.setsA, setsB: state.match.setsB,
      setNumber: state.match.setNumber, serving: state.match.serving,
      toA: state.match.toA, toB: state.match.toB,
      finished: state.match.finished, sidesSwapped: state.match.sidesSwapped,
    }));
    if (state.match.history.length > 200) state.match.history.shift();
  }

  function addPoint(team) {
    if (state.match.finished) return;
    snapshot();
    const m = state.match;
    if (team === "A") m.a++; else m.b++;

    // servis: sayıyı alan takıma geçer (side-out)
    if (state.settings.serve) m.serving = team;

    feedback(team);
    const winner = setPointWinner();
    if (winner) {
      finishSet(winner);
    } else {
      render();
      save();
      maybeSwitchSides();
    }
  }

  function subPoint(team) {
    if (state.match.finished) return;
    const m = state.match;
    if (team === "A" && m.a > 0) { snapshot(); m.a--; }
    else if (team === "B" && m.b > 0) { snapshot(); m.b--; }
    render(); save();
  }

  function finishSet(winner) {
    const m = state.match;
    if (winner === "A") m.setsA++; else m.setsB++;
    const s = state.settings;

    if (m.setsA >= s.setsToWin || m.setsB >= s.setsToWin) {
      m.finished = true;
      render(); save();
      showBanner();
      return;
    }
    // yeni set
    toast(`Set ${m.setNumber} — ${winner === "A" ? s.teamA : s.teamB}!`);
    m.setNumber++;
    m.a = 0; m.b = 0;
    m.toA = 0; m.toB = 0;
    m.serving = winner === "A" ? "B" : "A"; // kaybeden servis atar (varsayım)
    m.sidesSwapped = !m.sidesSwapped;
    render(); save();
  }

  function useTimeout(team) {
    const s = state.settings;
    if (s.timeouts <= 0 || state.match.finished) return;
    const m = state.match;
    if (team === "A" && m.toA < s.timeouts) { m.toA++; toast(`Mola: ${s.teamA}`); }
    else if (team === "B" && m.toB < s.timeouts) { m.toB++; toast(`Mola: ${s.teamB}`); }
    else return;
    beep(420, 0.12);
    render(); save();
  }

  function undo() {
    const m = state.match;
    if (!m.history.length) { toast("Geri alınacak bir şey yok"); return; }
    const prev = JSON.parse(m.history.pop());
    Object.assign(m, prev);
    m.finished = false;
    hideBanner();
    render(); save();
  }

  function resetMatch(keepSettings = true) {
    const settings = state.settings;
    state = DEFAULT_STATE();
    if (keepSettings) state.settings = settings;
    // maça ayarlardan mola/servis uygula
    applyDerived();
    render(); save();
    hideBanner();
  }

  function applyDerived() {
    // free modda serve kapalıysa gösterme
  }

  // ---- Side switch reminder (görsel) ----
  let lastSwitchTotal = -1;
  function maybeSwitchSides() {
    // sadece bilgi amaçlı toast (gerçek taraf değişimi setler arası)
  }

  // ---- Feedback ----
  let audioCtx = null;
  function beep(freq = 660, dur = 0.08) {
    if (!state.settings.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.001, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.25, audioCtx.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + dur + 0.02);
    } catch {}
  }
  function vibrate(ms) {
    if (!state.settings.sound) return;
    if (navigator.vibrate) navigator.vibrate(ms);
  }
  function feedback(team) {
    beep(team === "A" ? 660 : 520, 0.08);
    vibrate(18);
    const side = team === "A" ? el.sideA : el.sideB;
    const score = team === "A" ? el.scoreA : el.scoreB;
    side.classList.add("flash");
    score.classList.add("bump");
    setTimeout(() => { side.classList.remove("flash"); score.classList.remove("bump"); }, 130);
  }

  // ---- Render ----
  function render() {
    const s = state.settings, m = state.match;

    document.documentElement.style.setProperty("--a", s.colorA);
    document.documentElement.style.setProperty("--b", s.colorB);

    // görsel taraf değişimi: swapped ise A sağda gösterilir
    const swapped = m.sidesSwapped;
    const orderA = swapped ? 2 : 1;
    const orderB = swapped ? 1 : 2;
    el.sideA.style.order = orderA;
    el.sideB.style.order = orderB;

    el.nameA.childNodes[0].nodeValue = s.teamA;
    el.nameB.childNodes[0].nodeValue = s.teamB;
    el.scoreA.textContent = m.a;
    el.scoreB.textContent = m.b;
    el.setsA.textContent = m.setsA;
    el.setsB.textContent = m.setsB;

    // servis noktaları
    el.nameA.querySelector(".serve-dot")?.remove();
    el.nameB.querySelector(".serve-dot")?.remove();
    if (s.serve && !m.finished) {
      const dot = document.createElement("span");
      dot.className = "serve-dot";
      (m.serving === "A" ? el.nameA : el.nameB).appendChild(dot);
    }

    // set etiketi
    const finalTxt = isFinalSet() && s.setsToWin > 1 ? " · Final" : "";
    el.setLabel.textContent = s.setsToWin >= 99 ? "SAYAÇ" : `SET ${m.setNumber}${finalTxt}`;

    // molalar
    renderDots(el.dotsA, m.toA, s.timeouts);
    renderDots(el.dotsB, m.toB, s.timeouts);
    const hideTO = s.timeouts <= 0;
    el.toA.style.display = hideTO ? "none" : "";
    el.toB.style.display = hideTO ? "none" : "";
    el.toA.childNodes[0].nodeValue = `Mola ${shortName(s.teamA)} `;
    el.toB.childNodes[0].nodeValue = `Mola ${shortName(s.teamB)} `;

    // orta durum
    const target = currentTarget();
    if (s.setsToWin >= 99) {
      el.centerStatus.textContent = "Serbest sayaç";
    } else {
      const diff = Math.max(m.a, m.b);
      let msg = `İlk ${target} · ${bestOfText()}`;
      if (!m.finished && (m.a >= target - 1 || m.b >= target - 1) && Math.abs(m.a - m.b) >= (s.winBy2 ? 1 : 0)) {
        const leader = m.a > m.b ? s.teamA : (m.b > m.a ? s.teamB : null);
        if (leader && Math.max(m.a, m.b) >= target - 1) msg = `Set sayısı: ${leader}`;
      }
      el.centerStatus.textContent = msg;
    }
  }

  function bestOfText() {
    const s = state.settings;
    const total = s.setsToWin * 2 - 1;
    return `${s.setsToWin}/${total} set`;
  }
  function shortName(n) { return n.length > 8 ? n.slice(0, 7) + "…" : n; }

  function renderDots(container, used, total) {
    container.innerHTML = "";
    for (let i = 0; i < total; i++) {
      const d = document.createElement("span");
      d.className = "dot" + (i < used ? " used" : "");
      container.appendChild(d);
    }
  }

  // ---- Banner ----
  function showBanner() {
    const s = state.settings, m = state.match;
    const winner = m.setsA > m.setsB ? s.teamA : s.teamB;
    el.bannerWinner.textContent = `${winner} kazandı!`;
    el.bannerScore.textContent = `Setler: ${m.setsA} — ${m.setsB}`;
    el.banner.classList.add("open");
    beep(880, 0.18); setTimeout(() => beep(1180, 0.22), 160);
    vibrate([40, 60, 120]);
  }
  function hideBanner() { el.banner.classList.remove("open"); }

  // ---- Toast ----
  let toastTimer = null;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("show"), 1800);
  }

  // ---- Settings UI ----
  function openSettings() {
    const s = state.settings;
    el.inpNameA.value = s.teamA;
    el.inpNameB.value = s.teamB;
    el.inpColorA.value = s.colorA;
    el.inpColorB.value = s.colorB;
    el.inpPoints.value = s.points;
    el.inpFinalPoints.value = s.finalPoints;
    el.inpSetsToWin.value = s.setsToWin;
    el.inpTimeouts.value = s.timeouts;
    el.inpWinBy2.checked = s.winBy2;
    el.inpServe.checked = s.serve;
    el.inpSound.checked = s.sound;
    el.inpWake.checked = s.wakeLock;
    highlightPreset();
    el.overlay.classList.add("open");
  }
  function closeSettings() { el.overlay.classList.remove("open"); }

  function readSettings() {
    const s = state.settings;
    s.teamA = el.inpNameA.value.trim() || "Takım A";
    s.teamB = el.inpNameB.value.trim() || "Takım B";
    s.colorA = el.inpColorA.value;
    s.colorB = el.inpColorB.value;
    s.points = clampInt(el.inpPoints.value, 1, 99, 25);
    s.finalPoints = clampInt(el.inpFinalPoints.value, 1, 99, 15);
    s.setsToWin = clampInt(el.inpSetsToWin.value, 1, 5, 3);
    s.timeouts = clampInt(el.inpTimeouts.value, 0, 9, 2);
    s.winBy2 = el.inpWinBy2.checked;
    s.serve = el.inpServe.checked;
    s.sound = el.inpSound.checked;
    s.wakeLock = el.inpWake.checked;
    detectPreset();
    render(); save();
    applyWakeLock();
  }
  function clampInt(v, min, max, def) {
    const n = parseInt(v, 10);
    if (isNaN(n)) return def;
    return Math.max(min, Math.min(max, n));
  }

  function applyPreset(key) {
    const p = PRESETS[key];
    if (!p) return;
    const s = state.settings;
    s.points = p.points; s.finalPoints = p.finalPoints;
    s.setsToWin = p.setsToWin; s.winBy2 = p.winBy2;
    s.timeouts = p.timeouts; s.serve = p.serve; s.preset = key;
    openSettings(); // form güncelle
    render(); save();
  }
  function detectPreset() {
    const s = state.settings;
    let found = "custom";
    for (const [k, p] of Object.entries(PRESETS)) {
      if (p.points === s.points && p.finalPoints === s.finalPoints &&
          p.setsToWin === s.setsToWin && p.winBy2 === s.winBy2 &&
          p.timeouts === s.timeouts && p.serve === s.serve) { found = k; break; }
    }
    s.preset = found;
    highlightPreset();
  }
  function highlightPreset() {
    el.presetChips.querySelectorAll(".chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.preset === state.settings.preset);
    });
  }

  // ---- İsim düzenleme ----
  let editingTeam = null;
  function openNameEdit(team) {
    editingTeam = team;
    const s = state.settings;
    el.nameEditTitle.textContent = team === "A" ? "Takım A adı" : "Takım B adı";
    el.nameEditInput.value = team === "A" ? s.teamA : s.teamB;
    el.nameOverlay.classList.add("open");
    setTimeout(() => { el.nameEditInput.focus(); el.nameEditInput.select(); }, 50);
  }
  function saveNameEdit() {
    const v = el.nameEditInput.value.trim();
    if (v) {
      if (editingTeam === "A") state.settings.teamA = v; else state.settings.teamB = v;
    }
    el.nameOverlay.classList.remove("open");
    render(); save();
  }

  // ---- Wake Lock ----
  let wakeLock = null;
  async function applyWakeLock() {
    try {
      if (state.settings.wakeLock && "wakeLock" in navigator) {
        wakeLock = await navigator.wakeLock.request("screen");
        wakeLock.addEventListener?.("release", () => {});
      } else if (wakeLock) {
        await wakeLock.release(); wakeLock = null;
      }
    } catch {}
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.settings.wakeLock) applyWakeLock();
  });

  // ---- Fullscreen ----
  function toggleFullscreen() {
    const d = document.documentElement;
    if (!document.fullscreenElement) {
      (d.requestFullscreen || d.webkitRequestFullscreen)?.call(d);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    }
  }

  // ---- Tap handling (görsel tarafa göre) ----
  function sideToTeam(sideEl) { return sideEl.dataset.team; }

  el.sideA.addEventListener("click", (e) => {
    if (e.target.closest(".minus") || e.target.closest(".team-name")) return;
    addPoint("A");
  });
  el.sideB.addEventListener("click", (e) => {
    if (e.target.closest(".minus") || e.target.closest(".team-name")) return;
    addPoint("B");
  });
  el.minusA.addEventListener("click", (e) => { e.stopPropagation(); subPoint("A"); });
  el.minusB.addEventListener("click", (e) => { e.stopPropagation(); subPoint("B"); });
  el.plusA.addEventListener("click", (e) => { e.stopPropagation(); addPoint("A"); });
  el.plusB.addEventListener("click", (e) => { e.stopPropagation(); addPoint("B"); });
  el.nameA.addEventListener("click", (e) => { e.stopPropagation(); openNameEdit("A"); });
  el.nameB.addEventListener("click", (e) => { e.stopPropagation(); openNameEdit("B"); });

  el.toA.addEventListener("click", () => useTimeout("A"));
  el.toB.addEventListener("click", () => useTimeout("B"));
  el.undoBtn.addEventListener("click", undo);
  el.resetBtn.addEventListener("click", () => {
    if (confirm("Maçı sıfırla? Skor ve setler silinecek (takım adları ve kurallar kalır).")) {
      resetMatch(true);
    }
  });
  el.settingsBtn.addEventListener("click", openSettings);

  // Ayarlar formu — anlık uygula
  [el.inpNameA, el.inpNameB, el.inpColorA, el.inpColorB, el.inpPoints,
   el.inpFinalPoints, el.inpSetsToWin, el.inpTimeouts, el.inpWinBy2,
   el.inpServe, el.inpSound, el.inpWake].forEach((n) => {
    n.addEventListener("input", readSettings);
    n.addEventListener("change", readSettings);
  });
  el.presetChips.querySelectorAll(".chip").forEach((c) => {
    c.addEventListener("click", () => applyPreset(c.dataset.preset));
  });
  el.closeSettings.addEventListener("click", closeSettings);
  el.fullscreenBtn.addEventListener("click", toggleFullscreen);
  el.resetMatchBtn.addEventListener("click", () => {
    if (confirm("Maçı sıfırla? Skor ve setler silinecek (takım/kurallar kalır).")) {
      resetMatch(true); closeSettings();
    }
  });
  el.overlay.addEventListener("click", (e) => { if (e.target === el.overlay) closeSettings(); });

  el.nameCancel.addEventListener("click", () => el.nameOverlay.classList.remove("open"));
  el.nameSave.addEventListener("click", saveNameEdit);
  el.nameEditInput.addEventListener("keydown", (e) => { if (e.key === "Enter") saveNameEdit(); });
  el.nameOverlay.addEventListener("click", (e) => { if (e.target === el.nameOverlay) el.nameOverlay.classList.remove("open"); });

  el.bannerClose.addEventListener("click", hideBanner);
  el.bannerNew.addEventListener("click", () => resetMatch(true));

  // ---- Keyboard / clicker ----
  const KEY_A = new Set(["ArrowLeft", "PageUp", "ArrowUp", "a", "A", "q", "Q"]);
  const KEY_B = new Set(["ArrowRight", "PageDown", "ArrowDown", "l", "L", "p", "P", " ", "Spacebar"]);
  const KEY_UNDO = new Set(["Backspace", "z", "Z"]);
  window.addEventListener("keydown", (e) => {
    if (el.overlay.classList.contains("open") || el.nameOverlay.classList.contains("open")) return;
    if (KEY_A.has(e.key)) { e.preventDefault(); addPoint("A"); }
    else if (KEY_B.has(e.key)) { e.preventDefault(); addPoint("B"); }
    else if (KEY_UNDO.has(e.key)) { e.preventDefault(); undo(); }
    else if (e.key === "s" || e.key === "S") { e.preventDefault(); openSettings(); }
    else if (e.key === "f" || e.key === "F") { e.preventDefault(); toggleFullscreen(); }
  });

  // ---- Gamepad ----
  let gpPrev = {};
  function pollGamepads() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      const prev = gpPrev[gp.index] || { buttons: [] };
      gp.buttons.forEach((btn, i) => {
        const was = prev.buttons[i] || false;
        const now = btn.pressed || btn.value > 0.5;
        if (now && !was) handleGamepadButton(i, gp);
      });
      // D-pad / sol analog eksen
      const ax = gp.axes[0] || 0;
      gpPrev[gp.index] = { buttons: gp.buttons.map((b) => b.pressed || b.value > 0.5), ax };
    }
    requestAnimationFrame(pollGamepads);
  }
  function handleGamepadButton(index, gp) {
    if (el.overlay.classList.contains("open")) return;
    // 12 up,13 down,14 left,15 right (dpad) ; sol omuz 4/6 -> A, sağ omuz 5/7 -> B
    if ([14, 4, 6, 0, 2].includes(index)) addPoint("A");
    else if ([15, 5, 7, 1, 3].includes(index)) addPoint("B");
    else if ([8, 9].includes(index)) undo();
  }
  window.addEventListener("gamepadconnected", () => toast("Oyun kolu bağlandı"));
  if (navigator.getGamepads) requestAnimationFrame(pollGamepads);

  // ---- İlk ekranda kullanıcı etkileşimiyle audio + wakelock aç ----
  const primeOnce = () => {
    beep(1, 0.001);
    applyWakeLock();
    window.removeEventListener("pointerdown", primeOnce);
  };
  window.addEventListener("pointerdown", primeOnce, { once: true });

  // ---- Service worker ----
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  // ---- Boot ----
  render();
  applyWakeLock();
})();
