# Arquitectura de Software: Template Base y Módulos Satélite
## Gemelo Digital 3D — UTN FRC (ASTID / Servicios TID)

> 📅 **Fecha de definición:** 06 de Noviembre de 2026  
> 👤 **Responsable / Desarrollador:** Elián Benegas  
> 🎯 **Supervisión y Dirección:** Juan Cruz (JC) / Ing. Jorge Balut  
> 🏢 **Área:** ASTID — UTN Facultad Regional Córdoba  
> 📌 **Estado:** Especificación de Arquitectura v2.0 (Aprobada como base conceptual)

---

## 1. Contexto y Decisión Arquitectónica (Feedback JC)

A partir de la presentación del Gemelo Digital 3D del Edificio Possetto, la dirección técnica (JC) determinó que **el núcleo desarrollado no debe concebirse como una aplicación única y monolítica**, sino como un **TEMPLATE BASE (Core Engine)** estandarizado y desacoplado, del cual se deriven aplicaciones y módulos satélite independientes para cada caso de uso:

1. **Gestión Interna (ASTID / Bedelía / Planeamiento Físico / Mantenimiento / Seguridad)**.
2. **Gestión Externa (Portal de Alumnos / Orientación / Ingresantes / Tótems / Códigos QR)**.
3. **Escalabilidad Futura:** Reutilización de la misma plantilla para modelar y gestionar otros edificios del Campus (Edificio Central, Malvinas, etc.).

---

## 2. Principio Clave: Desacople Total de Geometría e Inventario

Tal como se definió, **el Template Base NO debe estar acoplado al inventario informático ni al estado operativo de los equipos**. 

- Para un **alumno** que busca su aula mediante un código QR, el modelo de switch de red, la IP del router o el estado de tickets de GLPI es información irrelevante que sobrecarga la interfaz y expone datos internos.
- El **Template Base** se encarga exclusivamente de la **geometría espacial, los planos, la navegación física y el ruteo indoor**.
- Cada **módulo satélite** le inyecta su propia capa de datos (*data overlay*) al renderizador según su función.

```mermaid
graph TD
    subgraph BASE["🧠 TEMPLATE BASE (Core Agnóstico)"]
        GEO["Geometría Espacial 3D<br>(Muros, Aberturas, Suelos, Circulaciones)"]
        NAV["Motor de Navegación A*<br>(Grafo de Waypoints, Escaleras, Ascensor)"]
        SPATIAL["Catálogo Espacial Base (espacios_base.json)<br>ID sala, Nombre, Piso, m², Polígono 2D"]
    end

    subgraph OVERLAYS["🔌 CAPAS DE DATOS ESPECÍFICAS (Data Overlays)"]
        DATA_ASTID["Capa ASTID<br>(PCs, Switches, VLANs, GLPI en vivo)"]
        DATA_BEDELIA["Capa Bedelía<br>(Horarios, Materias, Docente, Aforo)"]
        DATA_OBRAS["Capa Planeamiento<br>(Materiales, Cómputo m², Pintura)"]
        DATA_SEG["Capa Seguridad<br>(Matafuegos IRAM, Rutas de Evacuación)"]
    end

    subgraph APPS["📱 APLICACIONES SATÉLITE"]
        APP_ALUMNOS["📱 App Externa Alumnos<br>(Wayfinding limpio, Tótems, QR)"]
        APP_ASTID["🛠️ App Interna ASTID<br>(Dashboard técnico y soporte en vivo)"]
        APP_OBRAS["📐 App Planeamiento<br>(Cálculo métrico e intervenciones)"]
    end

    BASE --> APP_ALUMNOS
    BASE --> APP_ASTID
    BASE --> APP_OBRAS

    DATA_BEDELIA -.-> APP_ALUMNOS
    DATA_ASTID -.-> APP_ASTID
    DATA_OBRAS -.-> APP_OBRAS
    DATA_SEG -.-> APP_ASTID
```

---

## 3. Estructura de Directorios del Proyecto

Para evitar la desincronización de tener múltiples copias del 3D, se adopta un esquema modular de **Core Compartido + Aplicaciones Satélite**:

```text
modelado_facultad/
│
├── 🧠 core_base/                           <-- EL TEMPLATE BASE
│   ├── motor/                              (Three.js, cámara orbital, luces, post-processing)
│   ├── geometria/                          (walls.json, puertas.js, mobiliario_base.js)
│   ├── wayfinding/                         (A*, grafo peatonal, lógica de ascensor interactivo)
│   ├── datos/
│   │   └── espacios_base.json              (Solo ID, nombre, piso, tipo y polígono métrico)
│   └── planos/                             (Planimetrías y referencias visuales)
│
├── 📱 app_externa_alumnos/                 <-- GESTIÓN EXTERNA
│   ├── index.html                          (Interfaz minimalista, mobile-first)
│   ├── wayfinding_alumnos.js               (Buscador "¿Dónde curso?", escaneo QR, ruta paso a paso)
│   └── estilos_alumnos.css                 (Diseño accesible de alta legibilidad)
│
├── 🛠️ app_interna_astid/                   <-- GESTIÓN INTERNA (ASTID)
│   ├── index.html                          (Panel de control y dashboard técnico)
│   ├── glpi_integration.js                 (Conexión API GLPI, monitoreo en tiempo real)
│   ├── inventario_red.js                   (Switches, bocas RJ45, APs Aruba, racks)
│   └── datos_astid.json                    (Equipamiento informático y distribución de PCs)
│
├── 📐 app_interna_planeamiento/            <-- GESTIÓN INTERNA (PLANEAMIENTO FÍSICO)
│   ├── index.html                          (Mesa de trabajo de arquitectura y obras)
│   ├── computo_metricos.js                 (Cálculo de m² cubiertos, perímetros y superficies)
│   └── simulador_reformas.js               (Capas de demolición / nuevos tabiques)
│
└── 📋 documentos/                          (Documentación técnica, bitácoras y actas de diseño)
```

---

## 4. Matriz de Información: ¿Quién consume qué?

| Dato / Elemento | 🧠 Core Base | 📱 App Alumnos (Externa) | 🛠️ App ASTID (Interna) | 📐 App Planeamiento (Interna) |
|---|:---:|:---:|:---:|:---:|
| **Muros, puertas y escaleras** | ✅ Genera | ✅ Lee | ✅ Lee | ✅ Lee y Mide |
| **Cálculo de rutas A\*** | ✅ Provee | ✅ Uso principal | ✅ Uso secundario | ❌ No requerido |
| **Nombre de sala y piso** | ✅ Define | ✅ Muestra | ✅ Muestra | ✅ Muestra |
| **Superficie ($m^2$)** | ✅ Define | ❌ Oculto | ℹ️ Secundario | ✅ Uso principal |
| **Cantidad de PCs e inventario** | ❌ NO está en la base | ❌ No visible | ✅ Provee e inspecciona | ❌ No requerido |
| **Estado de tickets GLPI** | ❌ NO está en la base | ❌ No visible | ✅ Alertas y sincronización | ❌ No requerido |
| **Switches, VLANs y Cableado** | ❌ NO está en la base | ❌ No visible | ✅ Mapeo técnico | ℹ️ Bandejas portacables |
| **Materialidad de pisos y muros**| ❌ NO está en la base | ❌ No visible | ❌ No requerido | ✅ Cómputos de obra |

---

## 5. Hoja de Ruta de Implementación

1. **Fase 1 (Inmediata):** 
   - Limpieza y estandarización del `core_base/` con `espacios_base.json` agnóstico.
   - Migración de los datos específicos de PCs y GLPI a la capa de ASTID (`app_interna_astid/`).
2. **Fase 2 (Gestión Externa):** 
   - Publicación del visor ultra-liviano para alumnos, soporte para URLs con parámetros directos de QR (`?buscar=934`).
3. **Fase 3 (Gestión Interna ASTID):** 
   - Integración del Sprint 4: conexión REST con la API de tickets de GLPI y visualización de nodos de red sobre el gemelo digital.
4. **Fase 4 (Módulo de Planeamiento):** 
   - Coordinación con el Arq. Sebastián Ortiz para incorporar el módulo de cómputo métrico y reformas.
