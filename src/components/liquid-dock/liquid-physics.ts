export interface LiquidSpringConfig {
    dragK: number;
    dragC: number;
    snapK: number;
    snapC: number;
    bloomK: number;
    bloomC: number;
    scaleK: number;
    scaleXC: number;
    scaleYC: number;
    jellyK: number;
    jellyC: number;
    shellK: number;
    shellC: number;
    glowK: number;
    glowC: number;
    stretchGain: number;
}

// 1:1 Kyant0/AndroidLiquidGlass DampedDragAnimation + InteractiveHighlight springs:
// - pos: critically damped drag (zeta=1.0, k=1000); responsive glide on tap jump (settles <= 680ms)
// - bloom (pressProgress): critically damped (zeta=1.0, k=1000) for instant optical lift
// - scaleX (zeta=0.6, k=250) vs scaleY (zeta=0.7, k=250): asymmetric jelly bounce targeting 78/56
// - squish (velocity): zeta=0.5, k=300 -> stretch in motion, impact squash on braking
// - shellShift (offsetAnimation): zeta=1.0, k=300; glow (InteractiveHighlight): zeta=0.5, k=300
export const IOS_LIQUID_SPRING: LiquidSpringConfig = {
    dragK: 1000,
    dragC: 63.25,
    snapK: 1000,
    snapC: 63.25,
    bloomK: 1000,
    bloomC: 63.25,
    scaleK: 250,
    scaleXC: 18.97,
    scaleYC: 22.14,
    jellyK: 300,
    jellyC: 17.32,
    shellK: 300,
    shellC: 34.64,
    glowK: 300,
    glowC: 17.32,
    stretchGain: 0.016
};

export interface LiquidPhysicsState {
    pos: number;
    vel: number;
    targetPos: number;
    bloom: number;
    bloomVel: number;
    targetBloom: number;
    scaleX: number;
    scaleXVel: number;
    targetScaleX: number;
    scaleY: number;
    scaleYVel: number;
    targetScaleY: number;
    squish: number;
    squishVel: number;
    shellShift: number;
    shellShiftVel: number;
    targetShellShift: number;
    glow: number;
    glowVel: number;
    targetGlow: number;
    jumpReleaseAt: number;
    pendingRelease: boolean;
    dragging: boolean;
}

export interface TabTransitionHandoff {
    fromPos: number;
    fromVel: number;
    fromBloom: number;
    fromBloomVel: number;
    fromSquish: number;
    fromSquishVel: number;
    fromShellShift: number;
    fromShellShiftVel: number;
    toTab: string;
    toIndex: number;
    releaseRemainingMs: number;
    createdAt: number;
}

export const PRESSED_SCALE_X = 78 / 56;
export const PRESSED_SCALE_Y = 78 / 56;

const HANDOFF_TTL_MS = 650;
const HANDOFF_MAX_ADVANCE_MS = 80;

let pendingTransition: TabTransitionHandoff | null = null;

export function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}

export function rubberBandIndex(raw: number, maxIndex: number): number {
    const bounded = clamp(raw, 0, maxIndex);
    const over = raw - bounded;
    if (over === 0) return bounded;
    return bounded + Math.sign(over) * (1 - 1 / (Math.abs(over) * 1.45 + 1)) * 0.28;
}

export function createLiquidPhysics(tabIndex: number): LiquidPhysicsState {
    return {
        pos: tabIndex,
        vel: 0,
        targetPos: tabIndex,
        bloom: 0,
        bloomVel: 0,
        targetBloom: 0,
        scaleX: 1,
        scaleXVel: 0,
        targetScaleX: 1,
        scaleY: 1,
        scaleYVel: 0,
        targetScaleY: 1,
        squish: 0,
        squishVel: 0,
        shellShift: 0,
        shellShiftVel: 0,
        targetShellShift: 0,
        glow: 0,
        glowVel: 0,
        targetGlow: 0,
        jumpReleaseAt: 0,
        pendingRelease: false,
        dragging: false
    };
}

export function resetLiquidPhysics(phys: LiquidPhysicsState, tabIndex: number): void {
    Object.assign(phys, createLiquidPhysics(tabIndex));
}

function engageLift(phys: LiquidPhysicsState): void {
    phys.pendingRelease = false;
    phys.targetBloom = 1;
    phys.targetScaleX = PRESSED_SCALE_X;
    phys.targetScaleY = PRESSED_SCALE_Y;
    phys.targetGlow = 1;
}

function collapseLift(phys: LiquidPhysicsState): void {
    phys.pendingRelease = false;
    phys.jumpReleaseAt = 0;
    phys.targetBloom = 0;
    phys.targetScaleX = 1;
    phys.targetScaleY = 1;
    phys.targetGlow = 0;
    phys.targetShellShift = 0;
}

export function beginPress(phys: LiquidPhysicsState, tappedIndex: number, currentIndex: number): void {
    phys.dragging = true;
    phys.jumpReleaseAt = 0;
    engageLift(phys);
    phys.squishVel -= 1.2;
    if (tappedIndex === currentIndex) phys.targetPos = currentIndex;
}

export function updateDragTarget(
    phys: LiquidPhysicsState,
    rawProgress: number,
    dx: number,
    barWidth: number,
    maxIndex: number
): void {
    phys.dragging = true;
    phys.jumpReleaseAt = 0;
    engageLift(phys);
    phys.targetPos = rubberBandIndex(rawProgress, maxIndex);
    if (barWidth > 0) {
        const frac = clamp(dx / barWidth, -1, 1);
        const easeOut = 1 - Math.pow(1 - Math.abs(frac), 2.2);
        phys.targetShellShift = 4.0 * Math.sign(frac) * easeOut;
    } else {
        phys.targetShellShift = 0;
    }
}

export function releaseDrag(
    phys: LiquidPhysicsState,
    fingerVelTabsPerSec: number,
    nowMs: number,
    maxIndex: number
): number {
    phys.dragging = false;
    phys.targetShellShift = 0;
    const carriedVel = clamp(fingerVelTabsPerSec * 0.72, -18, 18);
    phys.vel = carriedVel;
    const targetIdx = clamp(Math.round(phys.pos + carriedVel * 0.085), 0, maxIndex);
    phys.targetPos = targetIdx;
    engageLift(phys);
    phys.pendingRelease = true;
    phys.jumpReleaseAt = nowMs + 45;
    return targetIdx;
}

export function triggerTapJump(phys: LiquidPhysicsState, targetIdx: number, nowMs: number): void {
    phys.dragging = false;
    phys.targetShellShift = 0;
    const dist = Math.abs(targetIdx - phys.pos);
    phys.targetPos = targetIdx;
    engageLift(phys);
    phys.pendingRelease = true;
    if (dist > 0.05) {
        phys.jumpReleaseAt = nowMs + 32;
    } else {
        phys.scaleXVel += 1.3;
        phys.scaleYVel += 1.0;
        phys.squishVel += 1.4;
        phys.jumpReleaseAt = nowMs + 85;
    }
}

export function cancelLiquidGesture(phys: LiquidPhysicsState, currentIndex: number): void {
    phys.dragging = false;
    phys.targetPos = currentIndex;
    collapseLift(phys);
}

function springStep(v: number, dv: number, t: number, k: number, c: number, dt: number): [number, number] {
    const nv = dv + (-k * (v - t) - c * dv) * dt;
    return [v + nv * dt, nv];
}

/**
 * Advances the decoupled 6-channel spring physics by dtSec.
 * Returns true if the simulation should keep running, or false once settled (zero idle rAF).
 */
export function stepLiquidPhysics(
    phys: LiquidPhysicsState,
    dtSec: number,
    nowMs: number,
    tabCount: number,
    cfg: LiquidSpringConfig = IOS_LIQUID_SPRING
): boolean {
    const dt = clamp(dtSec, 0.002, 0.032);
    const maxIndex = Math.max(0, tabCount - 1);

    [phys.pos, phys.vel] = springStep(
        phys.pos,
        phys.vel,
        phys.targetPos,
        phys.dragging ? cfg.dragK : cfg.snapK,
        phys.dragging ? cfg.dragC : cfg.snapC,
        dt
    );
    if (
        !phys.dragging &&
        phys.pendingRelease &&
        nowMs >= phys.jumpReleaseAt &&
        Math.abs(phys.targetPos - phys.pos) < Math.max(0.08, maxIndex * 0.025)
    ) {
        collapseLift(phys);
    }

    [phys.bloom, phys.bloomVel] = springStep(phys.bloom, phys.bloomVel, phys.targetBloom, cfg.bloomK, cfg.bloomC, dt);
    [phys.scaleX, phys.scaleXVel] = springStep(
        phys.scaleX,
        phys.scaleXVel,
        phys.targetScaleX,
        cfg.scaleK,
        cfg.scaleXC,
        dt
    );
    [phys.scaleY, phys.scaleYVel] = springStep(
        phys.scaleY,
        phys.scaleYVel,
        phys.targetScaleY,
        cfg.scaleK,
        cfg.scaleYC,
        dt
    );
    const edgeOver = phys.pos < 0 ? -phys.pos : phys.pos > maxIndex ? phys.pos - maxIndex : 0;
    const targetSquish = Math.min(0.24, Math.abs(phys.vel) * cfg.stretchGain) - Math.min(0.14, edgeOver * 0.52);
    [phys.squish, phys.squishVel] = springStep(phys.squish, phys.squishVel, targetSquish, cfg.jellyK, cfg.jellyC, dt);
    [phys.shellShift, phys.shellShiftVel] = springStep(
        phys.shellShift,
        phys.shellShiftVel,
        phys.targetShellShift,
        cfg.shellK,
        cfg.shellC,
        dt
    );
    [phys.glow, phys.glowVel] = springStep(phys.glow, phys.glowVel, phys.targetGlow, cfg.glowK, cfg.glowC, dt);

    const a = Math.abs;
    const settled =
        !phys.dragging &&
        !phys.pendingRelease &&
        phys.jumpReleaseAt === 0 &&
        Math.max(
            a(phys.pos - phys.targetPos),
            a(phys.bloom - phys.targetBloom) * 0.72,
            a(phys.scaleX - phys.targetScaleX) * 0.84,
            a(phys.scaleY - phys.targetScaleY) * 0.84,
            a(phys.squish),
            a(phys.glow - phys.targetGlow) * 0.56
        ) < 0.01 &&
        Math.max(
            a(phys.vel),
            a(phys.bloomVel),
            a(phys.scaleXVel) * 0.84,
            a(phys.scaleYVel) * 0.84,
            a(phys.squishVel) * 0.84
        ) < 0.05 &&
        a(phys.shellShift) < 0.08;

    if (settled) {
        const { targetPos, targetBloom, targetScaleX, targetScaleY, targetGlow } = phys;
        Object.assign(phys, createLiquidPhysics(targetPos), {
            bloom: targetBloom,
            targetBloom,
            scaleX: targetScaleX,
            targetScaleX,
            scaleY: targetScaleY,
            targetScaleY,
            glow: targetGlow,
            targetGlow
        });
        return false;
    }
    return true;
}

export function publishTabTransition(handoff: TabTransitionHandoff): void {
    pendingTransition = { ...handoff };
}

export function clearTabTransition(): void {
    pendingTransition = null;
}

export function consumeTabTransition(toTab: string, nowMs: number): TabTransitionHandoff | null {
    if (!pendingTransition) return null;
    if (nowMs - pendingTransition.createdAt > HANDOFF_TTL_MS) {
        pendingTransition = null;
        return null;
    }
    if (pendingTransition.toTab !== toTab) return null;
    const ticket = pendingTransition;
    pendingTransition = null;
    return ticket;
}

export function applyTransitionHandoff(
    phys: LiquidPhysicsState,
    handoff: TabTransitionHandoff,
    nowMs: number,
    tabCount: number,
    cfg: LiquidSpringConfig = IOS_LIQUID_SPRING
): void {
    const elapsedMs = clamp(nowMs - handoff.createdAt, 0, HANDOFF_MAX_ADVANCE_MS);
    const initialScaleX = 1 + (PRESSED_SCALE_X - 1) * clamp(handoff.fromBloom, 0, 1);
    const initialScaleY = 1 + (PRESSED_SCALE_Y - 1) * clamp(handoff.fromBloom, 0, 1);
    Object.assign(phys, {
        pos: handoff.fromPos,
        vel: handoff.fromVel,
        targetPos: handoff.toIndex,
        bloom: handoff.fromBloom,
        bloomVel: handoff.fromBloomVel,
        targetBloom: 1,
        scaleX: initialScaleX,
        scaleXVel: 0,
        targetScaleX: PRESSED_SCALE_X,
        scaleY: initialScaleY,
        scaleYVel: 0,
        targetScaleY: PRESSED_SCALE_Y,
        squish: handoff.fromSquish,
        squishVel: handoff.fromSquishVel,
        shellShift: handoff.fromShellShift,
        shellShiftVel: handoff.fromShellShiftVel,
        targetShellShift: 0,
        glow: clamp(handoff.fromBloom, 0, 1),
        glowVel: 0,
        targetGlow: 1,
        dragging: false,
        pendingRelease: true,
        jumpReleaseAt: handoff.createdAt + handoff.releaseRemainingMs
    });

    const stepMs = 4;
    let simMs = handoff.createdAt;
    const targetSimMs = handoff.createdAt + elapsedMs;
    while (simMs < targetSimMs) {
        const dtMs = Math.min(stepMs, targetSimMs - simMs);
        simMs += dtMs;
        stepLiquidPhysics(phys, dtMs / 1000, simMs, tabCount, cfg);
    }
    if (phys.jumpReleaseAt > 0) {
        phys.jumpReleaseAt = nowMs + Math.max(24, handoff.releaseRemainingMs - elapsedMs);
    }
}
