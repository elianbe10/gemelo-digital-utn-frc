// =====================================================================
// NAVEGACIÓN: grilla de ocupación por piso (a partir de las paredes) + A*
// Módulo puro (sin DOM ni Three.js) para poder probarlo con Node.
// Todo trabaja en PÍXELES DEL PLANO; el visor convierte a metros con pxAMundo.
// =====================================================================

export const CELDA = 6;          // lado de celda en px (~0.1 m)
export const RADIO_PX = 11;      // "gordura" de la persona (~0.2 m): separa el camino de las paredes

export function crearGrilla(paredes, tam, celda = CELDA, radio = RADIO_PX) {
    const w = Math.ceil(tam[0] / celda);
    const h = Math.ceil(tam[1] / celda);
    const base = new Uint8Array(w * h);           // 1 = pared
    for (const [x1, y1, x2, y2] of paredes.rects) {
        const cx1 = Math.max(0, Math.floor(x1 / celda));
        const cx2 = Math.min(w - 1, Math.floor((x2 - 0.01) / celda));
        const cy1 = Math.max(0, Math.floor(y1 / celda));
        const cy2 = Math.min(h - 1, Math.floor((y2 - 0.01) / celda));
        for (let y = cy1; y <= cy2; y++) for (let x = cx1; x <= cx2; x++) base[y * w + x] = 1;
    }
    // Dilatación circular: celdas a menos de "radio" de una pared quedan bloqueadas
    const r = Math.max(1, Math.round(radio / celda));
    const bloq = new Uint8Array(w * h);
    const offs = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) offs.push([dx, dy]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!base[y * w + x]) continue;
        for (const [dx, dy] of offs) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < w && ny < h) bloq[ny * w + nx] = 1;
        }
    }
    return { w, h, celda, bloq, base };
}

const aCelda = (g, px, py) => [Math.min(g.w - 1, Math.max(0, Math.floor(px / g.celda))),
                               Math.min(g.h - 1, Math.max(0, Math.floor(py / g.celda)))];
const aPx = (g, cx, cy) => [(cx + 0.5) * g.celda, (cy + 0.5) * g.celda];

// Celda libre más cercana (BFS en anillos) a un punto en px
export function celdaLibreCercana(g, px, py, maxR = 80) {
    const [cx, cy] = aCelda(g, px, py);
    if (!g.bloq[cy * g.w + cx]) return [cx, cy];
    let mejor = null, mejorD = Infinity;
    for (let r = 1; r <= maxR; r++) {
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const x = cx + dx, y = cy + dy;
            if (x < 0 || y < 0 || x >= g.w || y >= g.h || g.bloq[y * g.w + x]) continue;
            const d = dx * dx + dy * dy;
            if (d < mejorD) { mejorD = d; mejor = [x, y]; }
        }
        if (mejor) return mejor;
    }
    return null;
}

// ---------- Min-heap simple ----------
class Heap {
    constructor() { this.a = []; }
    push(k, v) { const a = this.a; a.push([k, v]); let i = a.length - 1;
        while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
    pop() { const a = this.a; const top = a[0]; const last = a.pop();
        if (a.length) { a[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i;
            if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r;
            if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
        return top; }
    get size() { return this.a.length; }
}

// A* 8-conexo sin cortar esquinas. Devuelve lista de celdas [cx,cy] o null.
export function aStar(g, ini, fin) {
    const { w, h, bloq } = g;
    const idx = (x, y) => y * w + x;
    const gScore = new Float32Array(w * h).fill(Infinity);
    const padre = new Int32Array(w * h).fill(-1);
    const cerrado = new Uint8Array(w * h);
    const heur = (x, y) => { const dx = Math.abs(x - fin[0]), dy = Math.abs(y - fin[1]);
        return (dx + dy) + (Math.SQRT2 - 2) * Math.min(dx, dy); };
    const open = new Heap();
    gScore[idx(...ini)] = 0;
    open.push(heur(...ini), idx(...ini));
    const vec = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,Math.SQRT2],[1,-1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2]];
    while (open.size) {
        const [, cur] = open.pop();
        if (cerrado[cur]) continue;
        cerrado[cur] = 1;
        const cx = cur % w, cy = (cur / w) | 0;
        if (cx === fin[0] && cy === fin[1]) {
            const out = [];
            for (let c = cur; c !== -1; c = padre[c]) out.push([c % w, (c / w) | 0]);
            return out.reverse();
        }
        for (const [dx, dy, costo] of vec) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            if (bloq[idx(nx, ny)]) continue;
            if (dx && dy && (bloq[idx(cx + dx, cy)] || bloq[idx(cx, cy + dy)])) continue; // no cortar esquinas
            const n = idx(nx, ny);
            const ng = gScore[cur] + costo;
            if (ng < gScore[n]) { gScore[n] = ng; padre[n] = cur; open.push(ng + heur(nx, ny), n); }
        }
    }
    return null;
}

// Hay línea de vista libre entre dos celdas? (Bresenham sobre la grilla bloqueada)
function lineaLibre(g, a, b) {
    let [x0, y0] = a; const [x1, y1] = b;
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    for (;;) {
        if (g.bloq[y0 * g.w + x0]) return false;
        if (x0 === x1 && y0 === y1) return true;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x0 += sx; }
        if (e2 < dx) { err += dx; y0 += sy; }
    }
}

// Suavizado "string pulling": quita puntos intermedios mientras haya línea de vista
export function suavizar(g, celdas) {
    if (celdas.length < 3) return celdas;
    const out = [celdas[0]];
    let i = 0;
    while (i < celdas.length - 1) {
        let j = celdas.length - 1;
        while (j > i + 1 && !lineaLibre(g, celdas[i], celdas[j])) j--;
        out.push(celdas[j]);
        i = j;
    }
    return out;
}

// Camino en px entre dos puntos de un mismo piso. Devuelve {puntos:[[px,py]...], largoPx} o null
export function caminoEnPiso(g, desde, hasta) {
    const a = celdaLibreCercana(g, desde[0], desde[1]);
    const b = celdaLibreCercana(g, hasta[0], hasta[1]);
    if (!a || !b) return null;
    const bruto = aStar(g, a, b);
    if (!bruto) return null;
    const lisa = suavizar(g, bruto);
    const puntos = lisa.map(([cx, cy]) => aPx(g, cx, cy));
    let largoPx = 0;
    for (let i = 1; i < puntos.length; i++) largoPx += Math.hypot(puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]);
    return { puntos, largoPx };
}

// Centro de una sala (promedio ponderado por área de sus rectángulos)
export function centroSala(sala) {
    const rs = sala.rects || [sala.rect];
    let A = 0, X = 0, Y = 0;
    for (const [x1, y1, x2, y2] of rs) { const a = (x2 - x1) * (y2 - y1); A += a; X += a * (x1 + x2) / 2; Y += a * (y1 + y2) / 2; }
    return [X / A, Y / A];
}
