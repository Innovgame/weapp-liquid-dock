import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RELEASE_DIR = path.join(ROOT, "release");
const STAGING_DIR = path.join(RELEASE_DIR, ".staging");

const pkg = JSON.parse(await readFile(path.join(ROOT, "package.json"), "utf8"));
const rawTag = process.argv[2] || `v${pkg.version}`;
const tag = rawTag.replace(/[^a-zA-Z0-9._-]/g, "");

await rm(RELEASE_DIR, { recursive: true, force: true });
await mkdir(STAGING_DIR, { recursive: true });

// 1. Drop-in component package
const compStage = path.join(STAGING_DIR, `weapp-liquid-dock-component-${tag}`);
await mkdir(compStage, { recursive: true });
const compItems = [
    ["src/components/liquid-dock", "components/liquid-dock"],
    ["src/config/dock.ts", "config/dock.ts"],
    ["src/services/haptics.ts", "services/haptics.ts"],
    ["src/styles/tokens.wxss", "styles/tokens.wxss"],
    ["src/styles/reset.wxss", "styles/reset.wxss"],
    ["LICENSE", "LICENSE"],
    ["README.md", "README.md"],
    ["README.zh-CN.md", "README.zh-CN.md"]
];
for (const [srcRel, destRel] of compItems) {
    const dest = path.join(compStage, destRel);
    await mkdir(path.dirname(dest), { recursive: true });
    await cp(path.join(ROOT, srcRel), dest, { recursive: true });
}

// 2. Ready-to-import compiled dist package
const distStage = path.join(STAGING_DIR, `weapp-liquid-dock-dist-${tag}`);
await mkdir(distStage, { recursive: true });
await cp(path.join(ROOT, "dist"), path.join(distStage, "dist"), { recursive: true });
await cp(path.join(ROOT, "project.config.json"), path.join(distStage, "project.config.json"));
await cp(path.join(ROOT, "LICENSE"), path.join(distStage, "LICENSE"));
await cp(path.join(ROOT, "README.md"), path.join(distStage, "README.md"));

function packArchive(dirName) {
    const tarOut = path.join(RELEASE_DIR, `${dirName}.tar.gz`);
    execFileSync("tar", ["-czf", tarOut, "-C", STAGING_DIR, dirName]);
    const zipOut = path.join(RELEASE_DIR, `${dirName}.zip`);
    execFileSync("zip", ["-rq", zipOut, dirName], { cwd: STAGING_DIR });
}

packArchive(`weapp-liquid-dock-component-${tag}`);
packArchive(`weapp-liquid-dock-dist-${tag}`);

await rm(STAGING_DIR, { recursive: true, force: true });
console.log(`[pack-release] Created release archives in release/ for ${tag}`);
