/**
 * =====================================================================
 * PossettoCore SDK v1.0 — UTN Facultad Regional Córdoba
 * Gemelo Digital 3D del Edificio Ing. Possetto
 * Desarrollado por ASTID (Área de Servicios de Tecnologías de la Información y Datos)
 * =====================================================================
 * 
 * Librería y SDK oficial para integrar, consultar y controlar el Gemelo Digital 3D
 * desde cualquier aplicación web de la Facultad (Bedelía, Alumnos, Obras,
 * Higiene y Seguridad, Mantenimiento, etc.) sin necesidad de interactuar
 * directamente con Three.js ni con la geometría interna del edificio.
 * 
 * Ejemplo de uso mínimo:
 * ```javascript
 * import { PossettoCore } from './core/js/possetto-core.js';
 * 
 * const core = new PossettoCore({ modulo: 'bedelia' });
 * core.on('ready', () => {
 *     console.log('Gemelo Digital listo, salas:', core.getSalas().length);
 *     core.irASala('913');
 * });
 * core.on('salaClick', (sala) => {
 *     console.log('Sala tocada:', sala.nombre, 'Capacidad:', sala.maquinas);
 * });
 * ```
 */

export const VERSION = '1.0.0';

export const PISOS_INFO = {
    subsuelo: { nombre: 'Subsuelo',    cotaY: -3.5, codigo: 'subsuelo' },
    pb:       { nombre: 'Planta Baja', cotaY: 0.0,  codigo: 'pb' },
    '1p':     { nombre: '1° Piso',     cotaY: 3.9,  codigo: '1p' },
    '2p':     { nombre: '2° Piso',     cotaY: 7.8,  codigo: '2p' },
    '3p':     { nombre: '3° Piso',     cotaY: 11.7, codigo: '3p' },
    azotea:   { nombre: 'Techo / Azotea', cotaY: 15.6, codigo: 'azotea' }
};

export const PALETA_UTN = {
    azul:          '#1538B8',
    azulOscuro:    '#0B2986',
    celeste:       '#40C5F2',
    celesteOscuro: '#0A3F60',
    naranja:       '#FF8E2C',
    verde:         '#6FA958',
    magenta:       '#D830A0'
};

export class PossettoCore {
    constructor(opciones = {}) {
        this.opciones = {
            modulo: 'core',
            autoConectar: true,
            ...opciones
        };

        this._listeners = {};
        this._listo = false;

        // Registrar instancia global en window para puente con el motor 3D
        window.__POSSETTO_CORE__ = this;

        // Si el motor ya cargó previamente
        if (window.__POSSETTO_MOTOR_LISTO__) {
            this._listo = true;
            if (typeof this.opciones.onReady === 'function') {
                this.opciones.onReady(this);
            }
        }
    }

    /**
     * Suscripción a eventos del Gemelo Digital 3D
     * Eventos disponibles:
     * - 'ready': El motor 3D y el catálogo de salas están completamente cargados
     * - 'salaClick': El usuario hizo clic en una sala (retorna objeto sala)
     * - 'salaDblClick': Doble clic en una sala (cámara vuela hacia ella)
     * - 'pisoCambio': Se cambió el piso activo ('all', 'pb', '1p', etc.)
     * - 'rutaTrazada': Se calculó un camino A* (retorna origen, destino, metros, minutos)
     * - 'modoCambio': Se alternó entre vista '3d', 'plano' o 'libre'
     */
    on(evento, callback) {
        if (!this._listeners[evento]) this._listeners[evento] = [];
        this._listeners[evento].push(callback);
        return this;
    }

    off(evento, callback) {
        if (!this._listeners[evento]) return this;
        this._listeners[evento] = this._listeners[evento].filter(cb => cb !== callback);
        return this;
    }

    emit(evento, datos) {
        if (this._listeners[evento]) {
            this._listeners[evento].forEach(cb => {
                try { cb(datos); } catch (e) { console.error(`[PossettoCore] Error en listener para "${evento}":`, e); }
            });
        }
        if (evento === 'ready') this._listo = true;
    }

    /**
     * Vuela la cámara hacia una sala específica por su ID o nombre
     * @param {string} idONombre - Ej: '913', 'lab-910', 'pb_hall'
     */
    irASala(idONombre) {
        if (typeof window.irASalaPorId === 'function') {
            window.irASalaPorId(idONombre);
        } else {
            console.warn('[PossettoCore] irASala: motor no listo todavía.');
        }
    }

    /**
     * Traza una ruta 3D entre dos salas del edificio utilizando A*
     * @param {string} idOrigen - ID o texto de la sala de origen
     * @param {string} idDestino - ID o texto de la sala de destino
     * @param {Object} [opciones] - { medio: 'escalera' | 'ascensor' }
     */
    trazarRuta(idOrigen, idDestino, opciones = {}) {
        if (typeof window.trazarRutaProgramatica === 'function') {
            window.trazarRutaProgramatica(idOrigen, idDestino, opciones);
        } else {
            console.warn('[PossettoCore] trazarRuta: motor no listo todavía.');
        }
    }

    /**
     * Limpia la ruta activa dibujada sobre el edificio
     */
    limpiarRuta() {
        if (typeof window.limpiarRutaProgramatica === 'function') {
            window.limpiarRutaProgramatica();
        }
    }

    /**
     * Aísla o selecciona un piso del edificio
     * @param {string} clave - 'all' (todo), 'subsuelo', 'pb', '1p', '2p', '3p', 'azotea'
     */
    seleccionarPiso(clave) {
        if (typeof window.seleccionarPisoProgramatico === 'function') {
            window.seleccionarPisoProgramatico(clave);
        }
    }

    /**
     * Cambia el modo de cámara
     * @param {string} modo - '3d' o 'plano'
     */
    setModo(modo) {
        if (typeof window.setModoProgramatico === 'function') {
            window.setModoProgramatico(modo);
        }
    }

    /**
     * Realiza una búsqueda de texto y resalta las salas en el edificio
     * @param {string} query - Ej: '913', 'baño', 'física'
     * @returns {Array} Salas coincidentes
     */
    buscar(query) {
        if (typeof window.buscarSalasProgramatico === 'function') {
            return window.buscarSalasProgramatico(query);
        }
        return [];
    }

    /**
     * Obtiene el listado completo de las 54 salas con su geometría y metadatos base
     * @returns {Array}
     */
    getSalas() {
        return window.__POSSETTO_SALAS__ || [];
    }

    /**
     * Obtiene una sala por su ID o coincidencia de nombre
     * @param {string} id - Ej: 'lab-913' o '913'
     */
    getSala(id) {
        const salas = this.getSalas();
        return salas.find(s => s.id === id || s.nombre === id || s.nombre.includes(id));
    }

    /**
     * Inyecta dinámicamente un dataset de capa sobre el edificio
     * (útil para Bedelía, Obras, Higiene y Seguridad o Mantenimiento)
     * @param {string} nombreCapa - Nombre de la capa
     * @param {Object} datosPorSala - Objeto indexado por ID de sala
     */
    inyectarCapa(nombreCapa, datosPorSala) {
        if (typeof window.inyectarCapaProgramatica === 'function') {
            window.inyectarCapaProgramatica(nombreCapa, datosPorSala);
        }
    }
}

if (typeof window !== 'undefined') {
    window.PossettoCore = PossettoCore;
}
