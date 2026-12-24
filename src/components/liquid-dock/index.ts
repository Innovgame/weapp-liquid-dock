import {
    DEFAULT_QUICK_MENU,
    DEFAULT_TABS,
    type DockTabItem,
    type QuickMenuConfig
} from "../../config/dock";
import { triggerHaptic } from "../../services/haptics";
import {
    clearDockPixelCache,
    createLiquidGlRenderer,
    type LiquidGlMetrics,
    type LiquidGlRenderer,
    type LiquidGlTheme,
    type WechatCanvasNode
} from "./liquid-gl";
import {
    beginPress,
    cancelLiquidGesture,
    createLiquidPhysics,
    releaseDrag,
    resetLiquidPhysics,
    stepLiquidPhysics,
    triggerTapJump,
    updateDragTarget,
    type LiquidPhysicsState
} from "./liquid-physics";

const QUICK_EXIT_MS = 195;

let sharedTabWidth = 0;

function normalizeTabs(list: unknown): DockTabItem[] {
    if (!Array.isArray(list) || list.length === 0) return [...DEFAULT_TABS];
    return list
        .filter((item): item is DockTabItem => !!item && typeof item === "object" && typeof (item as DockTabItem).id === "string")
        .map((item) => ({
            id: item.id,
            label: typeof item.label === "string" ? item.label : item.id,
            icon: item.icon ?? "grid",
            path: item.path
        }));
}

function tabIndexOf(tabList: readonly DockTabItem[], tabId: string): number {
    const idx = tabList.findIndex((item) => item.id === tabId);
    return idx >= 0 ? idx : 0;
}

function parseComputedIsDark(color: unknown): boolean | null {
    if (typeof color !== "string") return null;
    const m = color.match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    return m ? Number(m[1]) * 0.299 + Number(m[2]) * 0.587 + Number(m[3]) * 0.114 > 128 : null;
}

function resolveIsDark(cls: string, computed?: boolean | null): boolean {
    if (cls.includes("ld-theme-dark")) return true;
    if (cls.includes("ld-theme-light")) return false;
    if (typeof computed === "boolean") return computed;
    try {
        return typeof wx !== "undefined" && wx.getAppBaseInfo?.().theme === "dark";
    } catch {
        return false;
    }
}

function readPixelRatio(): number {
    try {
        const r = typeof wx !== "undefined" ? wx.getWindowInfo?.().pixelRatio : 0;
        // Cap at 2x Retina: identical sharpness with ~56% lower GPU fill-rate & VRAM on 3x devices.
        if (typeof r === "number" && Number.isFinite(r) && r > 0) return Math.min(2, r);
    } catch {
        // ignore
    }
    return 2;
}

function isCanvasNode(v: unknown): v is WechatCanvasNode {
    return (
        !!v &&
        typeof v === "object" &&
        typeof (v as { getContext?: unknown }).getContext === "function" &&
        typeof (v as { requestAnimationFrame?: unknown }).requestAnimationFrame === "function"
    );
}

interface GlDragTracker {
    barLeft: number;
    barWidth: number;
    cellWidth: number;
    lastX: number;
    lastTime: number;
    fingerVel: number;
}

interface DockData {
    tabs: DockTabItem[];
    tabIds: string[];
    activeTab: string;
    activeIndex: number;
    showAction: boolean;
    quickMenu: QuickMenuConfig;
    appearanceClasses: string;
    accentLight: string;
    accentDark: string;
    shellMode: boolean;
    sheetCount: number;
    tabWidth: number;
    quickOpen: boolean;
    quickClosing: boolean;
    resetSeq: number;
    webglReady: boolean;
}

interface DockRuntime {
    data: DockData;
    setData(patch: Partial<DockData>, cb?: () => void): void;
    detached?: boolean;
    hidden?: boolean;
    switching?: boolean;
    queuedTab?: string | null;
    gestureDirty?: boolean;
    closeTimer?: ReturnType<typeof setTimeout> | undefined;
    glRenderer?: LiquidGlRenderer | null;
    glMetrics?: LiquidGlMetrics | null;
    glBarLeft?: number;
    glThemeSig?: string;
    glComputedDark?: boolean | null;
    themeListener?: ((res: { theme: "dark" | "light" }) => void) | undefined;
    glPhys?: LiquidPhysicsState;
    glFrameId?: number | null;
    glLastTs?: number;
    glFade?: number;
    glDrag?: GlDragTracker | null;
    glInitPending?: boolean;
}

function clearTimer(id: ReturnType<typeof setTimeout> | undefined): undefined {
    if (id !== undefined) clearTimeout(id);
    return undefined;
}

function currentGlTheme(r: DockRuntime, classes = r.data.appearanceClasses): LiquidGlTheme {
    return {
        isDark: resolveIsDark(classes, r.glComputedDark),
        accentLight: r.data.accentLight,
        accentDark: r.data.accentDark
    };
}

function themeSignature(theme: LiquidGlTheme, tabs: readonly DockTabItem[], showAction: boolean): string {
    return `${theme.isDark ? 1 : 0}:${theme.accentLight ?? ""}:${theme.accentDark ?? ""}:${showAction ? 1 : 0}:${tabs.map((t) => `${t.id}:${t.icon}:${t.label}`).join(",")}`;
}

function stopGlLoop(runtime: DockRuntime): void {
    if (runtime.glFrameId != null && runtime.glRenderer) runtime.glRenderer.cancelFrame(runtime.glFrameId);
    runtime.glFrameId = null;
}

function glOpacity(runtime: DockRuntime): number {
    return (runtime.data.sheetCount > 0 ? 0.36 : 1) * (runtime.glFade ?? 1);
}

function renderGlOnce(r: DockRuntime): void {
    if (!r.glRenderer || !r.glPhys || r.detached) return;
    const isDark = resolveIsDark(r.data.appearanceClasses, r.glComputedDark);
    const showPlus = r.data.showAction && !(r.data.quickOpen || r.data.quickClosing);
    r.glRenderer.render(r.glPhys, isDark, glOpacity(r), showPlus);
}

function fadeGl(r: DockRuntime, to: number, ms: number): void {
    stopGlLoop(r);
    const from = r.glFade ?? 1;
    if (!r.glRenderer || r.detached || Math.abs(from - to) < 0.01) {
        r.glFade = to;
        renderGlOnce(r);
        return;
    }
    const t0 = Date.now();
    const step = () => {
        r.glFrameId = null;
        if (r.detached || !r.glRenderer) return;
        const dt = Date.now() - t0;
        if (dt > 0) {
            const k = Math.max(0, 1 - dt / ms);
            const v = from + (to - from) * (1 - k * k * k);
            r.glFade = Math.abs(v - to) < 0.002 ? to : v;
            renderGlOnce(r);
            if (r.glFade === to) return;
        }
        r.glFrameId = r.glRenderer.requestFrame(step);
    };
    renderGlOnce(r);
    r.glFrameId = r.glRenderer.requestFrame(step);
}

function wakeGlLoop(r: DockRuntime): void {
    if (r.detached || r.hidden || !r.glRenderer || !r.glPhys || r.glFrameId != null) return;
    r.glLastTs = Date.now();
    const tick = () => {
        r.glFrameId = null;
        if (r.detached || r.hidden || !r.glRenderer || !r.glPhys) return;
        const now = Date.now();
        const dt = Math.min(0.032, Math.max(0.004, (now - (r.glLastTs ?? now)) / 1000));
        r.glLastTs = now;
        const more = stepLiquidPhysics(r.glPhys, dt, now, Math.max(1, r.data.tabs.length));
        renderGlOnce(r);
        if (more) r.glFrameId = r.glRenderer.requestFrame(tick);
    };
    r.glFrameId = r.glRenderer.requestFrame(tick);
}

function syncGlTabState(r: DockRuntime, targetTab: string, animateJump = false): void {
    const idx = tabIndexOf(r.data.tabs, targetTab);
    if (!r.glPhys) r.glPhys = createLiquidPhysics(idx);
    const now = Date.now();
    if (!r.glPhys.dragging) {
        const targetMismatch = r.glPhys.targetPos !== idx;
        if (animateJump && (targetMismatch || Math.abs(r.glPhys.pos - idx) > 0.01) && r.glRenderer) {
            if (targetMismatch || r.glFrameId == null) {
                triggerTapJump(r.glPhys, idx, now);
                renderGlOnce(r);
                wakeGlLoop(r);
            }
        } else if (
            targetMismatch ||
            (r.glFrameId == null && (r.glPhys.pos !== idx || r.glPhys.bloom !== 0 || r.glPhys.squish !== 0))
        ) {
            stopGlLoop(r);
            resetLiquidPhysics(r.glPhys, idx);
            renderGlOnce(r);
        }
    }
}

function refreshGlTheme(r: DockRuntime, classes = r.data.appearanceClasses): void {
    if (classes.includes("ld-material-solid")) {
        if (r.data.webglReady) r.setData({ webglReady: false });
        return;
    }
    if (!r.glRenderer || !r.glMetrics) return;
    const theme = currentGlTheme(r, classes);
    const sig = themeSignature(theme, r.data.tabs, r.data.showAction);
    if (r.glThemeSig !== sig) {
        if (r.glRenderer.resizeAndPaintTextures(r.glMetrics, r.data.tabs, theme)) {
            r.glThemeSig = sig;
            renderGlOnce(r);
            if (!r.data.webglReady) r.setData({ webglReady: true });
        }
    } else if (!r.data.webglReady) {
        r.setData({ webglReady: true }, () => renderGlOnce(r));
    }
}

function applyMetricsToRenderer(r: DockRuntime, m: LiquidGlMetrics, node: unknown): void {
    if (!r.glRenderer && isCanvasNode(node)) {
        r.glRenderer = createLiquidGlRenderer(node);
    }
    if (!r.glRenderer) return;
    const theme = currentGlTheme(r);
    const sig = themeSignature(theme, r.data.tabs, r.data.showAction);
    const prev = r.glMetrics;
    const geometryChanged =
        !prev ||
        Math.abs(prev.canvasW - m.canvasW) > 0.5 ||
        Math.abs(prev.barW - m.barW) > 0.5 ||
        Math.abs(prev.plusR - m.plusR) > 0.5 ||
        prev.dpr !== m.dpr;
    if (geometryChanged || r.glThemeSig !== sig) {
        if (!r.glRenderer.resizeAndPaintTextures(m, r.data.tabs, theme)) {
            r.glRenderer.dispose();
            r.glRenderer = null;
            if (r.data.webglReady) r.setData({ webglReady: false });
            return;
        }
        r.glMetrics = m;
        r.glThemeSig = sig;
    }
    if (!r.glPhys) r.glPhys = createLiquidPhysics(tabIndexOf(r.data.tabs, r.data.activeTab));
    syncGlTabState(r, r.data.activeTab);
    renderGlOnce(r);
    if (!r.data.webglReady) {
        r.setData({ webglReady: true }, () => {
            if (!r.detached && !r.hidden) r.glRenderer?.requestFrame(() => renderGlOnce(r));
        });
    } else {
        r.glRenderer.requestFrame(() => renderGlOnce(r));
    }
}

Component<
    DockData,
    {
        tabs: { type: ArrayConstructor; value: DockTabItem[] };
        activeTab: { type: StringConstructor; value: string };
        showAction: { type: BooleanConstructor; value: boolean };
        quickMenu: { type: ObjectConstructor; value: QuickMenuConfig };
        appearanceClasses: { type: StringConstructor; value: string };
        accentLight: { type: StringConstructor; value: string };
        accentDark: { type: StringConstructor; value: string };
        shellMode: { type: BooleanConstructor; value: boolean };
        sheetCount: { type: NumberConstructor; value: number };
    },
    {
        toggleQuick(): void;
        openQuick(): void;
        closeQuick(immediate?: boolean): void;
        stop(): void;
        selectQuick(event: WechatMiniprogram.TouchEvent): void;
        measure(force?: boolean): void;
        syncVisible(tab?: string, appearanceClasses?: string): void;
        onGlTouchStart(payload: { index: number; clientX: number; time: number | null }): void;
        onGlTouchMove(payload: { clientX: number; dx: number; time: number | null }): void;
        onGlTouchEnd(payload: {
            moved: boolean;
            index: number;
            clientX: number;
            dx: number;
            time: number | null;
            token: number;
        }): void;
        onGlTouchCancel(): void;
        changeTab(event: { currentTarget: { dataset: { tab: unknown } }; token: number }): void;
        commitDragSnap(event: { target: unknown; token: number }): void;
        switchTo(target: unknown, token: number, fromDrag?: boolean): void;
    },
    [],
    DockRuntime
>({
    options: {
        pureDataPattern: /^_/
    },
    properties: {
        tabs: { type: Array, value: [...DEFAULT_TABS] },
        activeTab: { type: String, value: DEFAULT_TABS[0]!.id },
        showAction: { type: Boolean, value: true },
        quickMenu: { type: Object, value: DEFAULT_QUICK_MENU },
        appearanceClasses: { type: String, value: "ld-theme ld-accent-blue" },
        accentLight: { type: String, value: "#007aff" },
        accentDark: { type: String, value: "#0a84ff" },
        shellMode: { type: Boolean, value: true },
        sheetCount: { type: Number, value: 0 }
    },
    data: {
        tabs: [...DEFAULT_TABS],
        tabIds: DEFAULT_TABS.map((t) => t.id),
        activeTab: DEFAULT_TABS[0]!.id,
        activeIndex: 0,
        showAction: true,
        quickMenu: DEFAULT_QUICK_MENU,
        appearanceClasses: "ld-theme ld-accent-blue",
        accentLight: "#007aff",
        accentDark: "#0a84ff",
        shellMode: true,
        sheetCount: 0,
        tabWidth: 0,
        quickOpen: false,
        quickClosing: false,
        resetSeq: 0,
        webglReady: false
    },
    observers: {
        tabs(nextTabs: unknown) {
            if (this.detached) return;
            const normalized = normalizeTabs(nextTabs);
            const tabIds = normalized.map((t) => t.id);
            const activeIndex = tabIndexOf(normalized, this.data.activeTab);
            this.setData({ tabIds, activeIndex });
            clearDockPixelCache();
            if (this.glRenderer) this.measure(true);
        },
        activeTab(nextTab: string) {
            if (this.detached || !nextTab) return;
            const activeIndex = tabIndexOf(this.data.tabs, nextTab);
            if (activeIndex !== this.data.activeIndex) {
                this.setData({ activeIndex });
            }
            syncGlTabState(this, nextTab);
        },
        "appearanceClasses, accentLight, accentDark"() {
            if (this.detached) return;
            if (this.data.appearanceClasses.includes("ld-material-solid")) {
                if (this.data.webglReady) this.setData({ webglReady: false });
                return;
            }
            if (!this.glRenderer && !this.glInitPending && !this.data.sheetCount) {
                this.measure(true);
                return;
            }
            refreshGlTheme(this);
        },
        showAction(nextShow: boolean) {
            if (this.detached) return;
            if (!nextShow && (this.data.quickOpen || this.data.quickClosing)) {
                this.closeQuick(true);
            }
            sharedTabWidth = 0;
            this.glMetrics = null;
            // Wait one layout tick for CSS grid to settle before re-measuring the bar & '+' coordinates.
            setTimeout(() => {
                if (!this.detached) this.measure(true);
            }, 32);
        },
        sheetCount(count: number) {
            if (this.detached) return;
            if (count > 0) {
                this.closeTimer = clearTimer(this.closeTimer);
                stopGlLoop(this);
                this.glFade = 1;
                if (this.data.quickOpen || this.data.quickClosing) {
                    this.setData({ quickOpen: false, quickClosing: false, resetSeq: this.data.resetSeq + 1 });
                }
                if (this.data.shellMode) this.triggerEvent("inert", { inert: true });
            } else {
                this.measure();
                if (this.data.shellMode && !this.data.quickOpen) this.triggerEvent("inert", { inert: false });
            }
        }
    },
    lifetimes: {
        attached() {
            this.detached = false;
            this.hidden = false;
            this.switching = false;
            this.gestureDirty = false;
            const normalized = normalizeTabs(this.data.tabs);
            const activeIndex = tabIndexOf(normalized, this.data.activeTab);
            const patch: Partial<DockData> = {
                tabIds: normalized.map((t) => t.id),
                activeIndex
            };
            if (sharedTabWidth > 0 && sharedTabWidth !== this.data.tabWidth) patch.tabWidth = sharedTabWidth;
            this.glPhys = createLiquidPhysics(activeIndex);
            this.setData(patch);
            if (typeof wx !== "undefined" && typeof wx.onThemeChange === "function") {
                this.themeListener = (res) => {
                    if (this.detached) return;
                    this.glComputedDark = res?.theme === "dark";
                    refreshGlTheme(this);
                };
                wx.onThemeChange(this.themeListener);
            }
        },
        ready() {
            this.measure();
        },
        detached() {
            this.detached = true;
            this.hidden = true;
            this.switching = false;
            this.closeTimer = clearTimer(this.closeTimer);
            stopGlLoop(this);
            if (this.themeListener && typeof wx !== "undefined" && typeof wx.offThemeChange === "function") {
                wx.offThemeChange(this.themeListener);
            }
            this.themeListener = undefined;
            this.glRenderer?.dispose();
            this.glRenderer = null;
            this.glMetrics = null;
            this.glDrag = null;
        }
    },
    pageLifetimes: {
        show() {
            this.syncVisible();
            if (!this.glRenderer && !this.glInitPending && !this.data.sheetCount) {
                this.measure();
            }
        },
        hide() {
            this.hidden = true;
            this.switching = false;
            stopGlLoop(this);
            this.glDrag = null;
            this.closeQuick(true);
        },
        resize() {
            sharedTabWidth = 0;
            clearDockPixelCache();
            this.measure(true);
        }
    },
    methods: {
        toggleQuick() {
            if (this.detached || !this.data.showAction) return;
            if (this.data.quickOpen) {
                triggerHaptic("light");
                this.closeQuick();
            } else {
                this.openQuick();
            }
        },
        openQuick() {
            if (!this.data.showAction || this.data.sheetCount || this.detached) return;
            this.closeTimer = clearTimer(this.closeTimer);
            stopGlLoop(this);
            if (!this.data.quickOpen) {
                triggerHaptic("light");
                this.setData({ quickOpen: true, quickClosing: false, resetSeq: this.data.resetSeq + 1 }, () =>
                    fadeGl(this, 0, 140)
                );
                if (this.data.shellMode) this.triggerEvent("inert", { inert: true });
            } else if (this.data.quickClosing) {
                this.setData({ quickClosing: false }, () => fadeGl(this, 0, 140));
            }
        },
        closeQuick(immediate = false) {
            const skipAnim = immediate === true;
            this.closeTimer = clearTimer(this.closeTimer);
            if (!this.data.quickOpen && !this.data.quickClosing) return;
            if (skipAnim || this.detached) {
                stopGlLoop(this);
                this.glFade = 1;
                this.setData({ quickOpen: false, quickClosing: false }, () => renderGlOnce(this));
                if (this.data.shellMode && !this.data.sheetCount) this.triggerEvent("inert", { inert: false });
                return;
            }
            this.setData({ quickOpen: false, quickClosing: true }, () => fadeGl(this, 1, 180));
            if (this.data.shellMode && !this.data.sheetCount) this.triggerEvent("inert", { inert: false });
            this.closeTimer = setTimeout(() => {
                this.closeTimer = undefined;
                if (!this.detached && !this.data.quickOpen && this.data.quickClosing) {
                    stopGlLoop(this);
                    this.glFade = 1;
                    this.setData({ quickClosing: false }, () => renderGlOnce(this));
                }
            }, QUICK_EXIT_MS);
        },
        stop() {},
        selectQuick(event) {
            if (!this.data.quickOpen || this.detached) return;
            const action = event.currentTarget.dataset.action;
            const label = event.currentTarget.dataset.label;
            if (typeof action !== "string" || !action) return;
            triggerHaptic("light");
            this.closeQuick(true);
            this.triggerEvent("action", { action, label: typeof label === "string" ? label : action });
        },
        syncVisible(tab?: string, appearanceClasses?: string) {
            if (this.detached) return;
            this.hidden = false;
            this.switching = false;
            const prevTab = this.data.activeTab;
            const resolvedTab = tab ?? prevTab;
            const resolvedClasses = appearanceClasses ?? this.data.appearanceClasses;
            const patch: Partial<DockData> = {};
            if (resolvedTab && resolvedTab !== prevTab) {
                patch.activeTab = resolvedTab;
                patch.activeIndex = tabIndexOf(this.data.tabs, resolvedTab);
            }
            if (resolvedClasses && resolvedClasses !== this.data.appearanceClasses) {
                patch.appearanceClasses = resolvedClasses;
            }
            if (sharedTabWidth > 0 && this.data.tabWidth !== sharedTabWidth) patch.tabWidth = sharedTabWidth;
            if (this.gestureDirty) {
                this.gestureDirty = false;
                patch.resetSeq = this.data.resetSeq + 1;
            }
            if (Object.keys(patch).length) this.setData(patch);
            refreshGlTheme(this, resolvedClasses);
            syncGlTabState(this, resolvedTab, Boolean(this.data.shellMode && tab && tab !== prevTab));
            if (this.glRenderer && this.glFrameId == null) {
                this.glRenderer.requestFrame(() => renderGlOnce(this));
            }
        },
        measure(force = false) {
            if (this.detached || this.data.sheetCount || typeof this.createSelectorQuery !== "function") return;
            if (this.data.appearanceClasses.includes("ld-material-solid")) {
                if (this.data.webglReady) this.setData({ webglReady: false });
                return;
            }
            if (!force && this.glRenderer && this.glMetrics) {
                applyMetricsToRenderer(this, this.glMetrics, null);
                return;
            }

            this.glInitPending = true;
            const q = this.createSelectorQuery();
            q.select(".tab-item").fields({ size: true, computedStyle: ["color"] });
            q.select(".tab-set").boundingClientRect();
            q.select(".quick-plus").boundingClientRect();
            q.select("#tab-liquid-gl").fields({ rect: true, node: true, size: true });
            q.exec((res: unknown) => {
                this.glInitPending = false;
                if (this.detached || this.data.sheetCount || !Array.isArray(res)) return;
                const item = res[0] as { width?: number; color?: string } | null | undefined;
                const bar = res[1] as
                    { left?: number; top?: number; width?: number; height?: number } | null | undefined;
                const plus = res[2] as
                    { left?: number; top?: number; width?: number; height?: number } | null | undefined;
                const glInfo = res[3] as
                    { left?: number; top?: number; node?: unknown; width?: number; height?: number } | null | undefined;
                const darkFromCss = parseComputedIsDark(item?.color);
                if (darkFromCss !== null) this.glComputedDark = darkFromCss;
                if (item?.width) {
                    sharedTabWidth = item.width;
                    if (item.width !== this.data.tabWidth) this.setData({ tabWidth: item.width });
                }
                if (this.data.appearanceClasses.includes("ld-material-solid")) {
                    if (this.data.webglReady) this.setData({ webglReady: false });
                    return;
                }
                if (!bar?.width || !bar.height || !glInfo?.width || !glInfo.height) return;

                const glLeft = typeof glInfo.left === "number" ? glInfo.left : 0;
                const glTop = typeof glInfo.top === "number" ? glInfo.top : 0;
                const barLeft = typeof bar.left === "number" ? bar.left : 16;

                let plusCx = 0;
                let plusCy = 0;
                let plusR = 0;
                if (this.data.showAction) {
                    if (!plus?.width || !plus.height || plus.width < 24) return;
                    if (typeof plus.left === "number" && plus.left <= barLeft) return;
                    plusCx = (plus.left ?? 0) + plus.width / 2 - glLeft;
                    plusCy = (plus.top ?? 0) + plus.height / 2 - glTop;
                    plusR = plus.width / 2;
                }

                this.glBarLeft = barLeft;
                const m: LiquidGlMetrics = {
                    canvasW: glInfo.width,
                    canvasH: glInfo.height,
                    barX: barLeft - glLeft,
                    barY: (bar.top ?? 17) - glTop,
                    barW: bar.width,
                    barH: bar.height,
                    plusCx,
                    plusCy,
                    plusR,
                    dpr: readPixelRatio()
                };
                if (this.data.shellMode) {
                    this.triggerEvent("dockrect", {
                        left: barLeft,
                        top: bar.top ?? 0,
                        width: bar.width,
                        height: bar.height
                    });
                }
                applyMetricsToRenderer(this, m, glInfo.node);
            });
        },
        onGlTouchStart(p) {
            if (this.detached || this.data.quickOpen || this.data.sheetCount || !this.glRenderer || !this.glMetrics)
                return;
            const curIdx = tabIndexOf(this.data.tabs, this.data.activeTab);
            if (!this.glPhys) this.glPhys = createLiquidPhysics(curIdx);
            const bw = this.glMetrics.barW;
            const count = Math.max(1, this.data.tabs.length);
            this.glDrag = {
                barLeft: this.glBarLeft ?? 16,
                barWidth: bw,
                cellWidth: (bw - 10) / count,
                lastX: p.clientX,
                lastTime: typeof p.time === "number" ? p.time : Date.now(),
                fingerVel: 0
            };
            beginPress(this.glPhys, p.index, curIdx);
            renderGlOnce(this);
            wakeGlLoop(this);
        },
        onGlTouchMove(p) {
            if (this.detached || !this.glPhys || !this.glDrag || !this.glRenderer) return;
            const d = this.glDrag;
            const now = typeof p.time === "number" ? p.time : Date.now();
            const dt = Math.max(0.004, Math.min(0.032, (now - d.lastTime) / 1000));
            d.fingerVel = 0.62 * d.fingerVel + (0.38 * (p.clientX - d.lastX)) / d.cellWidth / dt;
            d.lastX = p.clientX;
            d.lastTime = now;
            updateDragTarget(
                this.glPhys,
                (p.clientX - d.barLeft - 5) / d.cellWidth - 0.5,
                p.dx,
                d.barWidth,
                Math.max(0, this.data.tabs.length - 1)
            );
            wakeGlLoop(this);
        },
        onGlTouchEnd(p) {
            if (this.detached || !this.glPhys || !this.glRenderer) return;
            const d = this.glDrag;
            this.glDrag = null;
            const now = Date.now();
            const curIdx = tabIndexOf(this.data.tabs, this.data.activeTab);
            if (p.moved && d) {
                const targetIdx = releaseDrag(this.glPhys, d.fingerVel, now, Math.max(0, this.data.tabs.length - 1));
                const targetTab = this.data.tabs[targetIdx]?.id;
                if (targetTab && targetTab !== this.data.activeTab) {
                    this.switchTo(targetTab, p.token, true);
                } else {
                    wakeGlLoop(this);
                }
                return;
            }
            if (p.index === curIdx) {
                triggerTapJump(this.glPhys, curIdx, now);
                wakeGlLoop(this);
            } else {
                // Zero-delay switch directly on touchend (avoids 30-60ms iOS synthetic tap lag).
                const targetTab = this.data.tabs[p.index]?.id;
                if (targetTab) {
                    this.switchTo(targetTab, p.token, false);
                } else {
                    cancelLiquidGesture(this.glPhys, curIdx);
                    wakeGlLoop(this);
                }
            }
        },
        onGlTouchCancel() {
            this.glDrag = null;
            if (!this.glPhys) return;
            cancelLiquidGesture(this.glPhys, tabIndexOf(this.data.tabs, this.data.activeTab));
            wakeGlLoop(this);
        },
        changeTab(event: { currentTarget: { dataset: { tab: unknown } }; token: number }) {
            this.switchTo(event.currentTarget.dataset.tab, event.token, false);
        },
        commitDragSnap(event: { target: unknown; token: number }) {
            this.switchTo(event.target, event.token, true);
        },
        switchTo(target: unknown, token: number, fromDrag = false) {
            if (this.data.quickOpen || this.detached || token !== this.data.resetSeq) return;
            if (this.data.sheetCount) {
                this.setData({ resetSeq: token + 1 });
                return;
            }
            const nextIndex = this.data.tabs.findIndex((item) => item.id === target);
            const next = nextIndex >= 0 ? this.data.tabs[nextIndex] : undefined;
            if (!next || this.data.activeTab === next.id) {
                if (fromDrag || !next) this.setData({ resetSeq: token + 1 });
                return;
            }
            const now = Date.now();
            if (!this.glPhys) this.glPhys = createLiquidPhysics(tabIndexOf(this.data.tabs, this.data.activeTab));

            // Single-Shell Mode: zero wx.switchTab, zero WebView swap, continuous 120Hz WebGL droplet.
            if (this.data.shellMode) {
                if (!fromDrag) triggerTapJump(this.glPhys, nextIndex, now);
                renderGlOnce(this);
                wakeGlLoop(this);
                const patch: Partial<DockData> = { activeTab: next.id, activeIndex: nextIndex };
                if (!this.data.webglReady) patch.resetSeq = this.data.resetSeq + 1;
                this.setData(patch);
                this.triggerEvent("change", { tab: next.id, index: nextIndex });
                return;
            }

            if (!next.path) return;
            const needsCssReset = !this.data.webglReady;
            if (needsCssReset) this.gestureDirty = true;
            if (this.switching) {
                this.queuedTab = next.id;
                return;
            }
            stopGlLoop(this);
            this.switching = true;
            this.queuedTab = null;
            wx.switchTab({
                url: next.path,
                complete: () => {
                    this.switching = false;
                    if (needsCssReset && !this.detached) {
                        this.gestureDirty = false;
                        this.setData({ resetSeq: this.data.resetSeq + 1 });
                    }
                    const queued = this.queuedTab;
                    this.queuedTab = null;
                    if (queued && queued !== next.id && !this.detached) {
                        const targetItem = this.data.tabs.find((item) => item.id === queued);
                        if (targetItem?.path) wx.switchTab({ url: targetItem.path });
                    }
                }
            });
        }
    }
});
