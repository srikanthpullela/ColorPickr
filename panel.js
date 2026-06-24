// panel.js — Chroma side-panel controller.
(() => {
  "use strict";

  // ---------- State ----------
  const state = {
    color: { h: 217, s: 76, v: 96, a: 1 }, // default #3b82f6-ish
    settings: { autoCopy: false, autoCopyFormat: "HEX", lowercaseHex: true },
    history: [],
    saved: [],
  };

  const FORMAT_ORDER = ["HEX", "HEX8", "RGB", "RGBA", "HSL", "HSLA", "HSV", "CMYK"];
  const MAX_HISTORY = 48;
  const $ = (id) => document.getElementById(id);

  // ---------- Storage ----------
  const store = {
    get(keys) {
      return new Promise((resolve) => {
        if (chrome && chrome.storage && chrome.storage.local) chrome.storage.local.get(keys, resolve);
        else {
          const out = {};
          keys.forEach((k) => {
            try { out[k] = JSON.parse(localStorage.getItem(k)); } catch { out[k] = null; }
          });
          resolve(out);
        }
      });
    },
    set(obj) {
      if (chrome && chrome.storage && chrome.storage.local) chrome.storage.local.set(obj);
      else Object.entries(obj).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)));
    },
  };

  // ---------- Elements ----------
  const el = {
    previewFill: $("previewFill"),
    svCanvas: $("svCanvas"),
    svArea: $("svArea"),
    svThumb: $("svThumb"),
    hueTrack: $("hueTrack"),
    hueThumb: $("hueThumb"),
    alphaTrack: $("alphaTrack"),
    alphaThumb: $("alphaThumb"),
    alphaGradient: $("alphaGradient"),
    formatList: $("formatList"),
    colorInput: $("colorInput"),
    historyGrid: $("historyGrid"),
    historyEmpty: $("historyEmpty"),
    savedGrid: $("savedGrid"),
    savedEmpty: $("savedEmpty"),
    saveColorBtn: $("saveColorBtn"),
    toast: $("toast"),
  };
  const ctx = el.svCanvas.getContext("2d");

  // ---------- Rendering ----------
  function currentFormats() {
    return Chroma.formats(state.color, { lowercaseHex: state.settings.lowercaseHex });
  }

  function renderAll() {
    const f = currentFormats();
    const { r, g, b } = f._rgb;
    el.previewFill.style.background = `rgba(${r}, ${g}, ${b}, ${state.color.a})`;
    drawSV();
    positionThumbs();
    el.alphaGradient.style.background =
      `linear-gradient(90deg, rgba(${r},${g},${b},0), rgb(${r},${g},${b}))`;
    el.hueThumb.style.background = `hsl(${state.color.h}, 100%, 50%)`;
    renderFormats(f);
    updateSaveBtn();
  }

  function drawSV() {
    const w = el.svCanvas.width, h = el.svCanvas.height;
    ctx.fillStyle = `hsl(${state.color.h}, 100%, 50%)`;
    ctx.fillRect(0, 0, w, h);
    const white = ctx.createLinearGradient(0, 0, w, 0);
    white.addColorStop(0, "rgba(255,255,255,1)");
    white.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = white;
    ctx.fillRect(0, 0, w, h);
    const black = ctx.createLinearGradient(0, 0, 0, h);
    black.addColorStop(0, "rgba(0,0,0,0)");
    black.addColorStop(1, "rgba(0,0,0,1)");
    ctx.fillStyle = black;
    ctx.fillRect(0, 0, w, h);
  }

  function positionThumbs() {
    const { h, s, v, a } = state.color;
    el.svThumb.style.left = s + "%";
    el.svThumb.style.top = 100 - v + "%";
    const { r, g, b } = Chroma.hsvToRgb(h, s, v);
    el.svThumb.style.background = `rgb(${r},${g},${b})`;
    el.hueThumb.style.left = (h / 360) * 100 + "%";
    el.alphaThumb.style.left = a * 100 + "%";
  }

  function renderFormats(f) {
    el.formatList.innerHTML = "";
    FORMAT_ORDER.forEach((key) => {
      const li = document.createElement("li");
      li.className = "format-row";
      li.innerHTML = `
        <span class="format-label">${key}</span>
        <span class="format-value">${f[key]}</span>
        <svg class="copy-ic" viewBox="0 0 24 24" width="15" height="15"><path fill="currentColor" d="M16 1H4a2 2 0 0 0-2 2v12h2V3h12V1Zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Zm0 16H8V7h11v14Z"/></svg>`;
      li.addEventListener("click", () => copy(f[key], key));
      el.formatList.appendChild(li);
    });
  }

  // ---------- Copy + toast ----------
  let toastTimer;
  async function copy(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label}`, text);
    } catch {
      showToast("Copy failed");
    }
  }
  function showToast(msg, swatch) {
    clearTimeout(toastTimer);
    const dot = swatch
      ? `<span class="dot" style="background:${cssOf(swatch)}"></span>` : "";
    el.toast.innerHTML = `${dot}<span>${msg}</span>`;
    el.toast.hidden = false;
    requestAnimationFrame(() => el.toast.classList.add("show"));
    toastTimer = setTimeout(() => {
      el.toast.classList.remove("show");
      setTimeout(() => (el.toast.hidden = true), 220);
    }, 1500);
  }
  function cssOf(val) {
    const c = Chroma.parse(val) || state.color;
    const { r, g, b } = Chroma.hsvToRgb(c.h, c.s, c.v);
    return `rgba(${r},${g},${b},${c.a})`;
  }

  // ---------- Interaction: SV / hue / alpha ----------
  function dragify(track, onMove, axis = "x") {
    const handle = (e) => {
      const rect = track.getBoundingClientRect();
      const px = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
      const py = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
      const x = Chroma.clamp(px / rect.width, 0, 1);
      const y = Chroma.clamp(py / rect.height, 0, 1);
      onMove(x, y);
    };
    const down = (e) => {
      e.preventDefault();
      handle(e);
      const move = (ev) => handle(ev);
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        commitHistory();
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    };
    track.addEventListener("pointerdown", down);
  }

  dragify(el.svArea, (x, y) => {
    state.color.s = Math.round(x * 100);
    state.color.v = Math.round((1 - y) * 100);
    renderAll();
  });
  dragify(el.hueTrack, (x) => {
    state.color.h = Math.round(x * 360);
    renderAll();
  });
  dragify(el.alphaTrack, (x) => {
    state.color.a = Math.round(x * 100) / 100;
    renderAll();
  });

  // ---------- Eyedropper ----------
  const pickBtn = $("pickBtn");
  const pickHint = $("pickHint");

  function applyPicked(hex) {
    const parsed = Chroma.parse(hex);
    if (!parsed) return;
    state.color = parsed;
    renderAll();
    commitHistory(true);
    if (state.settings.autoCopy) {
      const f = currentFormats();
      copy(f[state.settings.autoCopyFormat], state.settings.autoCopyFormat);
    }
  }

  // Custom magnifier (offset loupe + visible crosshair) via a page screenshot.
  async function startCustomPick() {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs && tabs[0];
      if (!tab || !tab.id || !/^(https?|file):/i.test(tab.url || "")) return false;
      const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["eyedropper.js"] });
      await chrome.tabs.sendMessage(tab.id, { type: "CP_START", img: dataUrl });
      return true;
    } catch (e) {
      console.warn("custom pick unavailable:", e);
      return false;
    }
  }

  // Native eyedropper fallback (e.g. on chrome:// pages or older flows).
  async function nativePick() {
    if (!window.EyeDropper) {
      pickHint.textContent =
        "Picking isn't available on this page (e.g. chrome:// or the extensions page). Open a normal website and try again.";
      return;
    }
    try {
      const result = await new EyeDropper().open();
      applyPicked(result.sRGBHex);
    } catch (e) { /* cancelled */ }
  }

  pickBtn.addEventListener("click", async () => {
    pickBtn.classList.add("busy");
    const launched = await startCustomPick();
    if (!launched) await nativePick();
    pickBtn.classList.remove("busy");
  });

  // Receive the picked color from the in-page magnifier.
  if (chrome && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg) => {
      if (!msg) return;
      if (msg.type === "CP_RESULT") applyPicked(msg.hex);
      else if (msg.type === "CP_FAIL") nativePick();
    });
  }

  // ---------- Input ----------
  function applyInput() {
    const parsed = Chroma.parse(el.colorInput.value);
    if (parsed) {
      state.color = parsed;
      renderAll();
      commitHistory(true);
      el.colorInput.value = "";
    } else {
      el.colorInput.style.borderColor = "#ff5f6d";
      setTimeout(() => (el.colorInput.style.borderColor = ""), 700);
    }
  }
  $("applyInput").addEventListener("click", applyInput);
  el.colorInput.addEventListener("keydown", (e) => { if (e.key === "Enter") applyInput(); });

  // ---------- History / Saved ----------
  function colorKey(c) {
    return `${c.h},${c.s},${c.v},${c.a}`;
  }
  let lastCommitted = null;
  function commitHistory(force = false) {
    const key = colorKey(state.color);
    if (!force && key === lastCommitted) return;
    lastCommitted = key;
    state.history = state.history.filter((c) => colorKey(c) !== key);
    state.history.unshift({ ...state.color });
    if (state.history.length > MAX_HISTORY) state.history.length = MAX_HISTORY;
    store.set({ history: state.history });
    renderHistory();
  }

  function makeSwatch(c, onDelete) {
    const { r, g, b } = Chroma.hsvToRgb(c.h, c.s, c.v);
    const f = Chroma.formats(c, { lowercaseHex: state.settings.lowercaseHex });
    const hex = f.HEX;
    const rgbStr = c.a < 1 ? f.RGBA : f.RGB;
    const div = document.createElement("div");
    div.className = "swatch";
    div.title = `${hex} · ${rgbStr} — click to copy`;
    div.innerHTML = `
      <div class="swatch-color">
        <div class="swatch-checker"></div>
        <div class="swatch-fill" style="background:rgba(${r},${g},${b},${c.a})"></div>
        <button class="swatch-del" aria-label="Delete">
          <svg viewBox="0 0 24 24" width="11" height="11"><path fill="currentColor" d="M18.3 5.71 12 12.01l-6.3-6.3-1.4 1.41 6.29 6.3-6.3 6.29 1.41 1.41 6.3-6.3 6.29 6.3 1.41-1.41-6.3-6.3 6.3-6.29z"/></svg>
        </button>
      </div>
      <div class="swatch-meta">
        <span class="swatch-hex">${hex}</span>
        <span class="swatch-rgb">${rgbStr}</span>
        <svg class="swatch-copy-ic" viewBox="0 0 24 24" width="13" height="13"><path fill="currentColor" d="M16 1H4a2 2 0 0 0-2 2v12h2V3h12V1Zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2Zm0 16H8V7h11v14Z"/></svg>
      </div>`;
    div.addEventListener("click", (e) => {
      if (e.target.closest(".swatch-del")) return;
      state.color = { ...c };
      renderAll();
      const fmt = state.settings.autoCopyFormat;
      copy(currentFormats()[fmt] || hex, fmt || "HEX");
    });
    div.querySelector(".swatch-del").addEventListener("click", (e) => {
      e.stopPropagation();
      div.style.transform = "scale(0.85)";
      div.style.opacity = "0";
      setTimeout(onDelete, 160);
    });
    return div;
  }

  function renderHistory() {
    el.historyGrid.innerHTML = "";
    state.history.forEach((c, i) => {
      el.historyGrid.appendChild(
        makeSwatch(c, () => {
          state.history.splice(i, 1);
          store.set({ history: state.history });
          renderHistory();
        })
      );
    });
    el.historyEmpty.classList.toggle("hide", state.history.length > 0);
  }

  function renderSaved() {
    el.savedGrid.innerHTML = "";
    state.saved.forEach((c, i) => {
      el.savedGrid.appendChild(
        makeSwatch(c, () => {
          state.saved.splice(i, 1);
          store.set({ saved: state.saved });
          renderSaved();
          updateSaveBtn();
        })
      );
    });
    el.savedEmpty.classList.toggle("hide", state.saved.length > 0);
  }

  function isSaved() {
    return state.saved.some((c) => colorKey(c) === colorKey(state.color));
  }
  function updateSaveBtn() {
    el.saveColorBtn.classList.toggle("saved", isSaved());
  }
  el.saveColorBtn.addEventListener("click", () => {
    const key = colorKey(state.color);
    if (isSaved()) {
      state.saved = state.saved.filter((c) => colorKey(c) !== key);
      showToast("Removed from palette");
    } else {
      state.saved.unshift({ ...state.color });
      showToast("Saved to palette");
    }
    store.set({ saved: state.saved });
    renderSaved();
    updateSaveBtn();
  });

  $("clearHistory").addEventListener("click", () => {
    state.history = [];
    store.set({ history: [] });
    renderHistory();
  });
  $("clearSaved").addEventListener("click", () => {
    state.saved = [];
    store.set({ saved: [] });
    renderSaved();
    updateSaveBtn();
  });

  // ---------- Tabs ----------
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      $("tab-" + tab.dataset.tab).classList.add("active");
    });
  });

  // ---------- Settings ----------
  const sheet = $("settingsSheet");
  $("settingsBtn").addEventListener("click", () => (sheet.hidden = false));
  $("closeSettings").addEventListener("click", () => (sheet.hidden = true));
  sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.hidden = true; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") sheet.hidden = true; });

  $("autoCopy").addEventListener("change", (e) => {
    state.settings.autoCopy = e.target.checked;
    store.set({ settings: state.settings });
  });
  $("autoCopyFormat").addEventListener("change", (e) => {
    state.settings.autoCopyFormat = e.target.value;
    store.set({ settings: state.settings });
  });
  $("lowercaseHex").addEventListener("change", (e) => {
    state.settings.lowercaseHex = e.target.checked;
    store.set({ settings: state.settings });
    renderAll();
    renderHistory();
    renderSaved();
  });

  // ---------- Init ----------
  async function init() {
    const data = await store.get(["history", "saved", "settings", "lastColor"]);
    if (Array.isArray(data.history)) state.history = data.history;
    if (Array.isArray(data.saved)) state.saved = data.saved;
    if (data.settings) Object.assign(state.settings, data.settings);
    if (data.lastColor) state.color = data.lastColor;

    $("autoCopy").checked = state.settings.autoCopy;
    $("autoCopyFormat").value = state.settings.autoCopyFormat;
    $("lowercaseHex").checked = state.settings.lowercaseHex;

    renderAll();
    renderHistory();
    renderSaved();
  }

  // Persist last color on changes.
  const _renderAll = renderAll;
  renderAll = function () {
    _renderAll();
    store.set({ lastColor: state.color });
  };

  init();
})();
