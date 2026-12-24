import { cp, mkdir, readdir, rm, stat, watch } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as esbuild } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_DIR = path.join(ROOT, "src");
const DIST_DIR = path.join(ROOT, "dist");
const STATIC_EXTS = new Set([".wxml", ".wxss", ".wxs", ".json", ".svg", ".png", ".jpg", ".webp"]);

async function collectFiles(dir, tsEntries = [], staticFiles = []) {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            await collectFiles(full, tsEntries, staticFiles);
            continue;
        }
        const ext = path.extname(entry.name);
        if (ext === ".ts" && !entry.name.endsWith(".d.ts")) {
            tsEntries.push(full);
        } else if (STATIC_EXTS.has(ext)) {
            staticFiles.push(full);
        }
    }
    return { tsEntries, staticFiles };
}

async function buildOnce() {
    const started = Date.now();
    await rm(DIST_DIR, { recursive: true, force: true });
    await mkdir(DIST_DIR, { recursive: true });

    const { tsEntries, staticFiles } = await collectFiles(SRC_DIR);

    if (tsEntries.length > 0) {
        await esbuild({
            entryPoints: tsEntries,
            outdir: DIST_DIR,
            outbase: SRC_DIR,
            bundle: false,
            format: "cjs",
            target: ["es2019"],
            platform: "neutral",
            sourcemap: false,
            logLevel: "warning"
        });
    }

    await Promise.all(
        staticFiles.map(async (srcFile) => {
            const rel = path.relative(SRC_DIR, srcFile);
            const destFile = path.join(DIST_DIR, rel);
            await mkdir(path.dirname(destFile), { recursive: true });
            await cp(srcFile, destFile);
        })
    );

    const elapsed = Date.now() - started;
    console.log(
        `[weapp-liquid-dock] Built dist/ (${tsEntries.length} TS modules, ${staticFiles.length} static assets) in ${elapsed}ms`
    );
}

const isWatch = process.argv.includes("--watch");
await buildOnce();

if (isWatch) {
    console.log("[weapp-liquid-dock] Watching src/ for changes...");
    let timer = null;
    let running = false;
    let pending = false;

    const trigger = () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(async () => {
            if (running) {
                pending = true;
                return;
            }
            running = true;
            try {
                await buildOnce();
            } catch (error) {
                console.error("[weapp-liquid-dock] Build failed:", error);
            } finally {
                running = false;
                if (pending) {
                    pending = false;
                    trigger();
                }
            }
        }, 80);
    };

    const watcher = watch(SRC_DIR, { recursive: true });
    for await (const event of watcher) {
        if (!event.filename) continue;
        const full = path.join(SRC_DIR, event.filename);
        try {
            await stat(full);
        } catch {
            // File deleted; rebuild anyway.
        }
        trigger();
    }
}
