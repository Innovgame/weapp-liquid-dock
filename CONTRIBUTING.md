# Contributing to `weapp-liquid-dock`

Thank you for helping improve `weapp-liquid-dock`!

## Development Setup

```bash
pnpm install
pnpm dev       # watches src/ and rebuilds dist/ continuously
```

Open the repository root in **WeChat DevTools** (`project.config.json` points `miniprogramRoot` to `dist/`).

## Before Submitting a Pull Request

Run the full local verification suite:

```bash
pnpm verify
```

This checks:
1. Strict TypeScript type checking (`pnpm typecheck`)
2. 6-channel spring physics, WXS VM, and WXSS invariant tests (`pnpm test`)
3. Production esbuild compilation (`pnpm build`)
4. Build artifact completeness & component runtime size budget (`pnpm check:dist`)

## Engineering Guardrails

- **Zero business coupling**: Keep `src/components/liquid-dock/` completely generic and reusable for any Mini Program.
- **WeChat `style: v2` component selector safety**: Never use bare element/tag selectors (e.g. `button`, `view`) inside `src/components/liquid-dock/*.wxss`.
- **Backdrop Root protection**: Never apply `opacity < 1` to `.tab-set.tab-set-inert`; fade `.tab-set::before` directly instead.
- **No nested `backdrop-filter`**: Quick-menu pills sit above `.quick-backdrop` and must keep `--qm-pill-blur: none` / `--qm-micro-blur: none`.
- **Zero idle `rAF`**: Ensure every animation path settles cleanly and stops calling `requestAnimationFrame`.

## Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):
- `feat: ...`
- `fix: ...`
- `perf: ...`
- `docs: ...`
- `ci: ...`
- `test: ...`
