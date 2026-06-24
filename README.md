# ColorPickr — Color Picker & Eyedropper

A fast, modern color picker and eyedropper for Chrome. Pick any color from any
page with a precision magnifier, get every format (HEX, RGB, HSL, HSV, CMYK),
copy instantly, and keep a persistent history and saved palette.

## Features

- **Magnifier eyedropper** — a zoomed loupe with a crosshair sits beside your
  cursor so you pick the exact pixel.
- **Every color format** — HEX, HEX8, RGB, RGBA, HSL, HSLA, HSV, CMYK.
- **One-click copy** — tap any value to copy it.
- **Interactive picker** — saturation/value field plus hue and alpha sliders.
- **Persistent history** — every picked color is saved with its HEX and RGB.
- **Saved palette** — star colors to build a reusable palette.
- **Modern UI** — clean glassmorphism dark theme, lives in Chrome's side panel.

## Install (developer / unpacked)

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this folder.
4. Pin **ColorPickr** to the toolbar and click it to open the side panel.

## Privacy

ColorPickr collects **no data**. Everything (history, palette, preferences) is
stored locally on your device and never leaves your browser. See
[PRIVACY_POLICY.md](PRIVACY_POLICY.md).

## Development

Toolbar icons are generated from a real open-source eyedropper outline
(Phosphor Icons, MIT) filled with a rainbow gradient:

```bash
node make-icons.js
```

## License

MIT
