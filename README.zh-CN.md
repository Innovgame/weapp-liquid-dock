<div align="center">

# weapp-liquid-dock

**原生微信小程序 iOS 26 液态玻璃悬浮底栏 · 右侧 `+` 键 Metaball 液桥融合 · 连续光学散焦快捷浮层**

[![CI](https://github.com/Innovgame/weapp-liquid-dock/actions/workflows/ci.yml/badge.svg)](https://github.com/Innovgame/weapp-liquid-dock/actions/workflows/ci.yml)
[![Playground](https://img.shields.io/badge/在线实验室-GitHub%20Pages-007aff?style=flat)](https://innovgame.github.io/weapp-liquid-dock/)
[![License: MIT](https://img.shields.io/badge/License-MIT-24b452.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6.svg)](./tsconfig.json)
[![Platform](https://img.shields.io/badge/微信小程序-WebView%20%2B%20WebGL-07c160.svg)](./docs/architecture.md)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](./CONTRIBUTING.md)

[English](./README.md) · **简体中文** · [在线交互实验室](https://innovgame.github.io/weapp-liquid-dock/) · [架构与微信踩坑笔记](./docs/architecture.md)

</div>

---

## 核心亮点

- **1:1 液态玻璃 WebGL 光学内核** — 源自开源项目 [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass)：`circleMap` 凸镜折射（`lens(10p, 14p)`）、钳位 7 谱段四角色散、融合场外悬浮投影 `Shadow(alpha=p)`、二次衰减清透内阴影、45° 镜面高光边、`InteractiveHighlight` 随行聚光，以及静息早退（`b <= 0.002`）。
- **右侧 `+` 键解析 `smin` Metaball 液桥** — 按住液滴向右越界拖近 `+` 圆球时，基于解析平滑最小距离场拉出连续高光液桥颈部，双主题均无发灰断层与 `2px` 双环重影。
- **6 通道解耦果冻弹簧** — 独立驱动 `pos`、`bloom`、异相欠阻尼 `scaleX / scaleY`、速度形变 `squish`、外栏视差 `shellShift` 与聚光 `glow`，支持位置到站门控、快甩速度继承、越界橡皮筋、同 Tab 原地脉冲，全部交互 `≤ 680ms` 自动停帧（**静息 0 帧 `rAF`**）。
- **连续光学散焦 `+` 快捷浮层** — `@keyframes` 连续插值 `backdrop-filter: blur(0px) ↔ blur(12px)`，彻底消除首帧双曝光鬼影；去除胶囊双层嵌套模糊跳边、展开期 WebGL `uO` 平滑淡出永不切回 DOM 文字（0 跳字），并规避父级 `opacity < 1` 触发 Backdrop Root 露字。
- **单壳页 0-IPC 秒切** — 视图层 `shell.wxs` 在松手同帧切换内容容器，摆脱 `wx.switchTab` 白屏与延迟；`gesture.wxs` 内置 120Hz `touchmove` 合批防桥接堆积。
- **开箱即用 & 高度可定制** — 动态支持 2–5 个 Tab、内置 8 套矢量图标 + `registerLiquidIcon` 自定义 Canvas 路径、浅色 / 深色 / 跟随系统、3 套强调色预设、一键开关右侧 `+` 球（`show-action`），并内置实底模式 / 减弱动态效果 / 降低透明度自动降级。

---

## 浏览器在线光学实验室

无需安装微信开发者工具或构建，直接在浏览器体验并调节折射、色散、弹簧参数与逐帧散焦对比：

- **在线体验（GitHub Pages）**：[innovgame.github.io/weapp-liquid-dock](https://innovgame.github.io/weapp-liquid-dock/)
- **本地原型文件**：
  - [`playground/index.html`](./playground/index.html) — 实验室导航入口
  - [`playground/liquid-bottom-tabs.html`](./playground/liquid-bottom-tabs.html) — WebGL 凸镜折射、7 谱段色散与 6 通道弹簧沙盒
  - [`playground/quick-menu-defocus.html`](./playground/quick-menu-defocus.html) — 连续光学散焦 `blur(0 → 12px)` vs 传统固定模糊逐帧对比

---

## 方案对比

| 能力维度 | 原生 `wx.switchTab` | 纯 CSS 玻璃底栏 | **`weapp-liquid-dock`** |
| :--- | :---: | :---: | :---: |
| 凸镜曲面折射 & 7 谱段四角色散 | 不支持 | 不支持 | **支持（WebGL SDF）** |
| 异相果冻弹簧 & 快甩速度惯性 | 不支持 | 有限 | **支持（6 通道，≤ 680ms）** |
| 右侧 `+` 键 Metaball 液桥融合 | 不支持 | 不支持 | **支持（解析 `smin` 法线）** |
| 0-IPC 同帧切换页面内容 | 不支持（WebView 切换） | 需自建 | **内置（`shell.wxs`）** |
| 连续 `blur(0 → 12px)` 快捷浮层 | 不支持 | 易鬼影/露字 | **内置（0 鬼影 / 0 跳字）** |
| 静息渲染功耗 | 低 | 低 | **0 帧 `rAF` + 2× 纹理缓存** |
| 无障碍 / 实底 / 减弱动效降级 | 原生 | 需自建 | **全自动降级** |

---

## 渲染架构一览

```mermaid
flowchart LR
    Touch["触摸 / 拖拽 (120Hz)"] --> WXS["gesture.wxs + shell.wxs\n(触控合批 & 0-IPC 首帧换页)"]
    WXS --> Phys["liquid-physics.ts\n(6 通道解耦果冻弹簧)"]
    Phys --> GL["liquid-gl.ts\n(同层 WebGL 光学着色器)"]
    Shell["CSS .tab-set::before\nbackdrop-filter: blur(8px)"] --> Comp["最终画面合成\n60-120 FPS · 静息 0 rAF"]
    GL --> Comp
    Quick["晶透快捷浮层\nblur(0 ↔ 12px) + uO 同步淡出"] --> Comp
```

> 着色器公式、2× 像素校准方法以及 4 个微信 iOS WKWebView 实战避坑复盘详见：**[docs/architecture.md](./docs/architecture.md)**

---

## 6 通道弹簧物理参数

| 通道 | 刚度 `k` | 阻尼 `c` | 阻尼比 `ζ` | 视觉作用 |
| :--- | ---: | ---: | ---: | :--- |
| `pos` | `1000` | `63.25` | `1.00` | 临界阻尼平滑滑行 + 拖拽 `0.72×` 甩动速度继承 |
| `bloom` | `1000` | `63.25` | `1.00` | 瞬时光学抬起 + 位置到站门控收拢 |
| `scaleX` | `250` | `18.97` | `0.60` | 欠阻尼横向果冻膨胀（目标 `78 / 56`） |
| `scaleY` | `250` | `22.14` | `0.70` | 异相纵向果冻回弹，形成真实液滴弹性 |
| `squish` | `300` | `17.32` | `0.50` | 高速移动横向拉长 + 撞边/急停反向压缩 |
| `shellShift` / `glow` | `300` | `34.64` / `17.32` | `1.00` / `0.50` | 外栏 `±4px` 弹性视差 + `InteractiveHighlight` 随行聚光 |

---

## 快速开始

### 环境要求

- Node.js `>= 20`、`pnpm` `>= 10`
- [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)

### 本地运行

```bash
git clone https://github.com/Innovgame/weapp-liquid-dock.git
cd weapp-liquid-dock

pnpm install
pnpm verify       # 类型检查 + 物理/WXS/WXSS 守卫单测 + esbuild 构建 + 产物体积门禁
```

1. 用**微信开发者工具**直接导入仓库根目录（`project.config.json` 已将 `miniprogramRoot` 指向 `dist/`）。
2. 在首页内置的**实时调试面板**中，可直接切换浅色/深色/系统主题、液态玻璃/实底降级、3 套强调色、开关右侧 `+` 液桥与 4/3 Tabs。
3. 日常开发监听热构建：

```bash
pnpm dev
```

---

## 3 步移植到其他小程序

### 1. 复制无业务耦合的核心文件

从本仓库复制以下文件到你的小程序（也可直接在 [GitHub Releases](https://github.com/Innovgame/weapp-liquid-dock/releases) 下载打包好的组件包 `weapp-liquid-dock-component-*.zip`）：

```text
src/components/liquid-dock/   # 可独立复用的液态玻璃底栏组件
src/config/dock.ts            # Tab 与快捷浮层配置类型/示例
src/services/haptics.ts       # 触觉反馈安全封装
src/styles/tokens.wxss        # 浅色 / 深色 / 实底 CSS 令牌
src/styles/reset.wxss         # 极简 style:v2 按钮与盒模型重置
```

在 `app.wxss` 中引入样式令牌：

```css
@import "./styles/reset.wxss";
@import "./styles/tokens.wxss";
```

### 2. 在页面中注册 `<liquid-dock>`

```json
{
    "navigationStyle": "custom",
    "disableScroll": true,
    "usingComponents": {
        "liquid-dock": "/components/liquid-dock/index"
    }
}
```

### 3. 在 WXML 中绑定配置与事件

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
| `tabs` | `DockTabItem[]` | 4 个示例 Tab | 动态支持 2–5 个 Tab（`{ id, label, icon, path? }`） |
| `active-tab` | `string` | 首个 Tab ID | 当前激活的 Tab ID |
| `show-action` | `boolean` | `true` | 是否显示右侧 `+` 圆球、Metaball 液桥及快捷浮层 |
| `quick-menu` | `QuickMenuConfig` | 示例快捷操作 | 声明式标签云、主药丸栈、双列操作与主按钮 |
| `appearance-classes` | `string` | `"ld-theme ld-accent-blue"` | 主题/材质/强调色类（`ld-theme-light` / `ld-theme-dark` / `ld-material-solid` / `ld-accent-*`） |
| `accent-light` | `string` | `"#007aff"` | 浅色模式强调色（自动同步至 WebGL 离屏纹理） |
| `accent-dark` | `string` | `"#0a84ff"` | 深色模式强调色（自动同步至 WebGL 离屏纹理） |
| `shell-mode` | `boolean` | `true` | `true` 为单壳页 0-IPC 模式；`false` 走传统 `wx.switchTab` |
| `sheet-count` | `number` | `0` | 宿主页打开半屏弹层时传 `> 0` 自动隐藏底栏 |

### 组件事件

| 事件 | 回调参数（`e.detail`） | 说明 |
| :--- | :--- | :--- |
| `bind:change` | `{ tab: string, index: number }` | 点按松手或拖拽吸附后触发 |
| `bind:action` | `{ action: string, label: string }` | 点击快捷浮层任意胶囊时触发 |
| `bind:dockrect` | `{ left, top, width, height }` | 回传底栏矩形供 `shell.wxs` 首帧热区命中 |
| `bind:inert` | `{ inert: boolean }` | 浮层或弹层打开时置为 `true`，暂停底栏换页 |

### 注册自定义矢量图标

内置 8 套矢量图标：`home`、`compass`、`layers`、`user`、`grid`、`sparkles`、`bookmark`、`bell`。
也可以在挂载前通过 `registerLiquidIcon` 注册任意 24×24 Canvas 2D 图标路径：

```ts
import { registerLiquidIcon } from "./components/liquid-dock/liquid-gl";

registerLiquidIcon("rocket", (ctx, cx, cy) => {
    ctx.save();
    ctx.translate(cx - 12, cy - 12);
    // 在此绘制 24×24 图标路径
    ctx.restore();
});
```

---

## CI/CD 自动化流水线

仓库已内置开箱即用的 GitHub Actions 配置，推送到 GitHub 后自动生效：

- **持续集成（[`.github/workflows/ci.yml`](./.github/workflows/ci.yml)）**：在 Node `20` 与 `22` 矩阵下自动运行 `pnpm verify`（TypeScript 严格类型检查 + Vitest 物理/WXS/WXSS 防回归单测 + esbuild 构建 + `scripts/check-dist.mjs` 产物完整性与组件体积预算检查，并输出 Job Summary 体积表）。
- **在线实验室自动部署（[`.github/workflows/pages.yml`](./.github/workflows/pages.yml)）**：更新 `playground/` 时自动部署到 GitHub Pages（推送后在仓库 *Settings → Pages → Source* 选择 *GitHub Actions* 即可）。
- **版本发布打包（[`.github/workflows/release.yml`](./.github/workflows/release.yml)）**：推送语义化标签（如 `git tag v1.0.0 && git push origin v1.0.0`）自动运行全量校验，打包产出 **独立可移植组件包**（`weapp-liquid-dock-component-*.zip/.tar.gz`）与 **编译后 `dist` 演示包**（`weapp-liquid-dock-dist-*.zip/.tar.gz`）并自动发布 GitHub Release。
- **依赖巡检（[`.github/dependabot.yml`](./.github/dependabot.yml)）**：按月自动检查 GitHub Actions 与开发依赖更新。

---

## 微信平台边界说明

微信小程序 WebGL `<canvas>` 无法像 Android `RenderEffect` 那样直接采样下方 WXML 页面像素，因此：

- **底栏后方背景磨砂** 由原生 CSS `.tab-set::before` 的 `backdrop-filter: blur(8px) saturate(150%)` 承担；
- **全部前景光学效果**（图标与文字凸镜折射、四角 7 谱段色散、融合场悬浮投影、二次衰减清透内阴影、45° 镜面高光、`InteractiveHighlight`、右侧 `+` 解析 `smin` Metaball 液桥及 6 通道物理弹簧）均在 WebGL 内以 60–120 FPS 原生渲染。

---

## 参与贡献与协议

- 欢迎提交 Issue 与 Pull Request，提交前请阅读 **[CONTRIBUTING.md](./CONTRIBUTING.md)** 并确保 `pnpm verify` 全部通过。
- 光学折射模型与弹簧物理参考 Apple iOS 26 Liquid Glass 及开源项目 [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass)。
- 基于 **[MIT License](./LICENSE)** 开源。
