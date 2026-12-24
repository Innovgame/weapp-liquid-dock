import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    applyTransitionHandoff,
    beginPress,
    clearTabTransition,
    consumeTabTransition,
    createLiquidPhysics,
    publishTabTransition,
    releaseDrag,
    rubberBandIndex,
    stepLiquidPhysics,
    triggerTapJump,
    updateDragTarget
} from "../src/components/liquid-dock/liquid-physics";

afterEach(() => {
    clearTabTransition();
});

describe("liquid-physics 6-channel spring engine and cross-page handoff", () => {
    it("blooms on tap jump with critically damped arrival, reaches full droplet expansion, and settles <= 680ms", () => {
        const phys = createLiquidPhysics(0);
        let now = 1000;
        triggerTapJump(phys, 2, now);

        let peakBloom = 0;
        let peakScaleX = 1;
        let peakSquish = 0;
        let maxPos = 0;
        let running = true;
        let steps = 0;
        for (let step = 0; step < 240 && running; step++) {
            now += 8;
            steps++;
            running = stepLiquidPhysics(phys, 0.008, now, 4);
            peakBloom = Math.max(peakBloom, phys.bloom);
            peakScaleX = Math.max(peakScaleX, phys.scaleX);
            peakSquish = Math.max(peakSquish, phys.squish);
            maxPos = Math.max(maxPos, phys.pos);
        }

        expect(peakBloom).toBeGreaterThan(0.92);
        expect(peakScaleX).toBeGreaterThan(1.36);
        expect(peakSquish).toBeGreaterThan(0.12);
        expect(maxPos).toBeLessThanOrEqual(2.01);
        expect(running).toBe(false);
        expect(steps * 8).toBeLessThanOrEqual(680);
        expect(phys.pos).toBe(2);
        expect(phys.bloom).toBe(0);
        expect(phys.squish).toBe(0);
        expect(phys.scaleX).toBe(1);
        expect(phys.scaleY).toBe(1);
        expect(phys.glow).toBe(0);
    });

    it("exhibits asymmetric scaleX/scaleY jelly wobble, negative braking squash, and same-tab tactile pulse", () => {
        const phys = createLiquidPhysics(0);
        let now = 1000;
        triggerTapJump(phys, 3, now);

        let sawScaleDivergence = false;
        let sawNegativeSquish = false;
        let peakGlow = 0;
        let running = true;
        let steps = 0;
        for (let step = 0; step < 240 && running; step++) {
            now += 8;
            steps++;
            running = stepLiquidPhysics(phys, 0.008, now, 4);
            if (Math.abs(phys.scaleX - phys.scaleY) > 0.02) sawScaleDivergence = true;
            if (phys.squish < -0.005) sawNegativeSquish = true;
            peakGlow = Math.max(peakGlow, phys.glow);
        }

        expect(sawScaleDivergence).toBe(true);
        expect(sawNegativeSquish).toBe(true);
        expect(peakGlow).toBeGreaterThan(0.9);
        expect(running).toBe(false);
        expect(steps * 8).toBeLessThanOrEqual(700);
        expect(phys.pos).toBe(3);

        triggerTapJump(phys, 3, now);
        let pulsePeakScaleX = 1;
        running = true;
        for (let step = 0; step < 160 && running; step++) {
            now += 8;
            running = stepLiquidPhysics(phys, 0.008, now, 4);
            pulsePeakScaleX = Math.max(pulsePeakScaleX, phys.scaleX);
        }
        expect(pulsePeakScaleX).toBeGreaterThan(1.1);
        expect(running).toBe(false);
        expect(phys.scaleX).toBe(1);
        expect(phys.bloom).toBe(0);
    });

    it("rubber-bands beyond bounds and carries flick velocity into drag snap target", () => {
        expect(rubberBandIndex(-1.2, 3)).toBeLessThan(0);
        expect(rubberBandIndex(-1.2, 3)).toBeGreaterThan(-0.28);
        expect(rubberBandIndex(4.5, 3)).toBeGreaterThan(3);
        expect(rubberBandIndex(4.5, 3)).toBeLessThan(3.28);

        const phys = createLiquidPhysics(0);
        beginPress(phys, 0, 0);
        updateDragTarget(phys, 1.35, 92, 280, 3);
        phys.pos = 1.35;
        const targetIdx = releaseDrag(phys, 9.0, 2000, 3);
        expect(targetIdx).toBe(2);
        expect(phys.vel).toBeGreaterThan(5);
        expect(phys.targetBloom).toBe(1);
    });

    it("hands off in-flight transition across pages, consumes once, and expires stale tickets", () => {
        publishTabTransition({
            fromPos: 0,
            fromVel: 4.6,
            fromBloom: 0.55,
            fromBloomVel: 4,
            fromSquish: 0.02,
            fromSquishVel: 2.1,
            fromShellShift: 0,
            fromShellShiftVel: 0,
            toTab: "optics",
            toIndex: 2,
            releaseRemainingMs: 145,
            createdAt: 5000
        });

        expect(consumeTabTransition("motion", 5024)).toBeNull();

        const ticket = consumeTabTransition("optics", 5024);
        expect(ticket).not.toBeNull();
        expect(consumeTabTransition("optics", 5025)).toBeNull();

        const destPhys = createLiquidPhysics(2);
        applyTransitionHandoff(destPhys, ticket!, 5024, 4);
        expect(destPhys.pos).toBeGreaterThan(0.05);
        expect(destPhys.pos).toBeLessThan(1.4);
        expect(destPhys.bloom).toBeGreaterThan(0.55);
        expect(destPhys.targetPos).toBe(2);

        publishTabTransition({ ...ticket!, createdAt: 1000 });
        expect(consumeTabTransition("optics", 2000)).toBeNull();
    });
});

describe("gesture.wxs dynamic tabs, move coalescing, and fast-tap deduplication", () => {
    it("supports arbitrary dynamic tab lists, coalesces 120Hz touchmove bursts, and deduplicates synthetic taps", async () => {
        const module: { exports: unknown } = { exports: null };
        runInNewContext(await readFile("src/components/liquid-dock/gesture.wxs", "utf8"), { module });
        const handlers = module.exports as Record<string, (...args: unknown[]) => void>;
        const state: Record<string, unknown> = {};
        const callMethod = vi.fn();
        const bar = { addClass: vi.fn(), removeClass: vi.fn(), setStyle: vi.fn() };
        const owner = { getState: () => state, selectComponent: vi.fn(), callMethod };

        const customTabs = ["feed", "shop", "saved"];
        handlers.sync!(["feed", 90, 0, false, false, true, customTabs], undefined, owner, bar);

        handlers.start!(
            {
                currentTarget: { dataset: { tab: "saved" } },
                touches: [{ clientX: 210, clientY: 20, identifier: 1 }],
                timeStamp: 100
            },
            owner
        );
        expect(callMethod).toHaveBeenLastCalledWith("onGlTouchStart", { index: 2, clientX: 210, time: 100 });

        handlers.move!(
            {
                currentTarget: { dataset: { tab: "saved" } },
                touches: [{ clientX: 240, clientY: 21, identifier: 1 }],
                timeStamp: 108
            },
            owner
        );
        expect(callMethod).toHaveBeenLastCalledWith("onGlTouchMove", { clientX: 240, dx: 30, time: 108 });

        const countAfterFirstMove = callMethod.mock.calls.length;
        handlers.move!(
            {
                currentTarget: { dataset: { tab: "saved" } },
                touches: [{ clientX: 241, clientY: 21, identifier: 1 }],
                timeStamp: 112
            },
            owner
        );
        expect(callMethod).toHaveBeenCalledTimes(countAfterFirstMove);

        handlers.move!(
            {
                currentTarget: { dataset: { tab: "saved" } },
                touches: [{ clientX: 246, clientY: 21, identifier: 1 }],
                timeStamp: 124
            },
            owner
        );
        expect(callMethod).toHaveBeenLastCalledWith("onGlTouchMove", { clientX: 246, dx: 36, time: 124 });

        handlers.end!(
            {
                currentTarget: { dataset: { tab: "saved" } },
                touches: [],
                changedTouches: [{ clientX: 255, clientY: 21, identifier: 1 }],
                timeStamp: 132
            },
            owner
        );
        expect(callMethod).toHaveBeenLastCalledWith("onGlTouchEnd", {
            moved: true,
            index: 2,
            clientX: 255,
            dx: 45,
            time: 132,
            token: 0
        });

        const callsBeforeTap = callMethod.mock.calls.length;
        handlers.tap!({ currentTarget: { dataset: { tab: "saved" } }, timeStamp: 150 }, owner);
        expect(callMethod).toHaveBeenCalledTimes(callsBeforeTap);

        handlers.tap!({ currentTarget: { dataset: { tab: "shop" } }, timeStamp: 200 }, owner);
        expect(callMethod).toHaveBeenLastCalledWith("changeTab", {
            currentTarget: { dataset: { tab: "shop" } },
            token: 0
        });
    });
});

describe("shell.wxs zero-IPC same-frame pane switching", () => {
    it("swaps mounted pane classes immediately on dock tap without waiting for AppService setData", async () => {
        const module: { exports: unknown } = { exports: null };
        runInNewContext(await readFile("src/pages/index/shell.wxs", "utf8"), { module });
        const handlers = module.exports as Record<string, (...args: unknown[]) => void>;

        const state: Record<string, unknown> = {};
        const nodes = new Map<string, { addClass: ReturnType<typeof vi.fn>; removeClass: ReturnType<typeof vi.fn> }>();
        const getNode = (sel: string) => {
            if (!nodes.has(sel)) nodes.set(sel, { addClass: vi.fn(), removeClass: vi.fn() });
            return nodes.get(sel)!;
        };
        const owner = { getState: () => state, selectComponent: getNode };

        const tabIds = ["home", "motion", "optics", "guide"];
        handlers.sync!(
            ["home", { home: true, motion: true, optics: true, guide: true }, 16, 700, 280, 62, false, tabIds],
            undefined,
            owner
        );

        // Tap inside slot 2 ("optics", x = 16 + 2.5 * 70 = 191)
        handlers.dockStart!({ touches: [{ clientX: 191, clientY: 730, identifier: 7 }] }, owner);
        handlers.dockEnd!({ touches: [], changedTouches: [{ clientX: 191, clientY: 730, identifier: 7 }] }, owner);

        expect(getNode("#shell-pane-home").removeClass).toHaveBeenCalledWith("is-active");
        expect(getNode("#shell-pane-home").addClass).toHaveBeenCalledWith("is-hidden");
        expect(getNode("#shell-pane-optics").removeClass).toHaveBeenCalledWith("is-hidden");
        expect(getNode("#shell-pane-optics").addClass).toHaveBeenCalledWith("is-active");
    });
});
