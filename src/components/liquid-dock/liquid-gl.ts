import type { BuiltinTabIcon } from "../../config/dock";
import type { LiquidPhysicsState } from "./liquid-physics";

export interface Offscreen2DContext {
    fillStyle: string;
    strokeStyle: string;
    lineWidth: number;
    lineCap: string;
    font: string;
    textAlign: "center" | "left" | "right";
    textBaseline: "middle" | "top" | "bottom" | "alphabetic";
    save(): void;
    restore(): void;
    scale(x: number, y: number): void;
    translate(x: number, y: number): void;
    clearRect(x: number, y: number, w: number, h: number): void;
    beginPath(): void;
    closePath(): void;
    moveTo(x: number, y: number): void;
    lineTo(x: number, y: number): void;
    arcTo(x1: number, y1: number, x2: number, y2: number, radius: number): void;
    arc(x: number, y: number, radius: number, startAngle: number, endAngle: number, counterclockwise?: boolean): void;
    bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void;
    fill(fillRule?: "nonzero" | "evenodd"): void;
    stroke(): void;
    fillText(text: string, x: number, y: number): void;
    getImageData(
        x: number,
        y: number,
        w: number,
        h: number
    ): { data: Uint8ClampedArray; width: number; height: number };
}

export type LiquidIconDrawer = (ctx: Offscreen2DContext, cx: number, cy: number) => void;

export interface LiquidTabDescriptor {
    id: string;
    label: string;
    icon?: BuiltinTabIcon | string;
    drawIcon?: LiquidIconDrawer;
}

export interface LiquidGlTheme {
    isDark: boolean;
    accentLight?: string;
    accentDark?: string;
}

interface GlContextAttrs {
    alpha?: boolean;
    antialias?: boolean;
    depth?: boolean;
    stencil?: boolean;
    premultipliedAlpha?: boolean;
    preserveDrawingBuffer?: boolean;
}

type GlShader = object;
type GlProgram = object;
type GlBuffer = object;
type GlTexture = object;
type GlUniformLocation = object;

interface GlContext {
    readonly VERTEX_SHADER: number;
    readonly FRAGMENT_SHADER: number;
    readonly COMPILE_STATUS: number;
    readonly LINK_STATUS: number;
    readonly ARRAY_BUFFER: number;
    readonly STATIC_DRAW: number;
    readonly FLOAT: number;
    readonly TEXTURE_2D: number;
    readonly TEXTURE0: number;
    readonly TEXTURE1: number;
    readonly UNPACK_PREMULTIPLY_ALPHA_WEBGL: number;
    readonly TEXTURE_WRAP_S: number;
    readonly TEXTURE_WRAP_T: number;
    readonly CLAMP_TO_EDGE: number;
    readonly TEXTURE_MIN_FILTER: number;
    readonly TEXTURE_MAG_FILTER: number;
    readonly LINEAR: number;
    readonly RGBA: number;
    readonly UNSIGNED_BYTE: number;
    readonly COLOR_BUFFER_BIT: number;
    readonly TRIANGLE_STRIP: number;
    createShader(type: number): GlShader | null;
    shaderSource(shader: GlShader, source: string): void;
    compileShader(shader: GlShader): void;
    getShaderParameter(shader: GlShader, pname: number): unknown;
    deleteShader(shader: GlShader): void;
    createProgram(): GlProgram | null;
    attachShader(program: GlProgram, shader: GlShader): void;
    linkProgram(program: GlProgram): void;
    getProgramParameter(program: GlProgram, pname: number): unknown;
    deleteProgram(program: GlProgram): void;
    useProgram(program: GlProgram): void;
    createBuffer(): GlBuffer | null;
    bindBuffer(target: number, buffer: GlBuffer): void;
    bufferData(target: number, data: ArrayBufferView, usage: number): void;
    deleteBuffer(buffer: GlBuffer): void;
    getAttribLocation(program: GlProgram, name: string): number;
    enableVertexAttribArray(index: number): void;
    vertexAttribPointer(i: number, s: number, t: number, n: boolean, st: number, o: number): void;
    getUniformLocation(program: GlProgram, name: string): GlUniformLocation | null;
    uniform1i(location: GlUniformLocation | null, x: number): void;
    uniform1f(location: GlUniformLocation | null, x: number): void;
    uniform2f(location: GlUniformLocation | null, x: number, y: number): void;
    uniform3f(location: GlUniformLocation | null, x: number, y: number, z: number): void;
    createTexture(): GlTexture | null;
    bindTexture(target: number, texture: GlTexture): void;
    deleteTexture(texture: GlTexture): void;
    pixelStorei(pname: number, param: number): void;
    texParameteri(target: number, pname: number, param: number): void;
    texImage2D(
        t: number,
        l: number,
        i: number,
        w: number,
        h: number,
        b: number,
        f: number,
        ty: number,
        p: Uint8Array
    ): void;
    activeTexture(texture: number): void;
    viewport(x: number, y: number, width: number, height: number): void;
    clearColor(red: number, green: number, blue: number, alpha: number): void;
    clear(mask: number): void;
    drawArrays(mode: number, first: number, count: number): void;
}

export interface WechatCanvasNode {
    width: number;
    height: number;
    getContext(type: "webgl", attrs?: GlContextAttrs): GlContext | null;
    requestAnimationFrame(cb: (timestamp: number) => void): number;
    cancelAnimationFrame(id: number): void;
}

interface Offscreen2DCanvas {
    width: number;
    height: number;
    getContext(type: "2d"): Offscreen2DContext | null;
}

export interface LiquidGlMetrics {
    canvasW: number;
    canvasH: number;
    barX: number;
    barY: number;
    barW: number;
    barH: number;
    plusCx: number;
    plusCy: number;
    plusR: number;
    dpr: number;
}

export interface LiquidGlRenderer {
    resizeAndPaintTextures(
        metrics: LiquidGlMetrics,
        tabs: readonly LiquidTabDescriptor[],
        theme: LiquidGlTheme
    ): boolean;
    render(phys: LiquidPhysicsState, isDark: boolean, barOpacity?: number, showPlus?: boolean): void;
    requestFrame(cb: (timestamp: number) => void): number;
    cancelFrame(id: number): void;
    dispose(): void;
}

interface CachedDockPixels {
    w: number;
    h: number;
    base: Uint8Array;
    tint: Uint8Array;
}

// Shared across all dock instances: rasterizes OffscreenCanvas 2D + getImageData
// ONCE per (layout, tabs, theme, accent) instead of repeating across pages.
const dockPixelCache = new Map<string, CachedDockPixels>();
const MAX_PIXEL_CACHE_ENTRIES = 6;

const DEFAULT_ACCENT_LIGHT = "#007aff";
const DEFAULT_ACCENT_DARK = "#0a84ff";

export function clearDockPixelCache(): void {
    dockPixelCache.clear();
}

function pixelCacheKey(m: LiquidGlMetrics, tabs: readonly LiquidTabDescriptor[], theme: LiquidGlTheme): string {
    const tabSig = tabs.map((t) => `${t.id}:${t.icon ?? ""}:${t.label}`).join(",");
    const accent = theme.isDark
        ? (theme.accentDark ?? DEFAULT_ACCENT_DARK)
        : (theme.accentLight ?? DEFAULT_ACCENT_LIGHT);
    return (
        [m.canvasW, m.canvasH, m.barX, m.barY, m.barW, m.barH, m.plusCx, m.plusCy, m.plusR]
            .map((v) => Math.round(v * 2))
            .join(":") + `:${m.dpr}:${theme.isDark ? 1 : 0}:${accent}:${tabSig}`
    );
}

const VERT_SRC =
    "attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos*0.5+0.5;vUv.y=1.0-vUv.y;gl_Position=vec4(aPos,0.0,1.0);}";

// 1:1 Kyant0/AndroidLiquidGlass LiquidBottomTabs + Shaders.kt optical shader + Metaball '+' bridge:
// - Resting early-out (b <= 0.002): Kyant0 onDrawSurface 10% tint (Black@0.10 Light / White@0.10 Dark)
// - Dynamic lens: outer floating Shadow(alpha=p) + CombinedBackdrop + circleMap lens(10*p, 14*p)
//   + bounded 7-band 4-corner dispersion + smooth quadratic InnerShadow + luminous 45 deg rim + '+' bridge.
const FRAG_SRC = `precision highp float;\n#define S smoothstep\n#define C clamp\n#define M mix\n#define V vec2\n#define U vec3\n#define W vec4\n#define F float\n#define L length\n#define N normalize\nvarying V vUv;uniform sampler2D u0,u1;uniform V uR,uBO,uBS,uOC,uOH,uPC;uniform F uPR,uB,uG,uMK,uMP,uD,uS,uO,uPA,uTC;V gBC,gBH,gTH;F gSc,gGA,dk;F sd(V p,V h){F k=min(h.x,h.y);V q=abs(p)-h+k;return L(max(q,0.))-k+min(max(q.x,q.y),0.);}V gr(V p,V h){F k=min(h.x,h.y);V q=abs(p)-h+k;if(q.x>=0.||q.y>=0.){V m=max(q,0.);F l=L(m);return l<1e-4?V(0.,sign(p.y)):sign(p)*(m/l);}F x=step(q.y,q.x);return sign(p)*V(x,1.-x);}F mF(V p){F a=L(p-uPC)-uPR,o=sd(p-uOC,uOH);if(uMK<=.01)return o;F h=C(.5+.5*(a-o)/uMK,0.,1.);return M(a,o,h)-uMK*h*(1.-h);}W sp(sampler2D t,V p){V u=p/uR;return(u.x<0.||u.x>1.||u.y<0.||u.y>1.)?W(0.):texture2D(t,u);}W sA(V p){V l=p-V(uS,0.);F il=uBO.x+5.,cw=(uBS.x-10.)/max(uTC,1.),i=C(floor((l.x-il)/cw),0.,uTC-1.);V c=V(il+(i+.5)*cw,uBO.y+uBS.y*.5),s=c+(l-c)/gSc;return abs(s.x-c.x)>cw*.5?W(0.):sp(u1,s);}W ev(V s){F dT=sd(s-gBC,gTH),iT=1.-S(-.8,.8,dT);if(iT<=.001){return(uMK>.01&&uPA>.5&&L(s-uPC)-uPR<2.)?sp(u1,s):W(0.);}F gl=gGA>.002?(.02+.055*S(gTH.y*3.,gTH.y*1.4,L(s-uOC)))*gGA*M(.4,1.,dk):0.;W ic=sA(s);if(uMK>.01&&uPA>.5&&L(s-uPC)-uPR<2.){W p=sp(u1,s);ic+=p*(1.-ic.a);}return W(ic.rgb+U(gl)*(1.-ic.a),ic.a+gl*.45*(1.-ic.a))*iT;}void main(){V px=vUv*uR;F b=C(uB,0.,1.);dk=step(.5,uD);gGA=C(uG,0.,1.2);gSc=M(1.,1.15,b);gBH=uBS*.5;gTH=V(uBS.x*.5,max(1.,uBS.y*.5-5.));gBC=uBO+uBS*.5;F dB=sd(px-gBC,gBH),dP=L(px-uPC)-uPR,bM=1.-S(-.8,.8,dB),pM=(1.-S(-.8,.8,dP))*uPA;W bB=sp(u0,px-V(uS,0.))*bM*uO;if(gGA>.002&&bM>.001){F ig=(.025+.065*S(gBH.y*3.,gBH.y*1.4,L(px-uOC)))*gGA*M(.45,1.,dk)*bM*uO;bB+=W(U(ig),ig*.5)*(1.-bB.a);}W bA=bB+sp(u0,px)*pM*(1.-bB.a);V ce=px-uOC;F dO=sd(ce,uOH),oM=1.-S(-.8,.8,dO),h=uMK>.01?C(.5+.5*(dP-dO)/uMK,0.,1.):1.,dF=uMK>.01?M(dP,dO,h)-uMK*h*(1.-h):dO,fM=uMK>.01?1.-S(-.8,.8,dF):oM,ef=C(oM*M(bM,1.,S(0.,.14,b))+max(0.,fM-oM)*S(.15,.5,uMP)*S(.28,.4,b)*uPA,0.,1.);if(b>.01&&ef<.999){F sh=(1.-S(-1.,13.,mF(px-V(0.,3.5))))*b*uO*M(.11,.26,dk)*(1.-ef);bA=W(bA.rgb*(1.-sh),bA.a+sh*(1.-bA.a));}if(ef<=1e-3){if(bA.a<=1e-3)discard;gl_FragColor=bA;return;}W tR=b<=.002?sp(u1,px-V(uS,0.)):sA(px),rs=W((tR.rgb+U(.1*dk)*(1.-tR.a))*uO,(tR.a+.1*(1.-tR.a))*uO);if(b<=.002){W o=M(bA,rs,ef);if(o.a<=1e-3)discard;gl_FragColor=o;return;}V n=uMK>.01?N(M(N(px-uPC+V(1e-4,0.)),gr(ce,uOH),h)):N(gr(ce,uOH));F s0=min(dF,0.),rH=max(1.,10.*b);W ln=W(0.);if(-s0>=rH){ln=ev(px);}else{F x=C(1.+s0/rH,0.,.9995),d=(1.-sqrt(1.-x*x))*(-14.*b);V rf=px+d*n,dv=d*n*C((ce.x*ce.y)/max(uOH.x*uOH.y,1.),-1.,1.);for(int i=-3;i<=3;i++){W c=ev(rf+dv*(F(i)/3.));ln+=W(c.r*(i>0?2.:(i==-3?1.:0.))/7.,c.g*(i==2?1.:(i>=-1&&i<=1?2.:0.))/7.,c.b*(i<0?1./3.:0.),c.a/7.);}}F dI=max(0.,-dF),q=S(7.5*b,0.,dI),iS=q*q*(.45+.55*C(-n.y,0.,1.))*M(.055,.14,dk)*b+M(.008,.03,dk)*b;ln=W(ln.rgb*(1.-iS),C(ln.a+iS*(1.-ln.a),0.,1.));F st=S(1.3,0.,dI)*b,hI=abs(dot(n,V(.7071))),ra=st*M(.55+.45*hI,.5*hI,dk),ea=S(.7,0.,dI)*b*(1.-hI)*.07*(1.-dk);ln.rgb=C(ln.rgb+U(ra)-U(ea),0.,1.);ln.a=C(ln.a+C(ra*M(.85,1.,dk)+ea,0.,1.)*(1.-ln.a*.5),0.,1.);W o=M(bA,M(rs,ln*uO,S(0.,.34,b)),ef);if(o.a<=1e-3)discard;gl_FragColor=o;}`;

function subRoundedRect(c: Offscreen2DContext, x: number, y: number, w: number, h: number, r: number): void {
    const rad = Math.min(r, w / 2, h / 2);
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
}

const BUILTIN_ICON_DRAWERS: Record<string, LiquidIconDrawer> = {
    home(c, cx, cy) {
        c.save();
        c.translate(cx - 12, cy - 12);
        c.beginPath();
        c.moveTo(12, 2.35);
        c.arcTo(12.6, 2.35, 21.5, 10.2, 1.2);
        c.arcTo(21.5, 10.4, 21.5, 12.1, 1.05);
        c.arcTo(21.5, 12.1, 19.5, 12.1, 1.05);
        c.lineTo(19.5, 12.1);
        c.arcTo(19.5, 21, 17.75, 21, 1.75);
        c.arcTo(4.5, 21, 4.5, 12.1, 1.75);
        c.lineTo(4.5, 12.1);
        c.arcTo(2.5, 12.1, 2.5, 10.4, 1.05);
        c.arcTo(2.5, 10.2, 12, 2.35, 1.05);
        c.closePath();
        c.moveTo(9.75, 13.5);
        c.arcTo(15.25, 13.5, 15.25, 19.5, 1);
        c.lineTo(15.25, 19.5);
        c.lineTo(8.75, 19.5);
        c.arcTo(8.75, 13.5, 9.75, 13.5, 1);
        c.closePath();
        c.fill("evenodd");
        c.restore();
    },
    compass(c, cx, cy) {
        const P = Math.PI;
        c.save();
        c.translate(cx - 12, cy - 12);
        c.beginPath();
        c.arc(12, 12, 9.2, 0, P * 2);
        c.moveTo(15.9, 8.1);
        c.lineTo(13.6, 13.6);
        c.lineTo(8.1, 15.9);
        c.lineTo(10.4, 10.4);
        c.closePath();
        c.fill("evenodd");
        c.restore();
    },
    layers(c, cx, cy) {
        c.save();
        c.translate(cx - 12, cy - 12);
        c.beginPath();
        subRoundedRect(c, 4.25, 2.75, 15.5, 18.5, 2.55);
        subRoundedRect(c, 7.1, 7.6, 9.8, 1.8, 0.9);
        subRoundedRect(c, 7.1, 11.3, 9.8, 1.8, 0.9);
        subRoundedRect(c, 7.1, 15, 6.7, 1.8, 0.9);
        c.fill("evenodd");
        c.restore();
    },
    user(c, cx, cy) {
        const P = Math.PI;
        c.save();
        c.translate(cx - 12, cy - 12);
        c.beginPath();
        c.arc(12, 7.35, 4.15, 0, P * 2);
        c.fill();
        c.beginPath();
        c.moveTo(4.15, 19.6);
        c.bezierCurveTo(4.15, 16.1, 7.6, 13.9, 12, 13.9);
        c.bezierCurveTo(16.4, 13.9, 19.85, 16.1, 19.85, 19.6);
        c.arcTo(19.85, 21.25, 18.2, 21.25, 1.65);
        c.lineTo(5.8, 21.25);
        c.arcTo(4.15, 21.25, 4.15, 19.6, 1.65);
        c.closePath();
        c.fill();
        c.restore();
    },
    grid(c, cx, cy) {
        c.save();
        c.translate(cx - 12, cy - 12);
        c.beginPath();
        subRoundedRect(c, 3.2, 3.2, 7.6, 7.6, 2.1);
        subRoundedRect(c, 13.2, 3.2, 7.6, 7.6, 2.1);
        subRoundedRect(c, 3.2, 13.2, 7.6, 7.6, 2.1);
        subRoundedRect(c, 13.2, 13.2, 7.6, 7.6, 2.1);
        c.fill();
        c.restore();
    },
    sparkles(c, cx, cy) {
        c.save();
        c.translate(cx - 12, cy - 12);
        c.beginPath();
        c.moveTo(10.5, 2.8);
        c.bezierCurveTo(11.1, 7.6, 12.2, 8.9, 17, 9.5);
        c.bezierCurveTo(12.2, 10.1, 11.1, 11.4, 10.5, 16.2);
        c.bezierCurveTo(9.9, 11.4, 8.8, 10.1, 4, 9.5);
        c.bezierCurveTo(8.8, 8.9, 9.9, 7.6, 10.5, 2.8);
        c.closePath();
        c.moveTo(17.5, 13.2);
        c.bezierCurveTo(17.8, 15.6, 18.4, 16.2, 20.8, 16.5);
        c.bezierCurveTo(18.4, 16.8, 17.8, 17.4, 17.5, 19.8);
        c.bezierCurveTo(17.2, 17.4, 16.6, 16.8, 14.2, 16.5);
        c.bezierCurveTo(16.6, 16.2, 17.2, 15.6, 17.5, 13.2);
        c.closePath();
        c.fill();
        c.restore();
    },
    bookmark(c, cx, cy) {
        c.save();
        c.translate(cx - 12, cy - 12);
        c.beginPath();
        c.moveTo(7.2, 3);
        c.arcTo(18.5, 3, 18.5, 21, 2.2);
        c.lineTo(18.5, 20.6);
        c.lineTo(12, 16.2);
        c.lineTo(5.5, 20.6);
        c.arcTo(5.5, 3, 18.5, 3, 2.2);
        c.closePath();
        c.fill();
        c.restore();
    },
    bell(c, cx, cy) {
        const P = Math.PI;
        c.save();
        c.translate(cx - 12, cy - 12);
        c.beginPath();
        c.moveTo(12, 3.2);
        c.bezierCurveTo(8.2, 3.2, 6, 6.1, 6, 9.8);
        c.lineTo(6, 14.2);
        c.lineTo(4.2, 16.6);
        c.arcTo(4, 17.8, 19.8, 17.8, 1);
        c.lineTo(19.8, 16.6);
        c.lineTo(18, 14.2);
        c.lineTo(18, 9.8);
        c.bezierCurveTo(18, 6.1, 15.8, 3.2, 12, 3.2);
        c.closePath();
        c.fill();
        c.beginPath();
        c.arc(12, 19.4, 2.1, 0, P);
        c.fill();
        c.restore();
    }
};

export function registerLiquidIcon(name: string, drawer: LiquidIconDrawer): void {
    BUILTIN_ICON_DRAWERS[name] = drawer;
}

function drawTabIcon(c: Offscreen2DContext, tab: LiquidTabDescriptor, cx: number, cy: number): void {
    if (typeof tab.drawIcon === "function") {
        tab.drawIcon(c, cx, cy);
        return;
    }
    const drawer = BUILTIN_ICON_DRAWERS[tab.icon ?? tab.id] ?? BUILTIN_ICON_DRAWERS.grid;
    drawer!(c, cx, cy);
}

function createOffscreen2D(width: number, height: number): Offscreen2DCanvas | null {
    if (typeof wx === "undefined" || typeof wx.createOffscreenCanvas !== "function") return null;
    try {
        const candidate: unknown = wx.createOffscreenCanvas({ type: "2d", width, height });
        if (!candidate || typeof candidate !== "object" || !("getContext" in candidate)) return null;
        return candidate as Offscreen2DCanvas;
    } catch {
        return null;
    }
}

function paintDockLayerOnContext(
    c: Offscreen2DContext,
    w: number,
    h: number,
    m: LiquidGlMetrics,
    tabs: readonly LiquidTabDescriptor[],
    theme: LiquidGlTheme,
    active: boolean
): Uint8Array {
    c.clearRect(0, 0, w, h);
    c.save();
    c.scale(m.dpr, m.dpr);
    const accent = theme.isDark
        ? (theme.accentDark ?? DEFAULT_ACCENT_DARK)
        : (theme.accentLight ?? DEFAULT_ACCENT_LIGHT);

    if (m.plusR > 0) {
        c.strokeStyle = accent;
        c.lineWidth = 2.35;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(m.plusCx - 7, m.plusCy);
        c.lineTo(m.plusCx + 7, m.plusCy);
        c.moveTo(m.plusCx, m.plusCy - 7);
        c.lineTo(m.plusCx, m.plusCy + 7);
        c.stroke();
    }

    // .tab-set uses border: 1px + padding: 4px -> 5px inner inset; align icon/label centers to DOM grid.
    const count = Math.max(1, tabs.length);
    const cellW = (m.barW - 10) / count;
    c.fillStyle = active ? accent : theme.isDark ? "#ffffff" : "#000000";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `${active ? "600" : "500"} 10.5px -apple-system,"SF Pro Text","PingFang SC",sans-serif`;
    for (let i = 0; i < tabs.length; i++) {
        const cx = m.barX + 5 + (i + 0.5) * cellW;
        drawTabIcon(c, tabs[i]!, cx, m.barY + (active ? 23.5 : 24));
        c.fillText(tabs[i]!.label, cx, m.barY + 44.5);
    }
    c.restore();
    const d = c.getImageData(0, 0, w, h).data;
    return new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength));
}

function getOrPaintDockPixels(
    m: LiquidGlMetrics,
    tabs: readonly LiquidTabDescriptor[],
    theme: LiquidGlTheme
): CachedDockPixels | null {
    const key = pixelCacheKey(m, tabs, theme);
    const cached = dockPixelCache.get(key);
    if (cached) return cached;

    const w = Math.max(1, Math.round(m.canvasW * m.dpr));
    const h = Math.max(1, Math.round(m.canvasH * m.dpr));
    const c = createOffscreen2D(w, h)?.getContext("2d");
    if (!c) return null;
    const base = paintDockLayerOnContext(c, w, h, m, tabs, theme, false);
    const tint = paintDockLayerOnContext(c, w, h, m, tabs, theme, true);
    const entry: CachedDockPixels = { w, h, base, tint };
    if (dockPixelCache.size >= MAX_PIXEL_CACHE_ENTRIES) {
        const oldest = dockPixelCache.keys().next().value;
        if (oldest !== undefined) dockPixelCache.delete(oldest);
    }
    dockPixelCache.set(key, entry);
    return entry;
}

function compileShader(gl: GlContext, type: number, source: string): GlShader | null {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
    }
    return s;
}

function uploadTexture(gl: GlContext, cur: GlTexture | null, w: number, h: number, px: Uint8Array): GlTexture | null {
    const t = cur ?? gl.createTexture();
    if (!t) return null;
    const T = gl.TEXTURE_2D;
    gl.bindTexture(T, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
    gl.texParameteri(T, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(T, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(T, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return t;
}

type UniformKey =
    | "u0"
    | "u1"
    | "uR"
    | "uBO"
    | "uBS"
    | "uOC"
    | "uOH"
    | "uPC"
    | "uPR"
    | "uB"
    | "uG"
    | "uMK"
    | "uMP"
    | "uD"
    | "uS"
    | "uO"
    | "uPA"
    | "uTC";

export function createLiquidGlRenderer(canvas: WechatCanvasNode): LiquidGlRenderer | null {
    // antialias: false eliminates 4x MSAA renderbuffer + tile-resolve cost on a fullscreen quad
    // (SDF already computes analytic smoothstep AA). preserveDrawingBuffer: true prevents iOS
    // WKWebView from blanking cached tab canvases across transitions.
    const gl = canvas.getContext("webgl", {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
        preserveDrawingBuffer: true
    });
    if (!gl) return null;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    const program = vs && fs ? gl.createProgram() : null;
    if (!program || !vs || !fs) {
        if (vs) gl.deleteShader(vs);
        if (fs) gl.deleteShader(fs);
        return null;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    const buffer = gl.getProgramParameter(program, gl.LINK_STATUS) ? gl.createBuffer() : null;
    if (!buffer) {
        gl.deleteProgram(program);
        return null;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const u = Object.fromEntries(
        "u0 u1 uR uBO uBS uOC uOH uPC uPR uB uG uMK uMP uD uS uO uPA uTC"
            .split(" ")
            .map((n) => [n, gl.getUniformLocation(program, n)])
    ) as Record<UniformKey, GlUniformLocation | null>;
    gl.uniform1i(u.u0, 0);
    gl.uniform1i(u.u1, 1);
    gl.clearColor(0, 0, 0, 0);

    const ctx = gl;
    const prog = program;
    let texBase: GlTexture | null = null;
    let texTint: GlTexture | null = null;
    let cur: LiquidGlMetrics | null = null;
    let curTabCount = 4;
    let curDark: boolean | null = null;
    let disposed = false;

    function syncStaticUniforms(m: LiquidGlMetrics, tabCount: number, isDark: boolean): void {
        ctx.useProgram(prog);
        ctx.uniform2f(u.uR, m.canvasW, m.canvasH);
        ctx.uniform2f(u.uBO, m.barX, m.barY);
        ctx.uniform2f(u.uBS, m.barW, m.barH);
        ctx.uniform2f(u.uPC, m.plusCx, m.plusCy);
        ctx.uniform1f(u.uD, isDark ? 1 : 0);
        ctx.uniform1f(u.uTC, Math.max(1, tabCount));
    }

    return {
        resizeAndPaintTextures(m, tabs, theme) {
            if (disposed) return false;
            const pixels = getOrPaintDockPixels(m, tabs, theme);
            if (!pixels) return false;
            if (canvas.width !== pixels.w) canvas.width = pixels.w;
            if (canvas.height !== pixels.h) canvas.height = pixels.h;
            gl.viewport(0, 0, pixels.w, pixels.h);
            gl.activeTexture(gl.TEXTURE0);
            texBase = uploadTexture(gl, texBase, pixels.w, pixels.h, pixels.base);
            gl.activeTexture(gl.TEXTURE1);
            texTint = uploadTexture(gl, texTint, pixels.w, pixels.h, pixels.tint);
            if (!texBase || !texTint) return false;
            cur = { ...m };
            curTabCount = Math.max(1, tabs.length);
            curDark = theme.isDark;
            syncStaticUniforms(cur, curTabCount, theme.isDark);
            return true;
        },
        render(p, isDark, barOpacity = 1, showPlus = true) {
            if (disposed || !cur || !texBase || !texTint) return;
            const { barX, barY, barW, barH, plusR } = cur;
            const cl = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
            const hasPlus = showPlus && plusR > 0;
            const cellW = (barW - 10) / curTabCount;
            const b = cl(p.bloom, 0, 1);
            const sq = cl(p.squish, -0.24, 0.24);
            const hw = (cellW * 0.5 * Math.max(0.75, p.scaleX)) / (1 - cl(sq * 0.75, -0.2, 0.2));
            const hh = (barH - 10) * 0.5 * Math.max(0.75, p.scaleY) * (1 - cl(sq * 0.25, -0.2, 0.2));
            const prox = hasPlus ? cl((p.pos - (curTabCount - 1.65)) / 0.85, 0, 1) * b : 0;

            gl.useProgram(program);
            if (curDark !== isDark) {
                curDark = isDark;
                syncStaticUniforms(cur, curTabCount, isDark);
            }
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, texBase);
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, texTint);
            gl.uniform2f(u.uOC, barX + 5 + (p.pos + 0.5) * cellW + p.shellShift, barY + barH * 0.5);
            gl.uniform2f(u.uOH, hw, hh);
            gl.uniform1f(u.uPR, hasPlus ? plusR : 0);
            gl.uniform1f(u.uB, b);
            gl.uniform1f(u.uG, cl(p.glow, 0, 1.2));
            gl.uniform1f(u.uMK, prox * 24);
            gl.uniform1f(u.uMP, prox);
            gl.uniform1f(u.uS, p.shellShift * 0.45);
            gl.uniform1f(u.uO, barOpacity);
            gl.uniform1f(u.uPA, hasPlus ? 1 : 0);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        },
        requestFrame: (cb) => canvas.requestAnimationFrame(cb),
        cancelFrame: (id) => canvas.cancelAnimationFrame(id),
        dispose() {
            if (disposed) return;
            disposed = true;
            if (texBase) gl.deleteTexture(texBase);
            if (texTint) gl.deleteTexture(texTint);
            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
            texBase = texTint = null;
        }
    };
}
