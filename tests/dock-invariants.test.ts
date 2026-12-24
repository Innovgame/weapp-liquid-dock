import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("WeChat Liquid Dock anti-regression invariants", () => {
    it("prevents Backdrop Root blur drop, nested quick-pill blur, and WebGL-to-DOM text swaps", async () => {
        const wxss = await readFile("src/components/liquid-dock/index.wxss", "utf8");

        // 1. .tab-set.tab-set-inert MUST NOT declare opacity (otherwise parent opacity < 1 creates
        //    a W3C/WebKit Backdrop Root that kills .tab-set::before's backdrop-filter blur).
        const inertMatch = wxss.match(/\.tab-set\.tab-set-inert\s*\{([^}]*)\}/);
        expect(inertMatch).not.toBeNull();
        expect(inertMatch![1]).not.toMatch(/\bopacity\s*:/);

        // 2. Continuous optical defocus keyframes MUST interpolate blur(0px) <-> blur(12px).
        expect(wxss).toMatch(/@keyframes\s+qm-backdrop-in[\s\S]*blur\(0px\)[\s\S]*blur\(12px\)/);
        expect(wxss).toMatch(/@keyframes\s+qm-backdrop-out[\s\S]*blur\(12px\)[\s\S]*blur\(0px\)/);

        // 3. Quick menu pills MUST NOT stack a second backdrop-filter above .quick-backdrop.
        expect(wxss).toContain("--qm-micro-blur: none;");
        expect(wxss).toContain("--qm-pill-blur: none;");

        // 4. WebGL mode MUST NEVER reveal DOM tab labels when quick menu opens (zero text jump).
        expect(wxss).not.toMatch(/\.phone-nav\.phone-nav-quick\s+\.tab-set-gl\s+\.tab-item-label/);
    });

    it("enforces WeChat style:v2 component WXSS selector discipline (no bare tag selectors)", async () => {
        for (const file of [
            "src/components/liquid-dock/index.wxss",
            "src/components/liquid-dock/icons.wxss"
        ]) {
            const raw = await readFile(file, "utf8");
            const stripped = raw
                .replace(/\/\*[\s\S]*?\*\//g, "")
                .replace(/@import[^;]+;/g, "")
                .replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");

            const ruleHeaders = [...stripped.matchAll(/(^|[{}])\s*([^{}@;]+?)\s*\{/g)]
                .map((m) => m[2]!.trim())
                .filter((h) => h.length > 0 && !h.startsWith("@"));

            for (const header of ruleHeaders) {
                for (const selector of header.split(",")) {
                    const trimmed = selector.trim();
                    if (!trimmed) continue;
                    // Every compound segment in component WXSS must start with ., :, or # (never a bare tag like `button` or `view`).
                    const tokens = trimmed.split(/[\s>+~]+/).filter(Boolean);
                    for (const token of tokens) {
                        expect(token, `Disallowed bare tag selector "${token}" in ${file}`).toMatch(/^[.:#]/);
                    }
                }
            }
        }
    });
});
