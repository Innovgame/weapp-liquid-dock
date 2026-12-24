export type BuiltinTabIcon = "home" | "compass" | "layers" | "user" | "grid" | "sparkles" | "bookmark" | "bell";

export interface DockTabItem {
    id: string;
    label: string;
    icon: BuiltinTabIcon;
    /** Optional page route used only when shellMode is false (multi-page wx.switchTab). */
    path?: string;
}

export interface QuickCloudItem {
    id: string;
    label: string;
    dotTone: "violet" | "slate" | "zinc" | "indigo" | "danger" | "green" | "cyan" | "amber";
}

export interface QuickStackItem {
    id: string;
    label: string;
    subtitle?: string;
    icon: "sparkle" | "bolt" | "edit" | "image" | "compass" | "layers" | "bookmark" | "tag";
    iconTone: "blue" | "amber" | "indigo" | "inv" | "on-primary";
    variant?: "tonal" | "dark" | "primary";
}

export interface QuickMenuConfig {
    cloudTitle: string;
    cloudItems: readonly QuickCloudItem[];
    stackItems: readonly QuickStackItem[];
    pairItems: readonly QuickStackItem[];
    primaryAction: QuickStackItem;
}

export interface AccentPreset {
    id: "blue" | "coral" | "emerald";
    name: string;
    light: string;
    dark: string;
    primaryGradientLight: string;
    primaryShadowLight: string;
}

export const ACCENT_PRESETS: Record<AccentPreset["id"], AccentPreset> = {
    blue: {
        id: "blue",
        name: "App Store 蓝",
        light: "#007aff",
        dark: "#0a84ff",
        primaryGradientLight: "linear-gradient(155deg, rgba(24, 136, 255, 0.96) 0%, rgba(0, 112, 243, 0.98) 100%)",
        primaryShadowLight:
            "inset 1px 1px 0 rgba(255, 255, 255, 0.42), inset -0.5px -0.5px 0 rgba(255, 255, 255, 0.18), 0 14px 30px -6px rgba(0, 122, 255, 0.44)"
    },
    coral: {
        id: "coral",
        name: "活力珊瑚橙",
        light: "#bf260c",
        dark: "#ff8264",
        primaryGradientLight: "linear-gradient(155deg, rgba(255, 92, 58, 0.95) 0%, rgba(245, 58, 24, 0.97) 100%)",
        primaryShadowLight:
            "inset 1px 1px 0 rgba(255, 255, 255, 0.42), inset -0.5px -0.5px 0 rgba(255, 255, 255, 0.18), 0 14px 30px -6px rgba(255, 69, 34, 0.46)"
    },
    emerald: {
        id: "emerald",
        name: "翡翠青绿",
        light: "#0c8550",
        dark: "#30d158",
        primaryGradientLight: "linear-gradient(155deg, rgba(42, 198, 108, 0.95) 0%, rgba(18, 166, 84, 0.98) 100%)",
        primaryShadowLight:
            "inset 1px 1px 0 rgba(255, 255, 255, 0.42), inset -0.5px -0.5px 0 rgba(255, 255, 255, 0.18), 0 14px 30px -6px rgba(24, 178, 92, 0.44)"
    }
};

export const DEFAULT_TABS: readonly DockTabItem[] = [
    { id: "home", label: "首页", icon: "home", path: "/pages/index/index" },
    { id: "motion", label: "动效", icon: "compass", path: "/pages/index/index" },
    { id: "optics", label: "光学", icon: "layers", path: "/pages/index/index" },
    { id: "guide", label: "集成", icon: "user", path: "/pages/index/index" }
];

export const DEFAULT_QUICK_MENU: QuickMenuConfig = {
    cloudTitle: "更多快捷入口",
    cloudItems: [
        { id: "tag-note", label: "速记", dotTone: "violet" },
        { id: "tag-audio", label: "语音", dotTone: "slate" },
        { id: "tag-link", label: "剪贴板", dotTone: "zinc" },
        { id: "tag-check", label: "打卡", dotTone: "indigo" },
        { id: "tag-alert", label: "提醒", dotTone: "danger" },
        { id: "tag-share", label: "分享", dotTone: "green" },
        { id: "tag-sync", label: "同步", dotTone: "cyan" },
        { id: "tag-export", label: "导出", dotTone: "indigo" },
        { id: "tag-star", label: "收藏", dotTone: "amber" }
    ],
    stackItems: [
        {
            id: "template-blank",
            label: "新建空白页",
            subtitle: "单壳 / 分包",
            icon: "layers",
            iconTone: "blue",
            variant: "tonal"
        },
        {
            id: "template-shortcut",
            label: "自定义指令",
            subtitle: "WXS / 回调",
            icon: "sparkle",
            iconTone: "amber",
            variant: "tonal"
        }
    ],
    pairItems: [
        {
            id: "quick-manual",
            label: "手动输入",
            icon: "edit",
            iconTone: "indigo",
            variant: "tonal"
        },
        {
            id: "quick-scan",
            label: "识图导入",
            icon: "image",
            iconTone: "inv",
            variant: "dark"
        }
    ],
    primaryAction: {
        id: "quick-create",
        label: "立即创建 · 高频主操作",
        icon: "bolt",
        iconTone: "on-primary",
        variant: "primary"
    }
};
