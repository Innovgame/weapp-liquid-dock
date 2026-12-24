# Architecture & WeChat Production Pitfalls

This document summarizes the rendering architecture behind `weapp-liquid-dock` and the WeChat Mini Program (`WebView` + native same-layer `<canvas type="webgl">`) pitfalls solved during pixel-by-pixel verification on iOS and WeChat DevTools.

---

## 1. Three-Layer Hybrid Architecture

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Backdrop Frosting Shell** | CSS `.tab-set::before` + `.quick-plus-shell` (`backdrop-filter: blur(8px) saturate(150%)`) | Real frosted blur of live page content beneath the dock (WebGL cannot read underlying WXML pixels). |
| **Optical Liquid Glass** | Same-layer `<canvas type="webgl">` (`liquid-gl.ts`) + 6-channel springs (`liquid-physics.ts`) | Resting 10% surface tint, `circleMap` convex lens refraction, 7-band 4-corner chromatic dispersion, outer floating `Shadow(alpha=p)`, smooth quadratic `InnerShadow`, 45° specular rim, `InteractiveHighlight`, and analytical `smin` Metaball `+` bridge. |
| **Interaction, Accessibility & Fallback** | WXS (`gesture.wxs`, `shell.wxs`) + semantic `<button aria-role="tab">` | 120Hz touchmove coalescing, zero-IPC same-frame view-layer pane swap, VoiceOver semantics, and instant fallback for `solid` material, `prefers-reduced-transparency`, `prefers-reduced-motion`, or unsupported WebGL. |

---

## 2. Optical Shader Breakdown (`liquid-gl.ts`)

1. **Resting Early-Out (`b <= 0.002`)**
   - Skips refraction, dispersion, and shadow loops completely when settled.
   - Renders the resting 10% capsule tint (`Black @ 0.10` in Light Mode / `White @ 0.10` in Dark Mode).
2. **Dynamic Convex Lens (`circleMap`)**
   - Uses a signed distance field `sd(p, halfSize)` for the floating capsule and `mF(p)` (`smin` smooth union) when approaching the `+` orb.
   - Computes analytical normals `n = normalize(mix(normalize(px - uPC), grad(ce, uOH), h))` so the concave Metaball saddle has continuous refraction and specular highlight without dark seams.
   - Evaluates 7-band chromatic dispersion along tangential corner vectors, clamped to `[-1, 1]` to prevent overshoot around the `+` orb.
3. **Light Mode Floating Realism**
   - Draws an outer soft drop shadow `Shadow(alpha = p)` on `mF(px - vec2(0, 3.5))` so the transparent droplet floats over bright `#F2F2F7` / `#FFFFFF` backgrounds instead of looking like a flat gray ring.
   - Uses quadratic falloff for `InnerShadow` (`q * q`) combined with a bright pure-white 45° specular rim.
4. **GPU Efficiency**
   - `antialias: false` (SDF already provides analytic smoothstep AA, saving 4× MSAA renderbuffer + tile resolve).
   - `dpr` capped at `2.0` (~56% less fill-rate & VRAM on 3× iPhone Pro displays with identical sharpness).
   - Offscreen 2D pixel cache (`dockPixelCache`) shared across instances per `(geometry, tabs, theme, accent)`.
   - Zero idle `requestAnimationFrame`: the loop stops automatically once all 6 springs settle (`<= 680ms`).

---

## 3. Hard-Won WeChat Mini Program Pitfalls (Already Fixed)

### Pitfall A: Parent `opacity < 1` Kills Child `backdrop-filter` (Backdrop Root Isolation)
- **Symptom**: On the first 1–3 frames after tapping `+`, text behind the TabBar suddenly flashes sharp (blur drops from `8px` → `0px`) before becoming blurred again.
- **Root Cause**: Per W3C Filter Effects Level 2 & iOS WebKit `CABackdropLayer`, setting `opacity: 0.88` on `.tab-set` establishes a **Backdrop Root**, cutting off `.tab-set::before`'s ability to sample pixels outside `.tab-set`.
- **Fix**: Never put `opacity < 1` on `.tab-set.tab-set-inert`. Apply fade-out directly on `.tab-set::before`. Guarded automatically by `tests/dock-invariants.test.ts`.

### Pitfall B: WebGL ↔ DOM Swap Causes Label Jump & Font AA Flicker
- **Symptom**: Switching from WebGL to DOM text when opening the `+` overlay causes labels to jump vertically (`2.25px` / `6.75` physical px) or subtly change glyph hinting.
- **Root Cause**: CoreText DOM rendering vs OffscreenCanvas 2D rasterization differ slightly across iOS versions and dynamic font sizes, and iOS same-layer `<canvas type="webgl">` cannot be blurred cleanly by a CSS `backdrop-filter` overlay above it.
- **Fix**:
  1. Synchronize inner inset (`border: 1px + padding: 4px = 5px`) and fixed `12px` label line-box between CSS and WebGL.
  2. Never reveal DOM tab labels in WebGL mode when opening `+` — instead smoothly fade the WebGL canvas via uniform `uO` (`fadeGl`, `140ms` cubic-out with early-stop) together with `.tab-set::before`, keeping idle expansion at 0 `rAF`.

### Pitfall C: First-Frame Full-Blur Ghosting & Nested `backdrop-filter` Recycle Flicker
- **Symptom**: Mounting `.quick-backdrop` with static `backdrop-filter: blur(10px)` + `opacity: 0 → 1` causes double-exposure ghosting at `16–48ms`; stacking `backdrop-filter` on 14 child pills causes brightness jumps when WebKit recycles animation layers.
- **Fix**:
  1. Interpolate `backdrop-filter: blur(0px) ↔ blur(12px)` directly inside `@keyframes qm-backdrop-in` / `qm-backdrop-out`.
  2. Remove nested `backdrop-filter` on quick-menu pills (`--qm-pill-blur: none`, `--qm-micro-blur: none`) and craft crystal-glass depth via specular inset borders & gradients.

### Pitfall D: `+` Orb Double-Ring Ghosting During Metaball Merge
- **Symptom**: Expanding WebGL `uPR` beyond the CSS `.quick-plus-shell` radius creates a visible 2px concentric double ring.
- **Fix**: Lock WebGL `uPR` strictly equal to `.quick-plus-shell`'s radius (`plus.width / 2`) and morph `+ ↔ ×` cleanly via matching `2.35px` stroke width + color keyframe transition (`qm-icon-open` / `qm-icon-close`).
