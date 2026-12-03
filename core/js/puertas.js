import * as THREE from 'three';

// =====================================================================
// PUERTAS REALISTAS DE LA FACULTAD (UTN FRC - EDIFICIO POSSETTO)
// Relevamiento fotográfico:
// - Foto 1: Puerta simple de madera con marco gris perla y afiche A4
// - Foto 2: Puerta doble de madera [900] Dirección Área Física
// - Foto 3: Puerta doble vidriada con vinilo esmerilado rayado y
//           manijones tubulares de piso a techo (ASTID, RRII y Subsuelo)
// =====================================================================

// Materiales compartidos para máximo rendimiento
const matMarco = new THREE.MeshStandardMaterial({
    color: 0x88919b,       // Chapa doblada gris perla institucional
    roughness: 0.42,
    metalness: 0.28
});

const matMadera = new THREE.MeshStandardMaterial({
    color: 0xc6823f,       // Enchapado guatambú / cedro claro tono miel
    roughness: 0.58,
    metalness: 0.04
});

const matCantoMadera = new THREE.MeshStandardMaterial({
    color: 0x693915,       // Canto de madera maciza oscura y tapajunta central
    roughness: 0.65,
    metalness: 0.02
});

const matManija = new THREE.MeshStandardMaterial({
    color: 0xd6dbe0,       // Aluminio / acero satinado mate
    roughness: 0.25,
    metalness: 0.88
});

const matBocallave = new THREE.MeshStandardMaterial({
    color: 0x3d4349,       // Cerradura metálica con ranura oscura
    roughness: 0.40,
    metalness: 0.75
});

const matBisagra = new THREE.MeshStandardMaterial({
    color: 0x50565d,       // Bisagra tipo ficha metálica
    roughness: 0.38,
    metalness: 0.82
});

const matAluBlanco = new THREE.MeshStandardMaterial({
    color: 0xf0f3f6,       // Perfil de aluminio blanco esmaltado
    roughness: 0.32,
    metalness: 0.35
});

const matAluA30 = new THREE.MeshStandardMaterial({
    color: 0xaab2bf,       // Carpintería exterior de aluminio Aluar A30 anodizado
    roughness: 0.38,
    metalness: 0.72
});

const matVidrioTransp = new THREE.MeshStandardMaterial({
    color: 0x9ad4ff,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.28,
    depthWrite: false
});

const matVidrioBalcon = new THREE.MeshStandardMaterial({
    color: 0x9ad4ff,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: THREE.DoubleSide
});

const matManijonAlu = new THREE.MeshStandardMaterial({
    color: 0xd8dee4,       // Aluminio anodizado satinado mate
    roughness: 0.22,
    metalness: 0.90
});

const matBisagraNegra = new THREE.MeshStandardMaterial({
    color: 0x1a1d20,       // Bisagra y bocallave negra/acero oscuro
    roughness: 0.40,
    metalness: 0.75
});

// Geometrías compartidas
const geoCubo = new THREE.BoxGeometry(1, 1, 1);
const geoCilindroBisagra = new THREE.CylinderGeometry(0.008, 0.008, 0.065, 10);
const geoRoseta = new THREE.CylinderGeometry(0.024, 0.024, 0.008, 14);
const geoBocallave = new THREE.CylinderGeometry(0.015, 0.015, 0.006, 12);
const geoVastagoPic = new THREE.CylinderGeometry(0.008, 0.008, 0.045, 8);
const geoManijaHorizPic = new THREE.BoxGeometry(0.11, 0.016, 0.022);
const geoManijaCurvaPic = new THREE.BoxGeometry(0.028, 0.038, 0.020);
const geoNumDoble = new THREE.PlaneGeometry(0.24, 0.12);
const geoPlacaDoble = new THREE.PlaneGeometry(0.38, 0.10);
const geoAficheDoble = new THREE.PlaneGeometry(0.32, 0.44);
const geoNumSimple = new THREE.PlaneGeometry(0.20, 0.10);
const geoPlacaSimple = new THREE.PlaneGeometry(0.32, 0.08);
const geoAficheSimple = new THREE.PlaneGeometry(0.28, 0.40);

// Cachés de texturas y materiales para reutilizar entre los 5 pisos sin duplicar VRAM
const _cacheTexNumero = new Map();
const _cacheTexPlaca = new Map();
const _cacheTexAfiche = new Map();
const _cacheMatBasic = new Map();
let _texPlacaUTNCache = null;

function obtenerMatBasicConTextura(clave, fnCrearTex) {
    if (_cacheMatBasic.has(clave)) return _cacheMatBasic.get(clave);
    const mat = new THREE.MeshBasicMaterial({ map: fnCrearTex() });
    _cacheMatBasic.set(clave, mat);
    return mat;
}

// ---------------------------------------------------------------------
// GENERADORES DE TEXTURAS PROCEDURALES EN CANVAS
// ---------------------------------------------------------------------

function crearTexturaNumero(numero) {
    if (_cacheTexNumero.has(numero)) return _cacheTexNumero.get(numero);
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 128);
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#111111';
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 78px "Barlow", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numero, 128, 66, 224);
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    _cacheTexNumero.set(numero, tex);
    return tex;
}

function crearTexturaPlacaIdentificacion(texto) {
    if (_cacheTexPlaca.has(texto)) return _cacheTexPlaca.get(texto);
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 128);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#64748b';
    ctx.strokeRect(3, 3, 506, 122);
    ctx.fillStyle = '#0f172a';
    ctx.font = '600 38px "Barlow", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texto, 256, 64, 484);
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    _cacheTexPlaca.set(texto, tex);
    return tex;
}

function crearTexturaAfiche(tipo = 'financiamiento') {
    if (_cacheTexAfiche.has(tipo)) return _cacheTexAfiche.get(tipo);
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 360;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 360);
    ctx.fillStyle = 'rgba(235, 225, 200, 0.85)';
    ctx.fillRect(10, 8, 32, 14);
    ctx.fillRect(214, 8, 32, 14);

    if (tipo === 'financiamiento') {
        ctx.fillStyle = '#0B2986';
        ctx.fillRect(20, 30, 216, 26);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px "Barlow", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('UNIVERSIDAD PÚBLICA', 128, 48);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 20px "Barlow", sans-serif';
        ctx.fillText('#YoApoyoLaLey', 128, 96);
        ctx.font = '600 16px "Barlow", sans-serif';
        ctx.fillText('de Financiamiento', 128, 122);
        ctx.fillText('Universitario', 128, 146);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(36, 178, 184, 4);
        ctx.fillRect(36, 192, 184, 4);
        ctx.fillRect(36, 206, 140, 4);
        ctx.fillStyle = '#111111';
        ctx.fillRect(100, 236, 56, 56);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(106, 242, 14, 14);
        ctx.fillRect(136, 242, 14, 14);
        ctx.fillRect(106, 272, 14, 14);
    } else {
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(20, 24, 216, 36);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 15px "Barlow", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('MEDIDAS PREVENTIVAS', 128, 48);
        ctx.fillStyle = '#1e293b';
        ctx.font = '14px "Barlow", sans-serif';
        ctx.fillText('Cuidado Sanitario e Higiene', 128, 88);
        for (let i = 0; i < 3; i++) {
            const y = 130 + i * 54;
            ctx.fillStyle = '#3b82f6';
            ctx.beginPath();
            ctx.arc(60, y, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#334155';
            ctx.fillRect(94, y - 6, 126, 5);
            ctx.fillRect(94, y + 4, 95, 4);
        }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    _cacheTexAfiche.set(tipo, tex);
    return tex;
}

function crearTexturaPlacaParedUTN() {
    if (_texPlacaUTNCache) return _texPlacaUTNCache;
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 320;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 512, 320);
    grad.addColorStop(0, '#e2e8f0');
    grad.addColorStop(0.5, '#cbd5e1');
    grad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 320);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(6, 6, 500, 308);
    ctx.fillStyle = '#334155';
    for (const [tx, ty] of [[24, 24], [488, 24], [24, 296], [488, 296]]) {
        ctx.beginPath(); ctx.arc(tx, ty, 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(tx - 6, ty); ctx.lineTo(tx + 6, ty); ctx.stroke();
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 36px "Barlow", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('UTN - FRC', 256, 76);
    ctx.font = '600 20px "Barlow", sans-serif';
    ctx.fillText('EDIFICIO SISTEMAS Y SOPORTE INFORMÁTICO', 256, 122);
    ctx.font = '500 16px "Barlow", sans-serif';
    ctx.fillText('DIRECCIÓN DEPARTAMENTO DE FÍSICA', 256, 154);
    ctx.fillText('FACULTAD REGIONAL CÓRDOBA', 256, 180);
    ctx.fillStyle = '#475569';
    ctx.font = '14px "Barlow", sans-serif';
    ctx.fillText('Inaugurado y Puesto en Valor para la Comunidad', 256, 240);
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    _texPlacaUTNCache = tex;
    return tex;
}

// Textura de chapa baliza reglamentaria IRAM para extintor
function crearTexturaMatafuegoIRAM() {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 320;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 320);

    ctx.fillStyle = '#dc2626';
    for (let i = -320; i < 576; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 20, 0);
        ctx.lineTo(i + 20 - 320, 320);
        ctx.lineTo(i - 320, 320);
        ctx.closePath();
        ctx.fill();
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(20, 30, 216, 260);
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 30, 216, 260);

    ctx.fillStyle = '#dc2626';
    ctx.font = '900 24px "Barlow", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXTINTOR', 128, 68);

    ctx.fillStyle = '#dc2626';
    ctx.fillRect(110, 115, 36, 100);
    ctx.beginPath(); ctx.arc(128, 115, 18, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(128, 215, 18, 0, Math.PI); ctx.fill();
    ctx.fillRect(123, 90, 10, 25);
    ctx.fillRect(115, 85, 26, 6);
    ctx.fillRect(133, 100, 20, 6);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px "Barlow", sans-serif';
    ctx.fillText('POLVO ABC', 128, 255);
    ctx.font = '500 13px "Barlow", sans-serif';
    ctx.fillText('5 KG - NORMA IRAM', 128, 276);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
}

// Textura de placa de señalética direccional institucional UTN FRC
function crearTexturaSenaleticaHall() {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 360;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 360);

    ctx.fillStyle = '#1538B8';
    ctx.fillRect(6, 6, 500, 72);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px "Barlow", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('UTN - FACULTAD REGIONAL CÓRDOBA', 256, 36);
    ctx.font = '600 15px "Barlow", sans-serif';
    ctx.fillStyle = '#93c5fd';
    ctx.fillText('EDIFICIO POSSETTO · PLANTA BAJA', 256, 62);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(6, 82, 500, 272);

    const items = [
        { dir: '➜', texto: 'ÁREA ASTID · SERVICIOS INFORMÁTICOS', color: '#38bdf8' },
        { dir: '➜', texto: 'DIRECCIÓN DE RELACIONES INTERNACIONALES', color: '#60a5fa' },
        { dir: '⬅', texto: 'DIRECCIÓN DEPARTAMENTO DE FÍSICA [900]', color: '#facc15' },
        { dir: '⬅', texto: 'SANITARIOS Y ACCESO ADAPTADO', color: '#4ade80' },
        { dir: '⬆', texto: 'ESCALERA A PISOS 1°, 2° Y 3°', color: '#f1f5f9' },
        { dir: '⬇', texto: 'ESCALERA AL SUBSUELO DE FÍSICA', color: '#cbd5e1' }
    ];

    ctx.textAlign = 'left';
    items.forEach((it, idx) => {
        const yPos = 118 + idx * 38;
        if (idx % 2 === 0) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
            ctx.fillRect(10, yPos - 22, 492, 34);
        }
        ctx.fillStyle = it.color;
        ctx.font = 'bold 20px "Barlow", sans-serif';
        ctx.fillText(it.dir, 24, yPos);
        ctx.font = '600 16px "Barlow", sans-serif';
        ctx.fillText(it.texto, 60, yPos);
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
}

// Vinilo esmerilado con franjas horizontales reales (Foto 3)
function crearTexturaViniloEsmerilado(texto = null, subtexto = null) {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 1024);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';

    // 1. Tres franjas inferiores (de borde a borde)
    ctx.fillRect(0, 880, 512, 30);
    ctx.fillRect(0, 830, 512, 30);
    ctx.fillRect(0, 780, 512, 30);

    // 2. Bloque central ancho de privacidad
    ctx.fillRect(0, 340, 512, 370);
    ctx.clearRect(0, 420, 512, 12); // línea calada decorativa

    // 3. Cuatro franjas superiores (de borde a borde)
    ctx.fillRect(0, 280, 512, 26);
    ctx.fillRect(0, 230, 512, 26);
    ctx.fillRect(0, 180, 512, 26);
    ctx.fillRect(0, 130, 512, 26);

    if (texto) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 36px "Barlow", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(texto.toUpperCase(), 256, 510);
        if (subtexto) {
            ctx.font = '600 22px "Barlow", sans-serif';
            ctx.fillStyle = '#1e293b';
            ctx.fillText(subtexto, 256, 555);
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
}

// ---------------------------------------------------------------------
// ELEMENTOS ARQUITECTÓNICOS MURALES (DETALLES REALISTAS DE PARED)
// ---------------------------------------------------------------------

export function crearCarteleraMural({ w = 2.4, h = 1.2 } = {}) {
    const grp = new THREE.Group();
    grp.name = 'carteleraMural';

    // Marco exterior aluminio
    const matMarco = new THREE.MeshStandardMaterial({ color: 0xc8cdd5, roughness: 0.35, metalness: 0.8 });
    const geoMarcoH = new THREE.BoxGeometry(w, 0.04, 0.035);
    const geoMarcoV = new THREE.BoxGeometry(0.04, h, 0.035);

    const mSup = new THREE.Mesh(geoMarcoH, matMarco); mSup.position.y = h / 2; grp.add(mSup);
    const mInf = new THREE.Mesh(geoMarcoH, matMarco); mInf.position.y = -h / 2; grp.add(mInf);
    const mIzq = new THREE.Mesh(geoMarcoV, matMarco); mIzq.position.x = -w / 2; grp.add(mIzq);
    const mDer = new THREE.Mesh(geoMarcoV, matMarco); mDer.position.x = w / 2; grp.add(mDer);

    // Fondo de corcho / paño
    const matFondo = new THREE.MeshStandardMaterial({ color: 0xcdad84, roughness: 0.9, metalness: 0.02 });
    const mFondo = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, h - 0.06), matFondo);
    mFondo.position.z = 0.005;
    grp.add(mFondo);

    // Afiches informativos pegados
    const afiche1 = new THREE.Mesh(
        new THREE.PlaneGeometry(0.38, 0.54),
        new THREE.MeshStandardMaterial({ map: crearTexturaAfiche('financiamiento'), roughness: 0.5, metalness: 0.05 })
    );
    afiche1.position.set(-0.65, 0.05, 0.012);
    grp.add(afiche1);

    const afiche2 = new THREE.Mesh(
        new THREE.PlaneGeometry(0.38, 0.54),
        new THREE.MeshStandardMaterial({ map: crearTexturaAfiche('higiene'), roughness: 0.5, metalness: 0.05 })
    );
    afiche2.position.set(-0.15, -0.05, 0.012);
    grp.add(afiche2);

    const afiche3 = new THREE.Mesh(
        new THREE.PlaneGeometry(0.48, 0.34),
        new THREE.MeshStandardMaterial({ map: crearTexturaPlacaIdentificacion('CRONOGRAMA DE CONSULTAS - 2026'), roughness: 0.4 })
    );
    afiche3.position.set(0.55, 0.12, 0.012);
    grp.add(afiche3);

    // Vidrio protector frontal
    const matVidrioProtector = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transmission: 0.9,
        opacity: 1,
        transparent: true,
        roughness: 0.05,
        ior: 1.5
    });
    const mProtector = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, h - 0.04), matVidrioProtector);
    mProtector.position.z = 0.018;
    grp.add(mProtector);

    return grp;
}

export function crearMatafuegosPared() {
    const grp = new THREE.Group();
    grp.name = 'matafuegosPared';

    // 1. Chapa baliza reflectiva IRAM superior (0.32m x 0.40m)
    const matChapa = new THREE.MeshStandardMaterial({
        map: crearTexturaMatafuegoIRAM(),
        roughness: 0.3,
        metalness: 0.1
    });
    const mChapa = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.40), matChapa);
    mChapa.position.set(0, 0.65, 0.01);
    grp.add(mChapa);

    // Soporte metálico a pared
    const matMetalGris = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.8 });
    const mSoporte = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.25, 0.08), matMetalGris);
    mSoporte.position.set(0, 0.1, 0.04);
    grp.add(mSoporte);

    // Cilindro rojo extintor (5 kg ABC)
    const matExtintor = new THREE.MeshPhysicalMaterial({
        color: 0xd91616,
        roughness: 0.25,
        metalness: 0.35,
        clearcoat: 0.6,
        clearcoatRoughness: 0.2
    });
    const geoCilindro = new THREE.CylinderGeometry(0.085, 0.085, 0.42, 20);
    const mCilindro = new THREE.Mesh(geoCilindro, matExtintor);
    mCilindro.position.set(0, 0, 0.12);
    mCilindro.castShadow = true;
    grp.add(mCilindro);

    // Semiesferas superior e inferior
    const geoCasquete = new THREE.SphereGeometry(0.085, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const mCasqSup = new THREE.Mesh(geoCasquete, matExtintor);
    mCasqSup.position.set(0, 0.21, 0.12);
    grp.add(mCasqSup);

    const mCasqInf = new THREE.Mesh(geoCasquete, matExtintor);
    mCasqInf.position.set(0, -0.21, 0.12);
    mCasqInf.rotation.x = Math.PI;
    grp.add(mCasqInf);

    // Válvula de bronce/acero, maneta y manómetro
    const mValvula = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 12), matMetalGris);
    mValvula.position.set(0, 0.31, 0.12);
    grp.add(mValvula);

    const mPalanca = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.008, 0.12), matMetalGris);
    mPalanca.position.set(0, 0.33, 0.13);
    grp.add(mPalanca);

    // Manómetro (relojito)
    const matReloj = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.3 });
    const mReloj = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.01, 12), matReloj);
    mReloj.rotation.z = Math.PI / 2;
    mReloj.position.set(0.03, 0.31, 0.12);
    grp.add(mReloj);

    // Manguera de goma negra
    const matGoma = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
    const mManguera = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 10), matGoma);
    mManguera.position.set(0.09, 0.08, 0.12);
    grp.add(mManguera);

    return grp;
}

export function crearPlacaSenaleticaPared() {
    const grp = new THREE.Group();
    grp.name = 'placaSenaleticaPared';

    const w = 0.95;
    const h = 0.65;

    // Panel acrílico con señalética
    const matPanel = new THREE.MeshStandardMaterial({
        map: crearTexturaSenaleticaHall(),
        roughness: 0.2,
        metalness: 0.1
    });
    const mPanel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), matPanel);
    mPanel.position.z = 0.02;
    grp.add(mPanel);

    // Embellecedores/separadores de acero a la pared (4 esquinas)
    const matSeparador = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.2, metalness: 0.9 });
    const geoSeparador = new THREE.CylinderGeometry(0.012, 0.012, 0.02, 14);
    for (const [sx, sy] of [[-w/2 + 0.04, -h/2 + 0.04], [w/2 - 0.04, -h/2 + 0.04], [-w/2 + 0.04, h/2 - 0.04], [w/2 - 0.04, h/2 - 0.04]]) {
        const mSep = new THREE.Mesh(geoSeparador, matSeparador);
        mSep.rotation.x = Math.PI / 2;
        mSep.position.set(sx, sy, 0.01);
        grp.add(mSep);
    }

    return grp;
}

// ---------------------------------------------------------------------
// HERRAJES Y ACCESORIOS
// ---------------------------------------------------------------------

function agregarPicaporteBalancin(hojaGrp, xPos, yPos = 1.0) {
    for (const sZ of [-0.028, 0.028]) {
        const mRoseta = new THREE.Mesh(geoRoseta, matManija);
        mRoseta.rotation.x = Math.PI / 2;
        mRoseta.position.set(xPos, yPos, sZ);
        mRoseta.userData.noRaycast = true;
        hojaGrp.add(mRoseta);

        const mVast = new THREE.Mesh(geoVastagoPic, matManija);
        mVast.rotation.x = Math.PI / 2;
        mVast.position.set(xPos, yPos, sZ + (sZ > 0 ? 0.022 : -0.022));
        mVast.userData.noRaycast = true;
        hojaGrp.add(mVast);

        const dirManija = xPos > 0 ? -1 : 1;
        const mHoriz = new THREE.Mesh(geoManijaHorizPic, matManija);
        mHoriz.position.set(xPos + dirManija * 0.05, yPos, sZ + (sZ > 0 ? 0.045 : -0.045));
        mHoriz.userData.noRaycast = true;
        hojaGrp.add(mHoriz);

        const mCurva = new THREE.Mesh(geoManijaCurvaPic, matManija);
        mCurva.position.set(xPos + dirManija * 0.098, yPos - 0.014, sZ + (sZ > 0 ? 0.045 : -0.045));
        mCurva.userData.noRaycast = true;
        hojaGrp.add(mCurva);

        const mBoca = new THREE.Mesh(geoBocallave, matBocallave);
        mBoca.rotation.x = Math.PI / 2;
        mBoca.position.set(xPos, yPos - 0.07, sZ);
        mBoca.userData.noRaycast = true;
        hojaGrp.add(mBoca);
    }
}

function agregarBisagras(hojaGrp, xPos, hPuerta) {
    const alturas = [0.22, hPuerta * 0.5, hPuerta - 0.22];
    for (const y of alturas) {
        const b = new THREE.Mesh(geoCilindroBisagra, matBisagra);
        b.position.set(xPos, y, 0);
        b.userData.noRaycast = true;
        hojaGrp.add(b);
    }
}

// =====================================================================
// 1. PUERTA DOBLE DE MADERA (AULAS DEL EDIFICIO / DIRECCIÓN FÍSICA - FOTO 2)
// =====================================================================

export function crearPuertaDobleMadera({
    piso = 'pb',
    x = 0,
    z = 0,
    rotY = 0,
    anchoVano = 1.60,
    hPuerta = 2.10,
    altoPared = 3.65,
    sentido = -1,
    nombre = 'Dirección Área Física',
    numero = '900',
    subtexto = 'Dirección Área Física',
    placaPared = true,
    afiche = true
}) {
    const gPuerta = new THREE.Group();
    gPuerta.position.set(x, 0, z);
    gPuerta.rotation.y = rotY;

    const wMarco = 0.06;
    const profMarco = 0.16;
    const wHoja = (anchoVano - wMarco * 2) / 2;
    const espHoja = 0.042;

    const barraMarco = (sx, sy, sz, px, py, pz) => {
        const m = new THREE.Mesh(geoCubo, matMarco);
        m.scale.set(sx, sy, sz); m.position.set(px, py, pz);
        m.castShadow = true;
        gPuerta.add(m);
        return m;
    };

    barraMarco(wMarco, hPuerta, profMarco, -anchoVano / 2 + wMarco / 2, hPuerta / 2, 0);
    barraMarco(wMarco, hPuerta, profMarco, anchoVano / 2 - wMarco / 2, hPuerta / 2, 0);
    barraMarco(anchoVano, wMarco, profMarco, 0, hPuerta - wMarco / 2, 0);

    if (altoPared > hPuerta) {
        const hDintel = altoPared - hPuerta;
        const dintelSup = new THREE.Mesh(geoCubo, matMarco);
        dintelSup.scale.set(anchoVano, hDintel, profMarco);
        dintelSup.position.set(0, hPuerta + hDintel / 2, 0);
        gPuerta.add(dintelSup);
    }

    const pivIzq = new THREE.Group();
    pivIzq.position.set(-anchoVano / 2 + wMarco, 0, 0);
    const hojaIzqGrp = new THREE.Group();
    const panelMaderaIzq = new THREE.Mesh(geoCubo, matMadera);
    panelMaderaIzq.scale.set(wHoja, hPuerta - wMarco, espHoja);
    panelMaderaIzq.position.set(wHoja / 2, (hPuerta - wMarco) / 2, 0);
    panelMaderaIzq.castShadow = true;
    hojaIzqGrp.add(panelMaderaIzq);
    agregarBisagras(hojaIzqGrp, 0.005, hPuerta - wMarco);
    pivIzq.add(hojaIzqGrp);
    gPuerta.add(pivIzq);

    const pivDer = new THREE.Group();
    pivDer.position.set(anchoVano / 2 - wMarco, 0, 0);
    const hojaDerGrp = new THREE.Group();
    const panelMaderaDer = new THREE.Mesh(geoCubo, matMadera);
    panelMaderaDer.scale.set(wHoja, hPuerta - wMarco, espHoja);
    panelMaderaDer.position.set(-wHoja / 2, (hPuerta - wMarco) / 2, 0);
    panelMaderaDer.castShadow = true;
    hojaDerGrp.add(panelMaderaDer);

    const tapajunta = new THREE.Mesh(geoCubo, matCantoMadera);
    tapajunta.scale.set(0.026, hPuerta - wMarco, espHoja + 0.006);
    tapajunta.position.set(-wHoja + 0.012, (hPuerta - wMarco) / 2, 0);
    tapajunta.userData.noRaycast = true;
    hojaDerGrp.add(tapajunta);

    agregarPicaporteBalancin(hojaDerGrp, -wHoja + 0.08, 1.0);
    agregarBisagras(hojaDerGrp, -0.005, hPuerta - wMarco);

    if (numero) {
        const matNum = obtenerMatBasicConTextura(`num:${numero}`, () => crearTexturaNumero(numero));
        const meshNum = new THREE.Mesh(geoNumDoble, matNum);
        meshNum.position.set(-wHoja * 0.42, 1.84, -espHoja / 2 - 0.002);
        meshNum.rotation.y = Math.PI;
        meshNum.userData.noRaycast = true;
        hojaDerGrp.add(meshNum);
    }

    if (subtexto) {
        const matPlaca = obtenerMatBasicConTextura(`placa:${subtexto}`, () => crearTexturaPlacaIdentificacion(subtexto));
        const meshPlaca = new THREE.Mesh(geoPlacaDoble, matPlaca);
        meshPlaca.position.set(-wHoja * 0.42, 1.68, -espHoja / 2 - 0.002);
        meshPlaca.rotation.y = Math.PI;
        meshPlaca.userData.noRaycast = true;
        hojaDerGrp.add(meshPlaca);
    }

    if (afiche) {
        const matAfiche = obtenerMatBasicConTextura('afiche:financiamiento', () => crearTexturaAfiche('financiamiento'));
        const meshAfiche = new THREE.Mesh(geoAficheDoble, matAfiche);
        meshAfiche.position.set(-wHoja * 0.42, 1.34, -espHoja / 2 - 0.002);
        meshAfiche.rotation.y = Math.PI;
        meshAfiche.userData.noRaycast = true;
        hojaDerGrp.add(meshAfiche);
    }

    pivDer.add(hojaDerGrp);
    gPuerta.add(pivDer);

    if (placaPared) {
        const matPlacaPared = obtenerMatBasicConTextura('placaParedUTN', () => crearTexturaPlacaParedUTN());
        const meshPlacaPared = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22), matPlacaPared);
        meshPlacaPared.position.set(-anchoVano / 2 - 0.28, 1.52, -profMarco / 2 - 0.002);
        meshPlacaPared.rotation.y = Math.PI;
        meshPlacaPared.userData.noRaycast = true;
        gPuerta.add(meshPlacaPared);
    }

    const esRotadoZ = Math.abs(Math.sin(rotY)) > 0.5;
    const anchoCol = esRotadoZ ? 0.30 : anchoVano;
    const profCol = esRotadoZ ? anchoVano : 0.30;
    const col = { x, z, ancho: anchoCol, prof: profCol, alto: hPuerta };

    const pObj = {
        tipo: 'doble_batiente',
        piso,
        nombre: `puerta de ${nombre}`,
        sentido,
        abre: 0,
        meta: 0,
        cx: x,
        cz: z,
        w: anchoVano,
        altoPuerta: hPuerta,
        alto: altoPared,
        grupo: gPuerta,
        pivotIzq: pivIzq,
        pivotDer: pivDer,
        col,
        vel: 2.2
    };

    return { grupo: gPuerta, puertaObj: pObj, col };
}

// =====================================================================
// 2. PUERTA SIMPLE DE MADERA (AULAS TERMINADAS EN 5, GABINETES, SANITARIOS - FOTO 1)
// =====================================================================

export function crearPuertaSimpleMadera({
    piso = 'pb',
    x = 0,
    z = 0,
    rotY = 0,
    anchoVano = 0.90,
    hPuerta = 2.08,
    altoPared = 3.65,
    sentido = 1,
    ladoBisagra = -1,
    nombre = 'Aula',
    numero = null,
    subtexto = null,
    afiche = true,
    tipoAfiche = 'covid'
}) {
    const gPuerta = new THREE.Group();
    gPuerta.position.set(x, 0, z);
    gPuerta.rotation.y = rotY;

    const wMarco = 0.055;
    const profMarco = 0.15;
    const wHoja = anchoVano - wMarco * 2;
    const espHoja = 0.040;

    const barraMarco = (sx, sy, sz, px, py, pz) => {
        const m = new THREE.Mesh(geoCubo, matMarco);
        m.scale.set(sx, sy, sz); m.position.set(px, py, pz);
        m.castShadow = true;
        gPuerta.add(m);
        return m;
    };

    barraMarco(wMarco, hPuerta, profMarco, -anchoVano / 2 + wMarco / 2, hPuerta / 2, 0);
    barraMarco(wMarco, hPuerta, profMarco, anchoVano / 2 - wMarco / 2, hPuerta / 2, 0);
    barraMarco(anchoVano, wMarco, profMarco, 0, hPuerta - wMarco / 2, 0);

    if (altoPared > hPuerta) {
        const hDintel = altoPared - hPuerta;
        const dintelSup = new THREE.Mesh(geoCubo, matMarco);
        dintelSup.scale.set(anchoVano, hDintel, profMarco);
        dintelSup.position.set(0, hPuerta + hDintel / 2, 0);
        gPuerta.add(dintelSup);
    }

    const piv = new THREE.Group();
    const xPiv = ladoBisagra === -1 ? (-anchoVano / 2 + wMarco) : (anchoVano / 2 - wMarco);
    piv.position.set(xPiv, 0, 0);

    const hojaGrp = new THREE.Group();
    const xCentroHoja = ladoBisagra === -1 ? (wHoja / 2) : (-wHoja / 2);

    const panelMadera = new THREE.Mesh(geoCubo, matMadera);
    panelMadera.scale.set(wHoja, hPuerta - wMarco, espHoja);
    panelMadera.position.set(xCentroHoja, (hPuerta - wMarco) / 2, 0);
    panelMadera.castShadow = true;
    hojaGrp.add(panelMadera);

    agregarBisagras(hojaGrp, ladoBisagra === -1 ? 0.005 : -0.005, hPuerta - wMarco);
    const xManija = ladoBisagra === -1 ? (wHoja - 0.08) : (-wHoja + 0.08);
    agregarPicaporteBalancin(hojaGrp, xManija, 1.0);

    if (numero) {
        const matNum = obtenerMatBasicConTextura(`num:${numero}`, () => crearTexturaNumero(numero));
        const meshNum = new THREE.Mesh(geoNumSimple, matNum);
        meshNum.position.set(xCentroHoja, 1.82, -espHoja / 2 - 0.002);
        meshNum.rotation.y = Math.PI;
        meshNum.userData.noRaycast = true;
        hojaGrp.add(meshNum);
    }

    if (subtexto) {
        const matPlaca = obtenerMatBasicConTextura(`placa:${subtexto}`, () => crearTexturaPlacaIdentificacion(subtexto));
        const meshPlaca = new THREE.Mesh(geoPlacaSimple, matPlaca);
        meshPlaca.position.set(xCentroHoja, 1.70, -espHoja / 2 - 0.002);
        meshPlaca.rotation.y = Math.PI;
        meshPlaca.userData.noRaycast = true;
        hojaGrp.add(meshPlaca);
    }

    if (afiche) {
        const matAfiche = obtenerMatBasicConTextura(`afiche:${tipoAfiche}`, () => crearTexturaAfiche(tipoAfiche));
        const meshAfiche = new THREE.Mesh(geoAficheSimple, matAfiche);
        meshAfiche.position.set(xCentroHoja, 1.40, -espHoja / 2 - 0.002);
        meshAfiche.rotation.y = Math.PI;
        meshAfiche.userData.noRaycast = true;
        hojaGrp.add(meshAfiche);
    }

    piv.add(hojaGrp);
    gPuerta.add(piv);

    const esRotadoZ = Math.abs(Math.sin(rotY)) > 0.5;
    const anchoCol = esRotadoZ ? 0.30 : anchoVano;
    const profCol = esRotadoZ ? anchoVano : 0.30;
    const col = { x, z, ancho: anchoCol, prof: profCol, alto: hPuerta };

    const pObj = {
        tipo: 'batiente',
        piso,
        nombre: `puerta de ${nombre}`,
        sentido,
        abre: 0,
        meta: 0,
        cx: x,
        cz: z,
        w: anchoVano,
        altoPuerta: hPuerta,
        alto: altoPared,
        grupo: gPuerta,
        pivot: piv,
        col,
        vel: 2.2
    };

    return { grupo: gPuerta, puertaObj: pObj, col };
}

// =====================================================================
// 3. PUERTA DOBLE VIDRIADA ALUMINIO BLANCO (ASTID / RRII / SUBSUELO - FOTO 3)
// 2 hojas batientes, vinilo esmerilado con franjas horizontales,
// manijones tubulares verticales casi de piso a techo (1.62m) y bocallave central.
// =====================================================================

export function crearPuertaDobleVidrioAluminio({
    piso = 'pb',
    x = 0,
    z = 0,
    rotY = 0,
    anchoVano = 1.35,
    hPuerta = 2.15,
    altoPared = 3.65,
    sentido = -1,
    nombre = 'Área ASTID'
}) {
    const gPuerta = new THREE.Group();
    gPuerta.position.set(x, 0, z);
    gPuerta.rotation.y = rotY;

    const wMarco = 0.055;
    const profMarco = 0.12;
    const wHoja = (anchoVano - wMarco * 2) / 2;
    const espHoja = 0.045;
    const wPerfil = 0.065;
    const hZocalo = 0.12;

    // A. MARCO EXTERIOR
    const barraMarco = (sx, sy, sz, px, py, pz) => {
        const m = new THREE.Mesh(geoCubo, matAluBlanco);
        m.scale.set(sx, sy, sz); m.position.set(px, py, pz);
        m.castShadow = true;
        gPuerta.add(m);
        return m;
    };

    barraMarco(wMarco, hPuerta, profMarco, -anchoVano / 2 + wMarco / 2, hPuerta / 2, 0);
    barraMarco(wMarco, hPuerta, profMarco, anchoVano / 2 - wMarco / 2, hPuerta / 2, 0);
    barraMarco(anchoVano, wMarco, profMarco, 0, hPuerta - wMarco / 2, 0);

    if (altoPared > hPuerta) {
        const hDintel = altoPared - hPuerta;
        const dintelSup = new THREE.Mesh(geoCubo, matAluBlanco);
        dintelSup.scale.set(anchoVano, hDintel, profMarco);
        dintelSup.position.set(0, hPuerta + hDintel / 2, 0);
        gPuerta.add(dintelSup);
    }

    const texVinilo = crearTexturaViniloEsmerilado();
    const matVinilo = new THREE.MeshStandardMaterial({
        map: texVinilo,
        transparent: true,
        roughness: 0.45,
        metalness: 0.0,
        depthWrite: false,
        side: THREE.DoubleSide
    });

    const geoManijon = new THREE.CylinderGeometry(0.016, 0.016, 1.62, 16);
    const geoSoporteMan = new THREE.CylinderGeometry(0.010, 0.010, 0.036, 12);

    const crearHojaVidriada = (lado) => {
        const piv = new THREE.Group();
        const xPiv = lado === -1 ? (-anchoVano / 2 + wMarco) : (anchoVano / 2 - wMarco);
        piv.position.set(xPiv, 0, 0);

        const hojaGrp = new THREE.Group();
        const cX = lado === -1 ? (wHoja / 2) : (-wHoja / 2);
        const xBordeLibre = lado === -1 ? (wHoja - wPerfil / 2) : (-wHoja + wPerfil / 2);
        const xBordeBisagra = lado === -1 ? (wPerfil / 2) : (-wPerfil / 2);

        const barraH = (sx, sy, sz, lx, ly, lz = 0) => {
            const m = new THREE.Mesh(geoCubo, matAluBlanco);
            m.scale.set(sx, sy, sz); m.position.set(lx, ly, lz);
            m.castShadow = true;
            hojaGrp.add(m);
            return m;
        };

        // Largueros verticales
        barraH(wPerfil, hPuerta - wMarco, espHoja, xBordeBisagra, (hPuerta - wMarco) / 2);
        barraH(wPerfil, hPuerta - wMarco, espHoja, xBordeLibre, (hPuerta - wMarco) / 2);
        // Cabezal y zócalo inferior
        barraH(wHoja, wPerfil, espHoja, cX, hPuerta - wMarco - wPerfil / 2);
        barraH(wHoja, hZocalo, espHoja, cX, hZocalo / 2);

        // Vidrio transparente
        const wVidrio = wHoja - wPerfil * 2 + 0.02;
        const hVidrio = hPuerta - wMarco - wPerfil - hZocalo + 0.02;
        const yVidrio = hZocalo + hVidrio / 2 - 0.01;

        const mVidrio = new THREE.Mesh(new THREE.BoxGeometry(wVidrio, hVidrio, 0.012), matVidrioTransp);
        mVidrio.position.set(cX, yVidrio, 0);
        hojaGrp.add(mVidrio);

        // Vinilo esmerilado con diseño de franjas de la foto
        const mVinilo = new THREE.Mesh(new THREE.PlaneGeometry(wVidrio, hVidrio), matVinilo);
        mVinilo.position.set(cX, yVidrio, 0.007);
        hojaGrp.add(mVinilo);

        const mVinilo2 = new THREE.Mesh(new THREE.PlaneGeometry(wVidrio, hVidrio), matVinilo);
        mVinilo2.position.set(cX, yVidrio, -0.007);
        mVinilo2.rotation.y = Math.PI;
        hojaGrp.add(mVinilo2);

        // Manijón tubular vertical casi de piso a techo (1.62m)
        const xMan = lado === -1 ? (wHoja - 0.038) : (-wHoja + 0.038);
        const yManCentro = 1.05;

        for (const sZ of [-0.040, 0.040]) {
            const mBarra = new THREE.Mesh(geoManijon, matManijonAlu);
            mBarra.position.set(xMan, yManCentro, sZ);
            mBarra.castShadow = true;
            hojaGrp.add(mBarra);

            for (const dy of [-0.60, 0.60]) {
                const sop = new THREE.Mesh(geoSoporteMan, matManijonAlu);
                sop.position.set(xMan, yManCentro + dy, sZ * 0.5);
                sop.rotation.x = Math.PI / 2;
                hojaGrp.add(sop);
            }
        }

        // Bocallave central ovalada negra
        const mBoca = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 14), matBisagraNegra);
        mBoca.rotation.x = Math.PI / 2;
        mBoca.position.set(xBordeLibre, 1.00, 0);
        hojaGrp.add(mBoca);

        // 3 bisagras negras
        const xBisagra = lado === -1 ? 0.004 : -0.004;
        const geoBisagraNegra = new THREE.CylinderGeometry(0.009, 0.009, 0.07, 12);
        for (const yB of [0.25, (hPuerta - wMarco) / 2, hPuerta - wMarco - 0.25]) {
            const b = new THREE.Mesh(geoBisagraNegra, matBisagraNegra);
            b.position.set(xBisagra, yB, 0);
            hojaGrp.add(b);
        }

        piv.add(hojaGrp);
        gPuerta.add(piv);
        return { piv, hojaGrp };
    };

    const hojaIzq = crearHojaVidriada(-1);
    const hojaDer = crearHojaVidriada(1);

    const esRotadoZ = Math.abs(Math.sin(rotY)) > 0.5;
    const anchoCol = esRotadoZ ? 0.30 : anchoVano;
    const profCol = esRotadoZ ? anchoVano : 0.30;
    const col = { x, z, ancho: anchoCol, prof: profCol, alto: hPuerta };

    const pObj = {
        tipo: 'doble_batiente',
        piso,
        nombre: `puerta de ${nombre}`,
        sentido,
        abre: 0,
        meta: 0,
        cx: x,
        cz: z,
        w: anchoVano,
        altoPuerta: hPuerta,
        alto: altoPared,
        grupo: gPuerta,
        pivotIzq: hojaIzq.piv,
        pivotDer: hojaDer.piv,
        col,
        vel: 2.2
    };

    return { grupo: gPuerta, puertaObj: pObj, col };
}

// =====================================================================
// 4. PUERTA SIMPLE VIDRIADA CON MARCO DE ALUMINIO BLANCO (ASTID / RRII)
// 1 hoja batiente de cristal, vinilo esmerilado con franjas horizontales,
// manijón tubular vertical de piso a techo y abre hacia adentro de la oficina.
// =====================================================================

export function crearPuertaSimpleVidrioAluminio({
    piso = 'pb',
    x = 0,
    z = 0,
    rotY = 0,
    anchoVano = 0.90,
    hPuerta = 2.15,
    altoPared = 3.65,
    sentido = 1,
    ladoBisagra = -1,
    nombre = 'Área ASTID',
    texto = null,
    subtexto = null
}) {
    const gPuerta = new THREE.Group();
    gPuerta.position.set(x, 0, z);
    gPuerta.rotation.y = rotY;

    const wMarco = 0.055;
    const profMarco = 0.12;
    const wHoja = anchoVano - wMarco * 2;
    const espHoja = 0.045;
    const wPerfil = 0.065;
    const hZocalo = 0.12;

    const barraMarco = (sx, sy, sz, px, py, pz) => {
        const m = new THREE.Mesh(geoCubo, matAluBlanco);
        m.scale.set(sx, sy, sz); m.position.set(px, py, pz);
        m.castShadow = true;
        gPuerta.add(m);
        return m;
    };

    barraMarco(wMarco, hPuerta, profMarco, -anchoVano / 2 + wMarco / 2, hPuerta / 2, 0);
    barraMarco(wMarco, hPuerta, profMarco, anchoVano / 2 - wMarco / 2, hPuerta / 2, 0);
    barraMarco(anchoVano, wMarco, profMarco, 0, hPuerta - wMarco / 2, 0);

    if (altoPared > hPuerta) {
        const hDintel = altoPared - hPuerta;
        const dintelSup = new THREE.Mesh(geoCubo, matAluBlanco);
        dintelSup.scale.set(anchoVano, hDintel, profMarco);
        dintelSup.position.set(0, hPuerta + hDintel / 2, 0);
        gPuerta.add(dintelSup);
    }

    const texVinilo = crearTexturaViniloEsmerilado(texto, subtexto);
    const matVinilo = new THREE.MeshStandardMaterial({
        map: texVinilo,
        transparent: true,
        roughness: 0.45,
        metalness: 0.0,
        depthWrite: false,
        side: THREE.DoubleSide
    });

    const geoManijon = new THREE.CylinderGeometry(0.016, 0.016, 1.62, 16);
    const geoSoporteMan = new THREE.CylinderGeometry(0.010, 0.010, 0.036, 12);

    const piv = new THREE.Group();
    const xPiv = ladoBisagra === -1 ? (-anchoVano / 2 + wMarco) : (anchoVano / 2 - wMarco);
    piv.position.set(xPiv, 0, 0);

    const hojaGrp = new THREE.Group();
    const cX = ladoBisagra === -1 ? (wHoja / 2) : (-wHoja / 2);
    const xBordeLibre = ladoBisagra === -1 ? (wHoja - wPerfil / 2) : (-wHoja + wPerfil / 2);
    const xBordeBisagra = ladoBisagra === -1 ? (wPerfil / 2) : (-wPerfil / 2);

    const barraH = (sx, sy, sz, lx, ly, lz = 0) => {
        const m = new THREE.Mesh(geoCubo, matAluBlanco);
        m.scale.set(sx, sy, sz); m.position.set(lx, ly, lz);
        m.castShadow = true;
        hojaGrp.add(m);
        return m;
    };

    // Largueros verticales
    barraH(wPerfil, hPuerta - wMarco, espHoja, xBordeBisagra, (hPuerta - wMarco) / 2);
    barraH(wPerfil, hPuerta - wMarco, espHoja, xBordeLibre, (hPuerta - wMarco) / 2);
    // Cabezal y zócalo inferior
    barraH(wHoja, wPerfil, espHoja, cX, hPuerta - wMarco - wPerfil / 2);
    barraH(wHoja, hZocalo, espHoja, cX, hZocalo / 2);

    // Vidrio transparente
    const wVidrio = wHoja - wPerfil * 2 + 0.02;
    const hVidrio = hPuerta - wMarco - wPerfil - hZocalo + 0.02;
    const yVidrio = hZocalo + hVidrio / 2 - 0.01;

    const mVidrio = new THREE.Mesh(new THREE.BoxGeometry(wVidrio, hVidrio, 0.012), matVidrioTransp);
    mVidrio.position.set(cX, yVidrio, 0);
    hojaGrp.add(mVidrio);

    // Vinilo esmerilado con diseño de franjas
    const mVinilo = new THREE.Mesh(new THREE.PlaneGeometry(wVidrio, hVidrio), matVinilo);
    mVinilo.position.set(cX, yVidrio, 0.007);
    hojaGrp.add(mVinilo);

    const mVinilo2 = new THREE.Mesh(new THREE.PlaneGeometry(wVidrio, hVidrio), matVinilo);
    mVinilo2.position.set(cX, yVidrio, -0.007);
    mVinilo2.rotation.y = Math.PI;
    hojaGrp.add(mVinilo2);

    // Manijón tubular vertical de 1.62m de alto en el borde libre
    const xMan = ladoBisagra === -1 ? (wHoja - 0.038) : (-wHoja + 0.038);
    const yManCentro = 1.05;

    for (const sZ of [-0.040, 0.040]) {
        const mBarra = new THREE.Mesh(geoManijon, matManijonAlu);
        mBarra.position.set(xMan, yManCentro, sZ);
        mBarra.castShadow = true;
        hojaGrp.add(mBarra);

        for (const dy of [-0.60, 0.60]) {
            const sop = new THREE.Mesh(geoSoporteMan, matManijonAlu);
            sop.position.set(xMan, yManCentro + dy, sZ * 0.5);
            sop.rotation.x = Math.PI / 2;
            hojaGrp.add(sop);
        }
    }

    // Bocallave ovalada negra
    const mBoca = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 14), matBisagraNegra);
    mBoca.rotation.x = Math.PI / 2;
    mBoca.position.set(xBordeLibre, 1.00, 0);
    hojaGrp.add(mBoca);

    // 3 bisagras negras
    const xBisagra = ladoBisagra === -1 ? 0.004 : -0.004;
    const geoBisagraNegra = new THREE.CylinderGeometry(0.009, 0.009, 0.07, 12);
    for (const yB of [0.25, (hPuerta - wMarco) / 2, hPuerta - wMarco - 0.25]) {
        const b = new THREE.Mesh(geoBisagraNegra, matBisagraNegra);
        b.position.set(xBisagra, yB, 0);
        hojaGrp.add(b);
    }

    piv.add(hojaGrp);
    gPuerta.add(piv);

    const esRotadoZ = Math.abs(Math.sin(rotY)) > 0.5;
    const anchoCol = esRotadoZ ? 0.30 : anchoVano;
    const profCol = esRotadoZ ? anchoVano : 0.30;
    const col = { x, z, ancho: anchoCol, prof: profCol, alto: hPuerta };

    const pObj = {
        tipo: 'batiente',
        piso,
        nombre: `puerta de ${nombre}`,
        sentido,
        abre: 0,
        meta: 0,
        cx: x,
        cz: z,
        w: anchoVano,
        altoPuerta: hPuerta,
        alto: altoPared,
        grupo: gPuerta,
        pivot: piv,
        col,
        vel: 2.2
    };

    return { grupo: gPuerta, puertaObj: pObj, col };
}

// =====================================================================
// 5. MAMPARA VIDRIADA CON PERFILERÍA DE ALUMINIO BLANCO Y VINILO ESMERILADO
// Continúa el lenguaje arquitectónico y patrón de las puertas vidriadas (Foto 3)
// =====================================================================

export function crearMamparaVidrioAluminio({
    piso = 'pb',
    x1, y1, x2, y2,
    pxAMundo,
    altoPared = 3.65,
    hTransom = 2.15,
    wMarco = 0.055,
    profMarco = 0.12,
    wPerfil = 0.065,
    hZocalo = 0.12,
    nModulos = null
}) {
    const a = pxAMundo(piso, x1, y1);
    const b = pxAMundo(piso, x2, y2);
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const L = Math.hypot(dx, dz);
    if (L < 0.2) return null;

    const ang = -Math.atan2(dz, dx);
    const cx = (a.x + b.x) / 2;
    const cz = (a.z + b.z) / 2;

    const gMampara = new THREE.Group();
    gMampara.position.set(cx, 0, cz);
    gMampara.rotation.y = ang;

    const barra = (sx, sy, sz, lx, ly, lz = 0) => {
        const m = new THREE.Mesh(geoCubo, matAluBlanco);
        m.scale.set(sx, sy, sz);
        m.position.set(lx, ly, lz);
        m.castShadow = true;
        gMampara.add(m);
        return m;
    };

    // 1. Perfilería perimetral (aluminio blanco esmaltado)
    // Zócalo inferior
    barra(L, hZocalo, profMarco, 0, hZocalo / 2);
    // Travesaño horizontal intermedio alineado con el cabezal de las puertas
    barra(L, wMarco, profMarco, 0, hTransom - wMarco / 2);
    // Dintel superior en cielorraso
    barra(L, wMarco, profMarco, 0, altoPared - wMarco / 2);
    // Jambas de cierre en los dos extremos
    barra(wMarco, altoPared, profMarco, -L / 2 + wMarco / 2, altoPared / 2);
    barra(wMarco, altoPared, profMarco, L / 2 - wMarco / 2, altoPared / 2);

    // 2. Modulación de paños
    const numMod = nModulos || Math.max(1, Math.round(L / 0.95));
    const wMod = L / numMod;

    // Parantes verticales intermedios (mullions)
    for (let i = 1; i < numMod; i++) {
        const xParante = -L / 2 + i * wMod;
        barra(wPerfil, altoPared, profMarco, xParante, altoPared / 2);
    }

    // Textura y material de vinilo esmerilado idéntico al de las puertas
    const texVinilo = crearTexturaViniloEsmerilado();
    const matVinilo = new THREE.MeshStandardMaterial({
        map: texVinilo,
        transparent: true,
        roughness: 0.45,
        metalness: 0.0,
        depthWrite: false,
        side: THREE.DoubleSide
    });

    const hVidrioBajo = hTransom - wMarco - hZocalo;
    const yVidrioBajo = hZocalo + hVidrioBajo / 2;
    const hVidrioAlto = altoPared - wMarco - hTransom;
    const yVidrioAlto = hTransom + hVidrioAlto / 2;

    for (let i = 0; i < numMod; i++) {
        const xCenMod = -L / 2 + (i + 0.5) * wMod;
        const wVidrioMod = wMod - wPerfil + 0.01;

        // Vidrio inferior
        const mVidrioBajo = new THREE.Mesh(
            new THREE.BoxGeometry(wVidrioMod, hVidrioBajo, 0.012),
            matVidrioTransp
        );
        mVidrioBajo.position.set(xCenMod, yVidrioBajo, 0);
        gMampara.add(mVidrioBajo);

        // Vinilo esmerilado con el patrón de franjas de las puertas (doble faz)
        const mVinilo1 = new THREE.Mesh(
            new THREE.PlaneGeometry(wVidrioMod, hVidrioBajo),
            matVinilo
        );
        mVinilo1.position.set(xCenMod, yVidrioBajo, 0.007);
        gMampara.add(mVinilo1);

        const mVinilo2 = new THREE.Mesh(
            new THREE.PlaneGeometry(wVidrioMod, hVidrioBajo),
            matVinilo
        );
        mVinilo2.position.set(xCenMod, yVidrioBajo, -0.007);
        mVinilo2.rotation.y = Math.PI;
        gMampara.add(mVinilo2);

        // Banderola superior transparente hasta el cielorraso
        if (hVidrioAlto > 0.05) {
            const mVidrioAlto = new THREE.Mesh(
                new THREE.BoxGeometry(wVidrioMod, hVidrioAlto, 0.012),
                matVidrioTransp
            );
            mVidrioAlto.position.set(xCenMod, yVidrioAlto, 0);
            gMampara.add(mVidrioAlto);
        }
    }

    return { grupo: gMampara, cx, cz, L, alto: altoPared };
}

// =====================================================================
// 6. PUERTA VIDRIADA DE ALUMINIO ALUAR A30 AL BALCÓN CUBIERTO (915, 925, 935)
// Hoja batiente de piso a 2,10 m con vidrio transparente + banderola fija
// vidriada hasta 2,50 m (según Corte A-A) + dintel de mampostería revocada.
// =====================================================================

export function crearPuertaVidriadaBalcon({
    piso = '1p',
    x = 0,
    z = 0,
    rotY = 0,
    anchoVano = 0.95,
    hPuerta = 2.10,
    hTopCarp = 2.50,
    altoPared = 3.65,
    sentido = -1,
    ladoBisagra = -1,
    nombre = 'puerta vidriada al Balcón cubierto',
    matMuro = null
}) {
    const gPuerta = new THREE.Group();
    gPuerta.position.set(x, 0, z);
    gPuerta.rotation.y = rotY;

    const wMarco = 0.046;
    const profMarco = 0.255;   // Cubre el muro exterior de ~0,24 m con 0,7 cm de vuelo a cada lado
    const profMuro = 0.240;
    const wHoja = anchoVano - wMarco * 2;
    const espHoja = 0.046;
    const wPerfil = 0.062;
    const hZocalo = 0.15;

    const barraMarco = (sx, sy, sz, px, py, pz = 0) => {
        const m = new THREE.Mesh(geoCubo, matAluA30);
        m.scale.set(sx, sy, sz);
        m.position.set(px, py, pz);
        m.castShadow = true;
        gPuerta.add(m);
        return m;
    };

    // Jambas enterizas de piso a tope de banderola (0 a 2,50 m), travesaño de 2,10 m, cabezal de 2,50 m y umbral bajo
    barraMarco(wMarco, hTopCarp, profMarco, -anchoVano / 2 + wMarco / 2, hTopCarp / 2);
    barraMarco(wMarco, hTopCarp, profMarco,  anchoVano / 2 - wMarco / 2, hTopCarp / 2);
    barraMarco(anchoVano, wMarco, profMarco, 0, hPuerta);
    barraMarco(anchoVano, wMarco, profMarco, 0, hTopCarp - wMarco / 2);
    barraMarco(anchoVano, 0.008, profMarco, 0, 0.004);   // Umbral metálico al ras del piso (sin antepecho)

    // Banderola superior fija vidriada (2,10 m a 2,50 m, alineada con las ventanas del Corte A-A)
    const hBand = hTopCarp - hPuerta - wMarco;
    if (hBand > 0.08) {
        const yBand = hPuerta + wMarco / 2 + hBand / 2;
        const wBand = anchoVano - wMarco * 2;
        const fB = 0.028;
        barraMarco(wBand, fB, 0.06, 0, yBand - hBand / 2 + fB / 2);
        barraMarco(wBand, fB, 0.06, 0, yBand + hBand / 2 - fB / 2);
        barraMarco(fB, hBand, 0.06, -wBand / 2 + fB / 2, yBand);
        barraMarco(fB, hBand, 0.06,  wBand / 2 - fB / 2, yBand);

        const vidBand = new THREE.Mesh(geoCubo, matVidrioBalcon);
        vidBand.scale.set(wBand - fB * 1.5, hBand - fB * 1.5, 0.012);
        vidBand.position.set(0, yBand, 0);
        gPuerta.add(vidBand);
    }

    // Dintel de mampostería revocada de 2,50 m hasta el cielorraso (enrasado con el muro contiguo)
    if (altoPared > hTopCarp + 0.02) {
        const hDintel = altoPared - hTopCarp;
        const dintelMuro = new THREE.Mesh(geoCubo, matMuro || matMarco);
        dintelMuro.scale.set(anchoVano, hDintel, profMuro);
        dintelMuro.position.set(0, hTopCarp + hDintel / 2, 0);
        dintelMuro.castShadow = true;
        dintelMuro.receiveShadow = true;
        dintelMuro.userData.noRaycast = true;
        gPuerta.add(dintelMuro);
    }

    // Hoja batiente vidriada (0 a 2,10 m)
    const piv = new THREE.Group();
    const xPiv = ladoBisagra === -1 ? (-anchoVano / 2 + wMarco) : (anchoVano / 2 - wMarco);
    piv.position.set(xPiv, 0, 0);

    const hojaGrp = new THREE.Group();
    const hHoja = hPuerta - wMarco / 2;
    const cX = ladoBisagra === -1 ? (wHoja / 2) : (-wHoja / 2);
    const xBordeBisagra = ladoBisagra === -1 ? (wPerfil / 2) : (-wPerfil / 2);
    const xBordeLibre = ladoBisagra === -1 ? (wHoja - wPerfil / 2) : (-wHoja + wPerfil / 2);

    const barraHoja = (sx, sy, sz, lx, ly, lz = 0) => {
        const m = new THREE.Mesh(geoCubo, matAluA30);
        m.scale.set(sx, sy, sz);
        m.position.set(lx, ly, lz);
        m.castShadow = true;
        hojaGrp.add(m);
        return m;
    };

    // Bastidor perimetral de aluminio + zócalo inferior + travesaño intermedio a 0,98 m
    const yTrav = 0.98;
    barraHoja(wPerfil, hHoja, espHoja, xBordeBisagra, hHoja / 2);
    barraHoja(wPerfil, hHoja, espHoja, xBordeLibre, hHoja / 2);
    barraHoja(wHoja, wPerfil, espHoja, cX, hHoja - wPerfil / 2);
    barraHoja(wHoja, hZocalo, espHoja, cX, hZocalo / 2);
    barraHoja(wHoja - wPerfil * 1.6, 0.050, espHoja, cX, yTrav);

    // Paño completo de vidrio transparente (deja ver el piso y la reja del Balcón cubierto)
    const wVid = Math.max(0.15, wHoja - wPerfil * 2 + 0.016);
    const hVid = Math.max(0.20, hHoja - wPerfil - hZocalo + 0.016);
    const yVid = hZocalo + hVid / 2 - 0.008;
    const mVidrio = new THREE.Mesh(geoCubo, matVidrioBalcon);
    mVidrio.scale.set(wVid, hVid, 0.014);
    mVidrio.position.set(cX, yVid, 0);
    hojaGrp.add(mVidrio);

    // Herrajes a ambos lados (interior del gabinete y exterior desde el Balcón cubierto)
    agregarBisagras(hojaGrp, ladoBisagra === -1 ? 0.005 : -0.005, hHoja);
    const xManija = ladoBisagra === -1 ? (wHoja - wPerfil * 0.52) : (-wHoja + wPerfil * 0.52);
    agregarPicaporteBalancin(hojaGrp, xManija, yTrav);

    piv.add(hojaGrp);
    gPuerta.add(piv);

    const esRotadoZ = Math.abs(Math.sin(rotY)) > 0.5;
    const anchoCol = esRotadoZ ? 0.28 : anchoVano;
    const profCol = esRotadoZ ? anchoVano : 0.28;
    const col = { x, z, ancho: anchoCol, prof: profCol, alto: hPuerta };

    const pObj = {
        tipo: 'batiente',
        piso,
        nombre,
        sentido,
        abre: 0,
        meta: 0,
        cx: x,
        cz: z,
        w: anchoVano,
        altoPuerta: hPuerta,
        alto: altoPared,
        grupo: gPuerta,
        pivot: piv,
        col,
        vel: 2.2
    };

    return { grupo: gPuerta, puertaObj: pObj, col };
}

// =====================================================================
// REGISTRO DE TODAS LAS PUERTAS DEL EDIFICIO (SUBSUELO, PB, 1°, 2° Y 3°)
// =====================================================================

export function construirPuertasEdificio({
    pxAMundo,
    grupos,
    puertasInteractivas,
    mallasPuertas,
    colisionPuertas,
    PISOS,
    ventanas = null,
    matPared = null
}) {
    const altoPB = PISOS.pb.alto;
    const altoSubsuelo = PISOS.subsuelo.alto;

    const registrarPuerta = (res, pisoKey) => {
        const { grupo, puertaObj, col } = res;
        if (grupos[pisoKey]) grupos[pisoKey].add(grupo);
        puertasInteractivas.push(puertaObj);

        if (!colisionPuertas[pisoKey]) colisionPuertas[pisoKey] = [];
        colisionPuertas[pisoKey].push(col);

        const reg = (o) => {
            if ((o.isMesh || o.isLineSegments) && !o.userData.noRaycast) {
                o.userData.puerta = puertaObj;
                mallasPuertas.push(o);
            }
            if (o.children) o.children.forEach(reg);
        };
        reg(grupo);
    };

    // -----------------------------------------------------------------
    // 1. ACCESO GENERAL A ASTID E INTERNACIONALES (PUERTA DOBLE VIDRIADA - FOTO 3)
    // Desde el Hall principal hacia el pasillo distribuidor de ambas áreas
    // -----------------------------------------------------------------
    const posAccesoAstidRRII = pxAMundo('pb', 944, 626);
    const pAccesoAstidRRII = crearPuertaDobleVidrioAluminio({
        piso: 'pb',
        x: posAccesoAstidRRII.x,
        z: posAccesoAstidRRII.z,
        rotY: Math.PI / 2,                 // Muro vertical a lo largo de Z
        anchoVano: 1.82,
        hPuerta: 2.15,
        altoPared: altoPB,
        sentido: -1,                       // Abre hacia afuera (hacia el Hall principal)
        nombre: 'Acceso a ASTID y Relaciones Internacionales'
    });
    registrarPuerta(pAccesoAstidRRII, 'pb');

    // -----------------------------------------------------------------
    // 2. ENTRADA INDIVIDUAL A ÁREA ASTID (PUERTA SIMPLE VIDRIADA - FOTO 3)
    // Desde el pasillo distribuidor hacia el norte, abre hacia adentro de ASTID
    // -----------------------------------------------------------------
    const posAstid = pxAMundo('pb', 970, 570);
    const pAstid = crearPuertaSimpleVidrioAluminio({
        piso: 'pb',
        x: posAstid.x,
        z: posAstid.z,
        rotY: 0,                           // Muro horizontal
        anchoVano: 0.90,
        hPuerta: 2.15,
        altoPared: altoPB,
        sentido: 1,                        // Abre hacia adentro de la oficina ASTID (-Z)
        ladoBisagra: -1,
        nombre: 'Área ASTID',
        texto: 'ASTID',
        subtexto: 'Servicios TID'
    });
    registrarPuerta(pAstid, 'pb');

    // -----------------------------------------------------------------
    // 3. ENTRADA INDIVIDUAL A RELACIONES INTERNACIONALES (PUERTA SIMPLE VIDRIADA - FOTO 3)
    // Desde el pasillo distribuidor hacia el sur, abre hacia adentro de RRII
    // -----------------------------------------------------------------
    const posRRII = pxAMundo('pb', 970, 682);
    const pRRII = crearPuertaSimpleVidrioAluminio({
        piso: 'pb',
        x: posRRII.x,
        z: posRRII.z,
        rotY: 0,                           // Muro horizontal
        anchoVano: 0.90,
        hPuerta: 2.15,
        altoPared: altoPB,
        sentido: -1,                       // Abre hacia adentro de Relaciones Internacionales (+Z)
        ladoBisagra: -1,
        nombre: 'Relaciones Internacionales',
        texto: 'RRII',
        subtexto: 'Relaciones Internacionales'
    });
    registrarPuerta(pRRII, 'pb');

    // -----------------------------------------------------------------
    // 4. PUERTA DOBLE [900] - DIRECCIÓN ÁREA FÍSICA (FOTO 2)
    // -----------------------------------------------------------------
    const pos900 = pxAMundo('pb', 480, 684);
    const pDoble900 = crearPuertaDobleMadera({
        piso: 'pb',
        x: pos900.x,
        z: pos900.z,
        rotY: 0,
        anchoVano: 1.68,
        hPuerta: 2.10,
        altoPared: altoPB,
        sentido: -1,
        nombre: 'Dirección Área Física',
        numero: '900',
        subtexto: 'Dirección Área Física',
        placaPared: true,
        afiche: true
    });
    registrarPuerta(pDoble900, 'pb');

    // -----------------------------------------------------------------
    // 4. PUERTAS SIMPLES DE MADERA - SANITARIOS PB (FOTO 1)
    // -----------------------------------------------------------------
    const posSan1 = pxAMundo('pb', 358, 451);
    const pSan1 = crearPuertaSimpleMadera({
        piso: 'pb',
        x: posSan1.x,
        z: posSan1.z,
        rotY: Math.PI / 2,
        anchoVano: 0.88,
        hPuerta: 2.08,
        altoPared: altoPB,
        sentido: 1,
        ladoBisagra: -1,
        nombre: 'Sanitarios Planta Baja',
        subtexto: 'Sanitarios',
        afiche: true,
        tipoAfiche: 'covid'
    });
    registrarPuerta(pSan1, 'pb');

    const posSan2 = pxAMundo('pb', 358, 623);
    const pSan2 = crearPuertaSimpleMadera({
        piso: 'pb',
        x: posSan2.x,
        z: posSan2.z,
        rotY: Math.PI / 2,
        anchoVano: 0.88,
        hPuerta: 2.08,
        altoPared: altoPB,
        sentido: 1,
        ladoBisagra: -1,
        nombre: 'Sanitarios Planta Baja',
        subtexto: 'Sanitarios',
        afiche: true,
        tipoAfiche: 'covid'
    });
    registrarPuerta(pSan2, 'pb');

    const posSanDisc = pxAMundo('pb', 877, 747);
    const pSanDisc = crearPuertaSimpleMadera({
        piso: 'pb',
        x: posSanDisc.x,
        z: posSanDisc.z,
        rotY: 0,
        anchoVano: 0.88,
        hPuerta: 2.08,
        altoPared: altoPB,
        sentido: 1,
        ladoBisagra: -1,
        nombre: 'Sanitario Accesible',
        subtexto: 'Accesible',
        afiche: true,
        tipoAfiche: 'covid'
    });
    registrarPuerta(pSanDisc, 'pb');

    // -----------------------------------------------------------------
    // 5. PUERTA DOBLE DE MADERA - DEPTO. DE FÍSICA NORTE
    // -----------------------------------------------------------------
    const posFisicaNorte = pxAMundo('pb', 476, 418);
    const pFisicaNorte = crearPuertaDobleMadera({
        piso: 'pb',
        x: posFisicaNorte.x,
        z: posFisicaNorte.z,
        rotY: Math.PI,                     // Cartel hacia el Hall principal (+Z)
        anchoVano: 1.54,
        hPuerta: 2.10,
        altoPared: altoPB,
        sentido: 1,                        // Abre hacia adentro del laboratorio (-Z)
        nombre: 'Laboratorio / Depto. de Física Norte',
        numero: 'PB-1',
        subtexto: 'Departamento de Física',
        placaPared: false,
        afiche: true
    });
    registrarPuerta(pFisicaNorte, 'pb');

    // -----------------------------------------------------------------
    // 6. PUERTA DOBLE VIDRIADA - ACCESO AL SUBSUELO DE FÍSICA (PLANTA BAJA - FOTO 3)
    // Ubicación: Boca de entrada a la escalera que baja al subsuelo en Planta Baja (x: 619, y: 718)
    // Se ubica exactamente entre la pared divisoria central y el Depto. de Física [900]
    // -----------------------------------------------------------------
    const posBajaSub = pxAMundo('pb', 619, 718);
    const pSubFisica = crearPuertaDobleVidrioAluminio({
        piso: 'pb',
        x: posBajaSub.x,
        z: posBajaSub.z,
        rotY: 0,
        anchoVano: 1.72,
        hPuerta: 2.15,
        altoPared: altoPB,
        sentido: 1,                        // Abre hacia adentro de la escalera (hacia el sur)
        nombre: 'Acceso a Escalera del Subsuelo'
    });
    registrarPuerta(pSubFisica, 'pb');

    // -----------------------------------------------------------------
    // 7. MAMPARA VIDRIADA DEL HALL DE INGRESO (SEPARADOR HALL / ÁREA ASTID)
    // Extiende el patrón de las puertas vidriadas (Foto 3) con sus franjas
    // horizontales y perfilería de aluminio blanco por todo el frente del hall
    // -----------------------------------------------------------------
    const resMamparaHall = crearMamparaVidrioAluminio({
        piso: 'pb',
        x1: 942, y1: 348,
        x2: 942, y2: 566,
        pxAMundo,
        altoPared: altoPB,
        hTransom: 2.15,
        nModulos: 4
    });
    if (resMamparaHall && grupos.pb) {
        grupos.pb.add(resMamparaHall.grupo);
        if (ventanas) {
            ventanas.push({
                tipo: 'reja',
                x: resMamparaHall.cx,
                z: resMamparaHall.cz,
                alto: altoPB,
                grupo: resMamparaHall.grupo
            });
        }
    }

    // Mampara frontal este de ASTID (sobre la galería este / patio)
    const resMamparaFrente = crearMamparaVidrioAluminio({
        piso: 'pb',
        x1: 1283, y1: 262,
        x2: 1283, y2: 620,
        pxAMundo,
        altoPared: altoPB,
        hTransom: 2.15,
        nModulos: 6
    });
    if (resMamparaFrente && grupos.pb) {
        grupos.pb.add(resMamparaFrente.grupo);
        if (ventanas) {
            ventanas.push({
                tipo: 'reja',
                x: resMamparaFrente.cx,
                z: resMamparaFrente.cz,
                alto: altoPB,
                grupo: resMamparaFrente.grupo
            });
        }
    }

    // -----------------------------------------------------------------
    // 8. ACCESORIOS MURALES Y SEÑALÉTICA INSTITUCIONAL EN PLANTA BAJA
    // (Cartelera informativa con afiches, extintores IRAM, señalética y placa)
    // -----------------------------------------------------------------
    if (grupos.pb) {
        // A. Cartelera mural de avisos en la pared oeste del Hall
        const posCartel = pxAMundo('pb', 424, 520);
        const cartelera = crearCarteleraMural({ w: 2.2, h: 1.15 });
        cartelera.position.set(posCartel.x + 0.05, 1.55, posCartel.z);
        cartelera.rotation.y = Math.PI / 2;
        grupos.pb.add(cartelera);

        // B. Placa de señalética direccional institucional al lado del acceso a ASTID/RRII
        const posSena = pxAMundo('pb', 940, 700);
        const senaletica = crearPlacaSenaleticaPared();
        senaletica.position.set(posSena.x - 0.04, 1.65, posSena.z);
        senaletica.rotation.y = -Math.PI / 2;
        grupos.pb.add(senaletica);

        // C. Extintor matafuegos reglamentario IRAM en Hall (cerca de la escalera)
        const posExtHall = pxAMundo('pb', 672, 684);
        const extHall = crearMatafuegosPared();
        extHall.position.set(posExtHall.x, 1.30, posExtHall.z - 0.05);
        extHall.rotation.y = 0;
        grupos.pb.add(extHall);

        // D. Extintor matafuegos reglamentario IRAM en pasillo ASTID / RRII
        const posExtAstid = pxAMundo('pb', 994, 626);
        const extAstid = crearMatafuegosPared();
        extAstid.position.set(posExtAstid.x - 0.05, 1.30, posExtAstid.z);
        extAstid.rotation.y = -Math.PI / 2;
        grupos.pb.add(extAstid);

        // E. Placa conmemorativa de acero/bronce UTN FRC Edificio Possetto
        const posPlacaUTN = pxAMundo('pb', 424, 650);
        const grpPlaca = new THREE.Group();
        grpPlaca.name = 'placaConmemorativaUTN';
        const matPlaca = new THREE.MeshStandardMaterial({
            map: crearTexturaPlacaParedUTN(),
            roughness: 0.25,
            metalness: 0.85
        });
        const mPlaca = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.55), matPlaca);
        mPlaca.position.z = 0.015;
        grpPlaca.add(mPlaca);
        grpPlaca.position.set(posPlacaUTN.x + 0.05, 1.60, posPlacaUTN.z);
        grpPlaca.rotation.y = Math.PI / 2;
        grupos.pb.add(grpPlaca);
    }

    // -----------------------------------------------------------------
    // 9. PISOS 1°, 2° Y 3° (PLANTA TIPO):
    //    - Puertas DOBLES de madera (igual a PB) en todas las aulas del edificio:
    //      910/920/930, 912/922/932, 913/923/933 y 914/924/934.
    //    - Puertas SIMPLES de madera en las que terminan en 5 (915, 925, 935),
    //      además de los vanos simples de Gabinetes 9n1, Sanitarios y Local Técnico.
    // -----------------------------------------------------------------
    const VANOS_PISOS_SUP = {
        '1p': {
            n: 1,
            dobles: [
                { suf: '0', px: 997, py: 591, w: 1.65, rotY: 0,        sentido: 1, sub: 'Lab. de Informática' },
                { suf: '2', px: 969, py: 473, w: 1.51, rotY: Math.PI,  sentido: 1, sub: 'Lab. de Informática' },
                { suf: '3', px: 495, py: 484, w: 1.58, rotY: Math.PI,  sentido: 1, sub: 'Lab. de Informática' },
                { suf: '4', px: 479, py: 591, w: 1.65, rotY: 0,        sentido: 1, sub: 'Lab. de Informática' }
            ],
            aula5:      { px: 587,  py: 654, w: 0.81 },
            balcon5:    { px: 595,  py: 935, w: 0.95 },
            gab1:       { px: 1090, py: 510, w: 0.84 },
            sanDamas:   { px: 830,  py: 311, w: 0.84 },
            sanOeste:   { px: 656,  py: 308, w: 0.91, nombre: 'Sanitario Hombres / Local Técnico', sub: 'Sanitarios' }
        },
        '2p': {
            n: 2,
            dobles: [
                { suf: '0', px: 997, py: 592, w: 1.65, rotY: 0,        sentido: 1, sub: 'Lab. de Informática' },
                { suf: '2', px: 972, py: 474, w: 1.48, rotY: Math.PI,  sentido: 1, sub: 'Lab. de Informática' },
                { suf: '3', px: 493, py: 485, w: 1.51, rotY: Math.PI,  sentido: 1, sub: 'Lab. de Informática' },
                { suf: '4', px: 479, py: 592, w: 1.65, rotY: 0,        sentido: 1, sub: 'Lab. de Informática' }
            ],
            aula5:      { px: 587,  py: 654, w: 0.81 },
            balcon5:    { px: 595,  py: 935, w: 0.95 },
            gab1:       { px: 1090, py: 510, w: 0.84 },
            sanDamas:   { px: 828,  py: 312, w: 0.91 },
            sanOeste:   { px: 654,  py: 310, w: 0.84, nombre: 'Sanitario Hombres / Local Técnico', sub: 'Sanitarios' }
        },
        '3p': {
            n: 3,
            dobles: [
                { suf: '0', px: 997, py: 598, w: 1.65, rotY: 0,        sentido: 1, sub: 'Lab. de Informática' },
                { suf: '2', px: 972, py: 482, w: 1.61, rotY: Math.PI,  sentido: 1, sub: 'Lab. de Informática' },
                { suf: '3', px: 478, py: 490, w: 1.54, rotY: Math.PI,  sentido: 1, sub: 'Lab. de Informática' },
                { suf: '4', px: 479, py: 598, w: 1.65, rotY: 0,        sentido: 1, sub: 'Lab. de Informática' }
            ],
            aula5:      { px: 589,  py: 660, w: 0.75 },
            balcon5:    { px: 595,  py: 941, w: 0.95 },
            gab1:       { px: 1090, py: 516, w: 0.84 },
            sanDamas:   { px: 830,  py: 315, w: 0.84 },
            sanOeste:   { px: 654,  py: 322, w: 0.84, nombre: 'Local Técnico 3° Piso', sub: 'Local Técnico' }
        }
    };

    for (const [clavePiso, cfg] of Object.entries(VANOS_PISOS_SUP)) {
        if (!PISOS[clavePiso]) continue;
        const altoPiso = PISOS[clavePiso].alto;
        const { n } = cfg;

        // A. Aulas con puerta DOBLE de madera (9n0, 9n2, 9n3, 9n4)
        for (const d of cfg.dobles) {
            const codigo = `9${n}${d.suf}`;
            const pos = pxAMundo(clavePiso, d.px, d.py);
            const pAulaDoble = crearPuertaDobleMadera({
                piso: clavePiso,
                x: pos.x,
                z: pos.z,
                rotY: d.rotY,
                anchoVano: d.w,
                hPuerta: 2.10,
                altoPared: altoPiso,
                sentido: d.sentido,
                nombre: `Aula ${codigo}`,
                numero: codigo,
                subtexto: d.sub,
                placaPared: false,
                afiche: true
            });
            registrarPuerta(pAulaDoble, clavePiso);
        }

        // B. Aulas / Espacios que terminan en 5 (915, 925, 935) -> Puerta SIMPLE de madera al pasillo + Puerta VIDRIADA al Balcón cubierto
        {
            const codigo5 = `9${n}5`;
            const pos5 = pxAMundo(clavePiso, cfg.aula5.px, cfg.aula5.py);
            const pSimple5 = crearPuertaSimpleMadera({
                piso: clavePiso,
                x: pos5.x,
                z: pos5.z,
                rotY: 0,                   // Cartel mira al pasillo (-Z)
                anchoVano: cfg.aula5.w,
                hPuerta: 2.08,
                altoPared: altoPiso,
                ladoBisagra: -1,           // Bisagra al oeste
                sentido: 1,                // Abre hacia el pasillo según plano
                nombre: `Aula / Gabinete ${codigo5}`,
                numero: codigo5,
                subtexto: 'Gabinete Consulta',
                afiche: true,
                tipoAfiche: 'financiamiento'
            });
            registrarPuerta(pSimple5, clavePiso);

            const posBalcon5 = pxAMundo(clavePiso, cfg.balcon5.px, cfg.balcon5.py);
            const pBalcon5 = crearPuertaVidriadaBalcon({
                piso: clavePiso,
                x: posBalcon5.x,
                z: posBalcon5.z,
                rotY: 0,
                anchoVano: cfg.balcon5.w,
                hPuerta: 2.10,
                hTopCarp: 2.50,
                altoPared: altoPiso,
                ladoBisagra: -1,           // Bisagra contra la mocheta oeste
                sentido: -1,               // Abre hacia el Balcón cubierto (+Z)
                nombre: `puerta vidriada al Balcón cubierto (${codigo5})`,
                matMuro: matPared
            });
            registrarPuerta(pBalcon5, clavePiso);
        }

        // C. Gabinete de Consulta Este (911, 921, 931 - vano simple de 0.84 m)
        {
            const codigo1 = `9${n}1`;
            const pos1 = pxAMundo(clavePiso, cfg.gab1.px, cfg.gab1.py);
            const pGab1 = crearPuertaSimpleMadera({
                piso: clavePiso,
                x: pos1.x,
                z: pos1.z,
                rotY: Math.PI / 2,         // Cartel mira al pasillo (-X)
                anchoVano: cfg.gab1.w,
                hPuerta: 2.08,
                altoPared: altoPiso,
                ladoBisagra: 1,            // Bisagra al norte
                sentido: -1,               // Abre hacia el pasillo (-X) según plano
                nombre: `Gabinete de Consulta ${codigo1}`,
                numero: codigo1,
                subtexto: 'Gabinete Consulta',
                afiche: true,
                tipoAfiche: 'financiamiento'
            });
            registrarPuerta(pGab1, clavePiso);
        }

        // D. Sanitarios (este del ascensor) y Local Técnico / Sanitario (oeste del ascensor)
        {
            const posSanD = pxAMundo(clavePiso, cfg.sanDamas.px, cfg.sanDamas.py);
            const pSanD = crearPuertaSimpleMadera({
                piso: clavePiso,
                x: posSanD.x,
                z: posSanD.z,
                rotY: Math.PI,             // Cartel mira al Hall (+Z)
                anchoVano: cfg.sanDamas.w,
                hPuerta: 2.08,
                altoPared: altoPiso,
                ladoBisagra: 1,            // Bisagra oeste junto al ascensor
                sentido: -1,               // Abre hacia el Hall (+Z)
                nombre: `Sanitarios ${n}° Piso`,
                subtexto: 'Sanitarios',
                afiche: true,
                tipoAfiche: 'covid'
            });
            registrarPuerta(pSanD, clavePiso);

            const posSanO = pxAMundo(clavePiso, cfg.sanOeste.px, cfg.sanOeste.py);
            const pSanO = crearPuertaSimpleMadera({
                piso: clavePiso,
                x: posSanO.x,
                z: posSanO.z,
                rotY: Math.PI,             // Cartel mira al Hall (+Z)
                anchoVano: cfg.sanOeste.w,
                hPuerta: 2.08,
                altoPared: altoPiso,
                ladoBisagra: -1,           // Bisagra este junto al ascensor
                sentido: 1,                // Abre hacia el Hall (+Z)
                nombre: cfg.sanOeste.nombre,
                subtexto: cfg.sanOeste.sub,
                afiche: true,
                tipoAfiche: 'covid'
            });
            registrarPuerta(pSanO, clavePiso);
        }
    }

    // -----------------------------------------------------------------
    // 10. SUBSUELO (LABORATORIOS Y TALLER DE FÍSICA):
    //     - Puertas DOBLES de madera en los dos laboratorios principales (vano 1.51 m).
    //     - Puertas SIMPLES de madera en Lab. Física 1, Taller, Local Técnico, Depósito y Escalera.
    // -----------------------------------------------------------------
    if (PISOS.subsuelo) {
        // Laboratorio de Física 2 (Ala Norte-Este, vano doble)
        const posLabFis2 = pxAMundo('subsuelo', 802, 489);
        registrarPuerta(crearPuertaDobleMadera({
            piso: 'subsuelo',
            x: posLabFis2.x,
            z: posLabFis2.z,
            rotY: Math.PI / 2,             // Cartel mira al Hall (-X)
            anchoVano: 1.51,
            hPuerta: 2.10,
            altoPared: altoSubsuelo,
            sentido: 1,                    // Abre hacia adentro del laboratorio (+X)
            nombre: 'Laboratorio de Física 2',
            numero: 'S-02',
            subtexto: 'Laboratorio de Física',
            placaPared: false,
            afiche: true
        }), 'subsuelo');

        // Laboratorio de Física 3 (Ala Sur-Oeste, vano doble)
        const posLabFis3 = pxAMundo('subsuelo', 451, 573);
        registrarPuerta(crearPuertaDobleMadera({
            piso: 'subsuelo',
            x: posLabFis3.x,
            z: posLabFis3.z,
            rotY: -Math.PI / 2,            // Cartel mira al Hall (+X)
            anchoVano: 1.51,
            hPuerta: 2.10,
            altoPared: altoSubsuelo,
            sentido: -1,                   // Abre hacia el Hall (+X) según plano
            nombre: 'Laboratorio de Física 3',
            numero: 'S-03',
            subtexto: 'Laboratorio de Física',
            placaPared: false,
            afiche: true
        }), 'subsuelo');

        // Laboratorio de Física 1 (Ala Norte-Oeste, vano simple)
        const posLabFis1 = pxAMundo('subsuelo', 451, 447);
        registrarPuerta(crearPuertaSimpleMadera({
            piso: 'subsuelo',
            x: posLabFis1.x,
            z: posLabFis1.z,
            rotY: -Math.PI / 2,            // Cartel mira al Hall (+X)
            anchoVano: 0.88,
            hPuerta: 2.08,
            altoPared: altoSubsuelo,
            ladoBisagra: -1,               // Bisagra norte
            sentido: 1,                    // Abre hacia el Hall (+X) según plano
            nombre: 'Laboratorio de Física 1',
            numero: 'S-01',
            subtexto: 'Laboratorio de Física',
            afiche: true,
            tipoAfiche: 'financiamiento'
        }), 'subsuelo');

        // Taller de Física (Ala Sur-Este, vano simple)
        const posTaller = pxAMundo('subsuelo', 768, 716);
        registrarPuerta(crearPuertaSimpleMadera({
            piso: 'subsuelo',
            x: posTaller.x,
            z: posTaller.z,
            rotY: 0,                       // Cartel mira al Hall (-Z)
            anchoVano: 0.84,
            hPuerta: 2.08,
            altoPared: altoSubsuelo,
            ladoBisagra: 1,                // Bisagra este
            sentido: -1,                   // Abre hacia el Hall (-Z)
            nombre: 'Taller de Física',
            numero: 'S-04',
            subtexto: 'Taller de Física',
            afiche: true,
            tipoAfiche: 'financiamiento'
        }), 'subsuelo');

        // Local Técnico Subsuelo
        const posLocSub = pxAMundo('subsuelo', 532, 411);
        registrarPuerta(crearPuertaSimpleMadera({
            piso: 'subsuelo',
            x: posLocSub.x,
            z: posLocSub.z,
            rotY: Math.PI,                 // Cartel mira al Hall (+Z)
            anchoVano: 0.84,
            hPuerta: 2.08,
            altoPared: altoSubsuelo,
            ladoBisagra: -1,               // Bisagra este
            sentido: -1,                   // Abre hacia adentro (-Z)
            nombre: 'Local Técnico Subsuelo',
            subtexto: 'Local Técnico',
            afiche: false
        }), 'subsuelo');

        // Depósito Subsuelo
        const posDepSub = pxAMundo('subsuelo', 785, 1011);
        registrarPuerta(crearPuertaSimpleMadera({
            piso: 'subsuelo',
            x: posDepSub.x,
            z: posDepSub.z,
            rotY: 0,
            anchoVano: 0.74,
            hPuerta: 2.08,
            altoPared: altoSubsuelo,
            ladoBisagra: 1,                // Bisagra este
            sentido: -1,                   // Abre hacia el norte (-Z)
            nombre: 'Depósito Subsuelo',
            subtexto: 'Depósito',
            afiche: false
        }), 'subsuelo');

        // Puerta de Escalera en Subsuelo
        const posEscSub = pxAMundo('subsuelo', 482, 726);
        registrarPuerta(crearPuertaSimpleMadera({
            piso: 'subsuelo',
            x: posEscSub.x,
            z: posEscSub.z,
            rotY: 0,                       // Cartel mira al Hall (-Z)
            anchoVano: 0.91,
            hPuerta: 2.08,
            altoPared: altoSubsuelo,
            ladoBisagra: -1,               // Bisagra oeste
            sentido: 1,                    // Abre hacia el Hall (-Z)
            nombre: 'Escalera a Planta Baja',
            subtexto: 'Escalera PB',
            afiche: false
        }), 'subsuelo');
    }
}
