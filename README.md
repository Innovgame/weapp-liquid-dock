# weapp-liquid-dock

[中文文档](./README.zh-CN.md) · [Architecture & WeChat Pitfalls](./docs/architecture.md)

An open-source **iOS 26 Liquid Glass floating TabBar, Metaball `+` bridge, and continuous optical defocus quick-menu** starter template & reusable component for native **WeChat Mini Programs** (`WebView` + same-layer WebGL).

Optical shader and spring physics ported 1:1 from [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass), battle-tested and pixel-calibrated for WeChat iOS WKWebView & WeChat DevTools.

---

## Features

- **1:1 Liquid Glass WebGL Optics (`liquid-gl.ts`)**
  - Resting early-out (`b <= 0.002`) with 10% surface tint and zero idle GPU cost
  - `circleMap` convex lens refraction (`lens(10p, 14p)`) + bounded 7-band 4-corner chromatic dispersion
  - Outer floating `Shadow(alpha=p)` + quadratic `InnerShadow` + 45° specular rim + `InteractiveHighlight`
  - **Analytical `smin` Metaball `+` bridge**: drag past the rightmost tab to merge smoothly with the floating `+` orb
- **6-Channel Decoupled Spring Physics (`liquid-physics.ts`)**
  - Independent springs for `pos`, `bloom`, asymmetric jelly `scaleX / scaleY` (`ζ = 0.6 / 0.7`), velocity `squish` (stretch in motion + braking squash), `shellShift` parallax, and `glow`
  - Arrival-gated release, flick momentum carry, rubber-band overscroll, same-tab pulse, and automatic zero-`rAF` sleep (`<= 680ms`)
- **Crystal Quick Menu with Continuous Optical Defocus**
  - `@keyframes` continuous `backdrop-filter: blur(0px) ↔ blur(12px)` (eliminates first-frame double-exposure ghosting)
  - Zero nested `backdrop-filter` on child pills, zero WebGL↔DOM text jump (`uO` smooth fade), and Backdrop Root protection
- **Zero-IPC Single-Shell Architecture (`shell.wxs` + `gesture.wxs`)**
  - Same-frame view-layer pane switching without `wx.switchTab` flashes
  - 120Hz `touchmove` coalescing + fast-tap deduplication on `touchend`
- **Declarative & Reusable**
  - Dynamic 2–5 tabs, 8 built-in solid icons + custom Canvas icon hook (`registerLiquidIcon`), Light / Dark / System themes, 3 accent presets, Solid / `prefers-reduced-motion` / `prefers-reduced-transparency` fallbacks, and toggleable `+` FAB (`show-action`)
- **Zero-Build Browser Playgrounds (`playground/`)**
  - Open `playground/liquid-bottom-tabs.html` or `playground/quick-menu-defocus.html` directly in your browser to inspect shaders, springs, and frame-by-frame defocus

---

## Quick Start

```bash
pnpm install
pnpm build        # builds WeChat Mini Program into dist/
pnpm test         # runs physics, WXS VM, and anti-regression tests
pnpm typecheck    # runs strict TypeScript checking
```

Then open this repository folder in **WeChat DevTools** (`project.config.json` already points `miniprogramRoot` to `dist/`).
For live development with file watching:

```bash
pnpm dev
```

---

## Using `<liquid-dock>` in Another Mini Program

1. Copy `src/components/liquid-dock/`, `src/config/dock.ts`, `src/services/haptics.ts`, and `src/styles/tokens.wxss` (+ `reset.wxss`) into your Mini Program.
2. Register the component in your page's `index.json`:

```json
{
    "navigationStyle": "custom",
    "disableScroll": true,
    "usingComponents": {
        "liquid-dock": "/components/liquid-dock/index"
    }
}
```

3. Bind your tabs, theme classes, and events in WXML:

```xml
<liquid-dock
    tabs="{{tabs}}"
    active-tab="{{activeTab}}"
    show-action="{{true}}"
    quick-menu="{{quickMenu}}"
    appearance-classes="{{appearanceClasses}}"
    accent-light="#007aff"
    accent-dark="#0a84ff"
    shell-mode="{{true}}"
    bind:change="onTabBarChange"
    bind:action="onDockAction"
    bind:dockrect="onDockRect"
    bind:inert="onDockInert"
/>
```

### Component Props

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `tabs` | `DockTabItem[]` | 4 demo tabs | 2–5 tabs (`{ id, label, icon, path? }`) |
| `active-tab` | `string` | first tab id | Currently active tab ID |
| `show-action` | `boolean` | `true` | Enable/disable the right `+` FAB, Metaball bridge, and quick menu |
| `quick-menu` | `QuickMenuConfig` | demo actions | Declarative tag cloud, tonal stack, pair buttons, and primary CTA |
| `appearance-classes` | `string` | `"ld-theme ld-accent-blue"` | Theme/material classes (`ld-theme-light`, `ld-theme-dark`, `ld-material-solid`, `ld-accent-*`) |
| `accent-light` / `accent-dark` | `string` | `#007aff` / `#0a84ff` | Active tint & `+` color synced into WebGL offscreen textures |
| `shell-mode` | `boolean` | `true` | `true` for zero-IPC single-shell; `false` falls back to `wx.switchTab` |
| `sheet-count` | `number` | `0` | Hides the dock cleanly when modal sheets (`> 0`) are open |

### Custom Canvas Icons

Register custom 24×24 Canvas 2D icon drawers before first render:

```ts
import { registerLiquidIcon } from "./components/liquid-dock/liquid-gl";

registerLiquidIcon("rocket", (ctx, cx, cy) => {
    ctx.save();
    ctx.translate(cx - 12, cy - 12);
    // Draw your 24x24 silhouette path here
    ctx.restore();
});
```

---

## Project Structure

```text
weapp-liquid-dock/
├── src/
│   ├── app.ts / app.json / app.wxss        # Minimal Mini Program entry + theme.json
│   ├── config/dock.ts                      # Declarative tabs, quick menu & accent presets
│   ├── services/                           # Theme helper & safe haptics wrapper
│   ├── styles/                             # Design tokens (Light/Dark/Solid) & base reset
│   ├── components/liquid-dock/             # Decoupled reusable Liquid Dock component
│   │   ├── liquid-gl.ts                    # WebGL optical shader + icon painter + 2x pixel cache
│   │   ├── liquid-physics.ts               # 6-channel decoupled spring physics engine
│   │   ├── gesture.wxs                     # 120Hz touchmove coalescing + DOM fallback gestures
│   │   ├── index.ts / .wxml / .wxss / .json
│   │   └── icons.wxss                      # 1:1 SVG mask icons for DOM/reduced-motion fallback
│   └── pages/index/                        # Interactive showcase + single-shell 0-IPC template
│       └── shell.wxs                       # Same-frame view-layer pane switcher
├── playground/                             # Standalone browser HTML optical & defocus sandboxes
├── tests/                                  # Vitest physics, WXS VM, and WXSS invariant tests
├── docs/architecture.md                    # Deep dive into shaders & WeChat iOS pitfalls
└── scripts/build.mjs                       # Lightweight zero-bloat esbuild bundler
```

---

## Platform Boundary

WeChat Mini Program `<canvas type="webgl">` cannot sample underlying WXML page pixels directly (unlike Android `RenderEffect`). Background frosted blur is provided by native CSS `backdrop-filter: blur(8px) saturate(150%)`, while all foreground optics (icon/label refraction, 7-band chromatic dispersion, quadratic inner shadow, floating drop shadow, `InteractiveHighlight`, Metaball `+` bridge, and all 6 springs) run in WebGL at 60–120Hz.

---

## Credits & License

- Optical & spring design inspired by Apple iOS 26 Liquid Glass and [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass).
- Released under the [MIT License](./LICENSE).
