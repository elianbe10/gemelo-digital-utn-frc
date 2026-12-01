// =====================================================================
// ESCALERAS EN "U": dos tramos paralelos + descanso a media altura
// Módulo puro (sin Three.js): lo usan el modelo 3D y el cálculo de rutas.
//
// Medidas leídas de los planos (en píxeles del plano de CADA piso, 57 px = 1 m):
//   f1 = tramo por el que se SUBE desde este piso (arranca al norte, sube hacia el sur)
//   f2 = tramo de regreso (arranca en el descanso y sube hacia el norte hasta el piso de arriba)
//   yTop = borde norte de los tramos · yBaja = borde sur del descanso
// El tramo f2 recorta un hueco en la losa del piso de arriba.
// =====================================================================

export const ESCALONES = 10;       // contrahuellas por tramo (20 en total)
export const PROFUNDIDAD = 0.30;   // huella (m) -> cada tramo avanza 3,0 m

export const ESCALERAS = {
    // Subsuelo -> PB: tramo de subida al este, regreso al oeste (aparece en PB como la escalera angosta)
    subsuelo: { sube: 'pb',     f1: [576, 680], f2: [456, 560], yTop: 725, yBaja: 1004 },
    // PB -> 1° (el 2° tramo pasa sobre el sanitario de discapacitados)
    pb:       { sube: '1p',     f1: [685, 787], f2: [803, 907], yTop: 730, yBaja: 1008 },
    '1p':     { sube: '2p',     f1: [690, 792], f2: [808, 911], yTop: 650, yBaja: 928 },
    '2p':     { sube: '3p',     f1: [690, 792], f2: [808, 912], yTop: 650, yBaja: 934 }
    // 3° piso: no hay escalera a la azotea (no existe en la realidad)
};

// Todo en metros del mundo (mismas coordenadas x,z que las paredes).
export function geometriaEscalera(clave, pxAMundo, altura) {
    const d = ESCALERAS[clave];
    const x = px => pxAMundo(clave, px, d.yTop).x;
    const zTop = pxAMundo(clave, 0, d.yTop).z;
    const zBaja = pxAMundo(clave, 0, d.yBaja).z;
    const run = ESCALONES * PROFUNDIDAD;
    const zLand = zTop + run;
    const f1 = [x(d.f1[0]), x(d.f1[1])];
    const f2 = [x(d.f2[0]), x(d.f2[1])];
    const c1 = (f1[0] + f1[1]) / 2, c2 = (f2[0] + f2[1]) / 2;
    const h2 = altura / 2;
    return {
        sube: d.sube, f1, f2, zTop, zLand, zBaja, run, h2,
        // Recorrido de una persona: [x, altura sobre el piso inferior, z]
        recorrido: [
            [c1, 0,       zTop + 0.30],
            [c1, h2,      zLand + 0.35],
            [c2, h2,      zLand + 0.35],
            [c2, altura,  zTop + 0.15]
        ]
    };
}
