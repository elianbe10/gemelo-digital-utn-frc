# Documento Técnico: Gemelo Digital 3D — Edificio Ing. Possetto
## Especificación Funcional y de Arquitectura: Template Base y Módulos de Gestión

> 🏢 **Institución:** UTN Facultad Regional Córdoba (UTN FRC)  
> 👥 **Área:** Servicios TID / ASTID  
> 👤 **Responsable:** Elián Benegas  
> 🎯 **Supervisión y Dirección:** Ing. Jorge Balut / Juan Cruz (JC)  
> 🤝 **Colaboración:** Arq. Sebastián Ortiz (Planeamiento Físico)  
> 📅 **Fecha:** Noviembre 2026 | Versión 1.2 (Actualizado con Arquitectura Template Base)  
> 🌐 **Acceso local:** `http://localhost:8000/visor.html`

---

## 1. ¿Qué es el sistema?

Es una plataforma de **Gemelo Digital 3D interactivo del Edificio Ing. Possetto** que funciona directamente en cualquier navegador web (computadora o celular) sin requerir instalación de programas ni complementos.

El modelo representa fielmente los **5 niveles del edificio** (Subsuelo, Planta Baja, 1°, 2° y 3° piso), con sus **54 salas relevadas**, carpinterías reales y los **12 laboratorios de informática completos** (**378 puestos de alumnos** y **410 PCs en total** en todo el edificio).

---

## 2. Arquitectura del Sistema: El "Template Base" (Core Engine)

Siguiendo las directivas de escalabilidad acordadas con la dirección (JC), **el proyecto no está diseñado como una aplicación monolítica cerrada**, sino como una **Arquitectura de Template Base (Core Agnóstico) con Módulos Satélite**:

```mermaid
graph TD
    subgraph BASE["🧠 TEMPLATE BASE (Core Espacial)"]
        CORE_3D["Motor 3D Three.js<br>(Muros, Fachadas, Niveles)"]
        CORE_NAV["Motor Wayfinding A*<br>(Grafo Peatonal, Escaleras, Ascensor)"]
        CORE_DATA["Catálogo Físico (espacios_base.json)<br>ID, Nombre, Piso, Coordenadas y m²"]
    end

    subgraph OVERLAYS["🔌 CAPAS DE DATOS Y SERVICIOS"]
        OVER_EXT["Capa Pública / Alumnos<br>(Orientación, QR, Wayfinding)"]
        OVER_ASTID["Capa Técnica ASTID<br>(PCs, Redes, Switches, GLPI en vivo)"]
        OVER_BEDELIA["Capa Bedelía<br>(Aforo, Ocupación de Aulas)"]
        OVER_OBRAS["Capa Planeamiento<br>(Cómputo métrico y reformas)"]
    end

    subgraph APPS["📱 APLICACIONES DERIVADAS"]
        APP_EXT["📱 Gestión Externa (Alumnos / Visitas)"]
        APP_INT["🛠️ Gestión Interna (ASTID / Áreas)"]
    end

    BASE --> OVER_EXT --> APP_EXT
    BASE --> OVER_ASTID --> APP_INT
    BASE --> OVER_BEDELIA --> APP_INT
    BASE --> OVER_OBRAS --> APP_INT
```

### 2.1. ¿Por qué un Template Base desacoplado?
1. **La Base solo conoce el espacio físico:** El Template Base almacena exclusivamente la geometría del edificio, puertas, escaleras y puntos de cálculo de ruta. **No contiene datos de PCs, switches ni tickets de soporte.**
2. **Seguridad y privacidad para alumnos:** Un estudiante que escanea un código QR en el pasillo nunca descarga datos de infraestructura interna (switches, fallas o IPs), recibiendo una interfaz liviana y rápida.
3. **Múltiples usos a partir de una única maqueta:** Se evita duplicar el modelo 3D. Tanto ASTID, como Bedelía o Planeamiento Físico consumen la misma base sin desincronizar paredes.
4. **Replicabilidad en otros edificios:** La misma arquitectura de template base queda lista para ser instanciada en futuros edificios del campus (Edificio Central, Malvinas, etc.).

---

## 3. Módulo de Gestión Interna (Para las Áreas de la Facultad)

Este módulo inyecta sobre el Template Base la información técnica y de gestión operativa para el mantenimiento del campus:

### 3.1. ASTID (Soporte Técnico y Redes)
- **Monitoreo de fallas con GLPI en vivo:** Alertas visuales 3D (rombos amarillo de atención o rojo crítico) según los tickets de soporte activos, permitiendo despachar al personal directo al puesto con problema.
- **Inventario de red y telecomunicaciones:** Switch asignado, bocas RJ45 activas, modelo de Access Point Wi-Fi (Aruba) y recorrido de bandejas de red.
- **Equipamiento de laboratorio:** Registro de proyectores HDMI, pizarrones acrílicos, tarimas docentes y repisas continuas portagabinete suspendidas a 25 cm del suelo.

### 3.2. Bedelía y Gestión Académica
- **Capacidad real de máquinas (1:1):** Registro estricto de puestos informáticos para asignación de exámenes o cursos:
  - Aulas `910`, `920`, `930`: **56 PCs** cada una.
  - Aulas `914`, `924`, `934`: **28 PCs** cada una.
  - Aulas `912`, `922`, `932` y `913`, `923`, `933`: **21 PCs** cada una.
  - **Total 12 laboratorios:** **378 computadoras de alumnos**.
- **Ocupación áulica:** Consulta visual de qué aulas tienen clases y cuáles están desocupadas.

### 3.3. Planeamiento Físico y Obras (Equipo de Seba Ortiz)
- **Cómputo métrico exacto:** Medición precisa de metros cuadrados ($m^2$) y perímetros para presupuestos de pintura, baldosas graníticas o cableados sin mediciones in situ.
- **Simulación de reformas:** Evaluación de cambios de tabiquería o mudanzas internas de oficinas (ASTID, Relaciones Internacionales) directamente sobre el modelo 3D.

### 3.4. Higiene, Seguridad y Evacuación
- **Mapa de seguridad:** Ubicación exacta de **matafuegos IRAM**, luces de emergencia y nichos hidrantes.
- **Rutas de evacuación:** Visualización de las vías de escape hacia la escalera exterior de emergencia y el patio central.

### 3.5. Mantenimiento y Climatización
- Control de equipos de aire acondicionado split ($6000\text{ Fg}$) y ubicación de tableros eléctricos seccionales.

---

## 4. Módulo de Gestión Externa (Para Alumnos, Docentes y Comunidad)

Este módulo ofrece una experiencia de uso simple, ágil y mobile-first:

### 4.1. Orientación Universitaria ("¿Dónde curso?")
- **Buscador directo:** El alumno ingresa el aula (`924`, `910`) o espacio (`ASTID`, `Baños`) y el visor resalta su ubicación en el piso correspondiente.
- **Ruta paso a paso (Algoritmo A\*):** Línea guía luminosa en 3D que indica el camino desde el Hall de Entrada hasta la puerta del aula, calculando metros de distancia y minutos de caminata.

### 4.2. Accesibilidad Universal (Ruta por Ascensor)
- Modo adaptado para personas con movilidad reducida o que trasladan cargas: elimina escaleras y recalcula el camino hacia el **ascensor interactivo**.

### 4.3. Acceso por Código QR y Tótems
- **Stickers QR en carteleras:** Al escanear con el celular, abre directamente la ruta al aula en el navegador (`visor.html?buscar=924`) en 2 segundos, sin instalar aplicaciones.
- **Tótems táctiles en el Hall:** Terminales de autogestión para ingresantes, congresos y jornadas de puertas abiertas (JPA).

### 4.4. Recorrido Virtual en Primera Persona
- Modo inmersivo para que estudiantes de otras provincias o ingresantes caminen virtualmente por los pasillos y conozcan los laboratorios antes del inicio de clases.

---

## 5. Cifras Clave del Proyecto y Estado Actual

| Métrica | Cantidad / Valor |
|---|:---:|
| **Pisos modelados** | 5 niveles (Subsuelo a 3° piso) |
| **Salas relevadas y ruteables** | 54 salas |
| **Laboratorios de informática** | 12 laboratorios completos |
| **Puestos de computación de alumnos** | **378 PCs** ($1:1$) |
| **Total de PCs en el edificio** | **410 PCs** (incluyendo gabinetes y oficinas) |
| **Rendimiento gráfico** | 60 FPS estables en navegadores web |

### Estado de los Sprints:
- **Sprint 1 (Estructura y Ruteo A\*):** Completado ✅
- **Sprint 2 (Cerramientos, Puertas y Entorno Campus):** Completado ✅
- **Sprint 3 (Inventario técnico y Catálogo estructurado):** Completado ✅
- **Sprint 4 (Template Base + Conexión GLPI en vivo para ASTID):** En desarrollo / Próximo paso ⏳
- **Sprint 5 (Puesta en producción y despliegue QR en pasillos):** Planificado ⏳
