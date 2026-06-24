// color.js — color math + parsing utilities (no dependencies).
// Internal canonical model: { h: 0-360, s: 0-100, v: 0-100, a: 0-1 }

const Chroma = (() => {
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const round = (n) => Math.round(n);

  // --- conversions ---
  function hsvToRgb(h, s, v) {
    s /= 100; v /= 100;
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return {
      r: round((r + m) * 255),
      g: round((g + m) * 255),
      b: round((b + m) * 255),
    };
  }

  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    const s = max === 0 ? 0 : (d / max) * 100;
    const v = max * 100;
    return { h: round(h), s: round(s), v: round(v) };
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    const l = (max + min) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    return { h: round(h), s: round(s * 100), l: round(l * 100) };
  }

  function rgbToCmyk(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const k = 1 - Math.max(r, g, b);
    if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
    const c = (1 - r - k) / (1 - k);
    const m = (1 - g - k) / (1 - k);
    const y = (1 - b - k) / (1 - k);
    return { c: round(c * 100), m: round(m * 100), y: round(y * 100), k: round(k * 100) };
  }

  const toHex2 = (n) => clamp(round(n), 0, 255).toString(16).padStart(2, "0");

  function rgbToHex(r, g, b) {
    return `#${toHex2(r)}${toHex2(g)}${toHex2(b)}`;
  }

  // --- parsing arbitrary user input ---
  function parse(input) {
    if (!input) return null;
    let str = String(input).trim().toLowerCase();

    // #RGB / #RGBA / #RRGGBB / #RRGGBBAA
    let m = str.match(/^#?([0-9a-f]{3,8})$/);
    if (m) {
      let hex = m[1];
      if (hex.length === 3 || hex.length === 4) {
        hex = hex.split("").map((c) => c + c).join("");
      }
      if (hex.length === 6 || hex.length === 8) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
        return fromRgb(r, g, b, a);
      }
    }

    // rgb()/rgba()
    m = str.match(/^rgba?\(([^)]+)\)$/);
    if (m) {
      const parts = m[1].split(/[,\/\s]+/).filter(Boolean);
      if (parts.length >= 3) {
        const r = parseChannel(parts[0], 255);
        const g = parseChannel(parts[1], 255);
        const b = parseChannel(parts[2], 255);
        const a = parts[3] != null ? parseAlpha(parts[3]) : 1;
        return fromRgb(r, g, b, a);
      }
    }

    // hsl()/hsla()
    m = str.match(/^hsla?\(([^)]+)\)$/);
    if (m) {
      const parts = m[1].split(/[,\/\s]+/).filter(Boolean);
      if (parts.length >= 3) {
        const h = parseFloat(parts[0]);
        const s = parseFloat(parts[1]);
        const l = parseFloat(parts[2]);
        const a = parts[3] != null ? parseAlpha(parts[3]) : 1;
        return fromHsl(h, s, l, a);
      }
    }

    // named colors via canvas-free lookup of common names
    if (NAMED[str]) return parse(NAMED[str]);

    return null;
  }

  function parseChannel(p, max) {
    if (p.includes("%")) return clamp((parseFloat(p) / 100) * 255, 0, 255);
    return clamp(parseFloat(p), 0, max);
  }
  function parseAlpha(p) {
    if (p.includes("%")) return clamp(parseFloat(p) / 100, 0, 1);
    return clamp(parseFloat(p), 0, 1);
  }

  function fromRgb(r, g, b, a = 1) {
    const { h, s, v } = rgbToHsv(r, g, b);
    return { h, s, v, a: clamp(a, 0, 1) };
  }
  function fromHsl(h, s, l, a = 1) {
    s /= 100; l /= 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return fromRgb((r + m) * 255, (g + m) * 255, (b + m) * 255, a);
  }

  // Build all string formats from a canonical color.
  function formats(color, { lowercaseHex = true } = {}) {
    const { h, s, v, a } = color;
    const { r, g, b } = hsvToRgb(h, s, v);
    const hsl = rgbToHsl(r, g, b);
    const cmyk = rgbToCmyk(r, g, b);
    let hex = rgbToHex(r, g, b);
    let hex8 = hex + toHex2(a * 255);
    if (!lowercaseHex) { hex = hex.toUpperCase(); hex8 = hex8.toUpperCase(); }
    const aStr = Math.round(a * 100) / 100;
    return {
      HEX: hex,
      HEX8: hex8,
      RGB: `rgb(${r}, ${g}, ${b})`,
      RGBA: `rgba(${r}, ${g}, ${b}, ${aStr})`,
      HSL: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
      HSLA: `hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, ${aStr})`,
      HSV: `hsv(${h}, ${s}%, ${v}%)`,
      CMYK: `cmyk(${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%)`,
      _rgb: { r, g, b },
    };
  }

  // Relative luminance — to choose readable text over a swatch.
  function isLight(color) {
    const { r, g, b } = hsvToRgb(color.h, color.s, color.v);
    const srgb = [r, g, b].map((c) => {
      c /= 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    const lum = 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
    return lum > 0.55;
  }

  const NAMED = {
    black: "#000000", white: "#ffffff", red: "#ff0000", green: "#008000",
    blue: "#0000ff", yellow: "#ffff00", cyan: "#00ffff", magenta: "#ff00ff",
    gray: "#808080", grey: "#808080", orange: "#ffa500", purple: "#800080",
    pink: "#ffc0cb", brown: "#a52a2a", lime: "#00ff00", navy: "#000080",
    teal: "#008080", silver: "#c0c0c0", gold: "#ffd700", transparent: "#00000000",
  };

  return { hsvToRgb, rgbToHsv, rgbToHex, parse, fromRgb, fromHsl, formats, isLight, clamp };
})();
