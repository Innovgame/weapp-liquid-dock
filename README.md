<div align="center">

# weapp-liquid-dock

**iOS 26 Liquid Glass Floating TabBar, Metaball `+` Bridge & Continuous Optical Defocus Quick Menu for Native WeChat Mini Programs**

[![CI](https://github.com/Innovgame/weapp-liquid-dock/actions/workflows/ci.yml/badge.svg)](https://github.com/Innovgame/weapp-liquid-dock/actions/workflows/ci.yml)
[![Playground](https://img.shields.io/badge/Live%20Playground-GitHub%20Pages-007aff?style=flat)](https://innovgame.github.io/weapp-liquid-dock/)
[![License: MIT](https://img.shields.io/badge/License-MIT-24b452.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6.svg)](./tsconfig.json)
[![Platform](https://img.shields.io/badge/WeChat%20Mini%20Program-WebView%20%2B%20WebGL-07c160.svg)](./docs/architecture.md)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)

**English** · [简体中文](./README.zh-CN.md) · [Interactive Playground](https://innovgame.github.io/weapp-liquid-dock/) · [Architecture & Pitfalls](./docs/architecture.md)

</div>

---

## Highlights

- **1:1 Liquid Glass WebGL Optical Pipeline** — Ported from [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass): `circleMap` convex lens refraction (`lens(10p, 14p)`), bounded 7-band 4-corner chromatic dispersion, outer floating `Shadow(alpha=p)`, quadratic `InnerShadow`, 45° specular rim, `InteractiveHighlight`, and resting early-out (`b <= 0.002`).
- **Analytical `smin` Metaball `+` Bridge** — Dragging the droplet past the rightmost tab smoothly pulls a liquid meniscus bridge into the floating `+` orb with continuous analytical normals and zero double-ring ghosting.
- **6-Channel Decoupled Spring Physics** — Independent springs (`pos`, `bloom`, asymmetric jelly `scaleX / scaleY`, velocity `squish`, `shellShift`, `glow`) with arrival-gated release, flick velocity carry, rubber-band overscroll, same-tab tactile pulse, and **0 idle `rAF`** once settled (`<= 680ms`).
- **Continuous Optical Defocus Quick Menu** — Smooth `@keyframes` `backdrop-filter: blur(0px) ↔ blur(12px)` transition, zero nested pill blur flicker, zero WebGL↔DOM text jump (`uO` fade), and strict W3C/WebKit Backdrop Root protection.
- **Zero-IPC Single-Shell Architecture** — View-layer `shell.wxs` swaps panes on the exact touch release frame without `wx.switchTab` latency, paired with 120Hz `touchmove` coalescing in `gesture.wxs`.
- **Drop-In & Production-Ready** — Supports 2–5 dynamic tabs, 8 built-in solid vector icons + custom Canvas icon registration, Light / Dark / System themes, 3 accent presets, optional `+` FAB (`show-action`), and automatic fallbacks for Solid Mode, `prefers-reduced-transparency`, and `prefers-reduced-motion`.

---

## Interactive Browser Playground

Test the WebGL refraction shader, spring dynamics, and frame-by-frame defocus directly in Chrome/Safari with zero build step:

- **Online Demo (GitHub Pages)**: [innovgame.github.io/weapp-liquid-dock](https://innovgame.github.io/weapp-liquid-dock/)
- **Local Files**:
  - [`playground/index.html`](./playground/index.html) — Playground launcher
  - [`playground/liquid-bottom-tabs.html`](./playground/liquid-bottom-tabs.html) — WebGL convex refraction, 7-band dispersion & 6-channel spring sandbox
  - [`playground/quick-menu-defocus.html`](./playground/quick-menu-defocus.html) — Frame-by-frame `blur(0 → 12px)` defocus vs static blur comparison

---

## Why `weapp-liquid-dock`?

| Capability | Native `wx.switchTab` | CSS-Only Glass TabBar | **`weapp-liquid-dock`** |
| :--- | :---: | :---: | :---: |
| Convex lens refraction & 7-band dispersion | No | No | **Yes (WebGL SDF)** |
| Asymmetric jelly spring & flick inertia | No | Limited | **Yes (6 springs, ≤ 680ms)** |
| Right `+` Metaball liquid bridge | No | No | **Yes (Analytical `smin`)** |
| Zero-IPC same-frame tab switching | No (WebView swap) | Optional | **Yes (`shell.wxs`)** |
| Continuous `blur(0 → 12px)` quick overlay | No | Often ghosts | **Yes (0 ghosting / 0 jump)** |
| Idle power consumption | Low | Low | **0 `rAF` + 2× DPR cache** |
| Accessibility & Solid/Reduced-Motion fallback | Built-in | Manual | **Built-in automatic** |

---

## Architecture Overview

```mermaid
flowchart LR
    Touch["User Touch / Drag (120Hz)"] --> WXS["gesture.wxs + shell.wxs\n(Coalescing & 0-IPC Pane Swap)"]
    WXS --> Phys["liquid-physics.ts\n(6 Decoupled Springs)"]
    Phys --> GL["liquid-gl.ts\n(Same-Layer WebGL Canvas)"]
    Shell["CSS .tab-set::before\nbackdrop-filter: blur(8px)"] --> Comp["Final Composite\n60-120 FPS · 0 Idle rAF"]
    GL --> Comp
    Quick["Crystal Quick Menu\nblur(0 ↔ 12px) + uO Fade"] --> Comp
```

> Deep dive into shader math, 2× pixel calibration, and 4 WeChat iOS WKWebView pitfalls solved in production: **[docs/architecture.md](./docs/architecture.md)**

---

## 6-Channel Spring Physics Spec

| Channel | Stiffness `k` | Damping `c` | Damping Ratio `ζ` | Role |
| :--- | ---: | ---: | ---: | :--- |
| `pos` | `1000` | `63.25` | `1.00` | Critically damped tab tracking + `0.72×` flick velocity carry |
| `bloom` | `1000` | `63.25` | `1.00` | Instant optical lift with arrival-gated collapse |
| `scaleX` | `250` | `18.97` | `0.60` | Underdamped horizontal jelly expansion (`78 / 56`) |
| `scaleY` | `250` | `22.14` | `0.70` | Out-of-phase vertical jelly bounce |
| `squish` | `300` | `17.32` | `0.50` | Velocity stretch in motion + negative impact squash on braking |
| `shellShift` / `glow` | `300` | `34.64` / `17.32` | `1.00` / `0.50` | `±4px` outer dock parallax + `InteractiveHighlight` spotlight |

---

## Quick Start

### Prerequisites

- Node.js `>= 20` & `pnpm` `>= 10`
- [WeChat DevTools](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)

### Run Locally

```bash
git clone https://github.com/Innovgame/weapp-liquid-dock.git
cd weapp-liquid-dock

pnpm install
pnpm verify       # typecheck + unit/invariant tests + esbuild + dist budget check
```

1. Open the repository root folder in **WeChat DevTools** (`project.config.json` already points `miniprogramRoot` to `dist/`).
2. Use the built-in **Live Control Panel** on the Home tab to toggle Light/Dark/System themes, Liquid Glass vs Solid Fallback, Accent Colors, `+` FAB / Metaball Bridge, and 4 vs 3 Tabs in real time.
3. For continuous watch builds during development:

```bash
pnpm dev
```

---

## Drop-In Integration (3 Steps)

### 1. Copy the Decoupled Modules

Copy these zero-dependency files into your Mini Program (or download the pre-packaged component archive from [GitHub Releases](https://github.com/Innovgame/weapp-liquid-dock/releases)):

```text
src/components/liquid-dock/   # Reusable WebGL + WXS + WXSS component
src/config/dock.ts            # Tab & quick-menu TypeScript interfaces/presets
src/services/haptics.ts       # Safe wx.vibrateShort wrapper
src/styles/tokens.wxss        # Light / Dark / Solid CSS variables
src/styles/reset.wxss         # Minimal style:v2 button & box-sizing reset
```

Import the styles once in your `app.wxss`:

```css
@import "./styles/reset.wxss";
@import "./styles/tokens.wxss";
```

### 2. Register `<liquid-dock>` in Your Page

```json
{
    "navigationStyle": "custom",
    "disableScroll": true,
    "usingComponents": {
        "liquid-dock": "/components/liquid-dock/index"
    }
}
```

### 3. Bind Data & Events in WXML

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
| `active-tab` | `string` | first tab ID | Active tab identifier |
| `show-action` | `boolean` | `true` | Toggle the right `+` orb, Metaball bridge, and quick menu |
| `quick-menu` | `QuickMenuConfig` | demo menu | Declarative tag cloud, tonal stack, pair buttons, and primary CTA |
| `appearance-classes` | `string` | `"ld-theme ld-accent-blue"` | Theme/material/accent classes (`ld-theme-light`, `ld-theme-dark`, `ld-material-solid`, `ld-accent-*`) |
| `accent-light` | `string` | `"#007aff"` | Light-mode active tint & `+` color painted into WebGL texture |
| `accent-dark` | `string` | `"#0a84ff"` | Dark-mode active tint & `+` color painted into WebGL texture |
| `shell-mode` | `boolean` | `true` | `true` for zero-IPC single-shell; `false` calls `wx.switchTab` using `tab.path` |
| `sheet-count` | `number` | `0` | Pass `> 0` while modal sheets are visible to hide the dock |

### Component Events

| Event | Payload (`e.detail`) | Description |
| :--- | :--- | :--- |
| `bind:change` | `{ tab: string, index: number }` | Fired immediately on tap release or drag snap |
| `bind:action` | `{ action: string, label: string }` | Fired when a quick-menu pill is tapped |
| `bind:dockrect` | `{ left, top, width, height }` | Dock bounding rect for `shell.wxs` 0-IPC hit-testing |
| `bind:inert` | `{ inert: boolean }` | `true` while quick menu or modal sheet blocks tab switches |

### Custom Canvas Icons

Built-in icons: `home`, `compass`, `layers`, `user`, `grid`, `sparkles`, `bookmark`, `bell`.
Register custom 24×24 silhouettes before first mount:

```ts
import { registerLiquidIcon } from "./components/liquid-dock/liquid-gl";

registerLiquidIcon("rocket", (ctx, cx, cy) => {
    ctx.save();
    ctx.translate(cx - 12, cy - 12);
    // Draw your 24x24 Canvas 2D path here
    ctx.restore();
});
```

---

## CI/CD & Release Automation

This template ships with production-grade GitHub Actions workflows out of the box:

- **CI Verification ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml))**: Runs on every push and PR to `main` across Node `20` & `22` — executing strict `tsc --noEmit`, Vitest physics/WXS/WXSS invariant suites, `esbuild`, and `scripts/check-dist.mjs` (validating required artifacts & enforcing the component JS+WXS size budget with a Job Summary table).
- **Live Playground Deployment ([`.github/workflows/pages.yml`](./.github/workflows/pages.yml))**: Automatically publishes `playground/` to GitHub Pages whenever playground files change (enable *Settings → Pages → Source: GitHub Actions* once after pushing).
- **Automated Releases ([`.github/workflows/release.yml`](./.github/workflows/release.yml))**: Pushing a semver tag (`git tag v1.0.0 && git push origin v1.0.0`) runs full verification, packs both `weapp-liquid-dock-component-<tag>.zip/.tar.gz` and `weapp-liquid-dock-dist-<tag>.zip/.tar.gz`, and publishes a GitHub Release with auto-generated notes.
- **Dependabot ([`.github/dependabot.yml`](./.github/dependabot.yml))**: Keeps GitHub Actions and devDependencies up to date monthly.

---

## Project Structure

```text
weapp-liquid-dock/
├── .github/
│   ├── workflows/                          # ci.yml, pages.yml, release.yml
│   ├── ISSUE_TEMPLATE/                     # Structured bug & feature forms
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── dependabot.yml
├── src/
│   ├── app.ts / app.json / app.wxss        # Minimal Mini Program entry + theme.json
│   ├── config/dock.ts                      # Declarative tabs, accents & quick menu config
│   ├── services/                           # Theme helper & safe haptics wrapper
│   ├── styles/                             # Design tokens (Light/Dark/Solid) & base reset
│   ├── components/liquid-dock/             # Reusable drop-in Liquid Dock component
│   │   ├── liquid-gl.ts                    # WebGL SDF optical shader + 2× offscreen pixel cache
│   │   ├── liquid-physics.ts               # 6-channel decoupled spring physics engine
│   │   ├── gesture.wxs                     # 120Hz touchmove coalescing + DOM fallback gestures
│   │   ├── index.ts / .wxml / .wxss / .json
│   │   └── icons.wxss                      # 1:1 SVG mask icons for DOM/reduced-motion fallback
│   └── pages/index/                        # Interactive showcase + single-shell 0-IPC template
│       └── shell.wxs                       # Same-frame view-layer pane switcher
├── playground/                             # Zero-build browser optical & defocus sandboxes
├── tests/                                  # Vitest physics, WXS VM & WXSS invariant tests
├── docs/architecture.md                    # Shaders, calibration & WeChat iOS pitfalls guide
├── scripts/                                # build.mjs, check-dist.mjs, pack-release.mjs
└── project.config.json                     # Pre-configured for WeChat DevTools (miniprogramRoot: dist/)
```

---

## Platform Boundary

WeChat Mini Program `<canvas type="webgl">` cannot directly sample underlying WXML page pixels (unlike Android `RenderEffect`). Therefore:

- **Background frosted glass** is rendered natively by CSS `.tab-set::before` (`backdrop-filter: blur(8px) saturate(150%)`).
- **All foreground optics** (icon & label convex refraction, 7-band chromatic dispersion, outer floating drop shadow, quadratic inner shadow, 45° specular rim, `InteractiveHighlight`, analytical `smin` Metaball `+` bridge, and all 6 springs) run in WebGL at 60–120 FPS.

---

## Contributing & Acknowledgements

- Contributions are welcome! Please read **[CONTRIBUTING.md](./CONTRIBUTING.md)** and run `pnpm verify` before opening a PR.
- Optical refraction model & spring parameters inspired by Apple iOS 26 Liquid Glass and [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass).
- Licensed under the **[MIT License](./LICENSE)**.
