import { appendFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST_DIR = path.join(ROOT, "dist");

const REQUIRED_FILES = [
    "app.js",
    "app.json",
    "app.wxss",
    "theme.json",
    "sitemap.json",
    "pages/index/index.js",
    "pages/index/index.json",
    "pages/index/index.wxml",
    "pages/index/index.wxss",
    "pages/index/shell.wxs",
    "components/liquid-dock/index.js",
    "components/liquid-dock/index.json",
    "components/liquid-dock/index.wxml",
    "components/liquid-dock/index.wxss",
    "components/liquid-dock/icons.wxss",
    "components/liquid-dock/gesture.wxs",
    "components/liquid-dock/liquid-gl.js",
    "components/liquid-dock/liquid-physics.js",
    "styles/tokens.wxss",
    "styles/reset.wxss"
];

// Budget for drop-in component runtime logic (JS + WXS, uncompressed)
const MAX_COMPONENT_CODE_BYTES = 72 * 1024;

async function walkSizes(dir, base = dir, acc = []) {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            await walkSizes(full, base, acc);
        } else {
            const info = await stat(full);
            acc.push({ rel: path.relative(base, full).replace(/\\/g, "/"), bytes: info.size });
        }
    }
    return acc;
}

function formatKb(bytes) {
    return `${(bytes / 1024).toFixed(2)} KiB`;
}

const missing = [];
for (const rel of REQUIRED_FILES) {
    try {
        const info = await stat(path.join(DIST_DIR, rel));
        if (!info.isFile() || info.size === 0) missing.push(rel);
    } catch {
        missing.push(rel);
    }
}

if (missing.length > 0) {
    console.error(`[check-dist] Missing or empty build artifacts:\n- ${missing.join("\n- ")}`);
    process.exit(1);
}

const files = await walkSizes(DIST_DIR);
const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
const componentFiles = files.filter((f) => f.rel.startsWith("components/liquid-dock/"));
const componentTotalBytes = componentFiles.reduce((sum, f) => sum + f.bytes, 0);
const componentCodeBytes = componentFiles
    .filter((f) => f.rel.endsWith(".js") || f.rel.endsWith(".wxs"))
    .reduce((sum, f) => sum + f.bytes, 0);

if (componentCodeBytes > MAX_COMPONENT_CODE_BYTES) {
    console.error(
        `[check-dist] Component JS+WXS size (${formatKb(componentCodeBytes)}) exceeded budget (${formatKb(MAX_COMPONENT_CODE_BYTES)})`
    );
    process.exit(1);
}

const summaryLines = [
    "### `weapp-liquid-dock` Build Artifact Check",
    "",
    "| Metric | Size | Status |",
    "| :--- | ---: | :--- |",
    `| Total \`dist/\` (${files.length} files) | ${formatKb(totalBytes)} (${totalBytes} B) | Pass |`,
    `| \`components/liquid-dock/\` total (${componentFiles.length} files) | ${formatKb(componentTotalBytes)} (${componentTotalBytes} B) | Pass |`,
    `| Component JS + WXS runtime | ${formatKb(componentCodeBytes)} / ${formatKb(MAX_COMPONENT_CODE_BYTES)} | Pass |`,
    ""
];

console.log(
    `[check-dist] OK: ${files.length} files (${formatKb(totalBytes)}), component runtime ${formatKb(componentCodeBytes)} / ${formatKb(MAX_COMPONENT_CODE_BYTES)}`
);

if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, `${summaryLines.join("\n")}\n`);
}
