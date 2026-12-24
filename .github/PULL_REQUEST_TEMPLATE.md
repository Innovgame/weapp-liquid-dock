## Summary

<!-- Briefly describe what this PR changes and why. -->

## Type of Change

- [ ] Bug fix (non-breaking change)
- [ ] New feature (non-breaking change)
- [ ] Optical / shader / physics tuning
- [ ] Documentation / Playground / CI update

## Verification Checklist

- [ ] `pnpm verify` passes locally (`typecheck` + `test` + `build` + `check:dist`)
- [ ] Component WXSS uses class/pseudo selectors only (no bare tag selectors)
- [ ] `.tab-set.tab-set-inert` does not introduce `opacity < 1` (Backdrop Root protection)
- [ ] Zero idle `rAF` once spring animations settle
- [ ] Checked visually in WeChat DevTools (Light & Dark) if UI/shader changed
