# Guía de Integración: PossettoCore SDK v1.0 (UTN FRC)

> 🏢 **Área**: ASTID (Área de Servicios de Tecnologías de la Información y Datos)  
> 🏛️ **Institución**: Universidad Tecnológica Nacional — Facultad Regional Córdoba  
> 📦 **Paquete / Módulo**: `core/js/possetto-core.js`  
> 🏷️ **Versión**: 1.0.0 (Core Blindado)  
> 🎯 **Destinatarios**: Desarrolladores, becarios, docentes y estudiantes de cualquier área o secretaría de la UTN FRC (Bedelía, Obras, Alumnos, ASTID, Higiene y Seguridad).

---

## 📌 1. ¿Qué es PossettoCore SDK?

**PossettoCore** es la librería oficial en JavaScript (ES Modules) que encapsula el **Gemelo Digital 3D del Edificio Ing. Possetto**.

Su propósito es **blindar el motor gráfico 3D**: nadie necesita programar en Three.js, recalcular losas, editar mallas, ni manipular el grafo de navegación A*. El Core resuelve toda la espacialidad y expone una **API limpia, intuitiva y basada en eventos**.

```mermaid
graph TD
    A["Cualquier Web / App UTN<br>(Bedelía, Alumnos, Obras, etc.)"] -->|import { PossettoCore }| B["PossettoCore SDK<br>(core/js/possetto-core.js)"]
    B -->|API Control + Eventos| C["Core Engine 3D Blindado<br>(Three.js + Shaders + A* Routing)"]
    C --> D[("espacios_base.json<br>(Geometría, Mobiliario, PCs)")]
    C --> E[("walls.json + planos/")]
```

---

## 🚀 2. Instalación e Importación Rápida

El SDK se importa directamente como un módulo ES nativo:

```html
<script type="module">
  import { PossettoCore, PISOS_INFO, PALETA_UTN } from './core/js/possetto-core.js';

  // 1. Instanciar el cliente del Gemelo Digital
  const core = new PossettoCore({ modulo: 'mi-aplicacion' });

  // 2. Suscribirse a cuando el modelo 3D esté 100% listo
  core.on('ready', ({ salas, pisos }) => {
    console.log(`✅ Gemelo listo con ${salas} salas en ${pisos.length} niveles.`);
  });

  // 3. Reaccionar al clic del usuario en cualquier aula
  core.on('salaClick', (sala) => {
    console.log(`Sala seleccionada: ${sala.nombre} (Piso: ${sala.piso})`);
    console.log(`Capacidad de PCs instaladas: ${sala.maquinas || 0}`);
  });
</script>
```

---

## 📚 3. Referencia de Métodos (API Pública)

| Método | Argumentos | Descripción |
| :--- | :--- | :--- |
| `core.irASala(idONombre)` | `idONombre: string` | Vuela suavemente la cámara 3D hacia el aula o laboratorio indicado (`'913'`, `'lab-910'`, `'pb_hall'`). |
| `core.trazarRuta(origen, destino, opciones)` | `origen: string`, `destino: string`, `{ medio: 'escalera' \| 'ascensor' }` | Calcula y dibuja la cinta luminosa de navegación óptima en 3D con algoritmo A\*. |
| `core.limpiarRuta()` | *ninguno* | Borra la ruta y las partículas guía activas. |
| `core.seleccionarPiso(clave)` | `'all' \| 'subsuelo' \| 'pb' \| '1p' \| '2p' \| '3p' \| 'azotea'` | Aísla un nivel individual o muestra el edificio completo. |
| `core.setModo(modo)` | `'3d' \| 'plano'` | Alterna entre perspectiva isométrica 3D y vista ortogonal desde arriba. |
| `core.buscar(query)` | `query: string` | Busca salas por texto y las resalta visualmente en todos los pisos. |
| `core.getSalas()` | *ninguno* | Retorna la lista completa de las 54 salas con su geometría y capacidad física de PCs. |
| `core.getSala(id)` | `id: string` | Retorna el objeto de una sala específica. |
| `core.inyectarCapa(nombre, datos)` | `nombre: string`, `datos: Object` | Inyecta un dataset personalizado (ej. horarios de Bedelía o tickets) indexado por ID de sala. |

---

## 🔔 4. Eventos Disponibles (`core.on`)

| Evento | Parámetro recibido | Cuándo se dispara |
| :--- | :--- | :--- |
| `'ready'` | `{ salas, pisos }` | Cuando el motor cargó texturas, mallas y catálogo de salas. |
| `'salaClick'` | `sala` (Object) | Cuando el usuario hace clic izquierdo sobre cualquier espacio. |
| `'salaDblClick'` | `sala` (Object) | Cuando el usuario hace doble clic para volar hacia la sala. |
| `'pisoCambio'` | `piso` (string) | Cuando se cambia el piso activo (`'pb'`, `'1p'`, `'all'`, etc.). |
| `'rutaTrazada'` | `{ origen, destino, distanciaMetros, tiempoMinutos, usaAscensor }` | Cuando se completa el cálculo de un camino. |
| `'modoCambio'` | `nuevoModo` (`'3d'` o `'plano'`) | Cuando se cambia la perspectiva de cámara. |

---

## 💡 5. Casos de Uso y Ejemplos de Integración

### Caso A: Portal de Alumnos o Tótem QR (Wayfinding)
```javascript
import { PossettoCore } from './core/js/possetto-core.js';
const core = new PossettoCore({ modulo: 'alumnos' });

// Trazar ruta directa desde el Hall de PB hacia el Lab 920 por ascensor accesible
core.on('ready', () => {
  core.trazarRuta('pb_hall', 'lab-920', { medio: 'ascensor' });
});
```

### Caso B: Bedelía (Disponibilidad Áulica en Tiempo Real)
```javascript
import { PossettoCore } from './core/js/possetto-core.js';
const core = new PossettoCore({ modulo: 'bedelia' });

// Inyectar datos de cursado sobre las salas
fetch('/api/bedelia/aulas-hoy')
  .then(res => res.json())
  .then(horarios => {
    core.inyectarCapa('bedelia', horarios);
  });

core.on('salaClick', (sala) => {
  const infoCursado = sala.bedelia;
  if (infoCursado) {
    alert(`Aula ${sala.nombre} ocupada por: ${infoCursado.materia} (Prof. ${infoCursado.docente})`);
  }
});
```

### Caso C: Planeamiento Físico y Obras
```javascript
import { PossettoCore } from './core/js/possetto-core.js';
const core = new PossettoCore({ modulo: 'planeamiento' });

core.on('salaClick', (sala) => {
  console.log(`Cómputo métrico de ${sala.nombre}:`);
  console.log(`- Superficie útil: ${sala.superficie_m2} m²`);
  console.log(`- Muros a pintar: ${sala.superficie_muros_m2} m²`);
});
```

---

## 🔒 6. Garantía de Compatibilidad Futura
El Core Base garantiza que:
1. **Los IDs de salas son inmutables:** (`lab-910` a `lab-934`, `pb_hall`, `sub_fisica_1`, etc.).
2. **Las coordenadas universales métricas no cambian:** Todo desarrollo montado sobre el SDK seguirá funcionando en futuras versiones del gemelo digital.
