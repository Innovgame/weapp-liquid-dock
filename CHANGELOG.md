# Changelog

All notable changes to this project will be documented in this file.

## [1.0.0] - 2026-12-24

### Added
- Standalone WeChat Mini Program starter template and reusable `<liquid-dock>` component (`src/components/liquid-dock/`).
- 1:1 `Kyant0/AndroidLiquidGlass` WebGL optical fragment shader (`circleMap` convex refraction, 7-band 4-corner chromatic dispersion, outer floating `Shadow(alpha=p)`, quadratic `InnerShadow`, 45° specular rim, `InteractiveHighlight`, and analytical `smin` Metaball `+` bridge).
- 6-channel decoupled spring physics engine (`pos`, `bloom`, asymmetric `scaleX`/`scaleY`, `squish`, `shellShift`, `glow`) with zero idle `rAF`.
- Dynamic multi-tab support (2–5 tabs), pluggable Canvas 2D icon registry (`registerLiquidIcon`), optional right `+` FAB (`show-action`), and declarative crystal-glass quick menu with continuous `blur(0px ↔ 12px)` optical defocus.
- Zero-IPC single-shell pane switching (`shell.wxs`) and 120Hz touchmove coalescing (`gesture.wxs`).
- Browser-ready interactive optical & defocus HTML playgrounds (`playground/`).
- Vitest physics, WXS VM, and WeChat WXSS anti-regression test suites (`tests/`).
