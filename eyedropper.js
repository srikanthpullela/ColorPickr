// eyedropper.js — injected on demand. Shows a custom magnifier loupe that is
// OFFSET from the pointer (so the crosshair/cursor stays visible), reads colors
// from a screenshot of the page, and reports the picked color back to the panel.
(() => {
  "use strict";
  if (window.__cpInit) {
    // Already initialized in this page; just (re)arm via the message listener.
    return;
  }
  window.__cpInit = true;

  let active = false;

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === "CP_START") start(msg.img);
  });

  function rgbToHex(r, g, b) {
    const h = (n) => n.toString(16).padStart(2, "0");
    return "#" + h(r) + h(g) + h(b);
  }

  function start(imgUrl) {
    if (active) return;
    active = true;
    const img = new Image();
    img.onload = () => build(img);
    img.onerror = () => fail();
    img.src = imgUrl;
  }

  function fail() {
    active = false;
    chrome.runtime.sendMessage({ type: "CP_FAIL" });
  }

  function build(img) {
    // Screenshot -> readable canvas.
    const shot = document.createElement("canvas");
    shot.width = img.naturalWidth;
    shot.height = img.naturalHeight;
    const sctx = shot.getContext("2d", { willReadFrequently: true });
    sctx.drawImage(img, 0, 0);
    const scaleX = shot.width / window.innerWidth;
    const scaleY = shot.height / window.innerHeight;

    // Full-screen overlay.
    const overlay = document.createElement("div");
    const os = overlay.style;
    os.position = "fixed"; os.left = 0; os.top = 0; os.right = 0; os.bottom = 0;
    os.zIndex = "2147483647"; os.cursor = "none"; os.margin = 0;
    os.background = "transparent";

    // Crosshair at the exact pointer (always visible; loupe is offset away).
    const cross = document.createElement("div");
    const cs = cross.style;
    cs.position = "fixed"; cs.width = "22px"; cs.height = "22px";
    cs.marginLeft = "-11px"; cs.marginTop = "-11px";
    cs.border = "1.5px solid #fff"; cs.borderRadius = "50%";
    cs.boxShadow = "0 0 0 1.5px rgba(0,0,0,.6), inset 0 0 0 1px rgba(0,0,0,.35)";
    cs.pointerEvents = "none"; cs.boxSizing = "border-box";
    const dot = document.createElement("div");
    const ds = dot.style;
    ds.position = "absolute"; ds.left = "50%"; ds.top = "50%";
    ds.width = "2px"; ds.height = "2px"; ds.marginLeft = "-1px"; ds.marginTop = "-1px";
    ds.background = "#fff"; ds.boxShadow = "0 0 0 1px rgba(0,0,0,.7)";
    cross.appendChild(dot);

    // Loupe (zoomed pixels) — offset from the pointer.
    const ZOOM = 11, CELLS = 15, ISIZE = ZOOM * CELLS; // inner canvas px
    const loupe = document.createElement("div");
    const ls = loupe.style;
    ls.position = "fixed"; ls.width = ISIZE + "px"; ls.height = ISIZE + "px";
    ls.borderRadius = "50%"; ls.overflow = "hidden"; ls.pointerEvents = "none";
    ls.border = "3px solid #fff";
    ls.boxShadow = "0 8px 28px rgba(0,0,0,.45), 0 0 0 1px rgba(0,0,0,.5)";
    ls.boxSizing = "content-box";
    const lcan = document.createElement("canvas");
    lcan.width = ISIZE; lcan.height = ISIZE;
    lcan.style.display = "block"; lcan.style.imageRendering = "pixelated";
    const lctx = lcan.getContext("2d");
    lctx.imageSmoothingEnabled = false;
    loupe.appendChild(lcan);

    // Hex label pill under the loupe.
    const label = document.createElement("div");
    const lbs = label.style;
    lbs.position = "fixed"; lbs.pointerEvents = "none";
    lbs.font = "600 12px ui-monospace, Menlo, monospace";
    lbs.padding = "4px 9px"; lbs.borderRadius = "999px";
    lbs.border = "2px solid #fff"; lbs.boxShadow = "0 4px 14px rgba(0,0,0,.4)";
    lbs.whiteSpace = "nowrap"; lbs.transform = "translateX(-50%)";

    overlay.appendChild(cross);
    overlay.appendChild(loupe);
    overlay.appendChild(label);
    document.documentElement.appendChild(overlay);

    let curHex = "#000000";

    function colorAt(cx, cy) {
      const sx = Math.max(0, Math.min(shot.width - 1, Math.round(cx * scaleX)));
      const sy = Math.max(0, Math.min(shot.height - 1, Math.round(cy * scaleY)));
      const d = sctx.getImageData(sx, sy, 1, 1).data;
      return { r: d[0], g: d[1], b: d[2], sx, sy };
    }

    function draw(cx, cy) {
      const { r, g, b, sx, sy } = colorAt(cx, cy);
      curHex = rgbToHex(r, g, b);
      const half = (CELLS - 1) / 2;
      lctx.clearRect(0, 0, ISIZE, ISIZE);
      lctx.imageSmoothingEnabled = false;
      lctx.drawImage(shot, sx - half, sy - half, CELLS, CELLS, 0, 0, ISIZE, ISIZE);
      // pixel grid
      lctx.strokeStyle = "rgba(0,0,0,.12)"; lctx.lineWidth = 1;
      for (let i = 1; i < CELLS; i++) {
        lctx.beginPath(); lctx.moveTo(i * ZOOM + .5, 0); lctx.lineTo(i * ZOOM + .5, ISIZE); lctx.stroke();
        lctx.beginPath(); lctx.moveTo(0, i * ZOOM + .5); lctx.lineTo(ISIZE, i * ZOOM + .5); lctx.stroke();
      }
      // center cell highlight (the exact sampled pixel)
      const c0 = half * ZOOM;
      lctx.strokeStyle = "#000"; lctx.lineWidth = 3; lctx.strokeRect(c0 - 1, c0 - 1, ZOOM + 2, ZOOM + 2);
      lctx.strokeStyle = "#fff"; lctx.lineWidth = 1.5; lctx.strokeRect(c0 - .25, c0 - .25, ZOOM + .5, ZOOM + .5);

      // position crosshair at pointer
      cross.style.left = cx + "px"; cross.style.top = cy + "px";

      // place loupe offset from pointer, flipping near screen edges
      const gap = 18;
      const W = ISIZE + 6, H = ISIZE + 6;
      let lx = cx + gap, ly = cy + gap;
      if (lx + W > window.innerWidth) lx = cx - gap - W;
      if (ly + H > window.innerHeight - 26) ly = cy - gap - H;
      if (lx < 0) lx = cx + gap;
      if (ly < 0) ly = cy + gap;
      loupe.style.left = lx + "px"; loupe.style.top = ly + "px";

      // label
      const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) > 150;
      label.textContent = curHex.toUpperCase();
      label.style.background = curHex;
      label.style.color = light ? "#111" : "#fff";
      label.style.left = (lx + W / 2) + "px";
      label.style.top = (ly + H + 6) + "px";
    }

    function onMove(e) { draw(e.clientX, e.clientY); }
    function onClick(e) {
      e.preventDefault(); e.stopPropagation();
      chrome.runtime.sendMessage({ type: "CP_RESULT", hex: curHex });
      cleanup();
    }
    function onKey(e) { if (e.key === "Escape") { e.preventDefault(); cancel(); } }
    function onCtx(e) { e.preventDefault(); cancel(); }
    function block(e) { e.preventDefault(); }

    function cleanup() {
      active = false;
      overlay.removeEventListener("mousemove", onMove);
      overlay.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKey, true);
      overlay.removeEventListener("contextmenu", onCtx, true);
      overlay.removeEventListener("wheel", block, { passive: false });
      overlay.remove();
    }
    function cancel() { chrome.runtime.sendMessage({ type: "CP_CANCEL" }); cleanup(); }

    overlay.addEventListener("mousemove", onMove);
    overlay.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKey, true);
    overlay.addEventListener("contextmenu", onCtx, true);
    overlay.addEventListener("wheel", block, { passive: false });

    // initial draw at center
    draw(window.innerWidth / 2, window.innerHeight / 2);
  }
})();
