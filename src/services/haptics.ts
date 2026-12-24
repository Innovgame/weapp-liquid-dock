export type HapticStyle = "light" | "medium" | "heavy";

export function triggerHaptic(style: HapticStyle = "light"): void {
    if (typeof wx === "undefined" || typeof wx.vibrateShort !== "function") return;
    try {
        wx.vibrateShort({ type: style });
    } catch {
        // Ignore on unsupported devices or simulators.
    }
}
