import { ACCENT_PRESETS, type AccentPreset } from "../config/dock";

export type ThemeMode = "system" | "light" | "dark";
export type MaterialMode = "glass" | "solid";

export interface AppearanceState {
    theme: ThemeMode;
    material: MaterialMode;
    accent: AccentPreset["id"];
    systemTheme: "light" | "dark";
}

export function readSystemTheme(): "light" | "dark" {
    try {
        if (typeof wx !== "undefined" && typeof wx.getAppBaseInfo === "function") {
            return wx.getAppBaseInfo().theme === "dark" ? "dark" : "light";
        }
    } catch {
        // ignore
    }
    return "light";
}

export function resolveTheme(state: AppearanceState): "light" | "dark" {
    if (state.theme === "dark") return "dark";
    if (state.theme === "light") return "light";
    return state.systemTheme;
}

export function buildAppearanceClasses(state: AppearanceState): string {
    const classes = ["ld-theme"];
    if (state.theme === "dark") classes.push("ld-theme-dark");
    else if (state.theme === "light") classes.push("ld-theme-light");
    if (state.material === "solid") classes.push("ld-material-solid");
    classes.push(`ld-accent-${state.accent}`);
    return classes.join(" ");
}

export function getAccentColors(accent: AccentPreset["id"]): { light: string; dark: string } {
    const preset = ACCENT_PRESETS[accent] ?? ACCENT_PRESETS.blue;
    return { light: preset.light, dark: preset.dark };
}

export function getTopInset(): number {
    try {
        if (typeof wx !== "undefined" && typeof wx.getWindowInfo === "function") {
            const info = wx.getWindowInfo();
            if (typeof info.statusBarHeight === "number" && info.statusBarHeight > 0) {
                return info.statusBarHeight;
            }
        }
    } catch {
        // ignore
    }
    return 44;
}
