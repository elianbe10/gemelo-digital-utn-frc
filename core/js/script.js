import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { crearGrilla, caminoEnPiso, centroSala } from './nav.js';
import { ESCALERAS, ESCALONES, PROFUNDIDAD, geometriaEscalera } from './escaleras.js';
import { construirPuertasEdificio } from './puertas.js';
import { construirMobiliarioEdificio } from './mobiliario.js';
import { construirEntornoCampus } from './entorno.js';

// =====================================================================
// 1. CONSTANTES DEL EDIFICIO
// =====================================================================
// Escala medida sobre los planos: las cotas dan ~57 píxeles por metro.
const PX_POR_METRO = 57;
const ALTURA_PISO = 3.9;   // separación vertical entre pisos superiores (m) — cota real de planos (Corte, 2011)
const H_SUBSUELO = 3.5;    // del subsuelo (-2,20) a PB (+1,30) = 3,50 m
const ESPESOR_LOSA = 0.25; // espesor de la losa (para que las paredes lleguen al cielorraso)
const SEPARACION_EXTRA = 5; // separación adicional por piso en "vista separada" (m)

// Cada piso: imagen del plano, tamaño de la imagen y posición del ASCENSOR en
// píxeles (se usa como punto de anclaje para alinear todos los pisos).
const PISOS = {
    // Cotas reales (PB = 0): subsuelo -3,50 · 1° +3,90 · 2° +7,80 · 3° +11,70 · techo +15,60
    subsuelo: { nombre: 'Subsuelo',    idx: 0, y: -H_SUBSUELO,     alto: H_SUBSUELO - ESPESOR_LOSA, img: 'planos/plano_subsuelo.png', tam: [1251, 1376], ascensor: [630, 365] },
    pb:       { nombre: 'Planta Baja', idx: 1, y: 0,               alto: ALTURA_PISO - ESPESOR_LOSA, img: 'planos/plano_pb.png',       tam: [1765, 1422], ascensor: [740, 380] },
    '1p':     { nombre: '1° Piso',     idx: 2, y: ALTURA_PISO,     alto: ALTURA_PISO - ESPESOR_LOSA, img: 'planos/plano_1p.png',       tam: [1754, 1323], ascensor: [745, 300] },
    '2p':     { nombre: '2° Piso',     idx: 3, y: ALTURA_PISO * 2, alto: ALTURA_PISO - ESPESOR_LOSA, img: 'planos/plano_2p.png',       tam: [1754, 1324], ascensor: [745, 300] },
    '3p':     { nombre: '3° Piso',     idx: 4, y: ALTURA_PISO * 3, alto: ALTURA_PISO - ESPESOR_LOSA, img: 'planos/plano_3p.png',       tam: [1753, 1329], ascensor: [745, 300] },
    azotea:   { nombre: 'Techo',      idx: 5, y: ALTURA_PISO * 4, alto: 2.6, img: 'planos/plano_azotea.png',   tam: [1763, 1334], ascensor: [745, 300] }
};

// Convierte un punto del plano (píxeles) a coordenadas del mundo 3D (metros)
function pxAMundo(piso, px, py) {
    const [ex, ey] = PISOS[piso].ascensor;
    return { x: (px - ex) / PX_POR_METRO, z: (py - ey) / PX_POR_METRO };
}

// Cuánto sube la escalera que arranca en este piso (hasta el piso de arriba): usa cotas reales
function alturaTramo(clave) {
    const p = PISOS[clave]; if (!p) return ALTURA_PISO;
    const arriba = Object.values(PISOS).find(q => q.idx === p.idx + 1);
    return arriba ? arriba.y - p.y : ALTURA_PISO;
}

const COLORES = {          // paleta del Manual de Identidad Visual UTN FRC
    Laboratorio: 0x1538B8,   // Azul UTN FRC
    Gabinete:    0xD830A0,   // Magenta Visión
    Sanitario:   0x40C5F2,   // Celeste Asiento
    Hall:        0x9DB4E0,   // Azul claro (más saturado para distinguirlo del fondo)
    Servicio:    0xFF8E2C,   // Naranja Energía
    Escalera:    0x8D99AE,
    Oficina:     0x6FA958,   // Verde Vital
    Coworking:   0x40C5F2,
    Taller:      0x0A3F60,   // Celeste oscuro
    Ascensor:    0x0B2986    // Azul oscuro
};

// =====================================================================
// 2. SALAS (rectángulos en píxeles sobre cada plano: [x1, y1, x2, y2])
// =====================================================================
// Los pisos 1, 2 y 3 comparten la misma distribución ("planta tipo").
// Numeración real de salas: 9<piso>0 a 9<piso>5 (910-915 en 1° piso, 920s en 2°, 930s en 3°).
function plantaTipo(piso, n) {
    return [
        { piso, nombre: `Lab. Informática 9${n}3 (Aula 9${n}3)`, tipo: 'Laboratorio', rect: [160, 80, 540, 478], maquinas: 21, capacidadPuestos: 21, detalleEquipamiento: '21 máquinas en 3 filas por lado pegadas a la pared (4+4+4 lado ventana y 3+3+3 lado puerta)' },
        { piso, nombre: `Lab. Informática 9${n}2 (Aula 9${n}2)`, tipo: 'Laboratorio', rect: [925, 80, 1315, 468], maquinas: 21, capacidadPuestos: 21, detalleEquipamiento: '21 máquinas en 3 filas por lado pegadas a la pared (4+4+4 lado ventana y 3+3+3 lado puerta)' },
        { piso, nombre: `Lab. Informática 9${n}4 (Aula 9${n}4)`, tipo: 'Laboratorio', rect: [160, 595, 550, 1072], maquinas: 28, capacidadPuestos: 28, detalleEquipamiento: '28 máquinas en bancos pegados a la pared (4×4 lado ventana Sur y 3×4 lado puerta Norte) + escritorio docente, pizarrón y proyector' },
        { piso, nombre: `Lab. Informática 9${n}0 (Aula 9${n}0)`, tipo: 'Laboratorio', rect: [925, 595, 1712, 1072], maquinas: 56, capacidadPuestos: 56, detalleEquipamiento: 'Laboratorio mayor de 56 máquinas con tarima docente' },
        { piso, nombre: `Gabinete de Consulta 9${n}1`, tipo: 'Gabinete', rect: [1092, 478, 1315, 582] },
        { piso, nombre: `Gabinete de Consulta 9${n}5`, tipo: 'Gabinete', rect: [562, 655, 682, 928] },
        { piso, nombre: 'Cuarto Técnico', tipo: 'Servicio', rect: [548, 80, 684, 350] },
        { piso, nombre: 'Sanitario Hombres', tipo: 'Sanitario', rect: [806, 80, 908, 300] },
        { piso, nombre: 'Hall', tipo: 'Hall', rect: [630, 365, 918, 588] },
        { piso, nombre: 'Ascensor', tipo: 'Ascensor', rect: [698, 236, 786, 354] },
        { piso, nombre: 'Escalera principal', tipo: 'Escalera', rect: [690, 648, 908, 928] }
    ];
}

const SALAS_FALLBACK = [
    // --- SUBSUELO ---
    { piso: 'subsuelo', nombre: 'Laboratorio de Física 1', tipo: 'Laboratorio', rect: [48, 152, 432, 492] },
    { piso: 'subsuelo', nombre: 'Local Técnico', tipo: 'Servicio', rect: [438, 152, 572, 408] },
    { piso: 'subsuelo', nombre: 'Laboratorio de Física 2', tipo: 'Laboratorio', rects: [[692, 152, 1212, 430], [805, 430, 1212, 708]] },
    { piso: 'subsuelo', nombre: 'Hall', tipo: 'Hall', rect: [452, 438, 798, 712] },
    { piso: 'subsuelo', nombre: 'Laboratorio de Física 3', tipo: 'Laboratorio', rect: [48, 502, 442, 1158] },
    { piso: 'subsuelo', nombre: 'Escalera', tipo: 'Escalera', rect: [458, 722, 682, 998] },
    { piso: 'subsuelo', nombre: 'Ascensor', tipo: 'Ascensor', rect: [582, 306, 688, 430] },
    { piso: 'subsuelo', nombre: 'Taller de Física', tipo: 'Taller', rects: [[692, 722, 1212, 1002], [830, 1002, 1212, 1150]] },
    { piso: 'subsuelo', nombre: 'Depósito', tipo: 'Servicio', rect: [452, 1012, 818, 1150] },

    // --- PLANTA BAJA ---
    { piso: 'pb', nombre: 'Departamento de Física (28.65 m²)', tipo: 'Oficina', rect: [162, 168, 528, 408] },
    { piso: 'pb', nombre: 'Sanitario (7.05 m²)', tipo: 'Sanitario', rect: [162, 422, 352, 535] },
    { piso: 'pb', nombre: 'Sanitario (8.05 m²)', tipo: 'Sanitario', rect: [162, 548, 412, 680] },
    { piso: 'pb', nombre: 'Hall de Ingreso (226.70 m²)', tipo: 'Hall', rect: [420, 412, 935, 685] },
    { piso: 'pb', nombre: 'Área ASTID', tipo: 'Oficina', rects: [[942, 262, 1282, 566], [996, 566, 1282, 620]] },
    { piso: 'pb', nombre: 'Entrada', tipo: 'Hall', rect: [936, 574, 996, 678] },
    { piso: 'pb', nombre: 'Relaciones Internacionales', tipo: 'Oficina', rects: [[942, 686, 1282, 1045], [996, 632, 1282, 686]] },
    { piso: 'pb', nombre: 'Departamento de Física (57.10 m²)', tipo: 'Oficina', rect: [162, 692, 552, 1168] },
    { piso: 'pb', nombre: 'Ascensor', tipo: 'Ascensor', rect: [694, 310, 790, 412] },
    { piso: 'pb', nombre: 'Escalera principal', tipo: 'Escalera', rect: [568, 692, 790, 1028] },
    { piso: 'pb', nombre: 'Sanitario Discapacitados (4.20 m²)', tipo: 'Sanitario', rect: [798, 745, 905, 880] },
    { piso: 'pb', nombre: 'Escalera de Emergencia (11.35 m²)', tipo: 'Escalera', rect: [568, 1035, 908, 1140] },

    // --- PISOS 1, 2 y 3 ---
    ...plantaTipo('1p', 1),
    ...plantaTipo('2p', 2),
    ...plantaTipo('3p', 3)
];

// Tickets de ejemplo (SIMULADOS) hasta conectar con GLPI
const TICKETS_FALLBACK = {
    'Lab. Informática 913': { estado: 'Atención', badge: 'badge-warning', detalle: 'Ticket GLPI #201 (simulado): proyector sin señal HDMI' },
    'Lab. Informática 910': { estado: 'Falla crítica', badge: 'badge-danger', detalle: 'Ticket GLPI #204 (simulado): caída del switch de red' },
    'Lab. Informática 933': { estado: 'Atención', badge: 'badge-warning', detalle: 'Ticket GLPI #301 (simulado): aire acondicionado ruidoso' },
    'Área ASTID': { estado: 'Atención', badge: 'badge-warning', detalle: 'Ticket GLPI #102 (simulado): WiFi saturado' }
};

// ---------------------------------------------------------------------
// 1. IDENTIFICACIÓN DE MÓDULO Y CARGA DEL TEMPLATE BASE (espacios_base.json)
// ---------------------------------------------------------------------
const MODULO_ACTIVO = window.MODULO_ACTIVO || new URLSearchParams(location.search).get('modulo') || 'core';

let DATOS_BASE;
try {
    DATOS_BASE = await (await fetch('core/datos/espacios_base.json')).json();
} catch (err) {
    console.warn('⚠️ No se pudo cargar espacios_base.json vía fetch. Intentando respaldo integrado.', err);
}

const SALAS = DATOS_BASE?.salas || SALAS_FALLBACK;

// ---------------------------------------------------------------------
// 2. CARGA BAJO DEMANDA DEL MÓDULO SATÉLITE ACTIVO
// ---------------------------------------------------------------------
let DATOS_ASTID = null;
let DATOS_OBRAS = null;
let TICKETS_SIMULADOS = {};

if (MODULO_ACTIVO === 'astid') {
    try {
        DATOS_ASTID = await (await fetch('modulos/astid/datos/inventario_astid.json')).json();
        TICKETS_SIMULADOS = DATOS_ASTID?.tickets_glpi_global || TICKETS_FALLBACK;
        
        if (DATOS_ASTID?.salas) {
            for (const s of SALAS) {
                const astidInfo = DATOS_ASTID.salas[s.id];
                if (astidInfo) {
                    s.conectividad = astidInfo.conectividad;
                    if (astidInfo.glpi) {
                        s.glpi = astidInfo.glpi;
                        s.estado = astidInfo.glpi.estado;
                        s.badge = astidInfo.glpi.badge;
                        s.ticket_id = astidInfo.glpi.ticket_id;
                        s.detalle = astidInfo.glpi.detalle;
                    }
                }
            }
        }
    } catch (err) {
        console.warn('⚠️ Error al cargar inventario_astid.json.', err);
    }
} else if (MODULO_ACTIVO === 'planeamiento') {
    try {
        DATOS_OBRAS = await (await fetch('modulos/planeamiento/datos/relevamiento_obras.json')).json();
        if (DATOS_OBRAS?.salas) {
            for (const s of SALAS) {
                const obraInfo = DATOS_OBRAS.salas[s.id];
                if (obraInfo) {
                    s.obras = obraInfo;
                }
            }
        }
    } catch (err) {
        console.warn('⚠️ Error al cargar relevamiento_obras.json.', err);
    }
}

const PAREDES_FALLBACK = {"subsuelo": {"alto_px": 1162, "rects": [[826, 30, 1142, 34], [826, 34, 1146, 40], [32, 30, 426, 46], [826, 40, 1150, 46], [1136, 46, 1154, 52], [1140, 52, 1158, 58], [1144, 58, 1162, 64], [1148, 64, 1166, 68], [1152, 68, 1170, 74], [1156, 74, 1174, 80], [1160, 80, 1178, 86], [1164, 86, 1182, 92], [1168, 92, 1186, 98], [1172, 98, 1190, 102], [1176, 102, 1194, 108], [1180, 108, 1198, 114], [1184, 114, 1202, 120], [1188, 120, 1206, 126], [1192, 126, 1210, 132], [1196, 132, 1214, 136], [32, 46, 46, 138], [412, 46, 426, 138], [826, 46, 840, 138], [1200, 136, 1218, 138], [406, 138, 426, 140], [450, 138, 846, 140], [406, 140, 846, 152], [32, 138, 80, 154], [408, 152, 456, 154], [796, 152, 846, 154], [1172, 138, 1218, 154], [32, 154, 76, 182], [412, 154, 456, 182], [796, 154, 840, 182], [1176, 154, 1220, 182], [572, 152, 582, 256], [560, 256, 582, 278], [678, 256, 700, 278], [560, 278, 700, 288], [594, 288, 602, 290], [570, 288, 582, 298], [690, 288, 700, 298], [570, 298, 700, 306], [432, 182, 442, 406], [570, 306, 582, 406], [688, 306, 700, 406], [432, 406, 508, 416], [556, 406, 582, 416], [446, 416, 456, 422], [560, 416, 582, 430], [680, 406, 700, 430], [560, 430, 590, 440], [668, 430, 806, 440], [798, 440, 806, 446], [32, 182, 48, 492], [446, 472, 456, 492], [32, 492, 456, 500], [446, 500, 456, 530], [32, 500, 46, 660], [446, 616, 456, 662], [798, 532, 806, 662], [1206, 182, 1220, 662], [796, 662, 840, 668], [792, 668, 840, 676], [1176, 662, 1220, 704], [32, 660, 74, 706], [412, 662, 456, 706], [796, 676, 840, 712], [1206, 704, 1220, 712], [680, 712, 744, 720], [792, 712, 1220, 720], [508, 720, 576, 732], [560, 732, 576, 888], [680, 720, 692, 888], [560, 888, 692, 898], [444, 706, 456, 1004], [680, 898, 692, 1004], [422, 1004, 764, 1018], [422, 1018, 456, 1036], [538, 1018, 560, 1036], [692, 1018, 714, 1036], [806, 1004, 830, 1036], [32, 706, 46, 1120], [444, 1036, 456, 1120], [816, 1036, 830, 1120], [1206, 720, 1220, 1120], [32, 1120, 76, 1148], [412, 1120, 456, 1148], [796, 1120, 840, 1148], [1176, 1120, 1220, 1148], [32, 1148, 80, 1162], [406, 1148, 846, 1162], [1172, 1148, 1220, 1162]]}, "pb": {"alto_px": 1264, "rects": [[1300, 154, 1316, 156], [922, 154, 940, 158], [1296, 156, 1318, 160], [916, 158, 944, 164], [1292, 160, 1322, 166], [142, 154, 190, 168], [516, 154, 564, 168], [1290, 166, 1326, 182], [912, 164, 948, 184], [1292, 182, 1322, 186], [916, 184, 944, 188], [1296, 186, 1320, 188], [920, 188, 944, 190], [1298, 188, 1316, 190], [142, 168, 182, 192], [526, 168, 564, 192], [926, 190, 936, 192], [1304, 190, 1310, 192], [526, 192, 540, 268], [526, 268, 562, 282], [682, 290, 802, 300], [682, 300, 694, 310], [790, 300, 802, 310], [682, 310, 802, 322], [548, 282, 562, 336], [526, 336, 562, 338], [682, 322, 694, 340], [790, 322, 802, 340], [938, 270, 946, 340], [526, 338, 566, 348], [664, 340, 694, 348], [790, 340, 820, 348], [918, 340, 938, 348], [142, 192, 158, 412], [526, 348, 540, 412], [142, 412, 432, 424], [520, 412, 540, 424], [354, 424, 366, 426], [358, 426, 366, 428], [142, 424, 162, 432], [682, 348, 694, 454], [790, 348, 802, 454], [414, 424, 424, 492], [144, 514, 162, 538], [354, 476, 366, 538], [142, 538, 366, 548], [142, 548, 162, 570], [944, 566, 996, 574], [986, 574, 996, 578], [354, 548, 366, 598], [144, 652, 162, 678], [354, 648, 366, 678], [414, 610, 424, 678], [986, 676, 996, 678], [1690, 680, 1706, 682], [1298, 680, 1316, 684], [908, 678, 996, 686], [1686, 682, 1710, 686], [1294, 684, 1320, 688], [142, 678, 432, 690], [672, 678, 686, 706], [420, 690, 432, 710], [528, 678, 566, 710], [1290, 688, 1324, 710], [1682, 686, 1714, 712], [1294, 710, 1320, 714], [1686, 712, 1710, 714], [1298, 714, 1316, 716], [1690, 714, 1706, 716], [142, 690, 182, 718], [420, 710, 438, 718], [528, 710, 570, 718], [668, 706, 688, 718], [908, 686, 946, 718], [794, 740, 816, 742], [908, 718, 922, 742], [792, 742, 852, 752], [902, 742, 922, 752], [792, 752, 804, 878], [908, 752, 922, 878], [792, 878, 922, 894], [552, 718, 566, 1018], [672, 718, 688, 1018], [908, 894, 922, 1018], [552, 1018, 570, 1034], [626, 1018, 928, 1034], [908, 1034, 928, 1044], [1280, 1032, 1288, 1044], [650, 1034, 672, 1052], [802, 1034, 824, 1052], [908, 1044, 1210, 1054], [1276, 1044, 1288, 1054], [908, 1054, 922, 1068], [142, 718, 158, 1140], [552, 1034, 566, 1140], [908, 1128, 922, 1140], [1302, 1140, 1314, 1142], [1692, 1140, 1704, 1142], [1298, 1142, 1318, 1144], [1688, 1142, 1708, 1146], [1294, 1144, 1320, 1148], [1684, 1146, 1712, 1150], [528, 1140, 946, 1154], [1292, 1148, 1324, 1154], [142, 1140, 182, 1164], [528, 1154, 566, 1164], [1288, 1154, 1326, 1168], [1680, 1150, 1714, 1170], [1292, 1168, 1324, 1172], [1294, 1172, 1320, 1174], [1684, 1170, 1712, 1174], [1298, 1174, 1318, 1176], [1688, 1174, 1708, 1176], [142, 1164, 190, 1178], [516, 1164, 566, 1178], [908, 1154, 946, 1178], [1302, 1176, 1312, 1178], [1692, 1176, 1704, 1178]]}, "1p": {"alto_px": 1109, "rects": [[142, 38, 158, 62], [1318, 38, 1332, 62], [142, 62, 190, 76], [516, 62, 958, 76], [1284, 62, 1332, 76], [734, 76, 774, 78], [526, 76, 564, 88], [912, 76, 950, 88], [142, 76, 170, 100], [1306, 76, 1332, 100], [682, 76, 698, 202], [682, 202, 802, 212], [774, 212, 782, 214], [682, 212, 694, 222], [706, 220, 712, 222], [772, 220, 778, 222], [790, 212, 802, 222], [682, 222, 802, 230], [540, 88, 548, 294], [540, 294, 630, 302], [540, 302, 554, 304], [558, 302, 572, 304], [540, 304, 548, 306], [564, 304, 572, 306], [912, 88, 926, 306], [790, 230, 802, 308], [540, 306, 572, 314], [620, 302, 630, 314], [554, 314, 564, 316], [790, 308, 806, 316], [854, 306, 926, 316], [682, 230, 694, 354], [790, 316, 802, 354], [680, 354, 702, 362], [780, 354, 802, 362], [918, 316, 926, 430], [1016, 428, 1028, 436], [918, 430, 930, 438], [1020, 436, 1028, 468], [1012, 468, 1028, 470], [1318, 100, 1332, 470], [1012, 470, 1332, 476], [918, 438, 926, 478], [1020, 476, 1332, 478], [142, 100, 158, 480], [438, 434, 450, 480], [1318, 478, 1332, 482], [1086, 478, 1096, 486], [142, 480, 450, 488], [540, 314, 548, 488], [142, 488, 158, 494], [142, 494, 152, 496], [142, 554, 152, 556], [142, 556, 158, 588], [1086, 534, 1094, 588], [1318, 540, 1332, 588], [142, 588, 432, 594], [1044, 588, 1348, 594], [1294, 594, 1348, 602], [1676, 588, 1722, 602], [422, 594, 432, 616], [526, 588, 564, 616], [912, 588, 950, 616], [1044, 594, 1054, 616], [142, 594, 170, 626], [424, 616, 436, 626], [522, 616, 566, 626], [912, 616, 954, 626], [1040, 616, 1052, 626], [1294, 602, 1332, 626], [1696, 602, 1722, 626], [610, 650, 690, 658], [912, 626, 924, 926], [550, 626, 564, 928], [676, 658, 690, 928], [550, 928, 568, 942], [622, 928, 842, 942], [908, 926, 924, 942], [142, 626, 158, 1048], [1708, 626, 1722, 1048], [550, 942, 564, 1060], [912, 942, 924, 1060], [142, 1048, 170, 1072], [526, 1060, 564, 1072], [912, 1060, 950, 1072], [1294, 1060, 1332, 1072], [1696, 1048, 1722, 1072], [142, 1072, 190, 1086], [516, 1072, 564, 1086], [912, 1072, 958, 1086], [1284, 1072, 1348, 1086], [1676, 1072, 1722, 1086], [142, 1086, 156, 1110], [1708, 1086, 1722, 1110]]}, "2p": {"alto_px": 1110, "rects": [[142, 38, 158, 62], [1318, 38, 1332, 62], [142, 62, 190, 76], [516, 62, 958, 76], [1284, 62, 1332, 76], [584, 76, 672, 78], [682, 76, 780, 78], [808, 76, 892, 78], [734, 78, 772, 80], [524, 76, 564, 90], [910, 76, 950, 90], [142, 76, 170, 100], [1304, 76, 1332, 100], [682, 78, 698, 202], [682, 202, 800, 212], [682, 212, 694, 222], [790, 212, 802, 222], [682, 222, 802, 232], [540, 90, 548, 294], [540, 294, 630, 302], [540, 302, 548, 306], [564, 302, 572, 306], [682, 232, 694, 306], [910, 90, 926, 306], [540, 306, 572, 314], [620, 302, 630, 314], [678, 306, 694, 318], [854, 306, 926, 318], [682, 318, 694, 354], [790, 232, 802, 354], [680, 354, 704, 362], [684, 362, 704, 364], [780, 354, 802, 364], [918, 318, 926, 430], [918, 430, 930, 438], [1016, 430, 1028, 438], [918, 438, 926, 468], [1020, 438, 1028, 468], [1014, 468, 1028, 472], [1316, 100, 1332, 472], [540, 314, 548, 476], [918, 468, 930, 476], [1014, 472, 1332, 476], [918, 476, 926, 480], [1020, 476, 1332, 480], [142, 100, 158, 482], [438, 434, 450, 482], [1318, 480, 1332, 482], [536, 476, 548, 484], [1086, 480, 1094, 486], [540, 484, 548, 488], [142, 482, 448, 490], [142, 490, 158, 494], [142, 494, 152, 496], [142, 556, 156, 588], [1086, 534, 1094, 588], [1318, 540, 1332, 588], [142, 588, 432, 596], [1044, 588, 1348, 596], [1294, 596, 1348, 602], [1676, 588, 1722, 602], [526, 588, 564, 616], [424, 596, 432, 618], [910, 588, 950, 618], [1044, 596, 1052, 618], [142, 596, 170, 626], [424, 618, 436, 626], [522, 616, 566, 626], [910, 618, 954, 626], [1040, 618, 1052, 626], [1294, 602, 1332, 626], [1696, 602, 1722, 626], [610, 650, 690, 658], [550, 626, 564, 928], [676, 658, 690, 928], [910, 626, 924, 928], [550, 928, 568, 942], [622, 928, 842, 942], [906, 928, 924, 942], [142, 626, 158, 1048], [1708, 626, 1722, 1048], [550, 942, 564, 1060], [910, 942, 924, 1060], [142, 1048, 170, 1072], [526, 1060, 564, 1072], [910, 1060, 950, 1072], [1294, 1060, 1332, 1072], [1696, 1048, 1722, 1072], [142, 1072, 190, 1088], [516, 1072, 564, 1088], [910, 1072, 958, 1088], [1284, 1072, 1348, 1088], [1676, 1072, 1722, 1088], [142, 1088, 156, 1110], [1708, 1088, 1722, 1110]]}, "3p": {"alto_px": 1115, "rects": [[142, 38, 158, 68], [1318, 38, 1332, 68], [516, 68, 570, 80], [602, 68, 824, 80], [856, 68, 958, 80], [142, 68, 190, 82], [516, 80, 564, 82], [734, 80, 772, 82], [912, 80, 958, 82], [1284, 68, 1332, 82], [526, 82, 564, 96], [912, 82, 950, 96], [142, 82, 170, 106], [1306, 82, 1332, 106], [526, 96, 534, 188], [526, 188, 564, 196], [684, 80, 698, 208], [684, 208, 800, 218], [684, 218, 694, 228], [790, 218, 802, 228], [684, 228, 802, 236], [912, 96, 926, 310], [790, 236, 802, 312], [526, 196, 534, 318], [684, 236, 694, 318], [790, 312, 806, 320], [854, 310, 926, 320], [526, 318, 630, 326], [678, 318, 694, 326], [684, 326, 694, 360], [790, 320, 802, 360], [682, 360, 704, 362], [678, 362, 704, 368], [780, 360, 802, 368], [918, 320, 926, 436], [526, 436, 534, 442], [918, 436, 930, 444], [1016, 436, 1028, 444], [424, 440, 436, 450], [522, 442, 534, 450], [1020, 444, 1028, 478], [1318, 106, 1332, 478], [526, 450, 534, 480], [1018, 478, 1332, 484], [142, 106, 158, 486], [424, 450, 432, 486], [918, 444, 926, 486], [1022, 484, 1332, 486], [522, 480, 534, 488], [1318, 486, 1332, 488], [1086, 486, 1094, 492], [142, 486, 434, 494], [526, 488, 534, 494], [142, 494, 158, 500], [142, 500, 150, 502], [142, 560, 158, 594], [1086, 540, 1094, 594], [1318, 546, 1332, 594], [142, 594, 432, 602], [1044, 594, 1348, 602], [1294, 602, 1348, 608], [1676, 594, 1722, 608], [424, 602, 432, 622], [526, 594, 564, 622], [1044, 602, 1052, 622], [142, 602, 170, 632], [424, 622, 436, 632], [522, 622, 566, 632], [912, 594, 950, 632], [1040, 622, 1052, 632], [1294, 608, 1332, 632], [1696, 608, 1722, 632], [550, 632, 564, 656], [550, 656, 568, 664], [610, 656, 690, 664], [550, 664, 564, 934], [680, 664, 690, 934], [912, 632, 924, 934], [550, 934, 568, 948], [622, 934, 694, 948], [908, 934, 924, 948], [142, 632, 158, 1054], [1708, 632, 1722, 1054], [550, 948, 564, 1066], [912, 948, 924, 1066], [142, 1054, 170, 1078], [526, 1066, 564, 1078], [912, 1066, 950, 1078], [1294, 1066, 1332, 1078], [1696, 1054, 1722, 1078], [142, 1078, 190, 1092], [516, 1078, 564, 1092], [912, 1078, 958, 1092], [1284, 1078, 1348, 1092], [1676, 1078, 1722, 1092], [142, 1092, 156, 1116], [1708, 1092, 1722, 1116]]}, "azotea": {"alto_px": 1120, "rects": [[524, 68, 692, 80], [524, 80, 538, 136], [524, 182, 538, 184], [678, 80, 692, 184], [524, 184, 692, 198], [524, 198, 538, 200], [680, 198, 604, 204], [680, 204, 804, 214], [772, 214, 780, 216], [680, 214, 692, 224], [790, 214, 804, 224], [680, 224, 708, 226], [774, 224, 804, 226], [680, 226, 804, 236], [524, 246, 538, 354], [790, 236, 804, 354], [524, 354, 670, 368], [752, 354, 804, 368]]}};

// =====================================================================
// 3. PAREDES EXTRAÍDAS DE LOS PLANOS (walls.json, generado con extraer_paredes.py)
// =====================================================================
let PAREDES;
try {
    PAREDES = await (await fetch('core/datos/walls.json')).json();
} catch (err) {
    console.warn('⚠️ No se pudo cargar walls.json vía fetch (posiblemente abierto con file://). Usando respaldo integrado.', err);
    PAREDES = PAREDES_FALLBACK;
}

// Frente de la planta baja (lado este): se cortan las columnas/piso sobrante más allá del
// frente y se cierran Relaciones Internacionales y ASTID con pared (la entrada queda abierta).
const FRENTE_PB = { x1: 1276, x2: 1290 };
// La azotea no existe como piso en la realidad: queda solo la losa del techo (sin paredes ni salas).
PAREDES.azotea.rects = [];
// Se filtran las lonjas pixeladas de las columnas cilíndricas de PB (se modelan como cilindros 3D reales)
// y los pequeños muñones que tapaban el paso detrás de las puertas dobles del pórtico norte.
PAREDES.pb.rects = PAREDES.pb.rects.filter(r =>
    r[0] < 1330 &&
    !(r[1] <= 192 && r[0] >= 910) &&
    !(r[0] >= 1288 && ((r[1] >= 680 && r[3] <= 718) || r[1] >= 1140)) &&
    !(r[1] >= 336 && r[3] <= 348 && ((r[0] >= 540 && r[2] <= 700) || (r[0] >= 785 && r[2] <= 940)))
);
// Entrada de planta baja: las puertas (vidriadas) están en los laterales, hacia Área ASTID (norte)
// y Relaciones Internacionales (sur). Se reemplazan los tramos de pared por jambas + paño vidriado,
// y una pared cierra el fondo de la entrada, de donde arranca la medianera.
const PUERTAS_ENTRADA = [[944, 566, 996, 574], [986, 574, 996, 578], [986, 676, 996, 678]];
const PUERTAS_VIDRIADAS_PB = [[948, 566, 992, 574], [940, 678, 992, 686]];
PAREDES.pb.rects = PAREDES.pb.rects
    .filter(r => !PUERTAS_ENTRADA.some(p => p.every((v, i) => v === r[i])))
    .map(r => (r[0] === 908 && r[1] === 678 && r[2] === 996 && r[3] === 686) ? [908, 678, 936, 686] : r);
PAREDES.pb.rects.push(
    [944, 566, 948, 574], [992, 566, 996, 574],      // jambas puerta norte
    [936, 678, 940, 686], [992, 678, 996, 686],      // jambas puerta sur
    [992, 574, 1002, 678]                            // pared del fondo de la entrada
);
PAREDES.pb.rects.push([FRENTE_PB.x1, 262, FRENTE_PB.x2, 1045]);
// Frente de Área ASTID (este): es vidriado. Sigue como obstáculo para rutas, pero se dibuja como vidrio.
const VIDRIO_FRENTE_ASTID = [FRENTE_PB.x1, 262, FRENTE_PB.x2, 620];
// Pared medianera: divide el tramo del frente entre Área ASTID (norte) y Relaciones Internacionales (sur)
PAREDES.pb.rects.push([996, 620, FRENTE_PB.x2, 632]);
// Pared entre el Hall de ingreso y Área ASTID (tramo que faltaba entre y=348 y la puerta norte)
PAREDES.pb.rects.push([938, 348, 946, 566]);
// Esa pared entre el Hall y Área ASTID también es vidriada (se dibuja como vidrio; sigue bloqueando)
const VIDRIO_HALL_ASTID = [938, 348, 946, 566];
// Pared exterior norte de Área ASTID: se modela con su carpintería blanca de 4 paños en construirVentanas()
const VIDRIO_NORTE_ASTID = [942, 262, FRENTE_PB.x2, 270];
const VIDRIOS_SOLO = [VIDRIO_HALL_ASTID];

// =====================================================================
// 4. ESCENA, RENDERIZADOR Y CÁMARAS
// =====================================================================
const contenedor = document.getElementById('canvas-container');
// Temas del visor (paleta del Manual de Identidad Visual UTN FRC). Por defecto: oscuro suave.
const TEMAS = {
    oscuro: { fondo: 0x16213F, hemiCielo: 0xdfe9ff, hemiSuelo: 0x3a4560, hemiInt: 1.05, solInt: 1.55,
              grilla: [0x35507a, 0x24324f], suelo: 0x2C4A45, vereda: 0x55607A, calle: 0x262E42, copa: 0x2F7D5B, pared: 0xF5F6FA, losa: 0xC8D0DF, marco: 0x9aa8c2,
              etTexto: '#ffffff', etHalo: 'rgba(11, 26, 70, 0.92)',
              miniFondo: '#101A36', miniPared: '#C9D3E6', miniRuta: '#40C5F2', anclaje: 0x40C5F2, ruta: 0x40C5F2, opBase: 0.5 },
    claro:  { fondo: 0xE7EEF8, hemiCielo: 0xffffff, hemiSuelo: 0x8e9bb5, hemiInt: 1.10, solInt: 1.40,
              grilla: [0xB4C5E0, 0xD2DEEF], suelo: 0xA9CDA0, vereda: 0xD3D8E2, calle: 0x8D95A6, copa: 0x4E9E5F, pared: 0xF7F9FC, losa: 0xD2D8E4, marco: 0x5B6A86,
              etTexto: '#0B2986', etHalo: 'rgba(255, 255, 255, 0.95)',
              miniFondo: '#F4F7FC', miniPared: '#5B6A86', miniRuta: '#0B2986', anclaje: 0x1538B8, ruta: 0x0B2986, opBase: 0.42 }
};
let nombreTema = 'oscuro';
try { if (localStorage.getItem('visor-tema') === 'claro') nombreTema = 'claro'; } catch (e) { /* sin almacenamiento */ }
let temaActual = TEMAS[nombreTema];

const scene = new THREE.Scene();
scene.background = new THREE.Color(temaActual.fondo);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
contenedor.appendChild(renderer.domElement);

// Cámara 3D (con perspectiva)
const camPersp = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
camPersp.position.set(40, 36, 48);
const controlsPersp = new OrbitControls(camPersp, renderer.domElement);
controlsPersp.enableDamping = true;
controlsPersp.dampingFactor = 0.08;
controlsPersp.maxPolarAngle = Math.PI - 0.05;   // permite rotar por debajo del edificio (mirar de abajo hacia arriba)
controlsPersp.target.set(0, 5, 0);
// Límites para que el edificio nunca se pierda de vista (alejar demasiado o arrastrar el centro muy lejos dejaba la pantalla "en blanco")
controlsPersp.minDistance = 2.5;
// Zoom gradual con la rueda: cada toque acerca/aleja como máximo ~10 % y la cámara se desliza hasta ahí
let distObjetivo = null;
renderer.domElement.addEventListener('wheel', (e) => {
    if (camaraActiva !== camPersp) return;      // en la vista de planta lo maneja OrbitControls
    e.preventDefault();
    e.stopImmediatePropagation();
    if (explorar) return;                       // en la vista interna la rueda no hace zoom               // evita el zoom brusco original
    const dy = THREE.MathUtils.clamp(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY, -100, 100);
    const d = camPersp.position.distanceTo(controlsPersp.target);
    distObjetivo = THREE.MathUtils.clamp((distObjetivo ?? d) * Math.exp(dy * 0.00095), controlsPersp.minDistance, controlsPersp.maxDistance);
}, { capture: true, passive: false });
controlsPersp.addEventListener('start', () => { distObjetivo = null; });
controlsPersp.maxDistance = 95;
controlsPersp.addEventListener('change', () => {
    const t = controlsPersp.target;
    t.x = THREE.MathUtils.clamp(t.x, -45, 45);
    t.z = THREE.MathUtils.clamp(t.z, -45, 45);
    t.y = THREE.MathUtils.clamp(t.y, -8, 40);
});

// Cámara "Desde arriba" (ortográfica: sin perspectiva, como un plano de arquitectura)
const camOrto = new THREE.OrthographicCamera(-20, 20, 15, -15, 0.1, 500);
const controlsOrto = new OrbitControls(camOrto, renderer.domElement);
controlsOrto.enableRotate = true;            // gira el plano sobre sí mismo...
controlsOrto.minPolarAngle = 0;               // ...pero sin inclinarlo: siempre mira recto hacia abajo
controlsOrto.maxPolarAngle = 0;
controlsOrto.screenSpacePanning = true;
controlsOrto.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
controlsOrto.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
controlsOrto.enableDamping = true;
controlsOrto.minZoom = 0.4;
controlsOrto.maxZoom = 8;
controlsOrto.dampingFactor = 0.15;
controlsOrto.enabled = false;

let camaraActiva = camPersp;

// Luces: ambiente suave + "sol" con sombras para dar volumen a las paredes
const luzHemi = new THREE.HemisphereLight(temaActual.hemiCielo, temaActual.hemiSuelo, temaActual.hemiInt);
scene.add(luzHemi);
const sol = new THREE.DirectionalLight(0xffffff, temaActual.solInt);
sol.position.set(28, 55, 22);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
sol.shadow.camera.left = -30;
sol.shadow.camera.right = 30;
sol.shadow.camera.top = 30;
sol.shadow.camera.bottom = -30;
sol.shadow.camera.near = 1;
sol.shadow.camera.far = 150;
sol.shadow.bias = -0.0005;
scene.add(sol);

// Grilla de referencia (1 cuadro = 1 metro)
let grilla = new THREE.GridHelper(90, 90, temaActual.grilla[0], temaActual.grilla[1]);
grilla.position.y = PISOS.subsuelo.y - 0.4;
scene.add(grilla);

// =====================================================================
// 5. CONSTRUCCIÓN DE PISOS: losa + paredes + plano base
// =====================================================================
// Grupo raíz desplazado para que el edificio quede centrado en el origen
const raiz = new THREE.Group();
raiz.position.set(-3.3, 0, -4.8);
scene.add(raiz);

const cargador = new THREE.TextureLoader();

// --- Textura procedural de revoque fratasado y pintura látex institucional para paredes ---
function crearTexturaParedRevoque() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#f8f7f3';
    ctx.fillRect(0, 0, 512, 512);

    // Micro-relieve y variación de grano fino de fratacho y rodillo
    const imgData = ctx.getImageData(0, 0, 512, 512);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
        // Grano fino de arena y estuco
        const noise = (Math.random() - 0.5) * 22;
        d[i]     = Math.min(255, Math.max(0, d[i] + noise));
        d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + noise));
        d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + noise));
    }
    ctx.putImageData(imgData, 0, 0);

    // Textura sutil de pasada de llana y rodillo (líneas horizontales tenues)
    ctx.fillStyle = 'rgba(215, 222, 230, 0.08)';
    for (let y = 0; y < 512; y += 4 + Math.random() * 8) {
        ctx.fillRect(0, y, 512, 1 + Math.random() * 2);
    }

    // Variación orgánica de absorción de pintura (manchas suaves)
    for (let i = 0; i < 40; i++) {
        const x = Math.random() * 512, y = Math.random() * 512, r = 40 + Math.random() * 80;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, Math.random() > 0.5 ? 'rgba(210, 218, 228, 0.16)' : 'rgba(255, 255, 255, 0.22)');
        grad.addColorStop(1, 'rgba(248, 247, 243, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}

// --- Textura procedural de mosaico granítico pulido institucional para pisos ---
function crearTexturaPisoGranito() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const ctx = cv.getContext('2d');
    // Junta perimetral de pastina
    ctx.fillStyle = '#546075';
    ctx.fillRect(0, 0, 512, 512);

    // 2x2 baldosas de mosaico granítico institucional (40x40 cm)
    const s = 251;
    for (const [bx, by] of [[2, 2], [259, 2], [2, 259], [259, 259]]) {
        ctx.fillStyle = '#dbe1ec';
        ctx.fillRect(bx, by, s, s);

        // Granulometría de piedras de mármol y basalto molido (blanco, negro, gris)
        for (let i = 0; i < 500; i++) {
            const rx = bx + Math.random() * s;
            const ry = by + Math.random() * s;
            const rw = 1.5 + Math.random() * 3.5;
            const rh = 1.5 + Math.random() * 3.5;
            const c = Math.random();
            if (c < 0.45) ctx.fillStyle = 'rgba(25, 34, 48, 0.70)';
            else if (c < 0.80) ctx.fillStyle = 'rgba(255, 255, 255, 0.80)';
            else if (c < 0.94) ctx.fillStyle = 'rgba(100, 116, 139, 0.55)';
            else ctx.fillStyle = 'rgba(180, 150, 120, 0.40)';
            ctx.fillRect(rx, ry, rw, rh);
        }

        // Suave reflejo satinado de fábrica
        const gradP = ctx.createLinearGradient(bx, by, bx + s, by + s);
        gradP.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
        gradP.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
        gradP.addColorStop(1, 'rgba(0, 0, 0, 0.06)');
        ctx.fillStyle = gradP;
        ctx.fillRect(bx, by, s, s);
    }

    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}

const texPared = crearTexturaParedRevoque();
const matPared = new THREE.MeshStandardMaterial({
    map: texPared,
    bumpMap: texPared,
    bumpScale: 0.005,
    color: temaActual.pared,
    roughness: 0.86,
    metalness: 0.02
});

// Triplanar y zócalo arquitectónico continuo en todas las paredes
matPared.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
        '#include <uv_pars_vertex>',
        `#include <uv_pars_vertex>
        varying vec3 vTriWorldPos;
        varying vec3 vTriWorldNorm;`
    );
    shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        #ifdef USE_INSTANCING
            vTriWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
            vTriWorldNorm = normalize((modelMatrix * instanceMatrix * vec4(normal, 0.0)).xyz);
        #else
            vTriWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
            vTriWorldNorm = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        #endif`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
        '#include <uv_pars_fragment>',
        `#include <uv_pars_fragment>
        varying vec3 vTriWorldPos;
        varying vec3 vTriWorldNorm;`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        #ifdef USE_MAP
            vec3 _norm = abs(normalize(vTriWorldNorm));
            vec2 _triUv = (_norm.x > _norm.z) ? vTriWorldPos.zy : vTriWorldPos.xy;
            if (_norm.y > 0.5) _triUv = vTriWorldPos.xz;
            vec4 _wallTex = texture2D(map, _triUv * 1.15);
            diffuseColor *= _wallTex;

            if (_norm.y < 0.6) {
                // Evita pintar zócalo/buña flotantes a mitad de altura dentro del hueco libre de la caja de escalera
                float _lx = vTriWorldPos.x + 3.3;
                float _lz = vTriWorldPos.z + 4.8;
                bool _enHuecoEsc = (vTriWorldPos.y > 0.25 && _lx > -1.02 && _lx < 2.98 && _lz > 6.26 && _lz < 11.16)
                                || (vTriWorldPos.y > -0.15 && vTriWorldPos.y < 0.25 && _lx > -3.08 && _lx < 0.90 && _lz > 6.32 && _lz < 11.23);
                if (_enHuecoEsc) {
                    diffuseColor.rgb *= vec3(1.01, 1.01, 1.00);
                } else {
                    // Cálculo de la cota vertical relativa al suelo del piso correspondiente
                    float _yRel = (vTriWorldPos.y < -0.1) ? (vTriWorldPos.y + 3.50) : mod(vTriWorldPos.y + 0.0005, 3.90);

                    // 1. Zócalo continuo de granito gris oscuro / antracita (0 a 10 cm del suelo)
                    if (_yRel >= 0.0 && _yRel < 0.095) {
                        diffuseColor.rgb = vec3(0.18, 0.20, 0.24) * _wallTex.rgb;
                    } else if (_yRel >= 0.095 && _yRel < 0.105) {
                        // Bisel superior y sombra de encuentro con la pared (1 cm)
                        diffuseColor.rgb = vec3(0.08, 0.09, 0.11);
                    } else if (_yRel >= 0.105 && _yRel < 1.15) {
                        // Friso inferior: zócalo alto / friso con acabado lavable
                        diffuseColor.rgb *= vec3(0.95, 0.94, 0.92);
                    } else if (_yRel >= 1.15 && _yRel < 1.162) {
                        // Buña / corte arquitectónico continuo a 1.15 m de altura
                        diffuseColor.rgb = vec3(0.24, 0.27, 0.32);
                    } else {
                        // Pared superior: acabado látex blanco institucional luminoso
                        diffuseColor.rgb *= vec3(1.02, 1.02, 1.01);
                    }
                }
            }
        #endif`
    );
};

let COLOR_LOSA = temaActual.losa;
const texPiso = crearTexturaPisoGranito();
const matLosa = new THREE.MeshStandardMaterial({
    map: texPiso,
    roughness: 0.42,
    metalness: 0.08
});

matLosa.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
        '#include <uv_pars_vertex>',
        `#include <uv_pars_vertex>
        varying vec3 vLosaWorldPos;
        varying vec3 vLosaWorldNorm;`
    );
    shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vLosaWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vLosaWorldNorm = normalize((modelMatrix * vec4(normal, 0.0)).xyz);`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
        '#include <uv_pars_fragment>',
        `#include <uv_pars_fragment>
        varying vec3 vLosaWorldPos;
        varying vec3 vLosaWorldNorm;`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        #ifdef USE_MAP
            if (abs(vLosaWorldNorm.y) > 0.5) {
                vec2 _pisoUv = vLosaWorldPos.xz * 1.25;
                vec4 _pisoTex = texture2D(map, _pisoUv);
                diffuseColor.rgb = _pisoTex.rgb;
            } else {
                // Canto vertical de hormigón en recortes de losa (hueco de escalera y bordes)
                diffuseColor.rgb = vec3(0.76, 0.79, 0.85);
            }
        #endif`
    );
};

const geoCubo = new THREE.BoxGeometry(1, 1, 1);

// --- Losa casetonada (nervada): textura de casetones + vigas de borde 0,40x0,40 ---
function texturaCasetonado() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#9aa6bd'; g.fillRect(0, 0, 256, 256);          // nervios (líneas entre casetones)
    const n = 4, paso = 256 / n, borde = 18;
    g.fillStyle = '#cdd4e1';                                       // fondo del casetón (hundido, más claro)
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.fillRect(i * paso + borde, j * paso + borde, paso - borde * 2, paso - borde * 2);
    g.strokeStyle = 'rgba(90,100,120,.55)'; g.lineWidth = 4;       // sombra interior del hueco
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.strokeRect(i * paso + borde, j * paso + borde, paso - borde * 2, paso - borde * 2);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const texCaseton = texturaCasetonado();
const matCielo = new THREE.MeshStandardMaterial({ map: texCaseton, roughness: 0.95, metalness: 0 });
const matViga = new THREE.MeshStandardMaterial({ color: 0xb7c0d2, roughness: 0.85, metalness: 0 });
const cielorrasos = [];        // planos de cielorraso casetonado (se tiñen con el tema)
const CASETON_M = 0.9;         // tamaño aproximado de cada casetón (m)
// Agrega cielorraso casetonado + viga de borde bajo una losa (a,b = esquinas en coords locales del piso)
function agregarCielorraso(grupo, ax, az, bx, bz, clave) {
    const w = Math.abs(bx - ax), d = Math.abs(bz - az), cx = (ax + bx) / 2, cz = (az + bz) / 2;
    if (w < 0.5 || d < 0.5) return;
    const geo = new THREE.PlaneGeometry(w, d);
    const mat = matCielo.clone(); mat.map = texCaseton.clone();
    mat.map.repeat.set(Math.max(1, Math.round(w / CASETON_M)), Math.max(1, Math.round(d / CASETON_M)));
    mat.map.needsUpdate = true;
    mat.color.setHex(COLOR_LOSA);                    // acompaña el tema (claro / oscuro)
    const cielo = new THREE.Mesh(geo, mat);
    cielo.rotation.x = Math.PI / 2;                 // mira hacia abajo
    cielo.position.set(cx, -0.26, cz);              // justo bajo la cara inferior de la losa
    cielo.receiveShadow = true;
    cielo.userData.cielo = { piso: clave, cx, cz, w, d };
    grupo.add(cielo); cielorrasos.push(cielo);
    // Viga de borde perimetral 0,40x0,40 colgando de la losa
    const VB = 0.40, half = VB / 2;
    const addViga = (sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(geoCubo, matViga); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; grupo.add(m); };
    const yv = -0.25 - half + 0.02;
    addViga(w, VB, VB, cx, yv, az + half);
    addViga(w, VB, VB, cx, yv, bz - half);
    addViga(VB, VB, d, ax + half, yv, cz);
    addViga(VB, VB, d, bx - half, yv, cz);
}

const grupos = {};      // grupo 3D de cada piso
const losas = {};       // losa de cada piso (también sirve para encuadrar la cámara)
const paredes = {};     // paredes (InstancedMesh) de cada piso
const puertasInteractivas = []; // todas las puertas interactivas del edificio (ingreso, laterales, ascensor)
const mallasPuertas = [];       // mallas clicables / detectables por raycast con userData.puerta
const puertasAsc = {};       // puertas del ascensor por piso (se animan al abrir / cerrar)
const colisionPuertas = {};  // clave de piso -> array de datos de colisión de las puertas (bloquea solo si está cerrada)
const ventanas = [];         // piezas de ventana / mamparas que acompañan el corte de paredes
const colisionVentanas = {}; // clave de piso -> cajas de colisión de los cerramientos de ventana
const vidriosPB = [];        // mallas de vidrio de planta baja: acompañan la altura de corte de las paredes
const colisionVidrio = [];  // paños vidriados: no se dibujan como pared pero sí bloquean el paso
const datosParedes = {}; // por piso: [{x,z,ancho,prof,alto}] de cada pared (para cortes en altura)
const planosBase = {};  // plano 2D original, opcional

for (const clave of Object.keys(PISOS)) {
    colisionPuertas[clave] = [];
}

for (const [clave, piso] of Object.entries(PISOS)) {
    const grupo = new THREE.Group();
    grupo.position.y = piso.y;
    raiz.add(grupo);
    grupos[clave] = grupo;

    const rects = PAREDES[clave].rects;

    // --- Paredes: una caja por rectángulo detectado ---
    const inst = new THREE.InstancedMesh(geoCubo, matPared, rects.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const gEsc = ESCALERAS[clave] ? geometriaEscalera(clave, pxAMundo, alturaTramo(clave)) : null;
    datosParedes[clave] = [];
    rects.forEach(([x1, y1, x2, y2], i) => {
        const a = pxAMundo(clave, x1, y1);
        const b = pxAMundo(clave, x2, y2);
        const ancho = Math.max(b.x - a.x, 0.05);
        const prof = Math.max(b.z - a.z, 0.05);
        // Si la pared invade el 2° tramo de la escalera (que pasa por encima), se recorta
        // hasta quedar por debajo de los escalones: así la escalera no atraviesa paredes.
        let alto = piso.alto;
        if (gEsc) {
            const tol = 0.08;
            const zIni = Math.max(a.z, gEsc.zTop), zFin = Math.min(b.z, gEsc.zLand);
            const xIni = Math.max(a.x, gEsc.f2[0]), xFin = Math.min(b.x, gEsc.f2[1]);
            if (xFin - xIni > tol && zFin - zIni > tol) {
                const riser = alturaTramo(clave) / (2 * ESCALONES);
                const j = Math.min(ESCALONES, Math.max(1, Math.ceil((gEsc.zLand - zFin) / PROFUNDIDAD - 1e-6)));
                alto = Math.max(0.3, Math.min(piso.alto, gEsc.h2 + j * riser - 0.06 - 0.05));
            }
        }
        if (clave === 'pb' && VIDRIOS_SOLO.some(vr => vr.every((v, k) => v === [x1, y1, x2, y2][k]))) {
            m.compose(new THREE.Vector3(a.x + ancho / 2, 0.0005, a.z + prof / 2), q, new THREE.Vector3(ancho, 0.001, prof));
            inst.setMatrixAt(i, m);
            datosParedes[clave].push({ x: a.x + ancho / 2, z: a.z + prof / 2, ancho, prof, alto: 0.001 });
            colisionVidrio.push({ x: a.x + ancho / 2, z: a.z + prof / 2, ancho, prof, alto });
            return;
        }
        if (clave === 'pb' && x1 === VIDRIO_FRENTE_ASTID[0] && y1 === VIDRIO_FRENTE_ASTID[1] && x2 === VIDRIO_FRENTE_ASTID[2] && y2 === 1045) {
            // el rectángulo del frente se dibuja solo en el tramo de Relaciones Internacionales (el de ASTID va vidriado)
            const zCorte = pxAMundo(clave, 0, VIDRIO_FRENTE_ASTID[3]).z;
            const prof2 = Math.max(b.z - zCorte, 0.05);
            m.compose(new THREE.Vector3(a.x + ancho / 2, alto / 2, zCorte + prof2 / 2), q, new THREE.Vector3(ancho, alto, prof2));
            inst.setMatrixAt(i, m);
            datosParedes[clave].push({ x: a.x + ancho / 2, z: zCorte + prof2 / 2, ancho, prof: prof2, alto });
            colisionVidrio.push({ x: a.x + ancho / 2, z: (a.z + zCorte) / 2, ancho, prof: zCorte - a.z, alto });
            return;
        }
        m.compose(
            new THREE.Vector3(a.x + ancho / 2, alto / 2, a.z + prof / 2),
            q,
            new THREE.Vector3(ancho, alto, prof)
        );
        inst.setMatrixAt(i, m);
        datosParedes[clave].push({ x: a.x + ancho / 2, z: a.z + prof / 2, ancho, prof, alto });
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    grupo.add(inst);
    paredes[clave] = inst;

    // --- Losa: rectángulo que cubre el piso ---
    let bx1, by1, bx2, by2;
    if (clave === 'azotea') {            // la azotea es el techo completo del edificio
        [bx1, by1, bx2, by2] = [140, 35, 1725, 1120];
    } else {
        bx1 = Math.min(...rects.map(r => r[0])) - 25;
        by1 = Math.min(...rects.map(r => r[1])) - 25;
        bx2 = Math.max(...rects.map(r => r[2])) + 25;
        by2 = Math.max(...rects.map(r => r[3])) + 25;
    }
    // En los pisos 1°-3° el lado noreste no tiene salas: la losa se recorta ahí y solo
    // se conserva la franja del laboratorio sureste, que sí llega hasta el frente.
    let bxLosa = bx2, losaExtra = null;
    if (clave === 'azotea') {            // el techo también se recorta sobre el sector sin salas
        bxLosa = 1373;
        losaExtra = [1373, 563, bx2, by2];
    } else if (['1p', '2p', '3p'].includes(clave)) {
        const xNorte = Math.max(...rects.filter(r => r[3] <= 590).map(r => r[2])) + 25;
        const lejos = rects.filter(r => r[2] > xNorte);
        if (lejos.length) {
            bxLosa = xNorte;
            losaExtra = [xNorte, Math.min(...lejos.map(r => r[1])) - 25, bx2, by2];
        }
    }
    if (losaExtra) {
        const ea = pxAMundo(clave, losaExtra[0], losaExtra[1]);
        const eb = pxAMundo(clave, losaExtra[2], losaExtra[3]);
        const extra = new THREE.Mesh(new THREE.BoxGeometry(eb.x - ea.x, 0.25, eb.z - ea.z), matLosa);
        extra.position.set((ea.x + eb.x) / 2, -0.125, (ea.z + eb.z) / 2);
        extra.receiveShadow = true;
        extra.castShadow = true;
        grupo.add(extra);
        if (clave !== 'subsuelo') agregarCielorraso(grupo, ea.x, ea.z, eb.x, eb.z, clave);
    }
    const a = pxAMundo(clave, bx1, by1);
    const b = pxAMundo(clave, bxLosa, by2);
    const losa = new THREE.Mesh(new THREE.BoxGeometry(b.x - a.x, 0.25, b.z - a.z), matLosa);
    losa.position.set((a.x + b.x) / 2, -0.125, (a.z + b.z) / 2);
    losa.receiveShadow = true;
    losa.castShadow = true;
    grupo.add(losa);
    losas[clave] = losa;
    if (clave !== 'subsuelo') agregarCielorraso(grupo, a.x, a.z, b.x, b.z, clave);

    // --- Plano 2D original (opcional, para comparar) ---
    const textura = cargador.load(piso.img);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const centro = pxAMundo(clave, piso.tam[0] / 2, piso.tam[1] / 2);
    const planoBase = new THREE.Mesh(
        new THREE.PlaneGeometry(piso.tam[0] / PX_POR_METRO, piso.tam[1] / PX_POR_METRO),
        new THREE.MeshBasicMaterial({ map: textura, transparent: true, opacity: 0.7, depthWrite: false })
    );
    planoBase.rotation.x = -Math.PI / 2;
    planoBase.position.set(centro.x, 0.012, centro.z);
    planoBase.visible = false;
    grupo.add(planoBase);
    planosBase[clave] = planoBase;
}

// =====================================================================
// PUERTAS Y MAMPARAS DE TODO EL EDIFICIO (SUBSUELO, PB, 1°, 2° Y 3° PISO)
// =====================================================================
construirPuertasEdificio({
    pxAMundo,
    grupos,
    puertasInteractivas,
    mallasPuertas,
    colisionPuertas,
    PISOS,
    ventanas,
    matPared
});

// Mobiliario realista de Aulas de Informática (Aulas 910, 920 y 930 con 56 máquinas y tarima)
construirMobiliarioEdificio({
    grupos,
    pxAMundo,
    PISOS
});

// =====================================================================
// 5b. ESCALERAS EN "U" (dos tramos + descanso a media altura)
// =====================================================================
const matEscalon = new THREE.MeshStandardMaterial({ color: 0xd5d9e2, roughness: 0.8, metalness: 0 });
const matDescanso = new THREE.MeshStandardMaterial({ color: 0xaab1c0, roughness: 0.85, metalness: 0 });
const matBorde = new THREE.LineBasicMaterial({ color: 0x4a5163 });
const escaleras = {};   // clave del piso inferior -> grupo con la escalera
const barandas = [];    // mallas de baranda (se ocultan en el recorrido en primera persona)

// Reemplaza la losa del piso de arriba por una con un hueco donde pasa el 2° tramo
function perforarLosa(clave, x1, x2, z1, z2) {
    const losa = losas[clave];
    const { width: w, depth: dd } = losa.geometry.parameters;
    const px = losa.position.x, pz = losa.position.z;
    const forma = new THREE.Shape();
    forma.moveTo(-w / 2, -dd / 2); forma.lineTo(w / 2, -dd / 2);
    forma.lineTo(w / 2, dd / 2);   forma.lineTo(-w / 2, dd / 2);
    forma.closePath();
    // En la forma, "y" = -z (después de rotar la extrusión para que quede acostada)
    const hueco = new THREE.Path();
    const hx1 = x1 - px, hx2 = x2 - px, hz1 = z1 - pz, hz2 = z2 - pz;
    hueco.moveTo(hx1, -hz1); hueco.lineTo(hx2, -hz1); hueco.lineTo(hx2, -hz2); hueco.lineTo(hx1, -hz2);
    hueco.closePath();
    forma.holes.push(hueco);
    const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.25, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -0.125, 0);
    losa.geometry.dispose();
    losa.geometry = geo;
    // El cielorraso casetonado del mismo piso también lleva el hueco (si no, tapa la escalera desde abajo)
    for (const c of cielorrasos) {
        const u = c.userData.cielo; if (!u || u.piso !== clave) continue;
        const ix1 = Math.max(x1, u.cx - u.w / 2), ix2 = Math.min(x2, u.cx + u.w / 2);
        const iz1 = Math.max(z1, u.cz - u.d / 2), iz2 = Math.min(z2, u.cz + u.d / 2);
        if (ix1 >= ix2 || iz1 >= iz2) continue;                       // el hueco no cae sobre este paño
        const f = new THREE.Shape();
        f.moveTo(-u.w / 2, -u.d / 2); f.lineTo(u.w / 2, -u.d / 2); f.lineTo(u.w / 2, u.d / 2); f.lineTo(-u.w / 2, u.d / 2); f.closePath();
        const h = new THREE.Path();
        const a1 = ix1 - u.cx, a2 = ix2 - u.cx, b1 = iz1 - u.cz, b2 = iz2 - u.cz;
        h.moveTo(a1, b1); h.lineTo(a1, b2); h.lineTo(a2, b2); h.lineTo(a2, b1); h.closePath();   // sentido opuesto al exterior
        f.holes.push(h);
        c.geometry.dispose();
        c.geometry = new THREE.ShapeGeometry(f);
        c.material.map.repeat.set(1 / CASETON_M, 1 / CASETON_M);   // las UV de ShapeGeometry están en metros
        c.material.map.offset.set(0, 0);
        c.material.map.needsUpdate = true;
    }
}

function construirEscalera(clave) {
    const altura = alturaTramo(clave);
    const g = geometriaEscalera(clave, pxAMundo, altura);
    const grupo = new THREE.Group();
    const riser = altura / (2 * ESCALONES);
    const ancho1 = g.f1[1] - g.f1[0], ancho2 = g.f2[1] - g.f2[0];
    const cx1 = (g.f1[0] + g.f1[1]) / 2, cx2 = (g.f2[0] + g.f2[1]) / 2;

    const poner = (mat, ancho, alto, prof, x, yBase, z) => {
        const m = new THREE.Mesh(geoCubo, mat);
        m.scale.set(ancho, alto, prof);
        m.position.set(x, yBase + alto / 2, z);
        m.castShadow = true; m.receiveShadow = true;
        grupo.add(m);
        const aristas = new THREE.LineSegments(new THREE.EdgesGeometry(geoCubo), matBorde);
        aristas.scale.copy(m.scale); aristas.position.copy(m.position);
        grupo.add(aristas);
    };

    // Peldaños sueltos (sin macizo debajo) + barandas continuas, como en la escalera real
    const E = 0.06, E_DESC = 0.16;                    // espesor de peldaño y de losa de descanso
    const matBaranda = new THREE.MeshStandardMaterial({ color: 0x3a4152, roughness: 0.55, metalness: 0.35 });
    const finoEn = (dest, mat, sx, sy, sz, x, y, z, rotX = 0) => {
        const m = new THREE.Mesh(geoCubo, mat);
        m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.x = rotX;
        m.castShadow = true; m.receiveShadow = true;
        dest.add(m);
        if (mat === matBaranda) barandas.push(m);
    };
    const fino = (mat, sx, sy, sz, x, y, z, rotX = 0) => finoEn(grupo, mat, sx, sy, sz, x, y, z, rotX);
    const ALT_B = 0.92, ALT_M = 0.50, GR = 0.04, GR_M = 0.024;
    // Pasamanos + travesaño intermedio inclinados a lo largo de un tramo: de (z0, y0) a (z1, y1)
    const baranda = (x, z0, y0, z1, y1) => {
        const dz = z1 - z0, dy = y1 - y0, L = Math.hypot(dz, dy), ang = -Math.atan2(dy, dz);
        const ym = (y0 + y1) / 2, zm = (z0 + z1) / 2;
        fino(matBaranda, GR, GR, L + GR * 0.5, x, ym + ALT_B, zm, ang);
        fino(matBaranda, GR_M, GR_M, L, x, ym + ALT_M, zm, ang);
    };
    const posteEn = (dest, x, z, yBase) => finoEn(dest, matBaranda, GR, ALT_B, GR, x, yBase + ALT_B / 2, z);
    const poste = (x, z, yBase) => posteEn(grupo, x, z, yBase);
    const margen = 0.03;

    // Tramo 1: sube hacia el sur (de y=0 en zTop hasta y=h2 en zLand)
    for (let i = 1; i <= ESCALONES; i++) {
        const z = g.zTop + (i - 0.5) * PROFUNDIDAD;
        poner(matEscalon, ancho1, E, PROFUNDIDAD, cx1, i * riser - E, z);
    }
    for (const x of [g.f1[0] + margen, g.f1[1] - margen]) {
        baranda(x, g.zTop, 0, g.zLand, g.h2);
        poste(x, g.zTop + GR / 2, 0);
        for (const i of [3, 6, 9]) poste(x, g.zTop + i * PROFUNDIDAD - GR / 2, i * riser);
        poste(x, g.zLand, g.h2);
    }

    // Descanso a media altura: ocupa todo el ancho y llega hasta el muro de fondo sur (según CORTE B-B)
    const xMin = Math.min(g.f1[0], g.f2[0]), xMax = Math.max(g.f1[1], g.f2[1]);
    const zSurDesc = g.zBaja + (clave === 'pb' ? 0.18 : 0.04);
    const profDesc = zSurDesc - g.zLand;
    poner(matDescanso, (xMax - xMin) + 0.04, E_DESC, profDesc, (xMin + xMax) / 2, g.h2 - E_DESC, g.zLand + profDesc / 2);

    // Cierre del ojo central de la escalera en el giro del descanso intermedio
    if (g.f1[1] < g.f2[0]) {
        const xOjo1 = g.f1[1] - margen, xOjo2 = g.f2[0] + margen;
        const anchoOjo = xOjo2 - xOjo1 + GR;
        const xOjoC = (xOjo1 + xOjo2) / 2;
        fino(matBaranda, anchoOjo, GR, GR, xOjoC, g.h2 + ALT_B, g.zLand);
        fino(matBaranda, anchoOjo, GR_M, GR_M, xOjoC, g.h2 + ALT_M, g.zLand);
        (colisionVentanas[clave] ||= []).push({
            x: (g.f1[1] + g.f2[0]) / 2, z: (g.zTop + g.zLand) / 2,
            ancho: Math.max(0.08, g.f2[0] - g.f1[1]), prof: g.run - 0.16,
            alto: altura + 1.05, hAct: altura + 1.05
        });
    }

    // Tramo 2: vuelve hacia el norte desde el descanso (y=h2 en zLand) hasta el piso superior (y=altura en zTop)
    for (let j = 1; j <= ESCALONES; j++) {
        const z = g.zLand - (j - 0.5) * PROFUNDIDAD;
        poner(matEscalon, ancho2, E, PROFUNDIDAD, cx2, g.h2 + j * riser - E, z);
    }
    for (const x of [g.f2[0] + margen, g.f2[1] - margen]) {
        baranda(x, g.zLand, g.h2, g.zTop, altura);
        poste(x, g.zLand, g.h2);
        for (const j of [3, 6, 9]) poste(x, g.zLand - j * PROFUNDIDAD + GR / 2, g.h2 + j * riser);
        poste(x, g.zTop, altura);
    }

    // Baranda en el piso superior (asociada a grupos[g.sube] para verse también al aislar o separar pisos)
    const grupoSup = grupos[g.sube];
    if (grupoSup) {
        const zGuard = g.zTop - 0.02;
        if (!ESCALERAS[g.sube] && g.f1[0] < g.f2[0]) {
            // 3° Piso - Hall: no sube otro tramo a azotea -> baranda completa de protección sobre el vacío del Tramo 1 + ojo central
            const xG1 = g.f1[0] + margen, xG2 = g.f2[0] + margen;
            const anchoG = xG2 - xG1 + GR, xGC = (xG1 + xG2) / 2;
            finoEn(grupoSup, matBaranda, anchoG, GR, GR, xGC, ALT_B, zGuard);
            finoEn(grupoSup, matBaranda, anchoG, GR_M, GR_M, xGC, ALT_M, zGuard);
            finoEn(grupoSup, matBaranda, anchoG, GR_M, GR_M, xGC, 0.16, zGuard);
            const nPostes = 4;
            for (let k = 0; k <= nPostes; k++) {
                posteEn(grupoSup, xG1 + (xG2 - xG1) * (k / nPostes), zGuard, 0);
            }
            // Empalme con el poste de llegada del Tramo 2 y retorno corto contra la mocheta oeste del 3° piso
            finoEn(grupoSup, matBaranda, GR, GR, Math.abs(g.zTop - zGuard) + GR, xG2, ALT_B, (zGuard + g.zTop) / 2);
            const zMuroOeste = g.zTop + 0.13;
            const profRet = zMuroOeste - zGuard + GR;
            finoEn(grupoSup, matBaranda, GR, GR, profRet, xG1, ALT_B, (zGuard + zMuroOeste) / 2);
            finoEn(grupoSup, matBaranda, GR_M, GR_M, profRet, xG1, ALT_M, (zGuard + zMuroOeste) / 2);
            posteEn(grupoSup, xG1, zMuroOeste, 0);

            (colisionVentanas[g.sube] ||= []).push(
                { x: xGC, z: zGuard, ancho: anchoG, prof: 0.12, alto: 1.05, hAct: 1.05 },
                { x: xG2, z: (g.zTop + g.zLand) / 2, ancho: 0.08, prof: g.run - 0.16, alto: 1.05, hAct: 1.05 }
            );
        } else if (ESCALERAS[g.sube] && g.f1[1] < g.f2[0]) {
            // 1° y 2° Piso - Hall: cierre horizontal del ojo central entre el tramo que llega y el que arranca
            const xOjo1 = g.f1[1] - margen, xOjo2 = g.f2[0] + margen;
            const anchoOjo = xOjo2 - xOjo1 + GR, xOjoC = (xOjo1 + xOjo2) / 2;
            finoEn(grupoSup, matBaranda, anchoOjo, GR, GR, xOjoC, ALT_B, zGuard);
            finoEn(grupoSup, matBaranda, anchoOjo, GR_M, GR_M, xOjoC, ALT_M, zGuard);
            posteEn(grupoSup, xOjo1, zGuard, 0);
            posteEn(grupoSup, xOjo2, zGuard, 0);
        }
    }

    grupos[clave].add(grupo);
    escaleras[clave] = grupo;
    // Hueco completo de la caja de escalera en la losa del piso de arriba (sin dejar losa flotante al fondo)
    perforarLosa(g.sube, xMin - 0.03, xMax + 0.03, g.zTop - 0.02, g.zBaja + 0.04);
}
Object.keys(ESCALERAS).forEach(construirEscalera);

// =====================================================================
// 5b. CUBIERTA (+16,90): parapeto, sala de tanques y escalera marinera
// =====================================================================
function construirCubierta() {
    const g = grupos['azotea']; if (!g) return;
    const matParapeto = new THREE.MeshStandardMaterial({ color: 0xcfd6e2, roughness: 0.9, metalness: 0 });
    const matMetal = new THREE.MeshStandardMaterial({ color: 0x5b6474, roughness: 0.5, metalness: 0.6 });
    const ALT_PAR = 1.05, ESP = 0.18;      // altura y espesor del parapeto
    // Contorno en L del techo (px del plano de azotea), recorrido como polilínea cerrada
    const outline = [[140, 35], [1373, 35], [1373, 563], [1725, 563], [1725, 1120], [140, 1120]];
    const pts = outline.map(([px, py]) => pxAMundo('azotea', px, py));
    for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
        const m = new THREE.Mesh(geoCubo, matParapeto);
        m.scale.set(L + ESP, ALT_PAR, ESP);
        m.position.set((a.x + b.x) / 2, ALT_PAR / 2, (a.z + b.z) / 2);
        m.rotation.y = -Math.atan2(dz, dx);
        m.castShadow = true; m.receiveShadow = true;
        g.add(m);
    }
    // Sala de tanques / máquinas sobre el núcleo (aprox. sobre la escalera-ascensor)
    const c1 = pxAMundo('azotea', 690, 250), c2 = pxAMundo('azotea', 905, 470);
    const bw = c2.x - c1.x, bd = c2.z - c1.z, bh = 2.6;
    const box = new THREE.Mesh(geoCubo, matParapeto);
    box.scale.set(bw, bh, bd);
    box.position.set((c1.x + c2.x) / 2, bh / 2, (c1.z + c2.z) / 2);
    box.castShadow = true; box.receiveShadow = true;
    g.add(box);
    // Losa-tapa de la sala
    const tapa = new THREE.Mesh(geoCubo, matLosa);
    tapa.scale.set(bw + 0.2, 0.18, bd + 0.2);
    tapa.position.set((c1.x + c2.x) / 2, bh + 0.09, (c1.z + c2.z) / 2);
    g.add(tapa);
    // Escalera marinera: dos largueros verticales + peldaños, adosada a la cara sur de la sala
    const xm = (c1.x + c2.x) / 2, zm = c2.z + 0.12, H = bh + 0.6, sep = 0.5;
    for (const dx of [-sep / 2, sep / 2]) {
        const lar = new THREE.Mesh(geoCubo, matMetal);
        lar.scale.set(0.05, H, 0.05); lar.position.set(xm + dx, H / 2, zm);
        g.add(lar);
    }
    for (let y = 0.3; y < H; y += 0.3) {
        const pel = new THREE.Mesh(geoCubo, matMetal);
        pel.scale.set(sep, 0.03, 0.03); pel.position.set(xm, y, zm);
        g.add(pel);
    }
}
construirCubierta();

// =====================================================================
// 5c. VENTANAS: carpintería de aluminio Aluar A30 según Plano N° 8 (Cortes)
//     y ubicación exacta de todos los vanos de los planos de planta.
// =====================================================================
// (ventanas y colisionVentanas declarados arriba para disponibilidad en mamparas)
function construirVentanas() {
    const matVidrioV = new THREE.MeshStandardMaterial({ color: 0x9ad4ff, transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
    const matAlu = new THREE.MeshStandardMaterial({ color: 0xaab2bf, roughness: 0.38, metalness: 0.72 });
    const F = 0.045, D_MARCO = 0.255, T_MURO = 0.235;   // el marco de aluminio sobresale 1 cm a cada lado del muro de 0,22 m

    // Crea un cerramiento con muro de antepecho (0..sill), carpintería modulada (sill..top) y dintel (top..altoMuro)
    const crearVano = (clave, horiz, fijaPx, px1, px2, sill = 1.00, top = 2.50, nMod = 3, transY = 2.10) => {
        const gPiso = grupos[clave]; if (!gPiso) return;
        const p1 = horiz ? pxAMundo(clave, px1, fijaPx) : pxAMundo(clave, fijaPx, px1);
        const p2 = horiz ? pxAMundo(clave, px2, fijaPx) : pxAMundo(clave, fijaPx, px2);
        const lo = horiz ? Math.min(p1.x, p2.x) : Math.min(p1.z, p2.z);
        const hi = horiz ? Math.max(p1.x, p2.x) : Math.max(p1.z, p2.z);
        const fija = horiz ? p1.z : p1.x;
        const L = hi - lo; if (L < 0.25) return;
        const cen = (lo + hi) / 2, altoMuro = PISOS[clave].alto;

        // 1. Muro inferior (antepecho) y muro superior (dintel) separados del marco para evitar z-fighting
        const hInfMax = Math.max(0, sill - F / 2);
        const ySupIni = Math.min(altoMuro, top + F / 2), hSupMax = Math.max(0, altoMuro - ySupIni);
        let muroInf = null, muroSup = null;
        if (hInfMax > 0.03) {
            muroInf = new THREE.Mesh(geoCubo, matPared);
            if (horiz) { muroInf.scale.set(L, hInfMax, T_MURO); muroInf.position.set(cen, hInfMax / 2, fija); }
            else { muroInf.scale.set(T_MURO, hInfMax, L); muroInf.position.set(fija, hInfMax / 2, cen); }
            muroInf.castShadow = true; muroInf.receiveShadow = true;
            gPiso.add(muroInf);
        }
        if (hSupMax > 0.03) {
            muroSup = new THREE.Mesh(geoCubo, matPared);
            if (horiz) { muroSup.scale.set(L, hSupMax, T_MURO); muroSup.position.set(cen, ySupIni + hSupMax / 2, fija); }
            else { muroSup.scale.set(T_MURO, hSupMax, L); muroSup.position.set(fija, ySupIni + hSupMax / 2, cen); }
            muroSup.castShadow = true; muroSup.receiveShadow = true;
            gPiso.add(muroSup);
        }

        // 2. Carpintería de aluminio + paño vidriado (entre sill y top)
        const carp = new THREE.Group();
        const hV = top - sill, cy = (sill + top) / 2;
        const vidrio = new THREE.Mesh(new THREE.PlaneGeometry(L - F, Math.max(0.05, hV - F)), matVidrioV);
        if (horiz) { vidrio.position.set(cen, cy, fija); }
        else { vidrio.position.set(fija, cy, cen); vidrio.rotation.y = Math.PI / 2; }
        carp.add(vidrio);

        const addBarra = (lon, sy, sz, a, y) => {
            const m = new THREE.Mesh(geoCubo, matAlu);
            if (horiz) { m.scale.set(lon, sy, sz); m.position.set(a, y, fija); }
            else { m.scale.set(sz, sy, lon); m.position.set(fija, y, a); }
            carp.add(m);
        };
        addBarra(L, F, D_MARCO, cen, sill);   // umbral / antepecho de aluminio
        addBarra(L, F, D_MARCO, cen, top);    // dintel de aluminio
        if (transY && transY > sill + 0.12 && transY < top - 0.12) {
            addBarra(L, F * 0.85, D_MARCO, cen, transY);   // travesaño de banderola (corte A-A: a 2,10 m)
        }
        const nm = Math.max(1, nMod);
        const wMod = L / nm;
        for (let i = 0; i <= nm; i++) {
            const a = lo + wMod * i;
            addBarra(F, hV, D_MARCO, a, cy);  // montantes verticales principales
        }
        // Bastidor interno de cada hoja de abrir (como el doble recuadro del Corte A-A)
        const yHoja0 = sill + F * 0.6, yHoja1 = (transY && transY > sill + 0.15 && transY < top - 0.1) ? transY - F * 0.5 : top - F * 0.6;
        const hHoja = yHoja1 - yHoja0, cyHoja = (yHoja0 + yHoja1) / 2, fH = F * 0.65, dH = D_MARCO + 0.01;
        if (hHoja > 0.2 && wMod > 0.35) {
            for (let i = 0; i < nm; i++) {
                const a0 = lo + wMod * i + F * 0.9, a1 = lo + wMod * (i + 1) - F * 0.9, wH = a1 - a0, cH = (a0 + a1) / 2;
                if (wH <= 0.15) continue;
                addBarra(wH, fH, dH, cH, yHoja0 + fH / 2);
                addBarra(wH, fH, dH, cH, yHoja1 - fH / 2);
                addBarra(fH, hHoja, dH, a0 + fH / 2, cyHoja);
                addBarra(fH, hHoja, dH, a1 - fH / 2, cyHoja);
            }
        }
        gPiso.add(carp);

        const col = {
            x: horiz ? cen : fija,
            z: horiz ? fija : cen,
            ancho: horiz ? L : T_MURO,
            prof: horiz ? T_MURO : L,
            alto: altoMuro,
            hAct: altoMuro
        };
        (colisionVentanas[clave] = colisionVentanas[clave] || []).push(col);
        ventanas.push({ tipo: 'ventana', x: col.x, z: col.z, sill, top, hInfMax, ySupIni, hSupMax, altoMuro, muroInf, muroSup, carp, col });
    };

    // Crea un tramo de pared maciza (ej. laterales del núcleo norte) que baja junto con el corte de paredes
    const crearMuroRelleno = (clave, horiz, fijaPx, px1, px2) => {
        const gPiso = grupos[clave]; if (!gPiso) return;
        const p1 = horiz ? pxAMundo(clave, px1, fijaPx) : pxAMundo(clave, fijaPx, px1);
        const p2 = horiz ? pxAMundo(clave, px2, fijaPx) : pxAMundo(clave, fijaPx, px2);
        const lo = horiz ? Math.min(p1.x, p2.x) : Math.min(p1.z, p2.z);
        const hi = horiz ? Math.max(p1.x, p2.x) : Math.max(p1.z, p2.z);
        const fija = horiz ? p1.z : p1.x;
        const L = hi - lo; if (L < 0.05) return;
        const cen = (lo + hi) / 2, altoMuro = PISOS[clave].alto;
        const mesh = new THREE.Mesh(geoCubo, matPared);
        if (horiz) { mesh.scale.set(L, altoMuro, T_MURO); mesh.position.set(cen, altoMuro / 2, fija); }
        else { mesh.scale.set(T_MURO, altoMuro, L); mesh.position.set(fija, altoMuro / 2, cen); }
        mesh.castShadow = true; mesh.receiveShadow = true;
        gPiso.add(mesh);
        const col = { x: horiz ? cen : fija, z: horiz ? fija : cen, ancho: horiz ? L : T_MURO, prof: horiz ? T_MURO : L, alto: altoMuro, hAct: altoMuro };
        (colisionVentanas[clave] = colisionVentanas[clave] || []).push(col);
        ventanas.push({ tipo: 'muro', x: col.x, z: col.z, alto: altoMuro, mesh, col });
    };

    // --- 1. SUBSUELO: 4 ventiluces altos de 6 paños basculantes (Corte A-A: antepecho 2,40 m, alto 0,60 m) ---
    crearVano('subsuelo', true, 146,   80,  406, 2.40, 3.00, 6, null);   // Lab. Física 1 (Norte Oeste)
    crearVano('subsuelo', true, 146,  846, 1172, 2.40, 3.00, 6, null);   // Lab. Física 2 (Norte Este)
    crearVano('subsuelo', true, 1155,  80,  406, 2.40, 3.00, 6, null);   // Lab. Física 3 (Sur Oeste)
    crearVano('subsuelo', true, 1155, 846, 1172, 2.40, 3.00, 6, null);   // Taller de Física (Sur Este)

    // --- 2. PLANTA BAJA: ventanas de Depto. de Física (4 paños en frente norte + 3 en contrafrente), Sanitarios Oeste y Escalera ---
    crearVano('pb', true,  161,  190, 516, 1.00, 2.50, 4, 2.10);         // Depto. Física Norte (28,65 m² - 4 paños según foto de fachada)
    crearVano('pb', true, 1171,  190, 516, 1.00, 2.50, 3, 2.10);         // Depto. Física Sur (57,10 m² - Corte A-A)
    crearVano('pb', false, 153,  432, 514, 1.80, 2.50, 2, null);         // Sanitario Oeste 7,05 m²
    crearVano('pb', false, 153,  570, 652, 1.80, 2.50, 2, null);         // Sanitario Oeste 8,05 m²
    crearVano('pb', true, 1026,  570, 626, 1.00, 2.10, 1, null);         // Vano interno sur junto a escalera (Corte A-A)

    // --- 3. PISOS 1°, 2° y 3° (Planta Tipo + Corte A-A + Foto de Fachada Principal) ---
    for (const clave of ['1p', '2p', '3p']) {
        const es3p = clave === '3p';
        const yNorte = es3p ? 75 : 69;
        const yExtNorte = es3p ? 601 : 595;
        const ySur = es3p ? 1085 : 1079;
        const yBalconInt = es3p ? 941 : 935;
        const [yGab0, yGab1] = es3p ? [488, 546] : [482, 540];

        // Fachada Norte: Lab. 9n3 (NO, 4 paños), Lab. 9n2 (NE, 4 paños), ventiluz de sanitario + frente norte de la extensión del Lab. 9n0
        crearVano(clave, true, yNorte,     190,  516, 1.00, 2.50, 4, 2.10);   // Lab. 9n3 (4 paños según foto real)
        crearVano(clave, true, yNorte,     958, 1284, 1.00, 2.50, 4, 2.10);   // Lab. 9n2 (4 paños según foto real)
        crearMuroRelleno(clave, true, yNorte, 516, 824);                      // Muro norte del núcleo (Local Técnico / Ascensor)
        crearVano(clave, true, yNorte,     824,  864, 1.90, 2.50, 1, null);   // Ventiluz Sanitario (0,70 x 0,60 m)
        crearMuroRelleno(clave, true, yNorte, 864, 958);                      // Muro norte derecha del sanitario
        crearVano(clave, true, yExtNorte, 1348, 1676, 1.00, 2.50, 4, 2.10);   // Lab. 9n0 (ala este, fachada norte - 4 paños)

        // Fachada Este: ventana del Gabinete de Consulta 9n1 (el resto de los muros este y oeste son ciegos)
        crearVano(clave, false, 1325, yGab0, yGab1, 1.00, 2.50, 1, 2.10);     // Gabinete 9n1

        // Fachada Sur: Lab. 9n4 (SO) y los 2 tramos del Lab. 9n0 (SE) separados por la columna central (Corte A-A)
        crearVano(clave, true, ySur,  190,  516, 1.00, 2.50, 3, 2.10);        // Lab. 9n4
        crearVano(clave, true, ySur,  958, 1284, 1.00, 2.50, 3, 2.10);        // Lab. 9n0 (tramo oeste)
        crearVano(clave, true, ySur, 1348, 1676, 1.00, 2.50, 3, 2.10);        // Lab. 9n0 (tramo este)

        // Muro interno del Balcón cubierto: la salida vidriada de Gabinete 9n5 (568..622) se construye como puerta interactiva en puertas.js
        if (es3p) crearMuroRelleno(clave, true, yBalconInt, 694, 842);        // Completa el tabique sur del descanso en 3° piso
        crearVano(clave, true, yBalconInt, 842, 908, 1.00, 2.50, 1, 2.10);    // Escalera principal hacia el balcón cubierto

        // Frente exterior del balcón técnico (entre x=564 y x=912): reja metálica de piso a cielorraso
        const pB1 = pxAMundo(clave, 564, ySur), pB2 = pxAMundo(clave, 912, ySur);
        const lo = pB1.x + 0.03, hi = pB2.x - 0.03, zSur = pB1.z, L = hi - lo, alto = PISOS[clave].alto, cen = (lo + hi) / 2;
        const grupo = new THREE.Group();
        const cv = document.createElement('canvas'); cv.width = cv.height = 64;
        const cx = cv.getContext('2d'); cx.clearRect(0, 0, 64, 64);
        cx.strokeStyle = '#2b303a'; cx.lineWidth = 5;
        cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(64, 64); cx.moveTo(64, 0); cx.lineTo(0, 64); cx.stroke();
        const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(L / 0.16, alto / 0.16);
        const matMalla = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.6 });
        const malla = new THREE.Mesh(new THREE.PlaneGeometry(L, alto), matMalla);
        malla.position.set(cen, alto / 2, zSur); grupo.add(malla);
        const addB = (sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(geoCubo, matAlu); m.scale.set(sx, sy, sz); m.position.set(x, y, z); grupo.add(m); };
        addB(L, 0.06, 0.06, cen, 0.03, zSur); addB(L, 0.06, 0.06, cen, alto - 0.03, zSur);
        addB(L, 0.05, 0.05, cen, 1.0, zSur);
        for (const x of [lo, hi, cen]) addB(0.06, alto, 0.06, x, alto / 2, zSur);
        grupos[clave].add(grupo);
        const colB = { x: cen, z: zSur, ancho: L, prof: T_MURO, alto, hAct: alto };
        (colisionVentanas[clave] = colisionVentanas[clave] || []).push(colB);
        ventanas.push({ tipo: 'reja', x: cen, z: zSur, alto, grupo, col: colB });
    }
}
construirVentanas();

// =====================================================================
// 5c-bis. FACHADA PRINCIPAL DE INGRESO (NORTE):
//         Volumen central negro de paneles verticales, marcos salientes en alas,
//         pilar central con logo UTN FRC en relieve, puertas dobles de ingreso
//         ("ÁREA COMÚN DE INFORMÁTICA" y "ÁREA FÍSICA"), vidriera de ASTID,
//         columnas cilíndricas de H°A°, barandas de caño y escalinata frontal.
// =====================================================================
function construirFachadaFrente() {
    const matNegro = new THREE.MeshStandardMaterial({ color: 0x15181f, roughness: 0.42, metalness: 0.58 });
    const matJuntaNegra = new THREE.MeshStandardMaterial({ color: 0x090b0f, roughness: 0.7, metalness: 0.3 });
    const matAluBlanco = new THREE.MeshStandardMaterial({ color: 0xf1f4f9, roughness: 0.3, metalness: 0.35 });
    const matVidrioClaro = new THREE.MeshStandardMaterial({ color: 0xa8dcff, transparent: true, opacity: 0.28, roughness: 0.08, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
    const matVidrioEsmeril = new THREE.MeshStandardMaterial({ color: 0xdce9f5, transparent: true, opacity: 0.52, roughness: 0.45, metalness: 0.05, depthWrite: false, side: THREE.DoubleSide });
    const matPilarLogo = new THREE.MeshStandardMaterial({ color: 0xb8a88c, roughness: 0.82, metalness: 0.05 });
    const matColumna = new THREE.MeshStandardMaterial({ color: 0xd8dce3, roughness: 0.78, metalness: 0.05 });
    const matBarandaCano = new THREE.MeshStandardMaterial({ color: 0x3a404d, roughness: 0.45, metalness: 0.65 });
    const matGranito = new THREE.MeshStandardMaterial({ color: 0xc8cfd9, roughness: 0.8, metalness: 0.05 });
    const matLuzSpot = new THREE.MeshBasicMaterial({ color: 0xfff5cc });

    const pN1 = pxAMundo('1p', 142, 69), pN2 = pxAMundo('1p', 558, 69);
    const pN3 = pxAMundo('1p', 934, 69), pN4 = pxAMundo('1p', 1332, 69);
    const zParedNorte = pN1.z;                     // ~ -4.05 m
    const xBlk0 = pN2.x, xBlk1 = pN3.x;            // ancho del volumen negro central (~ -3.28 a +3.32 m)
    const wBlk = xBlk1 - xBlk0, cxBlk = (xBlk0 + xBlk1) / 2;
    const zBlk = zParedNorte - 0.26;               // sobresale 26 cm de la línea de fachada

    // --- 1. VOLUMEN CENTRAL NEGRO (1° a 3° piso + coronamiento en techo) ---
    const nPaneles = 8, wPanel = wBlk / nPaneles;
    for (const clave of ['1p', '2p', '3p', 'azotea']) {
        const gPiso = grupos[clave]; if (!gPiso) continue;
        const esTecho = clave === 'azotea';
        const y0 = esTecho ? -0.25 : -0.25;        // cubre también el frente de la losa de piso
        const altoTot = esTecho ? 1.08 : PISOS[clave].alto;
        const hBox = altoTot - y0;
        const grp = new THREE.Group();

        // Placa base negra + cierres laterales hacia el muro
        const base = new THREE.Mesh(geoCubo, matNegro);
        base.scale.set(wBlk, hBox, 0.24);
        base.position.set(cxBlk, y0 + hBox / 2, zBlk + 0.12);
        base.castShadow = true; base.receiveShadow = true;
        grp.add(base);

        // 8 paneles verticales con buñas oscuras entre sí (como se ve en la foto)
        for (let i = 1; i < nPaneles; i++) {
            const xJ = xBlk0 + wPanel * i;
            const junta = new THREE.Mesh(geoCubo, matJuntaNegra);
            junta.scale.set(0.025, hBox, 0.27);
            junta.position.set(xJ, y0 + hBox / 2, zBlk + 0.11);
            grp.add(junta);
        }
        // Junta horizontal de entrepiso
        const jHoriz = new THREE.Mesh(geoCubo, matJuntaNegra);
        jHoriz.scale.set(wBlk + 0.01, 0.03, 0.27);
        jHoriz.position.set(cxBlk, 0.01, zBlk + 0.11);
        grp.add(jHoriz);

        // En 1° y 2° piso se traslucen dos pequeñas ranuras horizontales de ventilación en los paños centrales
        if (clave === '1p' || clave === '2p') {
            for (const idxP of [2, 4]) {
                const xR = xBlk0 + (idxP + 0.5) * wPanel;
                const ranura = new THREE.Mesh(geoCubo, matVidrioEsmeril);
                ranura.scale.set(wPanel * 0.78, 0.16, 0.04);
                ranura.position.set(xR, 1.05, zBlk - 0.005);
                grp.add(ranura);
            }
        }
        gPiso.add(grp);
        if (!esTecho) ventanas.push({ tipo: 'reja', x: cxBlk, z: zBlk, alto: altoTot, grupo: grp });
    }

    // --- 2. MARCOS ARQUITECTÓNICOS SALIENTES EN LAS DOS ALAS DE LA FACHADA NORTE (1° a 3° piso) ---
    const alas = [
        { xExt: pN1.x, xInt: xBlk0, dirExt: -1 },   // Ala derecha en la foto (Oeste: Lab. 9n3)
        { xExt: pN4.x, xInt: xBlk1, dirExt:  1 }    // Ala izquierda en la foto (Este: Lab. 9n2)
    ];
    for (const ala of alas) {
        const xA = Math.min(ala.xExt, ala.xInt), xB = Math.max(ala.xExt, ala.xInt);
        const wAla = xB - xA, cxAla = (xA + xB) / 2;
        const zMarco = zParedNorte - 0.12, profM = 0.26, espM = 0.28;
        for (const clave of ['1p', '2p', '3p']) {
            const gPiso = grupos[clave];
            const alto = PISOS[clave].alto;
            const grpM = new THREE.Group();
            // Pilar vertical en el borde exterior del ala
            const pilarExt = new THREE.Mesh(geoCubo, matPared);
            pilarExt.scale.set(espM, alto + 0.25, profM);
            pilarExt.position.set(ala.xExt - ala.dirExt * (espM / 2 - 0.08), (alto - 0.25) / 2, zMarco);
            pilarExt.castShadow = true; pilarExt.receiveShadow = true;
            grpM.add(pilarExt);
            // Faja horizontal inferior (en 1° piso forma el borde saliente sobre la galería de PB)
            const fajaInf = new THREE.Mesh(geoCubo, matPared);
            const hFaja = clave === '1p' ? 0.36 : 0.22;
            fajaInf.scale.set(wAla, hFaja, profM);
            fajaInf.position.set(cxAla, -0.25 + hFaja / 2, zMarco);
            fajaInf.castShadow = true; fajaInf.receiveShadow = true;
            grpM.add(fajaInf);
            gPiso.add(grpM);
            ventanas.push({ tipo: 'reja', x: cxAla, z: zMarco, alto, grupo: grpM });
        }
        // Cornisa superior del marco en el techo (bajo el parapeto)
        if (grupos.azotea) {
            const cornisa = new THREE.Mesh(geoCubo, matPared);
            cornisa.scale.set(wAla + 0.08, 0.34, profM + 0.04);
            cornisa.position.set(cxAla, 0.72, zMarco);
            cornisa.castShadow = true;
            grupos.azotea.add(cornisa);
        }
    }

    // --- 3. PÓRTICO CENTRAL DE INGRESO EN PLANTA BAJA: PILAR CON LOGO "UTN FRC" Y PUERTAS DOBLES ---
    const gPB = grupos.pb;
    const altoPB = PISOS.pb.alto;
    const grpPortico = new THREE.Group();

    // Textura vectorial con el logo oficial UTN FRC ("araña" + sigla) en negro sobre revear color arena
    function crearTexturaPilarUTN() {
        const cv = document.createElement('canvas');
        cv.width = 512; cv.height = 768;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#b8a88c';
        ctx.fillRect(0, 0, cv.width, cv.height);
        // Sutil textura de revoque plástico
        ctx.fillStyle = 'rgba(0,0,0,0.03)';
        for (let i = 0; i < 900; i++) ctx.fillRect((i * 73) % 512, (i * 137) % 768, 3, 3);

        // Trazos vectoriales oficiales de assets/logos/logo-utn-frc-v-Reducida-Azul.svg (viewBox 0 0 544.23 332.71)
        const paths = [
            'M185.17,57.1h-37.03c0,24.18-15.47,44.69-37.04,52.32v-52.32h-37.03v52.32c-21.56-7.63-37.03-28.15-37.03-52.32H0c0,44.79,31.81,82.15,74.07,90.73v.02H0v37.03h74.07C31.81,193.46,0,230.82,0,275.61h37.03c0-24.18,15.47-44.69,37.04-52.32v52.32h37.03v-52.32c21.56,7.63,37.03,28.15,37.03,52.32h37.03c0-44.79-31.81-82.15-74.07-90.73h0s74.07,0,74.07,0v-37.03h-74.07v-.02c42.26-8.58,74.07-45.94,74.07-90.73Z',
            'M387.11,118.19c0,7.55-1.31,13.96-3.93,19.24-2.62,5.28-6.51,9.28-11.65,11.98-5.15,2.71-11.55,4.07-19.18,4.07-11.01,0-19.44-2.93-25.3-8.79-5.86-5.86-8.79-14.52-8.79-25.97v-61.66h23.58v60.32c0,5.68.91,9.72,2.72,12.12,1.82,2.4,4.5,3.6,8.06,3.6,2.57,0,4.68-.51,6.33-1.53,1.64-1.02,2.82-2.68,3.52-4.99.71-2.31,1.07-5.41,1.07-9.32v-60.19h23.58v61.12Z',
            'M437.58,152.15h-23.44v-75.11h-19.04v-19.98h61.39v19.98h-18.91v75.11Z',
            'M542.25,152.15h-28.63l-27.71-61.52h-.53c.27,3.11.48,6.13.66,9.06s.29,5.68.33,8.26c.04,2.58.06,4.84.06,6.79v37.42h-21.57V57.06h28.5l27.7,60.06h.4c-.18-2.84-.34-5.66-.47-8.45-.13-2.8-.25-5.44-.33-7.92-.09-2.48-.14-4.7-.14-6.66v-37.02h21.71v95.08Z',
            'M346.74,275.62h-26.84v-108.89h55.82v22.42h-28.98v22.57h26.84v22.42h-26.84v41.48Z',
            'M419.18,166.73c8.84,0,16.22,1.2,22.11,3.58,5.9,2.39,10.31,5.95,13.27,10.68,2.95,4.73,4.42,10.7,4.42,17.92,0,4.27-.58,8.21-1.75,11.82-1.17,3.61-2.95,6.86-5.34,9.76-2.39,2.9-5.31,5.47-8.76,7.7l25.46,47.43h-30.04l-18.91-40.57h-4.57v40.57h-27v-108.89h31.11ZM418.88,188.54h-3.81v25.93h3.65c3.97,0,7.07-1.15,9.3-3.43,2.23-2.28,3.36-5.87,3.36-10.75,0-2.54-.46-4.7-1.38-6.48-.92-1.78-2.28-3.1-4.12-3.96-1.83-.86-4.17-1.3-7.01-1.3Z',
            'M516.63,188.08c-2.75,0-5.24.76-7.47,2.28-2.23,1.52-4.09,3.74-5.56,6.63-1.48,2.9-2.62,6.43-3.43,10.6-.81,4.17-1.22,8.85-1.22,14.03,0,7.22.71,13.25,2.13,18.07,1.42,4.83,3.56,8.47,6.41,10.91,2.84,2.44,6.35,3.66,10.52,3.66s7.75-.66,11.36-1.98c3.6-1.32,7.24-2.95,10.91-4.88v23.64c-3.86,2.04-7.96,3.56-12.28,4.58-4.32,1.02-8.92,1.52-13.8,1.52-9.56,0-17.54-2.18-23.94-6.56-6.41-4.37-11.21-10.73-14.42-19.06-3.2-8.34-4.8-18.35-4.8-30.04,0-8.34.99-15.94,2.97-22.8,1.98-6.87,4.88-12.81,8.69-17.85,3.81-5.03,8.44-8.89,13.88-11.59,5.43-2.69,11.66-4.04,18.68-4.04,4.88,0,9.76.61,14.64,1.83,4.88,1.22,9.66,3.15,14.34,5.79l-7.47,21.96c-3.15-2.04-6.38-3.66-9.68-4.88-3.31-1.22-6.79-1.83-10.45-1.83Z'
        ];
        ctx.save();
        ctx.translate(42, 75);
        ctx.scale(0.79, 0.79);
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetX = 3;
        ctx.shadowOffsetY = 5;
        ctx.fillStyle = '#141619';
        for (const d of paths) ctx.fill(new Path2D(d), 'evenodd');
        ctx.restore();
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        return tex;
    }

    const pPil0 = pxAMundo('pb', 680, 286), pPil1 = pxAMundo('pb', 804, 344);
    const wPil = pPil1.x - pPil0.x, dPil = pPil1.z - pPil0.z, cxPil = (pPil0.x + pPil1.x) / 2, czPil = (pPil0.z + pPil1.z) / 2;
    const matFrentePilar = new THREE.MeshStandardMaterial({ map: crearTexturaPilarUTN(), roughness: 0.75, metalness: 0.08 });
    const pilarLogo = new THREE.Mesh(
        new THREE.BoxGeometry(wPil, altoPB, dPil),
        [matPilarLogo, matPilarLogo, matPilarLogo, matPilarLogo, matPilarLogo, matFrentePilar] // cara -Z (norte) lleva el logo UTN FRC
    );
    pilarLogo.position.set(cxPil, altoPB / 2, czPil);
    pilarLogo.castShadow = true; pilarLogo.receiveShadow = true;
    grpPortico.add(pilarLogo);

    const matManijon = new THREE.MeshStandardMaterial({ color: 0xdde3ea, roughness: 0.2, metalness: 0.85 });
    const geoCilindroManijon = new THREE.CylinderGeometry(0.016, 0.016, 0.50, 12);
    const geoSoporteManijon = new THREE.CylinderGeometry(0.011, 0.011, 0.045, 10);
    const matBordeHoja = new THREE.LineBasicMaterial({ color: 0x90a4ae });

    // Función para construir cada puerta doble de ingreso con banderola y cartel superior
    function crearPuertaDobleIngreso(px1, px2, yPx, textoCartel) {
        const a = pxAMundo('pb', px1, yPx), b = pxAMundo('pb', px2, yPx);
        const lo = Math.min(a.x, b.x), hi = Math.max(a.x, b.x), z = a.z;
        const W = hi - lo, cx = (lo + hi) / 2, hPuerta = 2.15, hTop = altoPB;
        const g = new THREE.Group();

        // 1. Marco perimetral fijo y banderola superior
        const barraFija = (sx, sy, sz, x, y) => {
            const m = new THREE.Mesh(geoCubo, matAluBlanco);
            m.scale.set(sx, sy, sz); m.position.set(x, y, z);
            m.castShadow = true;
            g.add(m);
            return m;
        };
        barraFija(W, 0.06, 0.14, cx, hTop - 0.03);                                   // dintel superior
        barraFija(W, 0.07, 0.14, cx, hPuerta);                                       // travesaño horizontal sobre las puertas
        barraFija(0.06, hTop, 0.14, lo + 0.03, hTop / 2);                            // jamba izquierda
        barraFija(0.06, hTop, 0.14, hi - 0.03, hTop / 2);                            // jamba derecha
        barraFija(0.05, hTop - hPuerta, 0.12, cx, hPuerta + (hTop - hPuerta) / 2);    // montante central en banderola (solo arriba)

        // Vidrio fijo de la banderola superior (arriba de hPuerta)
        const vidTop = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.08, hTop - hPuerta - 0.06), matVidrioClaro);
        vidTop.position.set(cx, hPuerta + (hTop - hPuerta) / 2, z);
        g.add(vidTop);

        // Cartel translúcido en la banderola superior ("ÁREA COMÚN DE INFORMÁTICA" / "ÁREA FÍSICA")
        const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = 'rgba(235, 242, 250, 0.85)';
        ctx.fillRect(0, 0, 512, 160);
        ctx.fillStyle = '#1f2937';
        ctx.font = '700 32px Barlow, Arial, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const lineas = textoCartel.split('\n');
        lineas.forEach((lin, idx) => ctx.fillText(lin, 256, 80 + (idx - (lineas.length - 1) / 2) * 38));
        const texC = new THREE.CanvasTexture(cv); texC.colorSpace = THREE.SRGBColorSpace;
        const cartel = new THREE.Mesh(
            new THREE.PlaneGeometry(W * 0.72, (hTop - hPuerta) * 0.58),
            new THREE.MeshBasicMaterial({ map: texC, side: THREE.DoubleSide })
        );
        cartel.position.set(cx, hPuerta + (hTop - hPuerta) * 0.5, z - 0.01);
        cartel.rotation.y = Math.PI; // legible mirando desde el norte (-Z hacia +Z)
        g.add(cartel);

        // 2. Hojas batientes interactivas (izquierda y derecha)
        const wHoja = (W - 0.08) / 2;

        function crearHoja(lado) { // lado: -1 (hoja izquierda, pivote en lo), 1 (hoja derecha, pivote en hi)
            const piv = new THREE.Group();
            const pivX = (lado === -1) ? (lo + 0.03) : (hi - 0.03);
            piv.position.set(pivX, 0, z);

            const hojaGrp = new THREE.Group();
            piv.add(hojaGrp);

            const cX = (lado === -1) ? (wHoja / 2) : (-wHoja / 2);
            const xEncuentro = (lado === -1) ? (wHoja - 0.03) : (-wHoja + 0.03);
            const xBisagra = (lado === -1) ? 0.03 : -0.03;

            // Paño de vidrio de la hoja
            const vidHoja = new THREE.Mesh(new THREE.BoxGeometry(wHoja - 0.06, hPuerta - 0.14, 0.015), matVidrioClaro);
            vidHoja.position.set(cX, hPuerta / 2, 0);
            hojaGrp.add(vidHoja);

            // Marcos de aluminio blanco de la hoja
            const barraH = (sx, sy, sz, lx, ly, lz = 0) => {
                const m = new THREE.Mesh(geoCubo, matAluBlanco);
                m.scale.set(sx, sy, sz); m.position.set(lx, ly, lz);
                m.castShadow = true;
                hojaGrp.add(m);
                return m;
            };
            barraH(0.06, hPuerta, 0.07, xBisagra, hPuerta / 2);        // larguero de bisagra
            barraH(0.06, hPuerta, 0.07, xEncuentro, hPuerta / 2);      // larguero de encuentro central
            barraH(wHoja, 0.14, 0.07, cX, 0.07);                      // zócalo inferior ancho
            barraH(wHoja, 0.05, 0.07, cX, 1.05);                      // travesaño intermedio
            barraH(wHoja, 0.06, 0.07, cX, hPuerta - 0.03);            // cabezal superior

            // Manijón tubular vertical de acero inoxidable a ambos lados (frente y dorso)
            const xMan = (lado === -1) ? (wHoja - 0.11) : (-wHoja + 0.11);
            for (const sZ of [-0.045, 0.045]) {
                const mBarra = new THREE.Mesh(geoCilindroManijon, matManijon);
                mBarra.position.set(xMan, 1.05, sZ);
                mBarra.castShadow = true;
                hojaGrp.add(mBarra);
                for (const dy of [-0.22, 0.22]) {
                    const sop = new THREE.Mesh(geoSoporteManijon, matManijon);
                    sop.position.set(xMan, 1.05 + dy, sZ * 0.5);
                    sop.rotation.x = Math.PI / 2;
                    hojaGrp.add(sop);
                }
            }

            // Aristas de contorno nítidas
            const geoBorde = new THREE.EdgesGeometry(new THREE.BoxGeometry(wHoja, hPuerta, 0.07));
            const lineasBorde = new THREE.LineSegments(geoBorde, matBordeHoja);
            lineasBorde.position.set(cX, hPuerta / 2, 0);
            hojaGrp.add(lineasBorde);

            g.add(piv);
            return { piv, hojaGrp };
        }

        const hojaIzq = crearHoja(-1);
        const hojaDer = crearHoja(1);

        // Caja de colisión: bloquea el paso cuando la puerta está cerrada
        const col = { x: cx, z, ancho: W, prof: 0.25, alto: hPuerta };
        if (!colisionPuertas.pb) colisionPuertas.pb = [];
        colisionPuertas.pb.push(col);

        const pObj = {
            tipo: 'doble_batiente',
            piso: 'pb',
            nombre: 'puerta de ' + textoCartel.replace('\n', ' '),
            abre: 0,
            meta: 0,
            cx, cz: z,
            w: W,
            altoPuerta: hPuerta,
            alto: hTop,
            grupo: g,
            pivotIzq: hojaIzq.piv,
            pivotDer: hojaDer.piv,
            col,
            vel: 2.2,
        };
        puertasInteractivas.push(pObj);

        // Registrar todas las mallas para que al hacer clic o pasar el mouse se detecte la puerta
        const registrarMallas = (obj) => {
            if (obj.isMesh || obj.isLineSegments) {
                obj.userData.puerta = pObj;
                mallasPuertas.push(obj);
            }
            if (obj.children) obj.children.forEach(registrarMallas);
        };
        registrarMallas(g);

        grpPortico.add(g);
    }
    crearPuertaDobleIngreso(560, 680, 292, 'ÁREA\nFÍSICA');
    crearPuertaDobleIngreso(804, 924, 292, 'ÁREA COMÚN\nDE INFORMÁTICA');
    gPB.add(grpPortico);
    ventanas.push({ tipo: 'reja', x: cxPil, z: pPil0.z, alto: altoPB, grupo: grpPortico });

    // --- 4. VIDRIERA NORTE DE ÁREA ASTID (4 módulos en aluminio blanco + esmerilado + hoja proyectante) ---
    {
        const a = pxAMundo('pb', 942, 266), b = pxAMundo('pb', FRENTE_PB.x2, 266);
        const lo = a.x, hi = b.x, z = a.z, W = hi - lo, cx = (lo + hi) / 2;
        const gAstid = new THREE.Group();
        const yTrans = 2.15, yMedio = 1.05;

        // Paño superior transparente (banderola) y paño inferior esmerilado
        const vidSup = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, altoPB - yTrans), matVidrioClaro);
        vidSup.position.set(cx, (yTrans + altoPB) / 2, z);
        const vidInf = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, yTrans), matVidrioEsmeril);
        vidInf.position.set(cx, yTrans / 2, z);
        gAstid.add(vidSup, vidInf);

        const barra = (sx, sy, sz, x, y, dz = 0, rotX = 0) => {
            const m = new THREE.Mesh(geoCubo, matAluBlanco);
            m.scale.set(sx, sy, sz); m.position.set(x, y, z + dz); m.rotation.x = rotX;
            gAstid.add(m);
        };
        barra(W, 0.06, 0.14, cx, 0.03);
        barra(W, 0.06, 0.14, cx, yMedio);
        barra(W, 0.07, 0.15, cx, yTrans);
        barra(W, 0.06, 0.14, cx, altoPB - 0.03);
        const nM = 4, wM = W / nM;
        for (let i = 0; i <= nM; i++) {
            barra(0.06, altoPB, 0.14, lo + wM * i, altoPB / 2);
        }
        // Hoja proyectante entreabierta en el 2° paño desde la columna (como en la foto)
        const xVent = lo + wM * 2.5;
        barra(wM - 0.10, 0.05, 0.08, xVent, yTrans - 0.04, -0.04, 0.32);
        barra(wM - 0.10, 0.05, 0.08, xVent, yMedio + 0.04, -0.32, 0.32);
        barra(0.05, yTrans - yMedio, 0.08, xVent - (wM - 0.12) / 2, (yTrans + yMedio) / 2, -0.18, 0.32);
        barra(0.05, yTrans - yMedio, 0.08, xVent + (wM - 0.12) / 2, (yTrans + yMedio) / 2, -0.18, 0.32);

        gPB.add(gAstid);
        const colA = { x: cx, z, ancho: W, prof: 0.22, alto: altoPB, hAct: altoPB };
        (colisionVentanas.pb = colisionVentanas.pb || []).push(colA);
        ventanas.push({ tipo: 'reja', x: cx, z, alto: altoPB, grupo: gAstid, col: colA });
    }

    // --- 5. COLUMNAS CILÍNDRICAS DE H°A° PINTADAS EN PLANTA BAJA ---
    const geoCol = new THREE.CylinderGeometry(0.26, 0.26, 1, 20);
    const coordsCols = [
        [930, 173], [1308, 173],    // frente norte de la galería (las 2 columnas de la foto)
        [1308, 698], [1698, 698],   // galería este (centro)
        [1308, 1159], [1698, 1159]  // galería este (sur)
    ];
    for (const [px, py] of coordsCols) {
        const p = pxAMundo('pb', px, py);
        const colMesh = new THREE.Mesh(geoCol, matColumna);
        colMesh.scale.set(1, altoPB, 1);
        colMesh.position.set(p.x, altoPB / 2, p.z);
        colMesh.castShadow = true; colMesh.receiveShadow = true;
        gPB.add(colMesh);
        const colC = { x: p.x, z: p.z, ancho: 0.52, prof: 0.52, alto: altoPB, hAct: altoPB };
        (colisionVentanas.pb = colisionVentanas.pb || []).push(colC);
        ventanas.push({ tipo: 'muro', x: p.x, z: p.z, alto: altoPB, mesh: colMesh, col: colC });
    }

    // --- 6. BARANDAS DE CAÑO (H = 0,90 m) EN GALERÍA DE ASTID Y PATIO INGLÉS NORTE ---
    function agregarBarandaCano(px1, py1, px2, py2, yBase = 0) {
        const a = pxAMundo('pb', px1, py1), b = pxAMundo('pb', px2, py2);
        const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
        if (L < 0.2) return;
        const cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, ang = -Math.atan2(dz, dx);
        const H = 0.92, R = 0.032;
        for (const hBarra of [0.25, 0.56, H]) {
            const barra = new THREE.Mesh(geoCubo, matBarandaCano);
            barra.scale.set(L, R, R);
            barra.position.set(cx, yBase + hBarra, cz);
            barra.rotation.y = ang;
            barra.castShadow = true;
            gPB.add(barra);
        }
        const nPostes = Math.max(2, Math.round(L / 1.35) + 1);
        for (let i = 0; i < nPostes; i++) {
            const t = i / (nPostes - 1);
            const poste = new THREE.Mesh(geoCubo, matBarandaCano);
            poste.scale.set(R * 1.1, H, R * 1.1);
            poste.position.set(a.x + dx * t, yBase + H / 2, a.z + dz * t);
            poste.castShadow = true;
            gPB.add(poste);
        }
    }
    // Baranda frontal de la galería de ASTID (entre las dos columnas cilíndricas del norte)
    agregarBarandaCano(948, 173, 1290, 173);
    // Baranda lateral de la galería de ASTID (hacia la puerta vidriada)
    agregarBarandaCano(930, 190, 930, 266);
    // Barandas del patio inglés norte (frente a la ventana de Depto. de Física, a la derecha en la foto)
    agregarBarandaCano(142, 48, 526, 48);
    agregarBarandaCano(142, 48, 142, 160);
    agregarBarandaCano(526, 48, 526, 160);
    // Murete/zócalo perimetral del patio inglés norte
    {
        const a = pxAMundo('pb', 142, 48), b = pxAMundo('pb', 526, 160);
        const zocF = new THREE.Mesh(geoCubo, matGranito);
        zocF.scale.set(b.x - a.x, 0.18, 0.18);
        zocF.position.set((a.x + b.x) / 2, 0.09, a.z);
        gPB.add(zocF);
    }

    // --- 7. ESCALINATA FRONTAL DE INGRESO ("ESCALERA DE INGRESO") Y PLAFONES LED EN EL ALERO ---
    {
        const a = pxAMundo('pb', 526, 48), b = pxAMundo('pb', 930, 173);
        const wEsc = b.x - a.x, cxEsc = (a.x + b.x) / 2;
        const nPel = 4, profPel = (b.z - a.z) / nPel, altoPel = 0.14;
        for (let i = 0; i < nPel; i++) {
            const pel = new THREE.Mesh(geoCubo, matGranito);
            const dP = (nPel - i) * profPel;
            pel.scale.set(wEsc, altoPel, dP);
            pel.position.set(cxEsc, - (nPel - 1 - i) * altoPel - altoPel / 2, b.z - dP / 2);
            pel.receiveShadow = true; pel.castShadow = true;
            gPB.add(pel);
        }
        // Plafones circulares LED en el cielorraso del pórtico y de la galería de ASTID
        const geoSpot = new THREE.CylinderGeometry(0.16, 0.16, 0.03, 16);
        const ySpot = PISOS['1p'].y - 0.27;
        for (const [px, py] of [[630, 225], [855, 225], [990, 215], [1085, 215], [1180, 215], [1265, 215]]) {
            const p = pxAMundo('pb', px, py);
            const s = new THREE.Mesh(geoSpot, matLuzSpot);
            s.position.set(p.x, ySpot, p.z);
            gPB.add(s);
        }
    }
}
construirFachadaFrente();

// =====================================================================
// 5d. ESCALERA DE EMERGENCIA METÁLICA (exterior, aproximada al lateral norte)
// =====================================================================
function construirEscaleraEmergencia() {
    // Escalera metálica exterior pegada a la fachada oeste: sale por la puerta de emergencia donde termina el
    // pasillo (plano de 1° piso: puerta oeste del pasillo, y=490-555 px; escalera en U hacia el sur).
    const matM = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.5, metalness: 0.7 });   // peldaños / plataformas
    const matR = new THREE.MeshStandardMaterial({ color: 0x3f4756, roughness: 0.5, metalness: 0.6 });   // barandas
    const g = new THREE.Group();
    const X = (px) => pxAMundo('1p', px, 0).x, Z = (py) => pxAMundo('1p', 0, py).z;
    const xO = X(30), xE = X(145) + 0.03;                // ancho total (~2 m), pegada al muro oeste
    const zP0 = Z(465), zP1 = Z(590);                    // plataforma de piso frente a la puerta
    const zM0 = zP1 + 3.7, zM1 = zM0 + 1.2;              // descanso intermedio al sur
    const mx = (xO + xE) / 2, wTot = xE - xO;
    const carril = 0.95;                                  // ancho de cada tramo
    const xA0 = xE - carril, xA1 = xE;                    // carril este (pegado al edificio): baja desde la plataforma superior
    const xB0 = xO, xB1 = xO + carril;                    // carril oeste: sube desde la plataforma inferior
    const caja = (mat, sx, sy, sz, x, y, z, rotX = 0) => { const m = new THREE.Mesh(geoCubo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.x = rotX; m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    const plataforma = (y, z0, z1) => {
        caja(matM, wTot, 0.08, z1 - z0, mx, y - 0.04, (z0 + z1) / 2);
        caja(matR, wTot, 0.05, 0.05, mx, y + 0.95, z1 - 0.025);     // baranda lado sur
        caja(matR, 0.05, 0.05, z1 - z0, xO + 0.025, y + 0.95, (z0 + z1) / 2);   // baranda lado oeste
        for (const [px, pz] of [[xO + 0.025, z0 + 0.03], [xO + 0.025, z1 - 0.025], [xE - 0.03, z1 - 0.025]]) caja(matR, 0.05, 0.95, 0.05, px, y + 0.475, pz);
    };
    const tramo = (x0, x1, za, ya, zb, yb) => {              // peldaños + largueros + pasamanos de za,ya a zb,yb
        const n = 12;
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n;
            caja(matM, x1 - x0, 0.05, Math.abs(zb - za) / n + 0.02, (x0 + x1) / 2, ya + (yb - ya) * (i + 1) / n - 0.025, za + (zb - za) * t);
        }
        const dz = zb - za, dy = yb - ya, L = Math.hypot(dz, dy), zc = (za + zb) / 2, yc = (ya + yb) / 2;
        for (const x of [x0 + 0.03, x1 - 0.03]) {
            caja(matR, 0.05, 0.12, L, x, yc - 0.06, zc, -Math.atan2(dy, dz));          // larguero
            caja(matR, 0.05, 0.05, L, x, yc + 0.95, zc, -Math.atan2(dy, dz));          // pasamanos
        }
    };
    const niveles = ['pb', '1p', '2p', '3p'];
    for (let k = niveles.length - 1; k >= 0; k--) {
        const y = PISOS[niveles[k]].y;
        plataforma(y, zP0, zP1);
        if (k === 0) continue;
        const yInf = PISOS[niveles[k - 1]].y, yMid = (y + yInf) / 2;
        tramo(xA0, xA1, zP1, y, zM0, yMid);                  // baja hacia el sur por el carril este
        plataforma(yMid, zM0, zM1);                          // descanso intermedio
        tramo(xB0, xB1, zM0, yMid, zP1, yInf);               // vuelve hacia el norte por el carril oeste hasta la plataforma de abajo
    }
    raiz.add(g);
}
construirEscaleraEmergencia();

// =====================================================================
// 6. SALAS: color en el piso + nombre escrito + marcador de tickets
// =====================================================================
// Parte un texto en hasta 2 líneas para que entre en la sala
function partirTexto(texto) {
    const palabras = texto.replace(/\s*\(.*\)/, '').split(' ');
    const lineas = [''];
    for (const p of palabras) {
        const actual = lineas[lineas.length - 1];
        if ((actual + ' ' + p).trim().length > 15 && lineas.length < 3) lineas.push(p);
        else lineas[lineas.length - 1] = (actual + ' ' + p).trim();
    }
    return lineas;
}

// Crea un cartel flotante (texto azul oscuro con halo blanco, legible sobre fondo claro)
function crearEtiqueta(texto, anchoMax, altoMax) {
    const lineas = partirTexto(texto);
    const fuente = 'bold 52px "Segoe UI", Arial, sans-serif';
    const medidor = document.createElement('canvas').getContext('2d');
    medidor.font = fuente;
    const anchoTexto = Math.max(...lineas.map(l => medidor.measureText(l).width));

    const padX = 24;
    const padY = 16;
    const altoLinea = 64;

    const canvas = document.createElement('canvas');
    const wC = Math.ceil(anchoTexto + padX * 2);
    const hC = Math.ceil(lineas.length * altoLinea + padY * 2);
    canvas.width = wC;
    canvas.height = hC;
    const ctx = canvas.getContext('2d');
    const dibujar = () => {
        // Fondo transparente (sin caja)
        ctx.clearRect(0, 0, wC, hC);
        ctx.font = fuente;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        lineas.forEach((l, i) => {
            const lineY = padY + altoLinea / 2 + i * altoLinea;
            ctx.lineWidth = 10;
            ctx.strokeStyle = temaActual.etHalo;
            ctx.strokeText(l, wC / 2, lineY);
            ctx.fillStyle = temaActual.etTexto;
            ctx.fillText(l, wC / 2, lineY);
        });
    };
    dibujar();

    const k = 0.009; // escala de metros por píxel
    let widthM = canvas.width * k;
    let heightM = canvas.height * k;
    const escala = Math.max(0.5, Math.min(1.2, anchoMax / widthM, altoMax / heightM));
    widthM *= escala;
    heightM *= escala;

    const textura = new THREE.CanvasTexture(canvas);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = 8;
    const etiqueta = new THREE.Mesh(
        new THREE.PlaneGeometry(widthM, heightM),
        new THREE.MeshBasicMaterial({ map: textura, transparent: true, depthWrite: false, side: THREE.DoubleSide })
    );
    etiqueta.userData.redibujar = () => { dibujar(); textura.needsUpdate = true; };
    return etiqueta;
}

const salas = [];
// Hueco de la losa de este piso por donde pasa la escalera que viene de abajo (en metros, o null)
function huecoEscalera(clave) {
    const k = Object.keys(ESCALERAS).find(c => ESCALERAS[c].sube === clave);
    if (!k) return null;
    const g = geometriaEscalera(k, pxAMundo, alturaTramo(k));
    return [Math.min(g.f1[0], g.f2[0]), g.zTop, Math.max(g.f1[1], g.f2[1]), g.zBaja];
}
// Rectángulo [x1,z1,x2,z2] menos un hueco: devuelve hasta 4 rectángulos que lo rodean
function restarHueco(r, h) {
    if (!h) return [r];
    const [x1, z1, x2, z2] = r;
    const hx1 = Math.max(x1, h[0]), hz1 = Math.max(z1, h[1]), hx2 = Math.min(x2, h[2]), hz2 = Math.min(z2, h[3]);
    if (hx1 >= hx2 || hz1 >= hz2) return [r];
    const out = [];
    if (hz1 > z1) out.push([x1, z1, x2, hz1]);      // franja norte
    if (hz2 < z2) out.push([x1, hz2, x2, z2]);      // franja sur
    if (hx1 > x1) out.push([x1, hz1, hx1, hz2]);    // franja oeste
    if (hx2 < x2) out.push([hx2, hz1, x2, hz2]);    // franja este
    return out;
}

const mallasSalas = [];
const marcadores = [];

for (const def of SALAS) {
    const ticketInfo = TICKETS_SIMULADOS[def.nombre] ||
        Object.entries(TICKETS_SIMULADOS).find(([k]) => def.nombre.startsWith(k) || def.nombre.includes(k))?.[1] ||
        def.glpi || {};
    const eq = def.equipamiento || def.mobiliario || {};
    const maquinas = eq.maquinas ?? def.maquinas ?? 0;
    const capacidadPuestos = eq.capacidad_puestos ?? def.capacidadPuestos ?? maquinas;
    const sala = {
        ...def,
        ...ticketInfo,
        maquinas,
        capacidadPuestos,
        equipamiento: eq,
        conectividad: def.conectividad || eq.conectividad || null,
        glpi: def.glpi || (ticketInfo.estado ? ticketInfo : null),
        estado: ticketInfo.estado || def.glpi?.estado || 'Normal',
        badge: ticketInfo.badge || def.glpi?.badge || 'badge-normal',
        detalle: ticketInfo.detalle || def.glpi?.detalle || 'Sin incidencias',
        ticket_id: ticketInfo.ticket_id || def.glpi?.ticket_id || null,
        mallas: [],
        etiquetas: [],
        lineas: [],
        area: 0
    };
    const rects = def.rects || [def.rect];
    const grupo = grupos[def.piso];
    let mayor = null;
    const tinte = COLORES[def.tipo];

    for (const [x1, y1, x2, y2] of rects) {
        const a = pxAMundo(def.piso, x1, y1);
        const b = pxAMundo(def.piso, x2, y2);
        const ancho = b.x - a.x;
        const prof = b.z - a.z;
        sala.area += ancho * prof;

        // Alfombra de color sobre el piso de la sala (sin cubrir el hueco de la escalera)
        const piezas = restarHueco([a.x, a.z, b.x, b.z], huecoEscalera(def.piso));
        for (const [px1, pz1, px2, pz2] of piezas) {
            const malla = new THREE.Mesh(
                new THREE.PlaneGeometry(px2 - px1, pz2 - pz1),
                new THREE.MeshStandardMaterial({
                    color: tinte,
                    transparent: true,
                    opacity: 0.5,
                    depthWrite: false,
                    roughness: 1,
                    emissive: sala.badge === 'badge-danger' ? 0xff2020 : (sala.badge === 'badge-warning' ? 0xffaa00 : 0x000000),
                    emissiveIntensity: 0
                })
            );
            malla.rotation.x = -Math.PI / 2;
            malla.position.set((px1 + px2) / 2, 0.02, (pz1 + pz2) / 2);
            malla.userData.sala = sala;
            grupo.add(malla);
            sala.mallas.push(malla);
            mallasSalas.push(malla);
        }

        if (!mayor || ancho * prof > mayor.area) {
            mayor = { area: ancho * prof, cx: a.x + ancho / 2, cz: a.z + prof / 2, ancho, prof };
        }
    }

    // Nombre flotante a 1.5m de altura sobre la sala
    const etiqueta = crearEtiqueta(def.nombre, mayor.ancho * 0.92, mayor.prof * 0.6);
    etiqueta.position.set(mayor.cx, 1.5, mayor.cz);
    etiqueta.renderOrder = 4;
    grupo.add(etiqueta);
    sala.etiquetas.push(etiqueta);

    // Línea de conexión vertical desde el piso hasta el texto
    const geoLinea = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(mayor.cx, 0.04, mayor.cz),
        new THREE.Vector3(mayor.cx, 1.35, mayor.cz)
    ]);
    const matLinea = new THREE.LineBasicMaterial({
        color: temaActual.anclaje,
        transparent: true,
        opacity: 0.6
    });
    const lineaAnchor = new THREE.Line(geoLinea, matLinea);
    lineaAnchor.renderOrder = 3;
    grupo.add(lineaAnchor);
    sala.lineas.push(lineaAnchor);

    // Punto azul en el suelo como anclaje
    const dotGeo = new THREE.CircleGeometry(0.12, 12);
    const dotMat = new THREE.MeshBasicMaterial({ color: temaActual.anclaje, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
    const dot = new THREE.Mesh(dotGeo, dotMat);
    dot.rotation.x = -Math.PI / 2;
    dot.position.set(mayor.cx, 0.04, mayor.cz);
    dot.renderOrder = 3;
    grupo.add(dot);
    sala.lineas.push(dot);

    // Marcador flotante SOLO si la sala tiene una alerta activa (warning o danger)
    const tieneAlertaActiva = sala.badge === 'badge-warning' || sala.badge === 'badge-danger';
    if (tieneAlertaActiva) {
        const color = sala.badge === 'badge-danger' ? 0xff3b30 : 0xffb400;
        const cono = new THREE.Mesh(
            new THREE.ConeGeometry(0.55, 1.2, 4),
            new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6 })
        );
        cono.rotation.x = Math.PI;
        cono.userData.baseY = def.piso && PISOS[def.piso].alto + 1.0;
        cono.position.set(mayor.cx, cono.userData.baseY, mayor.cz);
        grupo.add(cono);
        // "Pata": línea que une el rombo con su sala, para que no parezca de otro piso
        const pata = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(mayor.cx, 0.06, mayor.cz), new THREE.Vector3(mayor.cx, cono.userData.baseY - 0.6, mayor.cz)]),
            new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.75 })
        );
        grupo.add(pata);
        sala.pata = pata;
        sala.marcador = cono;
        marcadores.push(cono);
    }
    salas.push(sala);
}

// =====================================================================
// 7. ESTADO DE LA INTERFAZ
// =====================================================================
let modo = '3d';            // '3d' o 'plano'
let pisoActivo = 'all';
let explorar = null;      // vista interna navegable con el teclado: {pos, yaw, pitch, piso, ...}
let mostrarSalas = true;
let mostrarNombres = true;
let mostrarTickets = true;
let mostrarPlanoBase = false;
let separarPisos = false;
let paredesTranslucidas = false;
let pisosTranslucidos = false;
let panelVisible = true;
let salaSeleccionada = null;
let salasResaltadas = new Set();   // salas que coinciden con la búsqueda

const panel = document.getElementById('ui-container');
const btnMostrarPanel = document.getElementById('btn-mostrar-panel');
const btnCam3D = document.getElementById('btn-cam-3d');
const btnCamPlano = document.getElementById('btn-cam-plano');
const infoCard = document.getElementById('selected-info');
const ayuda = document.getElementById('controls-hint');

function marcarBotonPiso() {
    document.querySelectorAll('.btn-floor').forEach(b => {
        b.classList.toggle('active', b.dataset.floor === pisoActivo);
    });
}

function aplicarEstiloParedes() {
    if (paredesTranslucidas) {
        matPared.transparent = true;
        matPared.opacity = 0.35;
        matPared.depthWrite = false;
        matPared.color.setHex(0xffffff);
    } else {
        matPared.transparent = false;
        matPared.opacity = 1.0;
        matPared.depthWrite = true;
        matPared.color.setHex(0xf1efe9);
    }
    matPared.needsUpdate = true;
}

function aplicarEstiloPisos() {
    if (pisosTranslucidos) {
        matLosa.transparent = true;
        matLosa.opacity = 0.35;
        matLosa.depthWrite = false;
        matLosa.color.setHex(0x9aa4b8);
    } else {
        matLosa.transparent = false;
        matLosa.opacity = 1.0;
        matLosa.depthWrite = true;
        matLosa.color.setHex(COLOR_LOSA);
    }
    matLosa.needsUpdate = true;
}

function aplicarVisibilidad() {
    for (const clave of Object.keys(PISOS)) {
        grupos[clave].visible = explorar
            ? true   // en vista interna se ven todos los pisos: por el hueco de la escalera se ve la estructura de arriba (no el cielo)
            : ((pisoActivo === 'all') || clave === pisoActivo);
        planosBase[clave].visible = mostrarPlanoBase;
    }
    for (const s of salas) {
        s.mallas.forEach(o => { o.visible = mostrarSalas && (!explorar || s.piso === explorar.piso); });
        const ver = mostrarNombres && !recorrido && !explorar;
        s.etiquetas.forEach(o => { o.visible = ver; });
        (s.lineas || []).forEach(o => { o.visible = ver; });
        if (s.marcador) { const vm = mostrarSalas && mostrarTickets && !explorar; s.marcador.visible = vm; if (s.pata) s.pata.visible = vm; }
    }
}

function aplicarOpacidades() {
    for (const s of salas) {
        const hayBusqueda = salasResaltadas.size > 0;
        const base = hayBusqueda ? 0.16 : temaActual.opBase;
        const sel = 0.85;
        s.mallas.forEach(m => { m.material.opacity = (s === salaSeleccionada) ? sel : (salasResaltadas.has(s) ? 0.8 : base); });
    }
}

// Desplaza el centro de la imagen hacia la derecha para que el panel no tape el edificio
function aplicarDesplazamientoPanel() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const off = panelVisible ? (panel.offsetWidth + 32) / 2 : 0;
    camPersp.setViewOffset(W, H, -off, 0, W, H);
    camOrto.setViewOffset(W, H, -off, 0, W, H);
    return off;
}

function actualizarAyuda() {
    ayuda.innerHTML = modo === 'plano'
        ? '🖱️ <b>Izq:</b> girar · <b>Der:</b> mover · <b>Rueda:</b> zoom · <b>Clic:</b> detalle · <b>Doble clic:</b> ir · <b>Clic der.:</b> menú · <b>1-5:</b> vistas · <b>V:</b> vista · <b>M:</b> minimapa · <b>T/P:</b> traslúcidos'
        : '🖱️ <b>Izq:</b> rotar · <b>Der:</b> mover · <b>Rueda:</b> zoom · <b>Clic:</b> detalle · <b>Doble clic:</b> ir · <b>Clic der.:</b> menú · <b>1-5:</b> vistas · <b>V:</b> vista · <b>M:</b> minimapa · <b>T/P:</b> traslúcidos';
}


// --- Corte de paredes: altura máxima + "corte automático" de las paredes que dan la espalda a la cámara ---
let alturaCorte = Infinity;     // m; Infinity = paredes completas
let corteAutomatico = false;
const ALTURA_BAJA = 0.6;        // altura de las paredes que se bajan en el corte automático
const _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _v3 = new THREE.Vector3(), _s3 = new THREE.Vector3();
let _ultimaClaveCamara = '';

function aplicarCortePAredes() {
    const hCorte = explorar ? Infinity : alturaCorte;   // en la vista interna las paredes siempre van completas
    // La cámara mira hacia "objetivo": las paredes que quedan entre la cámara y el objetivo se bajan
    const t = controlsPersp.target, c = camPersp.position;
    let vx = c.x - t.x, vz = c.z - t.z;
    const largo = Math.hypot(vx, vz);
    const usarAuto = corteAutomatico && !explorar && modo === '3d' && largo > 0.5;
    if (usarAuto) { vx /= largo; vz /= largo; }
    for (const clave of Object.keys(PISOS)) {
        const inst = paredes[clave];
        datosParedes[clave].forEach((d, i) => {
            let h = Math.min(d.alto, hCorte);
            if (usarAuto) {
                const wx = d.x + raiz.position.x, wz = d.z + raiz.position.z;
                const frente = (wx - t.x) * vx + (wz - t.z) * vz;   // >0: del lado de la cámara
                if (frente > 1.2) h = Math.min(h, ALTURA_BAJA);
            }
            h = Math.max(h, 0.05);
            d.hAct = h;
            _m4.compose(_v3.set(d.x, h / 2, d.z), _q4, _s3.set(d.ancho, h, d.prof));
            inst.setMatrixAt(i, _m4);
        });
        inst.instanceMatrix.needsUpdate = true;
    }
    for (const v of vidriosPB) {
        let h = Math.min(v.alto, hCorte);
        if (usarAuto) {
            const wx = v.x + raiz.position.x, wz = v.z + raiz.position.z;
            if ((wx - t.x) * vx + (wz - t.z) * vz > 1.2) h = Math.min(h, ALTURA_BAJA);
        }
        v.mesh.visible = h > 0.06;
        v.mesh.scale.y = Math.max(h, 0.01) / v.alto;
        v.mesh.position.y = Math.max(h, 0.01) / 2;
    }
    for (const p of puertasInteractivas) {      // todas las puertas interactivas bajan junto con las paredes
        const altoRef = p.alto || p.altoPuerta || ALTO_PUERTA;
        let h = Math.min(altoRef, hCorte);
        if (usarAuto) {
            const cz = p.cz ?? p.z ?? 0;
            const wx = p.cx + raiz.position.x, wz = cz + raiz.position.z;
            if ((wx - t.x) * vx + (wz - t.z) * vz > 1.2) h = Math.min(h, ALTURA_BAJA);
        }
        if (p.grupo && (!p.grupo.parent || p.grupo.parent === grupos[p.piso])) {
            p.grupo.scale.y = Math.max(h, 0.01) / altoRef;
            p.grupo.visible = h > 0.06;
        }
        if (p.col) {
            const hBloq = p.altoPuerta || ALTO_PUERTA;
            p.col.hAct = p.abre > 0.55 ? 0.001 : Math.min(hBloq, h);
        }
    }
    for (const vn of ventanas) {                       // ventanas y sus muros bajan gradualmente junto con el corte de paredes
        const altoMax = vn.altoMuro ?? vn.alto ?? ALTURA_PISO;
        let h = Math.min(altoMax, hCorte);
        if (usarAuto) {
            const wx = vn.x + raiz.position.x, wz = vn.z + raiz.position.z;
            if ((wx - t.x) * vx + (wz - t.z) * vz > 1.2) h = Math.min(h, ALTURA_BAJA);
        }
        h = Math.max(h, 0.05);
        if (vn.col) vn.col.hAct = h;
        if (vn.tipo === 'muro') {
            vn.mesh.scale.y = h;
            vn.mesh.position.y = h / 2;
        } else if (vn.tipo === 'reja') {
            vn.grupo.scale.y = h / vn.alto;
            vn.grupo.visible = h > 0.06;
        } else if (vn.tipo === 'ventana') {
            if (vn.muroInf) {
                const hInf = Math.min(vn.hInfMax, h);
                vn.muroInf.visible = hInf > 0.03;
                vn.muroInf.scale.y = Math.max(0.01, hInf);
                vn.muroInf.position.y = Math.max(0.01, hInf) / 2;
            }
            if (h <= vn.sill + 0.04) {
                vn.carp.visible = false;
            } else {
                vn.carp.visible = true;
                const k = Math.min(1, (h - vn.sill) / (vn.top - vn.sill));
                vn.carp.scale.y = k;
                vn.carp.position.y = vn.sill * (1 - k);
            }
            if (vn.muroSup) {
                if (h <= vn.ySupIni + 0.02) {
                    vn.muroSup.visible = false;
                } else {
                    const hSup = Math.min(vn.hSupMax, h - vn.ySupIni);
                    vn.muroSup.visible = true;
                    vn.muroSup.scale.y = hSup;
                    vn.muroSup.position.y = vn.ySupIni + hSup / 2;
                }
            }
        }
    }
}


// --- Colisión de cámara: saca la cámara de las paredes (con un margen "radio") ---
function despejarCamara(pos, radio) {
    const lx0 = pos.x - raiz.position.x, lz0 = pos.z - raiz.position.z;
    let lx = lx0, lz = lz0, movio = false;
    for (let pasada = 0; pasada < 3; pasada++) {
        let huboChoque = false;
        for (const clave of Object.keys(PISOS)) {
            const fy = PISOS[clave].y + grupos[clave].position.y - PISOS[clave].y;   // altura actual del grupo
            if (!grupos[clave].visible) continue;
            for (const d of datosParedes[clave].concat(clave === 'pb' ? colisionVidrio : [], colisionPuertas[clave] || [], colisionVentanas[clave] || [])) {
                const h = d.hAct ?? d.alto;
                if (pos.y < fy - 0.1 || pos.y > fy + h + 0.15) continue;             // por debajo o por encima de la pared
                const x1 = d.x - d.ancho / 2 - radio, x2 = d.x + d.ancho / 2 + radio;
                const z1 = d.z - d.prof / 2 - radio, z2 = d.z + d.prof / 2 + radio;
                if (lx <= x1 || lx >= x2 || lz <= z1 || lz >= z2) continue;
                // Dentro de la pared ampliada: se la saca por el lado más cercano
                const opciones = [[lx - x1, -1, 0], [x2 - lx, 1, 0], [lz - z1, 0, -1], [z2 - lz, 0, 1]];
                opciones.sort((a, b) => a[0] - b[0]);
                const [dist, sx, sz] = opciones[0];
                lx += sx * (dist + 0.001); lz += sz * (dist + 0.001);
                huboChoque = movio = true;
            }
        }
        if (!huboChoque) break;
    }
    if (movio) { pos.x = lx + raiz.position.x; pos.z = lz + raiz.position.z; }
    return movio;
}

// --- Vuelo de cámara hacia una sala ---
function irASala(sala, aislarPiso = true) {
    if (modo === 'plano') setModo('3d');
    if (aislarPiso && pisoActivo !== sala.piso) { pisoActivo = sala.piso; marcarBotonPiso(); aplicarVisibilidad(); }
    scene.updateMatrixWorld(true);
    const caja = new THREE.Box3();
    sala.mallas.forEach(m => caja.expandByObject(m));
    const centro = caja.getCenter(new THREE.Vector3());
    const tam = caja.getSize(new THREE.Vector3());
    const radio = Math.max(tam.x, tam.z) / 2;
    const dist = Math.max(9, radio * 2.4 + 5);
    // Mantiene el rumbo actual de la cámara pero la sube a ~50° de elevación
    const dir = new THREE.Vector3(camPersp.position.x - controlsPersp.target.x, 0, camPersp.position.z - controlsPersp.target.z);
    if (dir.lengthSq() < 1e-4) dir.set(0.5, 0, 1);
    dir.normalize();
    const elev = THREE.MathUtils.degToRad(50);
    const pos = centro.clone().add(new THREE.Vector3(dir.x * Math.cos(elev), Math.sin(elev), dir.z * Math.cos(elev)).multiplyScalar(dist));
    animarCamara(pos, centro.clone());
    salaSeleccionada = sala;
    mostrarInfo(sala);
    aplicarOpacidades();
}

function cajaDePiso(clave) {
    scene.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(losas[clave]);
}

// --- Animación suave de la cámara 3D (solo durante la transición) ---
let animCam = null;
function animarCamara(posFinal, objetivoFinal) {
    distObjetivo = null;
    animCam = {
        p0: camPersp.position.clone(), p1: posFinal,
        t0: controlsPersp.target.clone(), t1: objetivoFinal,
        k: 0
    };
}
controlsPersp.addEventListener('start', () => { animCam = null; }); // si el usuario toca, se cancela

function encuadrar3D() {
    if (pisoActivo === 'all') {
        if (separarPisos) animarCamara(new THREE.Vector3(58, 46, 70), new THREE.Vector3(0, 12, 0));
        else animarCamara(new THREE.Vector3(40, 36, 48), new THREE.Vector3(0, 5, 0));
    } else {
        const centro = cajaDePiso(pisoActivo).getCenter(new THREE.Vector3());
        centro.y += 1;
        animarCamara(centro.clone().add(new THREE.Vector3(16, 24, 26)), centro);
    }
}

// Ajusta la cámara ortográfica para que el piso entre completo en la pantalla
function encuadrarPlano() {
    const caja = cajaDePiso(pisoActivo);
    const centro = caja.getCenter(new THREE.Vector3());
    const tam = caja.getSize(new THREE.Vector3());
    const W = window.innerWidth;
    const H = window.innerHeight;
    const off = aplicarDesplazamientoPanel();

    const metrosPorPixel = Math.max(tam.x / (W - 2 * off - 40), tam.z / (H - 40)) * 1.05;
    camOrto.left = -W * metrosPorPixel / 2;
    camOrto.right = W * metrosPorPixel / 2;
    camOrto.top = H * metrosPorPixel / 2;
    camOrto.bottom = -H * metrosPorPixel / 2;
    camOrto.zoom = 1;
    camOrto.updateProjectionMatrix();

    camOrto.position.set(centro.x, centro.y + 60, centro.z + 0.001); // justo encima
    controlsOrto.target.copy(centro);
    camOrto.lookAt(centro);
    controlsOrto.update();
}

function actualizarVista() {
    aplicarVisibilidad();
    aplicarDesplazamientoPanel();
    aplicarOpacidades();
    actualizarAyuda();
    if (modo === 'plano') encuadrarPlano();
    else encuadrar3D();
}

function setModo(nuevo) {
    modo = nuevo;
    btnCam3D.classList.toggle('active', modo === '3d');
    btnCamPlano.classList.toggle('active', modo === 'plano');

    if (modo === 'plano') {
        // En vista desde arriba se mira un piso a la vez
        if (pisoActivo === 'all') { pisoActivo = 'pb'; marcarBotonPiso(); }
        camaraActiva = camOrto;
        controlsPersp.enabled = false;
        controlsOrto.enabled = true;
    } else {
        camaraActiva = camPersp;
        controlsPersp.enabled = true;
        controlsOrto.enabled = false;
    }
    actualizarVista();
    window.__POSSETTO_CORE__?.emit('modoCambio', nuevo);
}

function seleccionarPiso(clave) {
    // "Edificio completo" no tiene sentido desde arriba: volvemos a 3D
    if (clave === 'all' && modo === 'plano') {
        pisoActivo = 'all';
        marcarBotonPiso();
        setModo('3d');
        window.__POSSETTO_CORE__?.emit('pisoCambio', clave);
        return;
    }
    pisoActivo = clave;
    marcarBotonPiso();
    actualizarVista();
    window.__POSSETTO_CORE__?.emit('pisoCambio', clave);
}

function mostrarInfo(s) {
    if (!s) {
        if (MODULO_ACTIVO === 'alumnos') {
            infoCard.innerHTML = '<p class="vacio">Tocá un aula o usá el buscador de arriba para ver dónde queda y cómo llegar.</p>';
        } else if (MODULO_ACTIVO === 'planeamiento') {
            infoCard.innerHTML = '<p class="vacio">Seleccioná cualquier sala para consultar su cómputo métrico (m², perímetro, muros y solado).</p>';
        } else if (MODULO_ACTIVO === 'astid') {
            infoCard.innerHTML = '<p class="vacio">Tocá una sala para ver su red y tickets GLPI.<br>▼ Un rombo amarillo o rojo marca alertas activas.</p>';
        } else {
            infoCard.innerHTML = '<p class="vacio">Tocá cualquier sala para inspeccionar los datos espaciales del Template Base.</p>';
        }
        return;
    }

    const eq = s.equipamiento || s.mobiliario || {};
    const conectividad = s.conectividad || eq.conectividad;
    const tieneMaquinas = (s.maquinas > 0) || eq.maquinas;
    const cantMaq = s.maquinas || eq.maquinas || 0;
    const areaM2 = (s.superficie_m2 || s.area || 0).toFixed(1);

    let htmlEquipamiento = '';
    if (MODULO_ACTIVO === 'planeamiento' && s.obras) {
        const ob = s.obras;
        htmlEquipamiento = `
            <div style="background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.35); border-radius: 8px; padding: 8px 10px; margin: 8px 0; font-size: 0.78rem; line-height: 1.4;">
                <div style="display:flex; justify-content:space-between; margin-bottom:5px; color:#34d399; font-weight:700;">
                    <span>📐 Cómputo Métrico Edilicio</span>
                    <span>h = ${ob.altura_libre_m} m</span>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:4px; margin-bottom:6px; padding-bottom:6px; border-bottom:1px solid rgba(255,255,255,0.08); color:#e2e8f0;">
                    <div><strong>Área piso:</strong> ${ob.superficie_m2} m²</div>
                    <div><strong>Perímetro:</strong> ${ob.perimetro_ml} ml</div>
                    <div style="grid-column:span 2;"><strong>Sup. muros (pintura):</strong> ~${ob.superficie_muros_m2} m²</div>
                </div>
                <div style="font-size:0.73rem; color:#cbd5e1;">
                    <div style="margin-bottom:2px;">🧱 <strong>Solado:</strong> ${ob.solado}</div>
                    <div>🎨 <strong>Muros:</strong> ${ob.revestimiento}</div>
                    ${tieneMaquinas ? `<div style="margin-top:3px;">🖥️ <strong>Instalación fija:</strong> ${cantMaq} puestos de laboratorio</div>` : ''}
                </div>
            </div>
        `;
    } else if (tieneMaquinas) {
        htmlEquipamiento = `
            <div style="background: rgba(56, 189, 248, 0.10); border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 8px; padding: 8px 10px; margin: 8px 0; font-size: 0.80rem; line-height: 1.35;">
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 5px;">
                    <strong style="color: #38bdf8; font-size: 0.86rem;">🖥️ Capacidad: ${cantMaq} puestos PC</strong>
                    <span style="font-size: 0.70rem; background: rgba(56, 189, 248, 0.2); color: #7dd3fc; padding: 2px 6px; border-radius: 4px;">1:1 Alumno/PC</span>
                </div>
                <div style="color: #cbd5e1; font-size: 0.74rem; margin-bottom: 3px;">
                    <strong>📐 Distribución:</strong> ${eq.distribucion || s.detalleEquipamiento || 'Filas organizadas'}
                </div>
                ${eq.repisa_gabinete ? `<div style="color: #94a3b8; font-size: 0.73rem;"><strong>📦 Soporte CPU:</strong> ${eq.repisa_gabinete}</div>` : ''}
                ${eq.tarima ? `<div style="color: #94a3b8; font-size: 0.73rem;"><strong>🪵 Tarima:</strong> Plataforma docente elevada de madera</div>` : ''}
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-top: 6px; padding-top: 6px; border-top: 1px solid rgba(255,255,255,0.08); font-size: 0.72rem; color: #94a3b8;">
                    <div>📽️ <strong>Proyector:</strong> ${eq.proyector ? 'HDMI Cenital' : 'No asignado'}</div>
                    <div>📋 <strong>Pizarrón:</strong> ${eq.pizarron ? 'Acrílico' : 'No'}</div>
                    <div style="grid-column: span 2;">❄️ <strong>Clima:</strong> ${eq.climatizacion || 'Ventilación natural'}</div>
                </div>
                ${(MODULO_ACTIVO === 'astid' && conectividad) ? `
                <div style="margin-top: 5px; padding-top: 5px; border-top: 1px solid rgba(255,255,255,0.08); font-size: 0.72rem; color: #7dd3fc;">
                    <div>🌐 <strong>Switch:</strong> ${conectividad.switch || 'VLAN Alumnos'}</div>
                    <div>📶 <strong>WiFi:</strong> ${conectividad.wifi || 'AP Institucional'} (${conectividad.bocas_red || cantMaq} bocas)</div>
                </div>` : ''}
            </div>
        `;
    } else if (eq && (eq.racks || eq.switch_core || eq.servidores || eq.cartelera || eq.capacidad_personas || eq.seguridad || conectividad)) {
        htmlEquipamiento = `
            <div style="background: rgba(148, 163, 184, 0.10); border: 1px solid rgba(148, 163, 184, 0.25); border-radius: 8px; padding: 7px 9px; margin: 6px 0; font-size: 0.76rem; line-height: 1.35; color: #cbd5e1;">
                ${eq.capacidad_personas ? `<div>👥 <strong>Capacidad:</strong> ${eq.capacidad_personas} personas</div>` : ''}
                ${(MODULO_ACTIVO === 'astid' && conectividad?.racks) ? `<div>🗄️ <strong>Racks:</strong> ${conectividad.racks}</div>` : ''}
                ${(MODULO_ACTIVO === 'astid' && conectividad?.ups) ? `<div>🔋 <strong>UPS:</strong> ${conectividad.ups}</div>` : ''}
                ${(MODULO_ACTIVO === 'astid' && conectividad?.switch) ? `<div>🌐 <strong>Red:</strong> ${conectividad.switch} (${conectividad.bocas_red || 0} bocas)</div>` : ''}
                ${eq.cartelera ? `<div>📌 <strong>Cartelera:</strong> ${eq.cartelera}</div>` : ''}
                ${eq.seguridad ? `<div>🧯 <strong>Seguridad:</strong> ${eq.seguridad}</div>` : ''}
            </div>
        `;
    }

    let footerBox = '';
    if (MODULO_ACTIVO === 'astid') {
        const tieneTicket = s.badge === 'badge-warning' || s.badge === 'badge-danger' || s.ticket_id;
        footerBox = tieneTicket ? `
            <div style="background: ${s.badge === 'badge-danger' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(245, 158, 11, 0.15)'}; border: 1px solid ${s.badge === 'badge-danger' ? '#ef4444' : '#f59e0b'}; border-radius: 6px; padding: 6px 8px; margin-top: 6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 2px;">
                    <strong style="color: ${s.badge === 'badge-danger' ? '#fca5a5' : '#fcd34d'}; font-size: 0.78rem;">🎫 ${s.ticket_id || 'Ticket GLPI'}</strong>
                    <span class="badge ${s.badge}">${s.estado}</span>
                </div>
                <div style="font-size: 0.74rem; color: #f1f5f9;">${s.detalle}</div>
            </div>
        ` : `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px; padding-top: 4px; border-top: 1px solid rgba(255,255,255,0.06);">
                <span style="font-size: 0.74rem; color: #94a3b8;">${s.detalle || 'Sin incidencias técnicas'}</span>
                <span class="badge badge-normal">${s.estado || 'Normal'}</span>
            </div>
        `;
    } else if (MODULO_ACTIVO === 'alumnos') {
        footerBox = `
            <div style="display:flex; gap:6px; margin-top:8px;">
                <button class="btn-cam" style="flex:1; padding:7px 6px; font-size:0.76rem; font-weight:600;" onclick="window.trazarRutaDesdeEntrada('${s.id}', 'escalera')">🚩 Llegar por Escalera</button>
                <button class="btn-cam" style="flex:1; padding:7px 6px; font-size:0.76rem; font-weight:600;" onclick="window.trazarRutaDesdeEntrada('${s.id}', 'ascensor')">♿ Por Ascensor</button>
            </div>
        `;
    } else if (MODULO_ACTIVO === 'core') {
        footerBox = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px; padding-top: 4px; border-top: 1px solid rgba(255,255,255,0.06);">
                <span style="font-size: 0.72rem; color: #94a3b8;">Catálogo Base (\`espacios_base.json\`)</span>
                <span class="badge badge-normal">ID: ${s.id}</span>
            </div>
        `;
    }

    infoCard.innerHTML = `
        <h3 style="margin: 0 0 2px 0;">${s.nombre}</h3>
        <p style="margin: 0 0 4px 0; font-size: 0.78rem; opacity: 0.85;">${PISOS[s.piso]?.nombre || s.piso} · ${s.tipo}${MODULO_ACTIVO === 'alumnos' ? '' : ` · ${areaM2} m²`}</p>
        ${htmlEquipamiento}
        ${footerBox}
    `;
}

window.irASalaPorId = (salaId) => {
    const s = salas.find(x => x.id === salaId || x.nombre === salaId || x.nombre.includes(salaId));
    if (s) {
        irASala(s, false);
        mostrarInfo(s);
    }
};

window.trazarRutaDesdeEntrada = (salaId, medio = 'escalera') => {
    const idxOrigen = salas.findIndex(x => x.id === 'pb_hall' || x.nombre.includes('Hall de Ingreso'));
    const idxDest = salas.findIndex(x => x.id === salaId || x.nombre === salaId);
    const selOrig = document.getElementById('select-origen');
    const selDest = document.getElementById('select-destino');
    const selMed = document.getElementById('sel-medio');
    const btnCalc = document.getElementById('btn-calcular-ruta');
    if (idxOrigen !== -1 && idxDest !== -1 && selOrig && selDest) {
        selOrig.value = idxOrigen;
        selDest.value = idxDest;
        if (selMed) selMed.value = medio;
        btnCalc?.click();
    }
};

// --- Eventos de botones ---
document.querySelectorAll('.btn-floor').forEach(b => {
    b.addEventListener('click', () => seleccionarPiso(b.dataset.floor));
});
btnCam3D.addEventListener('click', () => setModo('3d'));
btnCamPlano.addEventListener('click', () => setModo('plano'));
document.getElementById('btn-centrar').addEventListener('click', () => actualizarVista());
document.getElementById('chk-salas').addEventListener('change', (e) => {
    mostrarSalas = e.target.checked;
    aplicarVisibilidad();
});
document.getElementById('chk-tickets').addEventListener('change', (e) => {
    mostrarTickets = e.target.checked;
    aplicarVisibilidad();
});
document.getElementById('chk-nombres').addEventListener('change', (e) => {
    mostrarNombres = e.target.checked;
    aplicarVisibilidad();
});
document.getElementById('chk-plano').addEventListener('change', (e) => {
    mostrarPlanoBase = e.target.checked;
    aplicarVisibilidad();
});
document.getElementById('chk-separar').addEventListener('change', (e) => {
    separarPisos = e.target.checked;
    if (modo === '3d' && pisoActivo === 'all') encuadrar3D();
});
document.getElementById('chk-paredes').addEventListener('change', (e) => {
    paredesTranslucidas = e.target.checked;
    aplicarEstiloParedes();
});
document.getElementById('chk-pisos').addEventListener('change', (e) => {
    pisosTranslucidos = e.target.checked;
    aplicarEstiloPisos();
});
document.getElementById('rng-corte').addEventListener('input', (e) => {
    const v = Number(e.target.value);                       // 30..100 (% de la altura)
    alturaCorte = v >= 100 ? Infinity : (v / 100) * 3.0;
    document.getElementById('lbl-corte').textContent = v >= 100 ? 'completas' : alturaCorte.toFixed(1) + ' m';
    aplicarCortePAredes();
});
document.getElementById('chk-auto').addEventListener('change', (e) => {
    corteAutomatico = e.target.checked;
    aplicarCortePAredes();
});
// --- Buscador de salas: por nombre, número o categoría ("baños", "lab", "ascensor"...) ---
const SINONIMOS_TIPO = {
    Sanitario: ['baño', 'baños', 'sanitario', 'sanitarios', 'wc', 'toilette'],
    Laboratorio: ['laboratorio', 'laboratorios', 'lab', 'labs', 'informatica'],
    Ascensor: ['ascensor', 'elevador'],
    Escalera: ['escalera', 'escaleras'],
    Oficina: ['oficina', 'oficinas', 'departamento'],
    Hall: ['hall', 'entrada', 'ingreso'],
    Gabinete: ['gabinete', 'consulta'],
    Servicio: ['tecnico', 'servicio', 'deposito'],
    Taller: ['taller']
};
const normBusq = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function buscarSalas(texto) {
    const q = normBusq(texto).trim();
    if (!q) return [];
    const toks = q.split(/\s+/);
    const res = [];
    salas.forEach((s, idx) => {
        const nombre = normBusq(s.nombre);
        const maqTexto = s.maquinas ? ` ${s.maquinas} maquinas pcs computadoras aula${s.nombre.replace(/[^0-9]/g, '')}` : '';
        const eqTexto = (s.equipamiento || s.mobiliario) ? ` ${normBusq(JSON.stringify(s.equipamiento || s.mobiliario))}` : '';
        const conectTexto = s.conectividad ? ` ${normBusq(JSON.stringify(s.conectividad))}` : '';
        const glpiTexto = s.glpi ? ` ${normBusq(JSON.stringify(s.glpi))}` : '';
        const hay = nombre + ' ' + normBusq(PISOS[s.piso].nombre) + ' ' + s.piso + ' ' + normBusq(s.tipo || '') + maqTexto + eqTexto + conectTexto + glpiTexto + ' ' +
            (SINONIMOS_TIPO[s.tipo] || []).map(normBusq).join(' ');
        if (!toks.every(t => hay.includes(t))) return;
        const puntaje = (nombre.startsWith(q) ? 4 : 0) + (nombre.includes(q) ? 2 : 0) + (maqTexto.includes(q) ? 1 : 0);
        res.push({ s, idx, puntaje });
    });
    return res.sort((a, b) => b.puntaje - a.puntaje || a.idx - b.idx).map(r => r.s);
}
const inpBuscar = document.getElementById('buscar-sala');
const boxBuscar = document.getElementById('buscar-resultados');
const estBuscar = document.getElementById('buscar-estado');
let resBuscar = [], idxBuscar = 0;
function pintarResaltado() {
    salasResaltadas = new Set(resBuscar);
    aplicarOpacidades();
}
function pintarResultados() {
    boxBuscar.innerHTML = '';
    resBuscar.slice(0, 12).forEach((s, i) => {
        const d = document.createElement('div');
        d.className = 'buscar-item' + (i === idxBuscar ? ' activo' : '');
        const n = document.createElement('span'); n.textContent = s.nombre;
        const p = document.createElement('small'); p.textContent = PISOS[s.piso].nombre;
        d.append(n, p);
        d.addEventListener('mousedown', (e) => { e.preventDefault(); elegirResultado(s); });
        boxBuscar.appendChild(d);
    });
    if (!resBuscar.length) boxBuscar.innerHTML = '<div class="buscar-vacio">Sin resultados</div>';
    boxBuscar.style.display = inpBuscar.value.trim() ? 'block' : 'none';
    estBuscar.style.display = resBuscar.length ? 'block' : 'none';
    estBuscar.textContent = resBuscar.length > 12
        ? `${resBuscar.length} salas resaltadas en el modelo (se listan 12)`
        : `${resBuscar.length} sala${resBuscar.length === 1 ? '' : 's'} resaltada${resBuscar.length === 1 ? '' : 's'} en el modelo`;
}
function elegirResultado(s) {
    boxBuscar.style.display = 'none';
    irASala(s);
}
function limpiarBusqueda() {
    inpBuscar.value = ''; resBuscar = []; idxBuscar = 0;
    boxBuscar.style.display = 'none'; estBuscar.style.display = 'none';
    pintarResaltado();
}
inpBuscar.addEventListener('input', () => { resBuscar = buscarSalas(inpBuscar.value); idxBuscar = 0; pintarResultados(); pintarResaltado(); });
inpBuscar.addEventListener('focus', () => { if (inpBuscar.value.trim()) { pintarResultados(); } });
inpBuscar.addEventListener('blur', () => { boxBuscar.style.display = 'none'; });
// --- Cambio de tema (claro / oscuro suave) ---
function aplicarTema(nombre) {
    nombreTema = nombre;
    temaActual = TEMAS[nombre];
    try { localStorage.setItem('visor-tema', nombre); } catch (e) { /* sin almacenamiento */ }
    document.documentElement.classList.toggle('tema-oscuro', nombre === 'oscuro');
    scene.background.setHex(temaActual.fondo);
    luzHemi.color.setHex(temaActual.hemiCielo); luzHemi.groundColor.setHex(temaActual.hemiSuelo); luzHemi.intensity = temaActual.hemiInt;
    sol.intensity = temaActual.solInt;
    const yGrilla = grilla.position.y;
    scene.remove(grilla); grilla.geometry.dispose(); grilla.material.dispose();
    grilla = new THREE.GridHelper(90, 90, temaActual.grilla[0], temaActual.grilla[1]);
    grilla.position.y = yGrilla;
    scene.add(grilla);
    matPared.color.setHex(temaActual.pared);
    COLOR_LOSA = temaActual.losa;
    aplicarEstiloPisos();          // vuelve a pintar las losas según el modo (opaco / traslúcido)
    for (const s of salas) {
        for (const e of s.etiquetas) if (e.userData.redibujar) e.userData.redibujar();
        for (const l of (s.lineas || [])) if (l.material && l.material.color) l.material.color.setHex(temaActual.anclaje);
    }
    for (const k of Object.keys(fondosMini)) delete fondosMini[k];
    aplicarOpacidades();
    if (window.__colorearEntorno) window.__colorearEntorno();
    const b = document.getElementById('btn-tema');
    if (b) { b.textContent = nombre === 'oscuro' ? '☀️' : '🌙'; b.title = nombre === 'oscuro' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'; }
}
{
    const b = document.getElementById('btn-tema');
    if (b) b.addEventListener('click', () => aplicarTema(nombreTema === 'oscuro' ? 'claro' : 'oscuro'));
    setTimeout(() => aplicarTema(nombreTema), 0);   // sincroniza botón y clase CSS (se difiere: el módulo aún está declarando)
}

// =====================================================================
// ENTORNO REAL DEL CAMPUS UTN FRC (según PLANIMETIRA.pdf de Planeamiento Físico)
// =====================================================================
const entorno = new THREE.Group();
entorno.name = 'entorno';
scene.add(entorno);
{
    scene.updateMatrixWorld(true);
    construirEntornoCampus({
        entorno,
        getTemaActual: () => temaActual
    });
}

// Modo embebido (vista previa en la landing): visor.html?embed=1 oculta el panel y las ayudas
if (new URLSearchParams(location.search).has('embed')) {
    const st = document.createElement('style');
    st.textContent = '#ui-container,#btn-mostrar-panel,#controls-hint,#minimapa-caja{display:none!important}';
    document.head.appendChild(st);
}
// Enlace directo desde la landing o un QR: visor.html?buscar=913
// (se difiere: el módulo todavía está declarando variables cuando llega acá)
setTimeout(() => {
    const pBus = new URLSearchParams(location.search).get('buscar') || new URLSearchParams(location.search).get('sala');
    if (pBus) {
        inpBuscar.value = pBus;
        resBuscar = buscarSalas(pBus); idxBuscar = 0;
        pintarResaltado();
        if (resBuscar.length === 1) irASala(resBuscar[0]);
        else if (resBuscar.length > 1) { inpBuscar.dispatchEvent(new Event('focus')); pintarResultados(); boxBuscar.style.display = 'none'; }
    }
}, 400);
inpBuscar.addEventListener('keydown', (e) => {
    const n = Math.min(resBuscar.length, 12);
    if (e.key === 'ArrowDown' && n) { idxBuscar = (idxBuscar + 1) % n; pintarResultados(); e.preventDefault(); }
    else if (e.key === 'ArrowUp' && n) { idxBuscar = (idxBuscar - 1 + n) % n; pintarResultados(); e.preventDefault(); }
    else if (e.key === 'Enter' && n) { elegirResultado(resBuscar[idxBuscar]); e.preventDefault(); }
    else if (e.key === 'Escape') { limpiarBusqueda(); inpBuscar.blur(); }
    e.stopPropagation();
});
renderer.domElement.addEventListener('dblclick', (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    const s = salaBajoElMouse();
    if (s) {
        irASala(s, false);
        window.__POSSETTO_CORE__?.emit('salaDblClick', s);
    }
});
document.getElementById('btn-ocultar-panel').addEventListener('click', () => {
    panelVisible = false;
    panel.classList.add('oculto');
    btnMostrarPanel.style.display = 'block';
    actualizarVista();
    window.__POSSETTO_CORE__?.emit('modoCambio', nuevo);
});
btnMostrarPanel.addEventListener('click', () => {
    panelVisible = true;
    panel.classList.remove('oculto');
    btnMostrarPanel.style.display = 'none';
    actualizarVista();
    window.__POSSETTO_CORE__?.emit('modoCambio', nuevo);
});
window.addEventListener('keydown', (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (explorar) return;      // en la vista interna estas teclas no aplican
    if (e.key === 'v' || e.key === 'V') setModo(modo === '3d' ? 'plano' : '3d');
    if (e.key === 't' || e.key === 'T') {
        const chk = document.getElementById('chk-paredes');
        if (chk) {
            chk.checked = !chk.checked;
            paredesTranslucidas = chk.checked;
            aplicarEstiloParedes();
        }
    }
    if (e.key === 'p' || e.key === 'P') {
        const chk = document.getElementById('chk-pisos');
        if (chk) {
            chk.checked = !chk.checked;
            pisosTranslucidos = chk.checked;
            aplicarEstiloPisos();
        }
    }
});

// =====================================================================
// 8. SELECCIÓN DE SALAS CON EL MOUSE (Raycasting)
// =====================================================================
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2(-10, -10);

// Losas y paredes "tapan" a las salas que quedan detrás o debajo
function objetosClicables() {
    const lista = [];
    for (const clave of Object.keys(PISOS)) {
        if (!grupos[clave].visible) continue;
        lista.push(losas[clave], paredes[clave]);
    }
    if (mostrarSalas) {
        mallasSalas.forEach(m => { if (grupos[m.userData.sala.piso].visible) lista.push(m); });
    }
    return lista;
}

function salaBajoElMouse() {
    raycaster.setFromCamera(mouse, camaraActiva);
    const hits = raycaster.intersectObjects(objetosClicables(), false);
    return (hits.length > 0 && hits[0].object.userData.sala) ? hits[0].object.userData.sala : null;
}

function puertaBajoElMouse() {
    raycaster.setFromCamera(mouse, camaraActiva);
    const activas = [];
    for (let i = 0; i < mallasPuertas.length; i++) {
        const m = mallasPuertas[i];
        const p = m.userData?.puerta;
        if (!p || !grupos[p.piso] || grupos[p.piso].visible) activas.push(m);
    }
    const hits = raycaster.intersectObjects(activas, false);
    if (hits.length === 0) return null;
    let obj = hits[0].object;
    while (obj && !obj.userData?.puerta) obj = obj.parent;
    return obj?.userData?.puerta || null;
}

let _ultimoHoverMs = 0;
renderer.domElement.addEventListener('pointermove', (e) => {
    const enLock = document.pointerLockElement === renderer.domElement;
    if (enLock) {
        mouse.x = 0;
        mouse.y = 0;
        return;
    }
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    if (!explorar && e.buttons === 0) {
        const ahora = performance.now();
        if (ahora - _ultimoHoverMs < 90) return;
        _ultimoHoverMs = ahora;
        const p = puertaBajoElMouse();
        if (p) {
            renderer.domElement.style.cursor = 'pointer';
        } else {
            const s = salaBajoElMouse();
            renderer.domElement.style.cursor = s ? 'pointer' : 'default';
        }
    }
});

// Distinguimos "clic" de "arrastrar" para no seleccionar al mover la cámara
let puntoInicio = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
    puntoInicio = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('pointerup', (e) => {
    if (!puntoInicio) return;
    const enLock = document.pointerLockElement === renderer.domElement;
    const distancia = enLock ? 0 : Math.hypot(e.clientX - puntoInicio.x, e.clientY - puntoInicio.y);
    puntoInicio = null;
    if (distancia > 5) return;

    if (enLock) {
        mouse.x = 0;
        mouse.y = 0;
    } else {
        mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
        mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    }

    // Verificar si se hizo clic en una puerta interactiva
    const p = puertaBajoElMouse();
    if (p) {
        alternarPuertaDirecta(p);
        return;
    }

    salaSeleccionada = salaBajoElMouse();
    mostrarInfo(salaSeleccionada);
    aplicarOpacidades();
    window.__POSSETTO_CORE__?.emit('salaClick', salaSeleccionada);
});

// =====================================================================
// 9. BUCLE DE ANIMACIÓN
// =====================================================================
const reloj = new THREE.Clock();
let _tPrev = 0, _frame = 0;

function animate() {
    requestAnimationFrame(animate);
    if (window.innerWidth !== tamVentana.w || window.innerHeight !== tamVentana.h || window.devicePixelRatio !== tamVentana.dpr) redimensionar();
    const t = reloj.getElapsedTime();

    // Vista desde abajo del suelo: se oculta la grilla y el entorno para ver el edificio sin estorbos
    {
        const bajoSuelo = camaraActiva === camPersp && camPersp.position.y < -0.2;
        grilla.visible = !bajoSuelo;
        const chkE = document.getElementById('chk-entorno');
        entorno.visible = !bajoSuelo && (!chkE || chkE.checked);
        if (entorno.visible && entorno.userData.actualizarCamara) {
            const tgt = modo === 'plano' ? controlsOrto.target : controlsPersp.target;
            entorno.userData.actualizarCamara(camaraActiva, tgt);
        }
    }

    // Zoom suave de la rueda
    if (distObjetivo !== null && !recorrido && !explorar) {
        const dir = camPersp.position.clone().sub(controlsPersp.target);
        const d = dir.length();
        const dn = d + (distObjetivo - d) * 0.18;
        if (Math.abs(distObjetivo - d) < 0.02) distObjetivo = null;
        else camPersp.position.copy(controlsPersp.target).add(dir.setLength(dn));
    }

    // Transición suave de la cámara 3D (se detiene al llegar)
    if (animCam && !recorrido && !explorar) {
        animCam.k = Math.min(1, animCam.k + 0.035);
        const e = 1 - Math.pow(1 - animCam.k, 3);
        camPersp.position.lerpVectors(animCam.p0, animCam.p1, e);
        controlsPersp.target.lerpVectors(animCam.t0, animCam.t1, e);
        if (animCam.k >= 1) animCam = null;
    }

    const dt = Math.min(0.1, t - _tPrev); _tPrev = t;
    animarPuertas(dt);
    if (recorrido) actualizarCamaraRecorrido(dt);
    else if (explorar) actualizarExplorar(dt);
    else {
        (modo === 'plano' ? controlsOrto : controlsPersp).update();
        // La cámara libre tampoco atraviesa paredes: si se mete en una, se la empuja afuera
        if (modo === '3d' && !animCam && despejarCamara(camPersp.position, 0.3)) { controlsPersp.update(); }
    }
    if ((_frame++ % 3) === 0) dibujarMinimapa();

    if (corteAutomatico && modo === '3d' && !explorar) {
        const p = camPersp.position, tg = controlsPersp.target;
        const clave = [p.x, p.y, p.z, tg.x, tg.z].map(n => n.toFixed(1)).join(',');
        if (clave !== _ultimaClaveCamara) { _ultimaClaveCamara = clave; aplicarCortePAredes(); }
    }

    // "Vista separada": los pisos suben escalonados para ver el interior de cada uno
    for (const [clave, piso] of Object.entries(PISOS)) {
        const objetivo = piso.y + ((separarPisos && pisoActivo === 'all') ? piso.idx * SEPARACION_EXTRA : 0);
        grupos[clave].position.y += (objetivo - grupos[clave].position.y) * 0.1;
    }

    // Las salas con tickets "laten" y las etiquetas miran siempre a la cámara (Billboard)
    const pulso = 0.35 + 0.35 * Math.sin(t * 3);
    for (const s of salas) {
        if (!grupos[s.piso].visible) continue;
        if (s.badge) s.mallas.forEach(m => { m.material.emissiveIntensity = pulso; });
        for (const et of s.etiquetas) {
            if (modo === '3d') {
                et.quaternion.copy(camPersp.quaternion);
            } else {
                et.rotation.set(-Math.PI / 2, 0, 0);
            }
        }
    }
    for (const c of marcadores) {
        c.position.y = c.userData.baseY + Math.sin(t * 2.5) * 0.25;
        c.rotation.y = t * 1.5;
    }

    // Animar partícula guía a lo largo de la ruta 3D calculada
    if (particulaGuia && particulaGuia.userData.curva && !recorrido) {
        const c = particulaGuia.userData.curva;
        const tRuta = ((t * 2.5) / Math.max(c.getLength(), 1)) % 1; // ~2.5 m/s constante
        particulaGuia.position.copy(c.getPoint(tRuta));
    }

    renderer.render(scene, camaraActiva);
}

// =====================================================================
// 10. SISTEMA DE NAVEGACIÓN Y RUTAS 3D (WAYFINDING)
// =====================================================================
const selectOrigen = document.getElementById('select-origen');
const selectDestino = document.getElementById('select-destino');
const btnCalcularRuta = document.getElementById('btn-calcular-ruta');
const btnLimpiarRuta = document.getElementById('btn-limpiar-ruta');
const cardRutaInfo = document.getElementById('route-info');

let grupoRuta3D = null;
let particulaGuia = null;
let rutaCurva = null;      // camino de la ruta (coordenadas locales de raiz)
let rutaPuntos = [];       // waypoints de la ruta

function poblarSelectoresRuta() {
    if (!selectOrigen || !selectDestino) return;
    selectOrigen.innerHTML = '';
    selectDestino.innerHTML = '';

    salas.forEach((s, idx) => {
        const optA = document.createElement('option');
        optA.value = idx;
        optA.textContent = `${s.nombre} (${PISOS[s.piso].nombre})`;
        selectOrigen.appendChild(optA);

        const optB = document.createElement('option');
        optB.value = idx;
        optB.textContent = `${s.nombre} (${PISOS[s.piso].nombre})`;
        selectDestino.appendChild(optB);
    });

    const idxIngreso = salas.findIndex(s => s.nombre.includes('Hall de Ingreso'));
    const idxDestino = salas.findIndex(s => s.nombre.includes('913') || s.nombre.includes('933'));

    if (idxIngreso !== -1) selectOrigen.value = idxIngreso;
    if (idxDestino !== -1) selectDestino.value = idxDestino;
}

function obtenerAnclajePiso(pisoKey) {
    const [ex, ey] = PISOS[pisoKey].ascensor;
    const asc = pxAMundo(pisoKey, ex, ey);
    return {
        hall: { x: asc.x + 2, z: asc.z + 2 },
        escalera: { x: asc.x, z: asc.z + 5 }
    };
}

function calcularYLimpiarRuta() {
    if (grupoRuta3D) {
        raiz.remove(grupoRuta3D);
        grupoRuta3D = null;
    }
    particulaGuia = null;
    rutaCurva = null; rutaPuntos = [];
    detenerRecorrido();
    if (cardRutaInfo) cardRutaInfo.style.display = 'none';
}

// --- Grillas de navegación (una por piso, se construyen la primera vez que se usan) ---
const grillasNav = {};
function grillaDePiso(clave) {
    if (!grillasNav[clave]) grillasNav[clave] = crearGrilla(PAREDES[clave], PISOS[clave].tam);
    return grillasNav[clave];
}

// Mundo (m) -> píxeles del plano de un piso (inverso de pxAMundo)
function mundoAPx(piso, x, z) {
    const [ex, ey] = PISOS[piso].ascensor;
    return [x * PX_POR_METRO + ex, z * PX_POR_METRO + ey];
}

const VELOCIDAD_CAMINATA = 1.3; // m/s

function trazarRuta3D() {
    calcularYLimpiarRuta();

    const idxA = parseInt(selectOrigen.value);
    const idxB = parseInt(selectDestino.value);

    if (isNaN(idxA) || isNaN(idxB) || idxA === idxB) {
        alert('Por favor elegí dos salas distintas para trazar la ruta.');
        return;
    }

    const sA = salas[idxA];
    const sB = salas[idxB];

    // 1) Caminata por piso (A*) + recorrido por la escalera entre pisos
    const pisoA = PISOS[sA.piso].idx, pisoB = PISOS[sB.piso].idx;
    const orden = Object.keys(PISOS).sort((a, b) => PISOS[a].idx - PISOS[b].idx);
    const paso = pisoB >= pisoA ? 1 : -1;
    const waypoints = [];
    let distTotal = 0;
    const agregar = (v) => {
        if (waypoints.length) distTotal += waypoints[waypoints.length - 1].distanceTo(v);
        waypoints.push(v);
    };
    const caminar = (piso, desde, hasta) => {
        const r = caminoEnPiso(grillaDePiso(piso), desde, hasta);
        if (!r) return false;
        for (const [px, py] of r.puntos) {
            const m = pxAMundo(piso, px, py);
            agregar(new THREE.Vector3(m.x, PISOS[piso].y + 0.18, m.z));
        }
        return true;
    };

    const usaAscensor = pisoA !== pisoB && (document.getElementById('sel-medio')?.value === 'ascensor');
    const sinCamino = (piso) => alert(`No se encontró un camino libre en ${PISOS[piso].nombre}. Puede haber un recinto cerrado en los planos extraídos.`);

    let actual = centroSala(sA);
    if (usaAscensor) {
        // Ascensor: caminar hasta la cabina (el ancla de cada piso es su centro), subir/bajar en vertical
        // por el mismo eje en todos los pisos y seguir caminando desde la cabina del piso destino.
        if (!caminar(sA.piso, actual, PISOS[sA.piso].ascensor)) { sinCamino(sA.piso); return; }
        agregar(new THREE.Vector3(0, PISOS[sB.piso].y + 0.18, 0));
        actual = PISOS[sB.piso].ascensor;
    }
    for (let i = pisoA; !usaAscensor && i !== pisoB; i += paso) {
        const pisoActual = orden[i];
        const inferior = paso > 0 ? orden[i] : orden[i - 1];
        const g = geometriaEscalera(inferior, pxAMundo, alturaTramo(inferior));
        const rec = paso > 0 ? g.recorrido : [...g.recorrido].reverse();
        const [ex0, , ez0] = rec[0];
        const [ex1, , ez1] = rec[rec.length - 1];
        const siguiente = orden[i + paso];
        if (!caminar(pisoActual, actual, mundoAPx(pisoActual, ex0, ez0))) {
            alert(`No se encontró un camino libre en ${PISOS[pisoActual].nombre}. Puede haber un recinto cerrado en los planos extraídos.`);
            return;
        }
        // Escalones: la altura del recorrido es relativa al piso inferior
        for (const [x, h, z] of rec) agregar(new THREE.Vector3(x, PISOS[inferior].y + h + 0.18, z));
        actual = mundoAPx(siguiente, ex1, ez1);
    }
    if (!caminar(sB.piso, actual, centroSala(sB))) {
        alert(`No se encontró un camino libre en ${PISOS[sB.piso].nombre}. Puede haber un recinto cerrado en los planos extraídos.`);
        return;
    }
    const distPiso = Math.abs(pisoB - pisoA);
    const posA = waypoints[0].clone();
    const posB = waypoints[waypoints.length - 1].clone();

    grupoRuta3D = new THREE.Group();

    // Línea exacta por los puntos del camino (los saltos de piso quedan como tramos verticales)
    const geoLinea = new THREE.BufferGeometry().setFromPoints(waypoints);
    const matLinea = new THREE.LineBasicMaterial({ color: temaActual.ruta, linewidth: 5 });
    const lineaRuta = new THREE.Line(geoLinea, matLinea);
    lineaRuta.renderOrder = 10;
    grupoRuta3D.add(lineaRuta);

    // Camino poligonal para animar la partícula a velocidad constante
    const curve = new THREE.CurvePath();
    for (let i = 0; i < waypoints.length - 1; i++) {
        if (waypoints[i].distanceTo(waypoints[i + 1]) > 1e-4) curve.add(new THREE.LineCurve3(waypoints[i], waypoints[i + 1]));
    }

    // Marcador Origen (Verde)
    const startMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0x6FA958, emissive: 0x6FA958, emissiveIntensity: 0.5 })
    );
    startMesh.position.copy(posA);
    grupoRuta3D.add(startMesh);

    // Marcador Destino (Banderín / Cono dorado)
    const endMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 1.2, 5),
        new THREE.MeshStandardMaterial({ color: 0xFF8E2C, emissive: 0xFF8E2C, emissiveIntensity: 0.6 })
    );
    endMesh.rotation.x = Math.PI;
    endMesh.position.copy(posB.clone().add(new THREE.Vector3(0, 1.2, 0)));
    grupoRuta3D.add(endMesh);

    // Partícula viajera brillante
    particulaGuia = new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    particulaGuia.userData.curva = curve;
    grupoRuta3D.add(particulaGuia);

    raiz.add(grupoRuta3D);
    rutaCurva = curve;
    rutaPuntos = waypoints;

    if (cardRutaInfo) {
        const minutos = Math.max(1, Math.round(distTotal / VELOCIDAD_CAMINATA / 60 * 10) / 10);
        const cambio = distPiso > 0
            ? `<br><b>Transición:</b> ${PISOS[sA.piso].nombre} ➔ ${PISOS[sB.piso].nombre} (${distPiso} ${distPiso === 1 ? 'piso' : 'pisos'} por ${usaAscensor ? 'ascensor' : 'escalera'})`
            : '<br><b>Transición:</b> Mismo piso';
        const resumen = distPiso > 0 ? `${PISOS[sA.piso].nombre} ➔ ${PISOS[sB.piso].nombre}` : 'Mismo piso';
        cardRutaInfo.innerHTML = `
            <b>🚩 ${distTotal.toFixed(1)} m · ~${minutos} min</b> · ${resumen}
            <details><summary>Ver pasos</summary>
            <b>1.</b> Salir de <i>${sA.nombre}</i>.<br>
            ${distPiso > 0 ? `<b>2.</b> Ir ${usaAscensor ? 'al ascensor' : 'a la escalera'} y ${paso > 0 ? 'subir' : 'bajar'} hasta ${PISOS[sB.piso].nombre}.<br>` : ''}
            <b>${distPiso > 0 ? '3' : '2'}.</b> Avanzar hasta <i>${sB.nombre}</i>.
            </details>
        `;
        cardRutaInfo.style.display = 'block';
    }

    if (modo === 'plano') setModo('3d');
    window.__POSSETTO_CORE__?.emit('rutaTrazada', {
        origen: sA,
        destino: sB,
        distanciaMetros: distTotal,
        tiempoMinutos: Math.max(1, Math.round(distTotal / VELOCIDAD_CAMINATA / 60 * 10) / 10),
        usaAscensor
    });
}


// =====================================================================
// 11. RECORRIDO DE LA RUTA CON LA CÁMARA (tercera / primera persona)
// =====================================================================
let recorrido = null;                       // {s, modo, dir, pitch, fin}
const _rayo = new THREE.Raycaster();
const VEL_RECORRIDO = 1.6;                  // m/s
const btnRecorrer = document.getElementById('btn-recorrer');
const selCamRuta = document.getElementById('sel-cam-ruta');

function iniciarRecorrido() {
    if (!rutaCurva) trazarRuta3D();
    if (!rutaCurva) return;
    if (modo === 'plano') setModo('3d');
    animCam = null;
    const modoCam = selCamRuta.value;
    if (modoCam === 'interna') { iniciarRecorridoInterno(); return; }
    recorrido = { s: 0, modo: modoCam, dir: new THREE.Vector3(0, 0, 1), pitch: 0, fin: 0, init: true };
    controlsPersp.enabled = false;
    if (modoCam === 'ojos') { camPersp.fov = 72; camPersp.updateProjectionMatrix(); particulaGuia.visible = false; barandas.forEach(m => { m.visible = false; }); }
    btnRecorrer.textContent = '⏹ Detener';
    aplicarVisibilidad();
}

function detenerRecorrido() {
    if (explorar && explorar.auto) { detenerExplorar(); return; }
    if (!recorrido) return;
    const r = recorrido;
    recorrido = null;
    camPersp.fov = 45; camPersp.updateProjectionMatrix();
    if (particulaGuia) particulaGuia.visible = true;
    barandas.forEach(m => { m.visible = true; });
    // Deja el orbit apuntando hacia adelante de donde terminó la cámara
    const adelante = new THREE.Vector3();
    camPersp.getWorldDirection(adelante);
    controlsPersp.target.copy(camPersp.position).addScaledVector(adelante, r.modo === 'ojos' ? 6 : 4);
    controlsPersp.enabled = (modo === '3d');
    controlsPersp.update();
    btnRecorrer.textContent = '🚶 Recorrer';
    aplicarVisibilidad();
}

function actualizarCamaraRecorrido(dt) {
    const r = recorrido, c = rutaCurva;
    if (!c) { detenerRecorrido(); return; }
    const L = c.getLength();
    r.s = Math.min(L, r.s + VEL_RECORRIDO * dt);
    const p = c.getPointAt(r.s / L);
    const adel = c.getPointAt(Math.min(1, (r.s + 1.6) / L));
    const dh = new THREE.Vector3(adel.x - p.x, 0, adel.z - p.z);
    const dh_len = dh.length();
    if (dh_len > 1e-3) {
        dh.divideScalar(dh_len);
        if (r.init) r.dir.copy(dh); else r.dir.lerp(dh, 1 - Math.exp(-dt * 4)).normalize();
    }
    const pend = THREE.MathUtils.clamp((adel.y - p.y) / Math.max(dh_len, 0.6), -0.7, 0.7);
    r.pitch += (pend - r.pitch) * (1 - Math.exp(-dt * 3));
    particulaGuia.position.copy(p);

    let pos, mira;
    if (r.modo === 'ojos') {
        const y = p.y - 0.18 + 1.6;
        pos = new THREE.Vector3(p.x, y, p.z);
        mira = new THREE.Vector3(p.x + r.dir.x * 3, y + r.pitch * 3 - 0.15, p.z + r.dir.z * 3);
    } else {
        const deseada = new THREE.Vector3(p.x - r.dir.x * 4.5, p.y + 2.8, p.z - r.dir.z * 4.5);
        if (r.init) r.pos = deseada.clone();
        else r.pos.lerp(deseada, 1 - Math.exp(-dt * 3));
        pos = r.pos;
        mira = new THREE.Vector3(p.x + r.dir.x * 1.5, p.y + 0.8, p.z + r.dir.z * 1.5);
    }
    r.init = false;
    const posMundo = raiz.localToWorld(pos.clone());
    const miraMundo = raiz.localToWorld(mira.clone());
    if (r.modo === 'atras') {
        // Si hay una pared o losa entre el caminante y la cámara, acerca la cámara hasta antes del obstáculo
        const hacia = posMundo.clone().sub(miraMundo);
        const dist = hacia.length();
        hacia.divideScalar(dist);
        _rayo.set(miraMundo, hacia); _rayo.far = dist;
        const obst = [];
        for (const k of Object.keys(PISOS)) if (grupos[k].visible) obst.push(paredes[k], losas[k]);
        const golpe = _rayo.intersectObjects(obst, false)[0];
        if (golpe) posMundo.copy(miraMundo).addScaledVector(hacia, Math.max(0.6, golpe.distance - 0.35));
    }
    despejarCamara(posMundo, r.modo === 'ojos' ? 0.32 : 0.4);
    camPersp.position.copy(posMundo);
    camPersp.lookAt(miraMundo);
    controlsPersp.target.copy(miraMundo);      // el "corte automático" sigue al caminante

    if (r.s >= L) { r.fin += dt; if (r.fin > 1.5) detenerRecorrido(); }
}

btnRecorrer.addEventListener('click', () => { (recorrido || (explorar && explorar.auto)) ? detenerRecorrido() : iniciarRecorrido(); });
renderer.domElement.addEventListener('pointerdown', () => { if (recorrido) detenerRecorrido(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') detenerRecorrido(); });


// =====================================================================
// 11b. VISTA INTERNA: caminar por dentro del edificio con las flechas del teclado
// =====================================================================
const ALTURA_OJOS = 1.6, VEL_CAMINAR = 2.2, VEL_CORRER = 5, RADIO_CUERPO = 0.3;
const PISOS_NAVEGABLES = Object.keys(PISOS).filter(k => k !== 'azotea').sort((a, b) => PISOS[a].idx - PISOS[b].idx);
const teclasExp = new Set();
const btnInterna = document.getElementById('btn-interna');
const hudInterna = document.createElement('div');
hudInterna.id = 'hud-interna';
hudInterna.style.cssText = 'display:none;position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:30;background:rgba(255,255,255,.94);color:#0B2986;border-radius:12px;padding:8px 16px;font:600 13px/1.4 Barlow,system-ui,sans-serif;box-shadow:0 4px 18px rgba(11,41,134,.25);text-align:center;pointer-events:none;max-width:92vw;';
document.body.appendChild(hudInterna);

function centroSalaMundo(sala) {
    scene.updateMatrixWorld(true);
    const caja = new THREE.Box3();
    sala.mallas.forEach(m => caja.expandByObject(m));
    return caja.getCenter(new THREE.Vector3());
}

// Cambia el piso "base" de la vista interna (sin mover a la persona): visibilidad, salas y cajas para el cartel
function fijarBaseExplorar(clave) {
    const e = explorar;
    e.piso = clave;
    aplicarVisibilidad(); aplicarCortePAredes();
    e.cajas = salas.filter(sl => sl.piso === clave && sl.mallas.length).map(sl => {
        const c = new THREE.Box3(); sl.mallas.forEach(m => c.expandByObject(m));
        c.min.y = -1e3; c.max.y = 1e3; return { sala: sl, caja: c, area: (c.max.x - c.min.x) * (c.max.z - c.min.z) };
    }).sort((a, b) => a.area - b.area);
    marcarBotonPiso();
}

function ubicarEnPiso(clave) {
    const e = explorar;
    scene.updateMatrixWorld(true);
    e.dy = 0; e.viaje = null;
    fijarBaseExplorar(clave);
    // Punto de partida: el hall del piso (si no hay, el ascensor)
    const hall = salas.find(sl => sl.piso === clave && /hall/i.test(sl.nombre));
    let p;
    if (hall) p = centroSalaMundo(hall);
    else { const a = pxAMundo(clave, PISOS[clave].ascensor[0], PISOS[clave].ascensor[1] + 90); p = new THREE.Vector3(a.x + raiz.position.x, 0, a.z + raiz.position.z); }
    e.pos.set(p.x, PISOS[clave].y + ALTURA_OJOS, p.z);
    despejarCamara(e.pos, RADIO_CUERPO);
}

// --- Escaleras: la altura del piso bajo los pies sigue la rampa de los peldaños ---
const _geoEsc = {};
function geoEscalera(clave) {
    if (!ESCALERAS[clave]) return null;
    return _geoEsc[clave] || (_geoEsc[clave] = geometriaEscalera(clave, pxAMundo, alturaTramo(clave)));
}
// Altura (sobre el piso de la escalera) en el punto (lx, lz) si está sobre un tramo o el descanso; si no, null
function alturaEnEscalera(g, lx, lz) {
    if (lx >= g.f1[0] && lx <= g.f1[1] && lz >= g.zTop && lz <= g.zLand) return g.h2 * (lz - g.zTop) / g.run;           // 1er tramo (sube hacia el sur)
    if (lx >= Math.min(g.f1[0], g.f2[0]) && lx <= Math.max(g.f1[1], g.f2[1]) && lz > g.zLand && lz <= g.zBaja) return g.h2;                                      // descanso
    if (lx >= g.f2[0] && lx <= g.f2[1] && lz >= g.zTop && lz <= g.zLand) return g.h2 + g.h2 * (g.zLand - lz) / g.run;      // 2do tramo (sube hacia el norte)
    return null;
}
function ajustarAlturaExplorar(e) {
    const lx = e.pos.x - raiz.position.x, lz = e.pos.z - raiz.position.z;
    const g = geoEscalera(e.piso);
    // Desde el piso solo se puede entrar por el arranque del 1er tramo; el 2do tramo y el descanso se alcanzan subiendo
    let dyEsc = null;
    if (g) {
        if (e.dy > 0) dyEsc = alturaEnEscalera(g, lx, lz);
        else if (lx >= g.f1[0] && lx <= g.f1[1] && lz >= g.zTop && lz <= g.zLand) dyEsc = alturaEnEscalera(g, lx, lz);
    }
    if (dyEsc !== null) e.dy = dyEsc;
    else if (e.dy > 0) {
        // salió de la escalera: si venía por la mitad de arriba, quedó en el piso superior; si no, volvió al de abajo
        if (g && e.dy > alturaTramo(e.piso) * 0.5) fijarBaseExplorar(g.sube);
        e.dy = 0;
    }
    if (e.dy === 0) {
        // desde un piso superior: entrar al hueco del 2do tramo = bajar por la escalera
        const i = PISOS_NAVEGABLES.indexOf(e.piso);
        const abajo = i > 0 ? PISOS_NAVEGABLES[i - 1] : null;
        const gb = abajo && geoEscalera(abajo);
        if (gb && gb.sube === e.piso && lx > gb.f2[0] + 0.05 && lx < gb.f2[1] - 0.05 && lz > gb.zTop + 0.15 && lz < gb.zLand) {
            fijarBaseExplorar(abajo);
            e.dy = alturaEnEscalera(gb, lx, lz) ?? (alturaTramo(abajo) - 0.05);
        }
    }
}
const _pCol = new THREE.Vector3();

function iniciarExplorar() {
    if (explorar) return;
    if (recorrido) detenerRecorrido();
    if (modo === 'plano') setModo('3d');
    animCam = null; distObjetivo = null;
    const inicio = PISOS_NAVEGABLES.includes(pisoActivo) ? pisoActivo : 'pb';
    explorar = { pos: new THREE.Vector3(), dy: 0, yaw: 0, pitch: 0, piso: inicio, cajas: [], panelEstaba: panelVisible, pisoPrevio: pisoActivo };
    controlsPersp.enabled = false;
    camPersp.fov = 72; camPersp.near = 0.05; camPersp.updateProjectionMatrix();
    explorar.yaw = 0;             // mira hacia el este (el frente del edificio)
    ubicarEnPiso(inicio);
    if (panelVisible) document.getElementById('btn-ocultar-panel').click();
    hudInterna.style.display = 'block';
    if (btnInterna) btnInterna.textContent = '⏹ Salir de la vista interna';
    renderer.domElement.style.cursor = 'grab';
}

function detenerExplorar() {
    if (!explorar) return;
    const e = explorar;
    explorar = null; teclasExp.clear();
    camPersp.fov = 45; camPersp.near = 0.1; camPersp.updateProjectionMatrix();
    pisoActivo = e.pisoPrevio;
    const adelante = new THREE.Vector3(); camPersp.getWorldDirection(adelante);
    // vuelve a una vista exterior del edificio
    controlsPersp.target.set(0, 5, 0);
    const d = 40;
    camPersp.position.set(d * 0.75, 22, d * 0.75);
    controlsPersp.enabled = true; controlsPersp.update();
    if (e.panelEstaba && !panelVisible) btnMostrarPanel.click();
    if (e.auto) { if (particulaGuia) particulaGuia.visible = true; btnRecorrer.textContent = '🚶 Recorrer'; }
    hudInterna.style.display = 'none';
    avisoAsc.style.display = 'none'; viajeAsc.style.display = 'none'; panelAsc.style.display = 'none';
    if (btnInterna) btnInterna.textContent = '🚪 Vista interna';
    renderer.domElement.style.cursor = '';
    marcarBotonPiso && marcarBotonPiso();
    aplicarVisibilidad(); aplicarCortePAredes();
}

function cambiarPisoExplorar(delta) {
    if (!explorar) return;
    const i = PISOS_NAVEGABLES.indexOf(explorar.piso) + delta;
    if (i < 0 || i >= PISOS_NAVEGABLES.length) return;
    ubicarEnPiso(PISOS_NAVEGABLES[i]);
}

// --- Recorrido de la ruta con la vista interna (piloto automático sobre la ruta trazada) ---
function iniciarRecorridoInterno() {
    if (explorar) detenerExplorar();
    iniciarExplorar();
    const e = explorar;
    e.auto = { s: 0, dir: new THREE.Vector3(1, 0, 0), pitch: 0, oy: 0, op: 0, init: true, fin: 0 };
    if (particulaGuia) particulaGuia.visible = false;
    btnRecorrer.textContent = '⏹ Detener';
    hudInterna.dataset.t = '';
}
function terminarAutoRecorrido(e) {
    e.auto = null;
    if (particulaGuia) particulaGuia.visible = true;
    btnRecorrer.textContent = '🚶 Recorrer';
    hudInterna.dataset.t = '';
}
function avanzarAutoRecorrido(e, dt) {
    const a = e.auto, c = rutaCurva;
    if (!c) { terminarAutoRecorrido(e); return; }
    const k = teclasExp;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].some(t => k.has(t))) {
        e.yaw += a.oy; e.pitch = THREE.MathUtils.clamp(e.pitch + a.op, -1.3, 1.3);   // toma el control manual
        terminarAutoRecorrido(e); return;
    }
    const L = c.getLength();
    a.s = Math.min(L, a.s + VEL_RECORRIDO * dt);
    const p = c.getPointAt(a.s / L);
    const adel = c.getPointAt(Math.min(1, (a.s + 1.6) / L));
    const dh = new THREE.Vector3(adel.x - p.x, 0, adel.z - p.z);
    const dl = dh.length();
    if (dl > 1e-3) { dh.divideScalar(dl); if (a.init) a.dir.copy(dh); else a.dir.lerp(dh, 1 - Math.exp(-dt * 4)).normalize(); }
    const pend = THREE.MathUtils.clamp((adel.y - p.y) / Math.max(dl, 0.6), -0.7, 0.7);
    a.pitch += (pend - a.pitch) * (1 - Math.exp(-dt * 3));
    a.init = false;
    if (particulaGuia) particulaGuia.position.copy(p);
    const piso = pisoDeAltura(p.y - 0.18);
    if (piso !== e.piso && PISOS_NAVEGABLES.includes(piso)) fijarBaseExplorar(piso);
    e.dy = Math.max(0, p.y - 0.18 - PISOS[e.piso].y);
    if (e.dy < 0.02) e.dy = 0;
    e.pos.x = p.x + raiz.position.x; e.pos.z = p.z + raiz.position.z;
    e.yaw = Math.atan2(a.dir.z, a.dir.x) + a.oy;
    e.pitch = THREE.MathUtils.clamp(a.pitch * 0.6 + a.op, -1.3, 1.3);
    const pAuto = puertaCercana(e);
    if (pAuto && pAuto.tipo !== 'corrediza' && pAuto.meta < 0.5) {
        const dP = Math.hypot((e.pos.x - raiz.position.x) - pAuto.cx, (e.pos.z - raiz.position.z) - (pAuto.cz ?? pAuto.z));
        if (dP < 2.2) pAuto.meta = 1;
    }
    if (a.s >= L) { a.fin += dt; if (a.fin > 1.5) terminarAutoRecorrido(e); }
}

function actualizarExplorar(dt) {
    const e = explorar;
    dt = Math.min(dt, 0.05);
    const k = teclasExp;
    if (e.auto) avanzarAutoRecorrido(e, dt);
    actualizarAscensorExplorar(e, dt);
    const alt = k.has('Alt');   // Alt + ←/→ = desplazamiento lateral
    const giro = alt ? 0 : (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0);
    e.yaw += giro * 1.8 * dt;
    const avance = (k.has('ArrowUp') || k.has('w') ? 1 : 0) - (k.has('ArrowDown') || k.has('s') ? 1 : 0);
    const lateral = (k.has('d') || (alt && k.has('ArrowRight')) ? 1 : 0) - (k.has('a') || (alt && k.has('ArrowLeft')) ? 1 : 0);
    const v = (k.has('Shift') ? VEL_CORRER : VEL_CAMINAR) * dt;
    const fx = Math.cos(e.yaw), fz = Math.sin(e.yaw);
    if ((avance || lateral) && !e.viaje) {
        const nx = e.pos.x + (fx * avance - fz * lateral) * v;      // derecha = (-fz, fx) en el plano
        const nz = e.pos.z + (fz * avance + fx * lateral) * v;
        const g = e.dy > 0 ? geoEscalera(e.piso) : null;
        const enEsc = (x, z) => alturaEnEscalera(g, x - raiz.position.x, z - raiz.position.z) !== null;
        const salida = g && (e.dy < 0.35 || e.dy > alturaTramo(e.piso) - 0.35);   // arriba o abajo de todo: se puede salir de la escalera
        if (g && !salida) {
            // Sobre la escalera: se camina solo dentro de los tramos y el descanso (las paredes del plano ya no estorban)
            if (enEsc(nx, nz)) { e.pos.x = nx; e.pos.z = nz; }
            else if (enEsc(nx, e.pos.z)) e.pos.x = nx;
            else if (enEsc(e.pos.x, nz)) e.pos.z = nz;
            ajustarAlturaExplorar(e);
        } else {
            e.pos.x = nx; e.pos.z = nz;
            if (g) ajustarAlturaExplorar(e);       // salió de la escalera: primero el piso correcto, después las paredes
            // la colisión se evalúa a la altura de los pies (así sirve también sobre la escalera)
            _pCol.set(e.pos.x, PISOS[e.piso].y + e.dy + 0.9, e.pos.z);
            if (despejarCamara(_pCol, RADIO_CUERPO)) { e.pos.x = _pCol.x; e.pos.z = _pCol.z; }
            if (!g) ajustarAlturaExplorar(e);
        }
    }
    e.pos.y = PISOS[e.piso].y + e.dy + ALTURA_OJOS;
    camPersp.position.copy(e.pos);
    const cp = Math.cos(e.pitch);
    camPersp.lookAt(e.pos.x + fx * cp, e.pos.y + Math.sin(e.pitch), e.pos.z + fz * cp);
    controlsPersp.target.set(e.pos.x + fx * 3, e.pos.y, e.pos.z + fz * 3);
    // Texto de ayuda: en qué sala estoy
    const lx = e.pos.x, lz = e.pos.z;
    const locX = lx - raiz.position.x, locZ = lz - raiz.position.z;
    const en = e.cajas.find(c => lx >= c.caja.min.x && lx <= c.caja.max.x && lz >= c.caja.min.z && lz <= c.caja.max.z);
    const enBalcon = !en && ['1p', '2p', '3p'].includes(e.piso) && locX >= -3.20 && locX <= 2.95 && locZ >= 11.20 && locZ <= 13.70;
    const nombre = en ? en.sala.nombre : (enBalcon ? 'Balcón cubierto' : 'Circulación');
    const txt = (e.auto ? '🚶 Recorrido de la ruta · ' : '🚪 Vista interna · ') + PISOS[e.piso].nombre + ' · ' + (e.dy > 0 ? 'Escalera' : nombre);
    if (hudInterna.dataset.t !== txt) {
        hudInterna.dataset.t = txt;
        if (e.auto) hudInterna.innerHTML = '<div>' + txt + '</div><div style="font-weight:500;font-size:11.5px;opacity:.8">mover el mouse para mirar alrededor · cualquier flecha o WASD toma el control · Esc salir</div>';
        else hudInterna.innerHTML = '<div>' + txt + '</div><div style="font-weight:500;font-size:11.5px;opacity:.8">↑↓/W/S avanzar · ←→ girar · A/D al costado · Shift correr · cursor centrado (sin bordes) · Espacio: liberar/centrar cursor · E o Clic: puertas y ascensor · R / F: subir/bajar piso · Esc salir</div>';
    }
}

// Mira / puntero visual centrado en la pantalla cuando el cursor está bloqueado en el centro
const punteroCentro = document.createElement('div');
punteroCentro.id = 'puntero-centro';
punteroCentro.style.cssText = 'display:none;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:28;width:18px;height:18px;pointer-events:none;';
punteroCentro.innerHTML = `
    <div style="position:absolute;inset:0;border:2px solid rgba(64,197,242,0.92);border-radius:50%;box-shadow:0 0 8px rgba(11,41,134,0.65);"></div>
    <div style="position:absolute;left:50%;top:50%;width:4px;height:4px;transform:translate(-50%,-50%);background:#ffffff;border-radius:50%;box-shadow:0 0 4px #000;"></div>
`;
document.body.appendChild(punteroCentro);

function bloquearCursorCentro() {
    try {
        if (document.pointerLockElement !== renderer.domElement && renderer.domElement.requestPointerLock) {
            renderer.domElement.requestPointerLock();
        }
    } catch (er) { /* */ }
}

function liberarCursorCentro() {
    try {
        if (document.pointerLockElement === renderer.domElement && document.exitPointerLock) {
            document.exitPointerLock();
        }
    } catch (er) { /* */ }
}

window.__visor = { get explorar() { return explorar; }, geoEscalera, raiz, datosParedes, colisionVidrio, despejarCamara, pxAMundo, puertasInteractivas, mallasPuertas, colisionPuertas };   // para pruebas desde la consola
if (btnInterna) btnInterna.addEventListener('click', () => {
    if (explorar) {
        liberarCursorCentro();
        detenerExplorar();
    } else {
        iniciarExplorar();
        bloquearCursorCentro();
    }
});
{
    let arrastre = null;
    let ultMouse = null;
    let mouseLibre = true;
    try {
        const guardado = localStorage.getItem('visor-mouse-libre');
        if (guardado !== null) mouseLibre = guardado !== '0';
    } catch (er) { /* */ }

    const btnMouseLibre = document.getElementById('btn-mouse-libre');
    const sincronizarMouseLibre = () => {
        const enLock = document.pointerLockElement === renderer.domElement;
        punteroCentro.style.display = enLock ? 'block' : 'none';
        if (btnMouseLibre) {
            btnMouseLibre.classList.toggle('active', mouseLibre);
            btnMouseLibre.textContent = mouseLibre
                ? (enLock ? '🎯 Cursor centrado (Espacio: menú)' : '🖱️ Mouse libre (clic: centrar)')
                : '🖱️ Solo arrastrar';
        }
        try { localStorage.setItem('visor-mouse-libre', mouseLibre ? '1' : '0'); } catch (er) { /* */ }
    };
    document.addEventListener('pointerlockchange', () => {
        ultMouse = null;
        sincronizarMouseLibre();
    });
    sincronizarMouseLibre();

    if (btnMouseLibre) {
        btnMouseLibre.addEventListener('click', () => {
            mouseLibre = !mouseLibre;
            ultMouse = null;
            if (mouseLibre) bloquearCursorCentro();
            else liberarCursorCentro();
            sincronizarMouseLibre();
        });
    }

    const _esfLibre = new THREE.Spherical();
    const _offLibre = new THREE.Vector3();

    renderer.domElement.addEventListener('pointerleave', () => { ultMouse = null; });
    renderer.domElement.addEventListener('pointerdown', (ev) => {
        ultMouse = { x: ev.clientX, y: ev.clientY };
        // Si "Mouse libre" está activo y aún no se centró el cursor con PointerLock, un clic en el visor lo centra
        if (mouseLibre && document.pointerLockElement !== renderer.domElement && ev.button === 0 && (explorar || modo === '3d')) {
            bloquearCursorCentro();
        }
        if (!explorar || ev.button !== 0) return;
        arrastre = { x: ev.clientX, y: ev.clientY, downX: ev.clientX, downY: ev.clientY };
        renderer.domElement.style.cursor = 'grabbing';
        if (document.pointerLockElement !== renderer.domElement) {
            try { renderer.domElement.setPointerCapture(ev.pointerId); } catch (er) { /* */ }
        }
    });
    renderer.domElement.addEventListener('pointermove', (ev) => {
        const enLock = document.pointerLockElement === renderer.domElement;
        let dx = 0, dy = 0;
        if (enLock) {
            dx = ev.movementX || 0;
            dy = ev.movementY || 0;
        } else {
            if (!ultMouse) {
                ultMouse = { x: ev.clientX, y: ev.clientY };
                return;
            }
            dx = ev.clientX - ultMouse.x;
            dy = ev.clientY - ultMouse.y;
            ultMouse.x = ev.clientX;
            ultMouse.y = ev.clientY;
        }
        if (dx === 0 && dy === 0) return;

        // 1) En Vista Interna (o Recorrido interno): mirar alrededor sin límite de bordes
        if (explorar) {
            if (!mouseLibre && !arrastre && !enLock) return;
            const signo = arrastre && !mouseLibre && !enLock ? -1 : 1;
            if (explorar.auto) {
                explorar.auto.oy += signo * dx * 0.0042;
                explorar.auto.op = THREE.MathUtils.clamp(explorar.auto.op - signo * dy * 0.0042, -1.0, 1.0);
            } else {
                explorar.yaw += signo * dx * 0.0042;
                explorar.pitch = THREE.MathUtils.clamp(explorar.pitch - signo * dy * 0.0042, -1.3, 1.3);
            }
            if (arrastre) { arrastre.x = ev.clientX; arrastre.y = ev.clientY; }
            return;
        }

        // 2) En Vista 3D exterior: si "Mouse libre" está activo, orbita infinitamente con el cursor centrado
        if (mouseLibre && modo === '3d' && !recorrido && !animCam && (enLock || ev.buttons === 0)) {
            if (!enLock && panelVisible && ev.clientX < 330) return;
            _offLibre.copy(camPersp.position).sub(controlsPersp.target);
            _esfLibre.setFromVector3(_offLibre);
            _esfLibre.theta += dx * 0.0036;
            _esfLibre.phi = THREE.MathUtils.clamp(_esfLibre.phi + dy * 0.0030, 0.12, Math.min(Math.PI * 0.48, controlsPersp.maxPolarAngle));
            _offLibre.setFromSpherical(_esfLibre);
            camPersp.position.copy(controlsPersp.target).add(_offLibre);
            controlsPersp.update();
        }
    });
    const fin = (ev) => {
        if (arrastre && ev) {
            const enLock = document.pointerLockElement === renderer.domElement;
            const dist = enLock ? 0 : Math.hypot(ev.clientX - arrastre.downX, ev.clientY - arrastre.downY);
            if (dist <= 6) {
                if (enLock) {
                    mouse.x = 0;
                    mouse.y = 0;
                } else {
                    mouse.x = (ev.clientX / window.innerWidth) * 2 - 1;
                    mouse.y = -(ev.clientY / window.innerHeight) * 2 + 1;
                }
                const p = puertaBajoElMouse() || puertaCercana(explorar);
                if (p) alternarPuertaDirecta(p);
            }
        }
        arrastre = null;
        if (explorar) renderer.domElement.style.cursor = 'grab';
    };
    renderer.domElement.addEventListener('pointerup', fin);
    renderer.domElement.addEventListener('pointercancel', fin);

    window.addEventListener('keydown', (ev) => {
        if (/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;
        if (ev.code === 'Space' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
            ev.preventDefault();
            if (document.pointerLockElement === renderer.domElement) {
                // Si estaba centrado, Espacio libera el cursor para usar el menú lateral
                mouseLibre = false;
                liberarCursorCentro();
            } else {
                // Si estaba suelto, Espacio vuelve a centrar y activar el giro sin bordes
                mouseLibre = true;
                bloquearCursorCentro();
            }
            ultMouse = null;
            sincronizarMouseLibre();
        }
    });
}
window.addEventListener('keydown', (ev) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;
    if (ev.ctrlKey || ev.metaKey || (ev.altKey && !explorar)) return;
    const kk = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (kk === 'i') {
        if (explorar) {
            liberarCursorCentro();
            detenerExplorar();
        } else {
            iniciarExplorar();
            bloquearCursorCentro();
        }
        return;
    }
    if (!explorar) return;
    if (kk === 'Escape') { liberarCursorCentro(); detenerExplorar(); return; }
    if (kk === 'e' || kk === 'Enter') { alternarPuerta(explorar); return; }
    if (dentroCabina(explorar)) {
        const mapa = { '0': 'pb', '1': '1p', '2': '2p', '3': '3p', '-': 'subsuelo' };
        if (mapa[kk]) { viajarAscensor(mapa[kk]); return; }
    }
    if (kk === 'r') { cambiarPisoExplorar(1); return; }
    if (kk === 'f') { cambiarPisoExplorar(-1); return; }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'Shift'].includes(kk)) { teclasExp.add(kk); if (kk.startsWith('Arrow')) ev.preventDefault(); }
    if (kk === 'Alt') { teclasExp.add('Alt'); ev.preventDefault(); }
});
window.addEventListener('keyup', (ev) => { const kk = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key; teclasExp.delete(kk); });
window.addEventListener('blur', () => teclasExp.clear());
// los atajos 1-5 (vistas) y el recorrido de ruta no deben pelear con la vista interna
btnRecorrer.addEventListener('click', () => { if (explorar) detenerExplorar(); }, true);


// =====================================================================
// 11c. ASCENSOR: puertas que se abren, cabina y botonera (vista interna)
// =====================================================================
const ALTO_PUERTA = 2.1;
// Medidas leídas del modelo (x, z locales del edificio): abertura de la puerta y cabina interior
const ESPEC_ASC = {
    subsuelo: { x: [-0.69, 0.66], z: 1.23, cab: { x: [-0.80, 0.98], z: [-0.95, 1.10] } },
    pb:       { x: [-0.80, 0.87], z: 1.22, cab: { x: [-0.78, 0.85], z: [-0.95, 1.10] } },
    '1p':     { x: [-0.73, 0.61], z: 1.02, cab: { x: [-0.85, 0.75], z: [-1.15, 0.90] } },
    '2p':     { x: [-0.73, 0.61], z: 1.02, cab: { x: [-0.85, 0.75], z: [-1.15, 0.90] } },
    '3p':     { x: [-0.73, 0.61], z: 1.02, cab: { x: [-0.85, 0.75], z: [-1.15, 0.90] } }
};
{
    const matHoja = new THREE.MeshStandardMaterial({ color: 0xC9D2DE, roughness: 0.35, metalness: 0.7 });
    const matDintel = new THREE.MeshStandardMaterial({ color: 0x8B97AB, roughness: 0.6, metalness: 0.3 });
    const matBoton = new THREE.MeshStandardMaterial({ color: 0x40C5F2, emissive: 0x1B8FB8, roughness: 0.4 });
    const matBorde2 = new THREE.LineBasicMaterial({ color: 0x4a5163 });
    for (const [clave, sp] of Object.entries(ESPEC_ASC)) {
        const w = sp.x[1] - sp.x[0], cx = (sp.x[0] + sp.x[1]) / 2, altoPiso = PISOS[clave].alto;
        const grupo = new THREE.Group();
        const hojas = [];
        for (const lado of [-1, 1]) {
            const g = new THREE.BoxGeometry(w / 2, ALTO_PUERTA, 0.05);
            const m = new THREE.Mesh(g, matHoja);
            m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), matBorde2));
            m.castShadow = true;
            const x0 = cx + lado * w / 4;
            m.position.set(x0, ALTO_PUERTA / 2, sp.z);
            grupo.add(m);
            hojas.push({ m, x0, lado });
        }
        const gd = new THREE.BoxGeometry(w + 0.04, altoPiso - ALTO_PUERTA, 0.12);
        const dintel = new THREE.Mesh(gd, matDintel);
        dintel.position.set(cx, ALTO_PUERTA + (altoPiso - ALTO_PUERTA) / 2, sp.z);
        dintel.add(new THREE.LineSegments(new THREE.EdgesGeometry(gd), matBorde2));
        grupo.add(dintel);
        const boton = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.03), matBoton);
        boton.position.set(sp.x[1] + 0.2, 1.1, sp.z + 0.1);
        grupo.add(boton);
        grupos[clave].add(grupo);
        const col = { x: cx, z: sp.z, ancho: w, prof: 0.2, alto: ALTO_PUERTA };
        if (!colisionPuertas[clave]) colisionPuertas[clave] = [];
        colisionPuertas[clave].push(col);
        const pAsc = {
            tipo: 'corrediza',
            piso: clave,
            nombre: 'puerta del ascensor (' + PISOS[clave].nombre + ')',
            grupo,
            hojas,
            abre: 0,
            meta: 0,
            alto: altoPiso,
            cx, cz: sp.z, z: sp.z,
            w, sp, col,
            vel: 1.2,
        };
        puertasAsc[clave] = pAsc;
        puertasInteractivas.push(pAsc);

        for (const h of hojas) {
            h.m.userData.puerta = pAsc;
            mallasPuertas.push(h.m);
        }
        dintel.userData.puerta = pAsc; mallasPuertas.push(dintel);
        boton.userData.puerta = pAsc; mallasPuertas.push(boton);
    }
}

function animarPuertas(dt) {
    for (const p of puertasInteractivas) {
        if (p._inicializada && p.abre === p.meta) continue;
        p._inicializada = true;
        if (Math.abs(p.meta - p.abre) < 0.002) {
            p.abre = p.meta;
        } else {
            const vel = p.vel || 2.0;
            p.abre += Math.sign(p.meta - p.abre) * Math.min(Math.abs(p.meta - p.abre), dt * vel);
        }

        if (p.tipo === 'doble_batiente') {
            const s = p.sentido || 1;
            if (p.pivotIzq) p.pivotIzq.rotation.y = -s * p.abre * (Math.PI * 0.48);
            if (p.pivotDer) p.pivotDer.rotation.y = +s * p.abre * (Math.PI * 0.48);
        } else if (p.tipo === 'batiente') {
            if (p.pivot) p.pivot.rotation.y = (p.sentido || 1) * p.abre * (Math.PI * 0.48);
        } else if (p.tipo === 'corrediza' && p.hojas) {
            for (const h of p.hojas) {
                h.m.position.x = h.x0 + h.lado * (p.w / 2) * p.abre;
            }
        }

        if (p.col) {
            const hBloq = p.altoPuerta || ALTO_PUERTA;
            p.col.alto = p.abre > 0.55 ? 0.001 : hBloq;
            if (p.col.hAct !== undefined) p.col.hAct = p.col.alto;
        }
    }
}

function alternarPuertaDirecta(p) {
    if (!p) return;
    p.meta = p.meta > 0.5 ? 0 : 1;
    if (avisoAsc) {
        const accion = p.meta > 0.5 ? 'Abriendo' : 'Cerrando';
        avisoAsc.textContent = `${accion} ${p.nombre || 'puerta'}…`;
        avisoAsc.style.display = 'block';
        clearTimeout(avisoAsc._tHide);
        avisoAsc._tHide = setTimeout(() => {
            if (!explorar || !puertaCercana(explorar)) avisoAsc.style.display = 'none';
        }, 1800);
    }
}

const avisoAsc = document.createElement('div');
avisoAsc.style.cssText = 'display:none;position:fixed;bottom:76px;left:50%;transform:translateX(-50%);z-index:30;background:rgba(11,41,134,.92);color:#fff;border-radius:999px;padding:8px 18px;font:600 14px Barlow,system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.3);pointer-events:none;';
document.body.appendChild(avisoAsc);
const viajeAsc = document.createElement('div');
viajeAsc.style.cssText = 'display:none;position:fixed;inset:0;z-index:40;background:rgba(10,20,50,.55);color:#fff;font:700 28px Barlow,system-ui,sans-serif;align-items:center;justify-content:center;pointer-events:none;letter-spacing:.5px;';
document.body.appendChild(viajeAsc);
const panelAsc = document.createElement('div');
panelAsc.style.cssText = 'display:none;position:fixed;right:18px;top:50%;transform:translateY(-50%);z-index:35;background:rgba(255,255,255,.96);border-radius:14px;padding:10px;box-shadow:0 6px 24px rgba(11,41,134,.3);font:600 13px Barlow,system-ui,sans-serif;color:#0B2986;text-align:center;';
document.body.appendChild(panelAsc);
const ETQ_BOTON = { '3p': ['3° Piso', '3'], '2p': ['2° Piso', '2'], '1p': ['1° Piso', '1'], pb: ['Planta Baja', '0'], subsuelo: ['Subsuelo', '-'] };
panelAsc.innerHTML = '<div style="font-size:11.5px;opacity:.75;margin-bottom:6px">ASCENSOR</div>' + Object.entries(ETQ_BOTON).map(([k, [n, t]]) =>
    `<button data-piso="${k}" style="display:block;width:132px;margin:4px 0;padding:8px 10px;border:1.5px solid #1538B8;border-radius:10px;background:#fff;color:#0B2986;font:600 13px Barlow,system-ui,sans-serif;cursor:pointer;text-align:left"><span style="display:inline-block;width:20px;opacity:.6">${t}</span>${n}</button>`).join('');
panelAsc.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) viajarAscensor(b.dataset.piso); });

function dentroCabina(e) {
    const sp = ESPEC_ASC[e.piso]; if (!sp || e.dy > 0) return false;
    const lx = e.pos.x - raiz.position.x, lz = e.pos.z - raiz.position.z;
    return lx >= sp.cab.x[0] && lx <= sp.cab.x[1] && lz >= sp.cab.z[0] && lz <= sp.cab.z[1];
}
function puertaCercana(e) {
    if (!e || e.dy > 0 || e.viaje) return null;
    const lx = e.pos.x - raiz.position.x, lz = e.pos.z - raiz.position.z;
    let mejor = null, minDist = 2.6;
    for (const p of puertasInteractivas) {
        if (p.piso !== e.piso) continue;
        const cz = p.cz ?? p.z;
        const dist = Math.hypot(lx - p.cx, lz - cz);
        if (dist < minDist) {
            minDist = dist;
            mejor = p;
        }
    }
    return mejor;
}
function alternarPuerta(e) {
    const p = puertaCercana(e);
    if (p && !e.viaje) alternarPuertaDirecta(p);
}
function viajarAscensor(dest) {
    const e = explorar;
    if (!e || e.viaje || !dentroCabina(e) || dest === e.piso || !puertasAsc[dest]) return;
    const n = Math.abs(PISOS[dest].idx - PISOS[e.piso].idx);
    puertasAsc[e.piso].meta = 0;
    e.viaje = { dest, t: 0, dur: 1.6 + n * 0.5, sube: PISOS[dest].idx > PISOS[e.piso].idx };
}
// Se llama cada cuadro desde actualizarExplorar
function actualizarAscensorExplorar(e, dt) {
    if (e.viaje) {
        const v = e.viaje; v.t += dt;
        avisoAsc.style.display = 'none';
        viajeAsc.style.display = 'flex';
        viajeAsc.textContent = (v.sube ? '▲ Subiendo a ' : '▼ Bajando a ') + PISOS[v.dest].nombre + '…';
        if (v.t >= v.dur) {
            const sp = ESPEC_ASC[v.dest];
            e.dy = 0;
            fijarBaseExplorar(v.dest);
            e.pos.set((sp.cab.x[0] + sp.cab.x[1]) / 2 + raiz.position.x, PISOS[v.dest].y + ALTURA_OJOS, (sp.cab.z[0] + sp.cab.z[1]) / 2 + raiz.position.z);
            e.yaw = Math.PI / 2; e.pitch = 0;
            puertasAsc[v.dest].abre = 0; puertasAsc[v.dest].meta = 1;
            e.viaje = null;
            viajeAsc.style.display = 'none';
        }
        panelAsc.style.opacity = '0.5';
        return;
    }
    viajeAsc.style.display = 'none';
    panelAsc.style.opacity = '1';
    const dentro = dentroCabina(e);
    panelAsc.style.display = dentro ? 'block' : 'none';
    if (dentro) for (const b of panelAsc.querySelectorAll('button')) { const act = b.dataset.piso === e.piso; b.style.background = act ? '#1538B8' : '#fff'; b.style.color = act ? '#fff' : '#0B2986'; }
    const p = puertaCercana(e);
    if (p && !dentro) {
        const accion = p.meta > 0.5 ? 'Cerrar' : 'Abrir';
        avisoAsc.textContent = `E · ${accion} ${p.nombre || 'la puerta'}`;
        avisoAsc.style.display = 'block';
    }
    else if (p && dentro && p.meta < 0.5) {
        avisoAsc.textContent = 'Elegí el piso en la botonera · E para abrir la puerta';
        avisoAsc.style.display = 'block';
    }
    else if (!avisoAsc._tHide) {
        avisoAsc.style.display = 'none';
    }
}
// =====================================================================
// 12. MINIMAPA (plano 2D del piso donde está la cámara)
// =====================================================================
const mini = document.getElementById('minimapa');
const miniCtx = mini.getContext('2d');
const miniTitulo = document.getElementById('minimapa-titulo');
const fondosMini = {};
const hexCss = (n) => '#' + n.toString(16).padStart(6, '0');

function pisoDeAltura(y) {
    let mejor = 'subsuelo';
    for (const k of Object.keys(PISOS)) if (PISOS[k].y <= y + 0.3 && PISOS[k].y >= PISOS[mejor].y) mejor = k;
    return mejor;
}

function fondoMinimapa(clave) {
    if (fondosMini[clave]) return fondosMini[clave];
    const W = mini.width, H = mini.height, [tw, th] = PISOS[clave].tam;
    const esc = Math.min(W / tw, H / th) * 0.96;
    const ox = (W - tw * esc) / 2, oy = (H - th * esc) / 2;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.fillStyle = temaActual.miniFondo; g.fillRect(0, 0, W, H);
    for (const def of SALAS) {
        if (def.piso !== clave) continue;
        g.fillStyle = hexCss(COLORES[def.tipo]) + 'B0';
        for (const [x1, y1, x2, y2] of (def.rects || [def.rect])) g.fillRect(ox + x1 * esc, oy + y1 * esc, (x2 - x1) * esc, (y2 - y1) * esc);
    }
    g.fillStyle = temaActual.miniPared;
    for (const [x1, y1, x2, y2] of PAREDES[clave].rects) g.fillRect(ox + x1 * esc, oy + y1 * esc, Math.max(1, (x2 - x1) * esc), Math.max(1, (y2 - y1) * esc));
    return (fondosMini[clave] = { cv, esc, ox, oy });
}

let miniPiso = 'pb';
const _tmp = new THREE.Vector3();
function mundoAMini(f, clave, v) {                  // v: Vector3 en mundo -> [x,y] del minimapa
    _tmp.copy(v).sub(raiz.position);
    const [ex, ey] = PISOS[clave].ascensor;
    return [f.ox + (_tmp.x * PX_POR_METRO + ex) * f.esc, f.oy + (_tmp.z * PX_POR_METRO + ey) * f.esc];
}

function dibujarMinimapa() {
    let clave;
    if (recorrido && particulaGuia) clave = pisoDeAltura(particulaGuia.position.y);
    else if (pisoActivo !== 'all') clave = pisoActivo;
    else clave = pisoDeAltura(controlsPersp.target.y);
    miniPiso = clave;
    const f = fondoMinimapa(clave);
    miniCtx.drawImage(f.cv, 0, 0);
    miniTitulo.textContent = PISOS[clave].nombre;

    // Ruta: tramos de este piso
    if (rutaPuntos.length > 1) {
        miniCtx.strokeStyle = temaActual.miniRuta; miniCtx.lineWidth = 2; miniCtx.beginPath();
        let abierto = false;
        for (const w of rutaPuntos) {
            const enPiso = pisoDeAltura(w.y - 0.18) === clave;
            if (!enPiso) { abierto = false; continue; }
            const [x, y] = mundoAMini(f, clave, raiz.localToWorld(w.clone()));
            if (!abierto) { miniCtx.moveTo(x, y); abierto = true; } else miniCtx.lineTo(x, y);
        }
        miniCtx.stroke();
    }

    // Cámara: flecha en su posición mirando hacia el objetivo
    const cam = modo === 'plano' ? camOrto.position : camPersp.position;
    const tgt = modo === 'plano' ? controlsOrto.target : controlsPersp.target;
    const [cx, cy] = mundoAMini(f, clave, cam);
    const [tx, ty] = mundoAMini(f, clave, tgt);
    const ang = Math.atan2(ty - cy, tx - cx);
    miniCtx.fillStyle = '#FF8E2C';
    if (Math.hypot(tx - cx, ty - cy) > 4) {
        miniCtx.save(); miniCtx.translate(cx, cy); miniCtx.rotate(ang);
        miniCtx.beginPath(); miniCtx.moveTo(10, 0); miniCtx.lineTo(-6, -6); miniCtx.lineTo(-6, 6); miniCtx.closePath(); miniCtx.fill();
        miniCtx.restore();
    }
    miniCtx.strokeStyle = '#FF8E2C'; miniCtx.lineWidth = 2;
    miniCtx.beginPath(); miniCtx.arc(tx, ty, 4, 0, Math.PI * 2); miniCtx.stroke();
}

// Clic en el minimapa: la cámara se desplaza para mirar ese punto
mini.addEventListener('pointerdown', (e) => {
    if (recorrido) detenerRecorrido();
    const r = mini.getBoundingClientRect();
    const mx = (e.clientX - r.left) * (mini.width / r.width), my = (e.clientY - r.top) * (mini.height / r.height);
    const f = fondoMinimapa(miniPiso), [ex, ey] = PISOS[miniPiso].ascensor;
    const px = (mx - f.ox) / f.esc, py = (my - f.oy) / f.esc;
    const nuevo = new THREE.Vector3((px - ex) / PX_POR_METRO + raiz.position.x, PISOS[miniPiso].y + 1, (py - ey) / PX_POR_METRO + raiz.position.z);
    if (modo === 'plano') {
        const d = nuevo.clone().sub(controlsOrto.target); d.y = 0;
        camOrto.position.add(d); controlsOrto.target.add(d); controlsOrto.update();
    } else {
        const d = nuevo.clone().sub(controlsPersp.target);
        animarCamara(camPersp.position.clone().add(d), nuevo);
    }
    e.stopPropagation();
});
window.addEventListener('keydown', (e) => { if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; if (e.key === 'm' || e.key === 'M') mini.parentElement.style.display = (mini.parentElement.style.display === 'none') ? 'block' : 'none'; });

// =====================================================================
// 13. VISTAS GUARDADAS (teclas 1-5) Y MENÚ DE CLIC DERECHO
// =====================================================================
const VISTAS = {
    '1': () => { seleccionarPiso('all'); if (modo !== '3d') setModo('3d'); animarCamara(new THREE.Vector3(40, 36, 48), new THREE.Vector3(0, 5, 0)); },   // isométrica
    '2': () => { seleccionarPiso('all'); if (modo !== '3d') setModo('3d'); animarCamara(new THREE.Vector3(-3.3, 4.5, -34), new THREE.Vector3(-3.3, 7.8, -5)); }, // fachada frente (norte)
    '3': () => { seleccionarPiso('all'); if (modo !== '3d') setModo('3d'); animarCamara(new THREE.Vector3(64, 9, 0), new THREE.Vector3(0, 7, 0)); },    // lateral
    '4': () => { if (modo !== 'plano') setModo('plano'); },                                                                                          // planta
    '5': () => {                                                                                                                                     // escalera principal
        const clave = (pisoActivo === 'all') ? 'pb' : pisoActivo;
        const s = salas.find(x => x.piso === clave && x.nombre.startsWith('Escalera'));
        if (s) irASala(s);
    }
};
window.addEventListener('keydown', (e) => {
    const t = e.target && e.target.tagName;
    if (t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (explorar) return;
    if (VISTAS[e.key]) { if (recorrido) detenerRecorrido(); VISTAS[e.key](); }
});

const menuSala = document.getElementById('menu-sala');
let bajoMenu = null, downPos = { x: 0, y: 0 };
renderer.domElement.addEventListener('pointerdown', (e) => { downPos = { x: e.clientX, y: e.clientY }; cerrarMenuSala(); });
function cerrarMenuSala() { menuSala.style.display = 'none'; bajoMenu = null; }
renderer.domElement.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5) return;     // era un arrastre (mover la vista)
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    const s = salaBajoElMouse();
    if (!s) { cerrarMenuSala(); return; }
    bajoMenu = s;
    document.getElementById('menu-sala-titulo').textContent = s.nombre;
    menuSala.style.left = Math.min(e.clientX, window.innerWidth - 200) + 'px';
    menuSala.style.top = Math.min(e.clientY, window.innerHeight - 170) + 'px';
    menuSala.style.display = 'block';
});
function trazarSiPosible() {
    if (selectOrigen.value !== selectDestino.value) trazarRuta3D();
}
menuSala.addEventListener('click', (e) => {
    const accion = e.target.dataset && e.target.dataset.accion;
    if (!accion || !bajoMenu) return;
    const idx = salas.indexOf(bajoMenu), s = bajoMenu;
    cerrarMenuSala();
    if (accion === 'ir') irASala(s, false);
    if (accion === 'origen') { selectOrigen.value = idx; trazarSiPosible(); }
    if (accion === 'destino') { selectDestino.value = idx; trazarSiPosible(); }
});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarMenuSala(); });

btnCalcularRuta.addEventListener('click', trazarRuta3D);
document.getElementById('sel-medio')?.addEventListener('change', () => { if (rutaCurva) trazarRuta3D(); });
btnLimpiarRuta.addEventListener('click', calcularYLimpiarRuta);

poblarSelectoresRuta();

// Arranque
aplicarDesplazamientoPanel();
// --- Redimensionado robusto (cambios de zoom del navegador, ventana, pérdida de contexto) ---
const tamVentana = { w: 0, h: 0, dpr: 0 };
function redimensionar() {
    const W = window.innerWidth, H = window.innerHeight;
    if (!W || !H) return;                       // el navegador a veces informa 0 durante el cambio de zoom
    tamVentana.w = W; tamVentana.h = H; tamVentana.dpr = window.devicePixelRatio;
    // Limita los píxeles totales para no agotar la GPU con zoom bajo + pantalla grande
    const pr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4.5e6 / (W * H)));
    renderer.setPixelRatio(pr);
    renderer.setSize(W, H);
    camPersp.aspect = W / H;
    camPersp.updateProjectionMatrix();
    aplicarDesplazamientoPanel();
    if (modo === 'plano') encuadrarPlano();
}
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); });
renderer.domElement.addEventListener('webglcontextrestored', () => { redimensionar(); });
redimensionar();

actualizarAyuda();
animate();

window.addEventListener('resize', redimensionar);

// =====================================================================
// 14. PUENTE SDK PROGRAMÁTICO (PossettoCore Library API)
// =====================================================================
window.__POSSETTO_SALAS__ = salas;
window.__POSSETTO_MOTOR_LISTO__ = true;

window.trazarRutaProgramatica = (idOrigen, idDestino, opciones = {}) => {
    const medio = opciones.medio || 'escalera';
    const sA = salas.find(x => x.id === idOrigen || x.nombre === idOrigen || x.nombre.includes(idOrigen));
    const sB = salas.find(x => x.id === idDestino || x.nombre === idDestino || x.nombre.includes(idDestino));
    if (!sA || !sB) {
        console.warn('[PossettoCore] Salas no encontradas para trazar ruta:', idOrigen, idDestino);
        return;
    }
    selectOrigen.value = salas.indexOf(sA);
    selectDestino.value = salas.indexOf(sB);
    const selMed = document.getElementById('sel-medio');
    if (selMed) selMed.value = medio;
    trazarRuta3D();
};

window.limpiarRutaProgramatica = () => {
    calcularYLimpiarRuta();
};

window.seleccionarPisoProgramatico = (piso) => {
    seleccionarPiso(piso);
};

window.setModoProgramatico = (nuevoModo) => {
    setModo(nuevoModo);
};

window.buscarSalasProgramatico = (query) => {
    const q = (query || '').toLowerCase().trim();
    if (!q) {
        salasResaltadas.clear();
        aplicarOpacidades();
        return [];
    }
    const matches = salas.filter(s => 
        (s.nombre && s.nombre.toLowerCase().includes(q)) || 
        (s.id && s.id.toLowerCase().includes(q)) || 
        (s.tipo && s.tipo.toLowerCase().includes(q))
    );
    salasResaltadas = new Set(matches);
    aplicarOpacidades();
    return matches;
};

window.inyectarCapaProgramatica = (nombreCapa, datosPorSala) => {
    if (!datosPorSala || typeof datosPorSala !== 'object') return;
    for (const s of salas) {
        const d = datosPorSala[s.id];
        if (d) s[nombreCapa] = d;
    }
    if (salaSeleccionada) mostrarInfo(salaSeleccionada);
};

// Notificar a PossettoCore SDK que el gemelo está listo
if (window.__POSSETTO_CORE__) {
    window.__POSSETTO_CORE__.emit('ready', {
        salas: salas.length,
        pisos: Object.keys(PISOS)
    });
}

