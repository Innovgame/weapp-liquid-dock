# weapp-liquid-dock

[English](./README.md) · [架构与微信踩坑笔记](./docs/architecture.md)

面向原生**微信小程序**的 **iOS 26 Liquid Glass（液态玻璃）悬浮底栏、右侧 `+` 键 Metaball 液桥融合与连续光学散焦快捷浮层** 开源模板与可复用组件。

光学着色器与 6 通道弹簧物理 1:1 移植自 [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass)，并针对微信 iOS WKWebView 同层渲染、Backdrop Root 隔离与 2× 像素对齐做了完整的实战打磨。

---

## 核心特性

- **1:1 液态玻璃 WebGL 光学内核（`liquid-gl.ts`）**
  - 静息早退（`b <= 0.002`）：10% 胶囊表面着色，零额外 GPU 开销
  - `circleMap` 凸镜折射（`lens(10p, 14p)`）+ 钳位 7 谱段四角色散
  - 融合场外悬浮投影 `Shadow(alpha=p)` + 二次衰减清透内阴影 + 45° 镜面高光边 + `InteractiveHighlight` 随行聚光
  - **右侧 `+` 键 Metaball 解析法线液桥**：按住液滴向右越界拖近 `+` 圆球时，通过解析 `smin` 距离场自然拉出连续高光液桥
- **6 通道解耦果冻弹簧（`liquid-physics.ts`）**
  - 独立解耦 `pos`、`bloom`、异相欠阻尼 `scaleX / scaleY`（`ζ = 0.6 / 0.7` 果冻回弹）、速度形变 `squish`（拉长 + 急停/撞边回压）、外栏视差 `shellShift` 与聚光 `glow`
  - 支持位置到站门控、手势甩动速度继承、越界橡皮筋、同 Tab 原地轻脉冲，且全部交互 `≤ 680ms` 自动停帧（静息 0 帧 `rAF` 功耗）
- **连续光学散焦 `+` 快捷浮层**
  - `@keyframes` 连续插值 `backdrop-filter: blur(0px) ↔ blur(12px)`，消除首帧固定满额模糊 + `opacity` 淡入的双曝光鬼影
  - 去除胶囊双层嵌套 `backdrop-filter`、展开期 WebGL `uO` 平滑淡出永不切回 DOM 文字（0 跳字）、规避父级 `opacity < 1` 触发 Backdrop Root 露字
- **单壳页 0-IPC 秒切（`shell.wxs` + `gesture.wxs`）**
  - WXS 视图层首帧切换内容容器，彻底摆脱 `wx.switchTab` 切换白屏与延迟
  - 120Hz `touchmove` 合批防桥接排队 + `touchend` 即时换页去重
- **开箱即用 & 高度可配置**
  - 动态支持 2–5 个 Tab、内置 8 套矢量图标 + `registerLiquidIcon` 自定义 Canvas 路径
  - 实时切换浅色 / 深色 / 跟随系统、液态玻璃 / 实底降级、3 套强调色预设、以及一键开关右侧 `+` 按钮（`show-action="{{false}}"` 即纯净 App Store TabBar）
- **浏览器光学交互实验室（`playground/`）**
  - 无需构建，直接用 Chrome/Safari 打开 `playground/liquid-bottom-tabs.html` 与 `playground/quick-menu-defocus.html` 即可逐帧调节与体验

---

## 快速开始

```bash
pnpm install
pnpm build        # 使用 esbuild 构建微信小程序产物至 dist/
pnpm test         # 运行 6 通道弹簧物理、WXS VM 与样式防回归测试
pnpm typecheck    # 运行严格 TypeScript 类型检查
```

构建完成后，直接用**微信开发者工具**导入本仓库根目录即可运行（`project.config.json` 已将 `miniprogramRoot` 指向 `dist/`）。
本地边改边看可使用监听模式：

```bash
pnpm dev
```

---

## 移植到你自己的小程序

1. 复制 `src/components/liquid-dock/`、`src/config/dock.ts`、`src/services/haptics.ts` 以及 `src/styles/tokens.wxss`（和 `reset.wxss`）到目标小程序。
2. 在主壳页的 `index.json` 中声明组件：

```json
{
    "navigationStyle": "custom",
    "disableScroll": true,
    "usingComponents": {
        "liquid-dock": "/components/liquid-dock/index"
    }
}
```

3. 在页面 WXML 中传入配置并监听事件：

```xml
<liquid-dock
    tabs="{{tabs}}"
    active-tab="{{activeTab}}"
    show-action="{{true}}"
    quick-menu="{{quickMenu}}"
    appearance-classes="{{appearanceClasses}}"
    accent-light="#007aff"
    accent-dark="#0a84ff"
    shell-mode="{{true}}"
    bind:change="onTabBarChange"
    bind:action="onDockAction"
    bind:dockrect="onDockRect"
    bind:inert="onDockInert"
/>
```

### 组件属性

| 属性 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `tabs` | `DockTabItem[]` | 4 个演示 Tab | 声明式 2–5 个 Tab（`{ id, label, icon, path? }`） |
| `active-tab` | `string` | 首个 Tab ID | 当前激活的 Tab ID |
| `show-action` | `boolean` | `true` | 是否启用右侧 `+` 悬浮球、Metaball 液桥及快捷浮层 |
| `quick-menu` | `QuickMenuConfig` | 演示快捷操作 | 声明式标签云、主药丸栈、双列按钮与高频主按钮配置 |
| `appearance-classes` | `string` | `"ld-theme ld-accent-blue"` | 主题与材质类（`ld-theme-light` / `ld-theme-dark` / `ld-material-solid` / `ld-accent-*`） |
| `accent-light` / `accent-dark` | `string` | `#007aff` / `#0a84ff` | 同步给 WebGL 离屏纹理的浅/深色强调色 |
| `shell-mode` | `boolean` | `true` | `true` 为单壳页 0-IPC 模式；`false` 使用传统 `wx.switchTab` |
| `sheet-count` | `number` | `0` | 宿主页打开半屏弹层时传 `> 0` 自动隐藏底栏 |

---

## 微信平台边界说明

微信小程序 WebGL `<canvas>` 无法像 Android `RenderEffect` 那样直接读取下方 WXML 页面的像素纹理，因此底栏后方页面内容的毛砂由原生 CSS `backdrop-filter: blur(8px) saturate(150%)` 承担；其余全部前景光学（图标与文字凸镜折射、四角 7 谱段色散、二次衰减内阴影、外悬浮投影、`InteractiveHighlight`、右侧 `+` Metaball 液桥及 6 通道物理弹簧）均在 WebGL 内以 60–120Hz 原生渲染。

---

## 致谢与协议

- 视觉与弹簧物理参考 Apple iOS 26 Liquid Glass 与开源项目 [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass)。
- 本项目基于 [MIT License](./LICENSE) 开源。
