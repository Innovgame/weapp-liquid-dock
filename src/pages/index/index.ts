import {
    ACCENT_PRESETS,
    DEFAULT_QUICK_MENU,
    DEFAULT_TABS,
    type AccentPreset,
    type DockTabItem
} from "../../config/dock";
import {
    buildAppearanceClasses,
    getAccentColors,
    getTopInset,
    readSystemTheme,
    type AppearanceState,
    type MaterialMode,
    type ThemeMode
} from "../../services/appearance";
import { triggerHaptic } from "../../services/haptics";

const TOAST_VISIBLE_MS = 2000;
const TOAST_EXIT_MS = 220;

const FOUR_TABS: DockTabItem[] = [...DEFAULT_TABS];
const THREE_TABS: DockTabItem[] = DEFAULT_TABS.slice(0, 3);

function syncNavigationBar(isDark: boolean): void {
    if (typeof wx === "undefined" || typeof wx.setNavigationBarColor !== "function") return;
    try {
        wx.setNavigationBarColor({
            frontColor: isDark ? "#ffffff" : "#000000",
            backgroundColor: isDark ? "#000000" : "#f2f2f7",
            animation: { duration: 180, timingFunc: "easeOut" }
        });
    } catch {
        // Ignore on custom-nav pages or simulators where unsupported.
    }
}

Page({
    unloaded: false,
    toastTimer: null as ReturnType<typeof setTimeout> | null,
    toastExitTimer: null as ReturnType<typeof setTimeout> | null,
    themeListener: null as ((res?: { theme?: "light" | "dark" }) => void) | null,
    appearanceState: {
        theme: "system",
        material: "glass",
        accent: "blue",
        systemTheme: readSystemTheme()
    } as AppearanceState,
    data: {
        topInset: getTopInset(),
        appearanceClasses: buildAppearanceClasses({
            theme: "system",
            material: "glass",
            accent: "blue",
            systemTheme: readSystemTheme()
        }),
        theme: "system" as ThemeMode,
        material: "glass" as MaterialMode,
        accent: "blue" as AccentPreset["id"],
        accentLight: ACCENT_PRESETS.blue.light,
        accentDark: ACCENT_PRESETS.blue.dark,
        showAction: true,
        tabCount: 4,
        tabs: FOUR_TABS,
        tabIds: FOUR_TABS.map((t) => t.id),
        quickMenu: DEFAULT_QUICK_MENU,
        activeTab: "home",
        dockRect: [0, 0, 0, 0] as [number, number, number, number],
        dockInert: false,
        mounted: {
            home: true,
            motion: true,
            optics: true,
            guide: true
        } as Record<string, boolean>,
        toastText: "",
        toastClosing: false,
        toastTop: Math.max(54, getTopInset() + 8),
        lastActionLabel: "尚未触发"
    },
    onLoad() {
        this.unloaded = false;
        this.themeListener = (res?: { theme?: "light" | "dark" }) => {
            this.appearanceState.systemTheme = res?.theme === "dark" ? "dark" : "light";
            this.applyAppearance();
        };
        wx.onThemeChange?.(this.themeListener);
        this.applyAppearance();
    },
    onUnload() {
        this.unloaded = true;
        this.clearToastTimers();
        if (this.themeListener) wx.offThemeChange?.(this.themeListener);
        this.themeListener = null;
    },
    applyAppearance() {
        const classes = buildAppearanceClasses(this.appearanceState);
        const colors = getAccentColors(this.appearanceState.accent);
        const isDark =
            this.appearanceState.theme === "dark" ||
            (this.appearanceState.theme === "system" && this.appearanceState.systemTheme === "dark");
        this.setData({
            appearanceClasses: classes,
            theme: this.appearanceState.theme,
            material: this.appearanceState.material,
            accent: this.appearanceState.accent,
            accentLight: colors.light,
            accentDark: colors.dark
        });
        syncNavigationBar(isDark);
    },
    setTheme(event: WechatMiniprogram.TouchEvent) {
        const mode = event.currentTarget.dataset.value as ThemeMode;
        if (mode !== "system" && mode !== "light" && mode !== "dark") return;
        triggerHaptic("light");
        this.appearanceState.theme = mode;
        this.applyAppearance();
    },
    setMaterial(event: WechatMiniprogram.TouchEvent) {
        const mode = event.currentTarget.dataset.value as MaterialMode;
        if (mode !== "glass" && mode !== "solid") return;
        triggerHaptic("light");
        this.appearanceState.material = mode;
        this.applyAppearance();
    },
    setAccent(event: WechatMiniprogram.TouchEvent) {
        const id = event.currentTarget.dataset.value as AccentPreset["id"];
        if (!(id in ACCENT_PRESETS)) return;
        triggerHaptic("light");
        this.appearanceState.accent = id;
        this.applyAppearance();
    },
    toggleActionFab() {
        triggerHaptic("light");
        const showAction = !this.data.showAction;
        this.setData({ showAction });
        this.showToast(showAction ? "已开启右侧 + 液桥与浮层" : "已切换为纯净 TabBar 模式");
    },
    setTabCount(event: WechatMiniprogram.TouchEvent) {
        const count = Number(event.currentTarget.dataset.value);
        if (count !== 3 && count !== 4) return;
        if (count === this.data.tabCount) return;
        triggerHaptic("light");
        const nextTabs = count === 3 ? THREE_TABS : FOUR_TABS;
        const activeTab = nextTabs.some((t) => t.id === this.data.activeTab) ? this.data.activeTab : nextTabs[0]!.id;
        this.setData({
            tabCount: count,
            tabs: nextTabs,
            tabIds: nextTabs.map((t) => t.id),
            activeTab
        });
    },
    onDockRect(event: WechatMiniprogram.CustomEvent<{ left?: number; top?: number; width?: number; height?: number }>) {
        const d = event.detail;
        if (
            typeof d?.left !== "number" ||
            typeof d?.top !== "number" ||
            typeof d?.width !== "number" ||
            typeof d?.height !== "number"
        )
            return;
        this.setData({ dockRect: [d.left, d.top, d.width, d.height] });
    },
    onDockInert(event: WechatMiniprogram.CustomEvent<{ inert?: boolean }>) {
        const inert = Boolean(event.detail?.inert);
        if (inert !== this.data.dockInert) this.setData({ dockInert: inert });
    },
    onTabBarChange(event: WechatMiniprogram.CustomEvent<{ tab?: string }>) {
        const nextTab = event.detail?.tab;
        if (typeof nextTab !== "string" || !nextTab || nextTab === this.data.activeTab) return;
        this.setData({
            activeTab: nextTab,
            [`mounted.${nextTab}`]: true
        });
    },
    onDockAction(event: WechatMiniprogram.CustomEvent<{ action?: string; label?: string }>) {
        const label = event.detail?.label || event.detail?.action || "快捷操作";
        this.setData({ lastActionLabel: label });
        this.showToast(`触发快捷操作：${label}`);
    },
    clearToastTimers() {
        if (this.toastTimer) {
            clearTimeout(this.toastTimer);
            this.toastTimer = null;
        }
        if (this.toastExitTimer) {
            clearTimeout(this.toastExitTimer);
            this.toastExitTimer = null;
        }
    },
    showToast(text: string) {
        this.clearToastTimers();
        const top = Math.max(54, getTopInset() + 8);
        this.setData({ toastText: text, toastClosing: false, toastTop: top });
        this.toastTimer = setTimeout(() => {
            this.toastTimer = null;
            if (this.unloaded || !this.data.toastText) return;
            this.setData({ toastClosing: true });
            this.toastExitTimer = setTimeout(() => {
                this.toastExitTimer = null;
                if (!this.unloaded) this.setData({ toastText: "", toastClosing: false });
            }, TOAST_EXIT_MS);
        }, TOAST_VISIBLE_MS);
    }
});
