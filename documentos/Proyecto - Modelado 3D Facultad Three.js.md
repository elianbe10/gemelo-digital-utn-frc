# Proyecto: Gemelo Digital 3D — Edificio Ing. Possetto (UTN FRC · ASTID)

> **Área:** ASTID (Área de Servicios de Tecnologías de la Información y Datos) — UTN Facultad Regional Córdoba  
> **Responsable / Desarrollador:** Elián  
> **Supervisión:** Juan Cruz (JC) / Jorge Balut  
> **Colaboración Planimetría:** Sebastián Ortiz (Planeamiento Físico UTN FRC)  
> **Estado actual:** En desarrollo — Sprint 2 en curso  
> **Última actualización:** 06/11/2026 (ver [[Arquitectura - Template Base y Modulos Satelite]], [[Bitacora - Miercoles 04-11-2026]], [[Bitacora - Martes 03-11-2026]], [[Bitacora - Martes 27-10-2026]] y [[Bitacora - Martes 20-10-2026]])

---

## 🎯 1. Objetivo del Proyecto

### 1.1. Objetivo General
Desarrollar un **Gemelo Digital 3D interactivo y accesible vía web del Edificio Ing. Possetto** (UTN FRC) que permita **visualizar, gestionar, recorrer y consultar en tiempo real** los espacios físicos, el equipamiento informático de los laboratorios y las incidencias técnicas del edificio desde cualquier navegador, sin necesidad de instalar software adicional.

### 1.2. Objetivos Específicos
1. **Centralizar de forma visual el soporte técnico de ASTID:** Conectar las aulas, oficinas y laboratorios del modelo 3D con el estado de sus equipos (cantidad de PCs, red, proyectores) y sus tickets de soporte (**GLPI**).
2. **Facilitar la orientación y accesibilidad universitaria (*Wayfinding*):** Brindar a ingresantes, alumnos, docentes y visitantes un buscador de aulas y calculador de rutas paso a paso (tanto por escalera como por ruta accesible en ascensor).
3. **Contar con una maqueta técnica fiel a la realidad:** Representar con escala métrica exacta los 5 niveles del Edificio Possetto (`Subsuelo`, `Planta Baja`, `1°`, `2°` y `3° Piso`) junto con su contexto real dentro del campus universitario.

---

## 📐 2. Alcance del Proyecto (Qué incluye y hasta dónde llega)

En Ingeniería en Sistemas, el **Alcance** define los límites claros del proyecto para ordenar el trabajo:

### 2.1. Dentro del Alcance Actual (Fase 1 — Edificio Possetto + Contexto)
- **Modelado 3D completo e interactivo de los 5 niveles del Edificio Ing. Possetto:** Subsuelo (Laboratorios y Taller de Física), Planta Baja (Hall, ASTID, RRII, Dpto. Física, Sanitarios) y Pisos 1°, 2° y 3° (Laboratorios de Informática `910`–`934`, Gabinetes de Consulta y Cuartos Técnicos).
- **Equipamiento e interiorismo representativo:** Mobiliario de laboratorios (como las 56 máquinas, tarima docente y pizarrón en Aulas `910`, `920` y `930`), carpinterías reales (puertas batientes/corredizas, mamparas esmeriladas), matafuegos IRAM y señalética institucional.
- **Entorno y contexto físico real del Campus (según `PLANIMETIRA.pdf` de Planeamiento Físico):** Patio central de Adoquinado, veredas internas, canteros de área verde, arbolado relevado, Calle Maestro Marcelo López y **volúmenes exteriores traslúcidos (maqueta de contexto)** de los edificios vecinos (**Edificio Central**, **Inchaurrondo**, **Salcedo**, **Gallardo**, **Malvinas**, **Maders** y **Sanitarios**).

### 2.2. Fuera del Alcance de esta Etapa (Fases Futuras)
- No incluye en esta primera fase el modelado de las paredes internas ni aulas de los demás edificios del campus (solo sus volúmenes exteriores como referencia espacial), aunque la arquitectura modular ya queda preparada para incorporarlos a futuro.

---

## ⚙️ 3. Funcionalidades del Sistema (¿Qué hace la aplicación?)

Las **funcionalidades** son las herramientas y acciones concretas que el usuario puede realizar dentro del visor 3D:

1. **Inspección 3D Multinivel y Filtro por Piso:**
   - Visualización del edificio completo (`Todo`) o aislamiento individual de cada planta (`Subsuelo`, `PB`, `1°`, `2°`, `3°`).
   - **Vista separada (explotada):** Despliega verticalmente los pisos para observar todos los interiores en simultáneo.
   - **Corte dinámico de muros y transparencia:** Control deslizante para regular la altura de las paredes, opción de bajar automáticamente las paredes del frente según el ángulo de cámara, y modo de paredes/pisos traslúcidos.
2. **Control del Entorno del Campus y Despeje Inteligente de Cámara:**
   - Botón rápido para **mostrar o sacar todo el contexto exterior** (`🌳 Sacar contexto`).
   - Botón para alternar los **edificios vecinos entre traslúcidos y sólidos** (`🏛️ Vecinos: Traslúcidos`).
   - **Auto-despeje de cámara:** Cuando la cámara mira de frente al Possetto desde el lado del Edificio Central, el edificio vecino se desvanece automáticamente para no tapar nunca la visual.
3. **Buscador Inteligente y Enlaces Directos (QR / URL):**
   - Búsqueda instantánea por número de aula (`910`, `913`), nombre (`ASTID`, `Relaciones Internacionales`) o tipo (`laboratorio`, `sanitario`, `gabinete`).
   - Soporte de parámetros por URL (ej. `visor.html?buscar=910`) ideal para códigos QR impresos en carteleras o puertas.
4. **Cálculo de Rutas Interactivo (*Indoor Wayfinding* con algoritmo A*):**
   - Selección de cualquier sala de **Origen** y **Destino** (desde el panel o con clic derecho sobre la sala).
   - Elección de medio de circulación: **Escalera** o **Ascensor (ruta accesible para movilidad reducida)**.
   - Trazado del camino 3D óptimo con cálculo de **distancia exacta en metros**, **tiempo estimado de caminata** y detalle de pasos.
5. **Navegación en Primera Persona (`🚪 Vista interna`) y Cursor Centrado:**
   - Caminata libre por dentro del edificio con teclado (`WASD` / flechas) y **giro 360° infinito con cursor centrado** (`Pointer Lock`, activable/pausable con `Espacio`).
   - Colisión física real contra paredes y ascenso/descenso continuo por los escalones de las escaleras.
   - **Interacción en vivo:** Apertura y cierre de puertas (`E` o `Clic`) y uso del **ascensor interactivo** con botonera de pisos.
   - **Piloto automático de ruta (`🚶 Recorrer`):** Recorrido guiado automático desde el origen hasta el destino en 1ª o 3ª persona.
6. **Ficha Técnica de Sala e Indicadores de Soporte (GLPI):**
   - Al seleccionar cualquier espacio, muestra su tarjeta con piso, categoría, superficie/capacidad (ej. **56 máquinas** en Aulas `910`/`920`/`930`) y estado operativo.
   - Marcadores 3D animados y resaltado cromático para identificar rápidamente aulas con **tickets abiertos o fallas críticas**.
7. **Minimapa 2D en Tiempo Real y Tema Institucional UTN:**
   - Minimapa interactivo en esquina que muestra la planta actual, la ruta trazada y el cono de visión de la cámara (permitiendo hacer clic para teletransportar la vista).
   - Selector de **Tema Oscuro / Tema Claro** respetando la paleta oficial del Manual de Identidad Visual UTN FRC.

---

## 🚀 4. Aplicaciones del Gemelo Digital: Gestión Interna vs. Gestión Externa

La plataforma se estructura en dos grandes dimensiones funcionales según los destinatarios y sus necesidades operativas:

### 4.1. Gestión Interna (Para las Áreas Técnicas, Académicas y Operativas de la Facultad)

1. **ASTID (Servicios TID / Soporte y Redes):**
   - **Mapeo visual de GLPI:** Identificación espacial inmediata de alertas técnicas mediante marcadores 3D animados (amarillo = atención, rojo = crítico) para despachar soporte sin errores de número de sala.
   - **Infraestructura de telecomunicaciones:** Ubicación exacta de switches administrables de borde (VLAN Alumnos), bocas RJ45, Access Points Aruba, cámaras CCTV y recorrido de bandejas desde el Cuarto Técnico.
   - **Equipamiento docente:** Control de proyectores HDMI cenitales, pizarrones acrílicos, tarimas de madera y repisas continuas portagabinete.

2. **Bedelía y Gestión Académica:**
   - **Capacidad real de puestos ($1:1$):** Consulta instantánea de máquinas disponibles (**56, 28 o 21 PCs**) para no sobrecargar ni subutilizar aulas al asignar parciales, laboratorios de cátedra o cursos extracurriculares.
   - **Ocupación horaria:** Verificación visual de qué materias se dictan en cada aula en tiempo real y qué laboratorios quedan vacíos.

3. **Planeamiento Físico, Obras y Mantenimiento Edilicio (Equipo de Seba Ortiz):**
   - **Relevamiento y cómputo métrico:** Cálculo preciso de metros cuadrados y lineales para cómputo de pintura, pisos graníticos, aperturas de vanos, carpinterías y tendidos de conductos/cables.
   - **Simulación de reformas:** Evaluación previa en 3D de reformas edilicias, redistribución de tabiques o mudanzas de oficinas (ASTID, RRII) sin mediciones in situ.

4. **Higiene, Seguridad y Planes de Evacuación:**
   - **Mapa 3D de seguridad patrimonial:** Ubicación y vencimiento de **matafuegos IRAM**, luces de emergencia, nichos hidrantes y botiquines.
   - **Rutas de evacuación:** Trazado de vías de escape hacia la escalera de emergencia exterior y puntos de encuentro en el Patio de Adoquinado.
   - **Aforos y ventilación:** Control de densidad y ventilación por m².

5. **Mantenimiento General y Climatización:**
   - **Inventario térmico y eléctrico:** Relevamiento de equipos de aire acondicionado split (frigorías, marca), tableros seccionales y control de mantenimiento preventivo.

6. **Auditoría Patrimonial y Decanato:**
   - **Control de bienes de uso:** Conteo automático de PCs, monitores, proyectores y mobiliario por sala para auditorías anuales y decisiones de inversión.

---

### 4.2. Gestión Externa (Para Alumnos, Docentes, Ingresantes y Comunidad)

1. **Orientación Universitaria (*Indoor Wayfinding* — "¿Dónde curso?"):**
   - **Buscador ágil:** Búsqueda por número de aula (`914`, `910`, `933`) o nombre (`ASTID`, `Sanitarios`), resaltando el espacio en el plano y en el modelo 3D.
   - **Trazado de rutas A*:** Cinta luminosa 3D paso a paso desde el Hall de PB hasta la puerta del aula con cálculo de metros y tiempo de caminata.

2. **Accesibilidad e Inclusión (Ruta Adaptada):**
   - **Ruta accesible por ascensor:** Modo diferenciado para personas con movilidad reducida o cargas pesadas que elimina escaleras y guía directo al ascensor interactivo.

3. **Puntos de Acceso Rápido (Códigos QR y Tótems de Autogestión):**
   - **Códigos QR en carteleras y puertas:** Apertura directa de la ruta en el celular (`visor.html?buscar=934`) en 2 segundos, sin instalar apps.
   - **Tótems táctiles en el Hall:** Consulta rápida para ingresantes, congresos, Jornadas de Puertas Abiertas (JPA) y estudiantes de intercambio (Relaciones Internacionales).

4. **Consulta Pública de Laboratorios Libres:**
   - Visualización de aulas de informática sin clases activas para estudio individual, trabajos grupales o consulta con profesores.

5. **Caminata Virtual Inmersiva (1ª Persona):**
   - Recorrido tipo "Street View" con teclado y mouse libre para conocer las instalaciones antes de comenzar las clases.

6. **Tema Visual Claro / Oscuro:**
   - Accesibilidad visual adaptable a la luz exterior del patio o a ambientes interiores según el Manual de Identidad Visual UTN FRC.

---

## 🗓️ 5. Planificación por Sprints (Hoja de Ruta / Roadmap)

El desarrollo se organiza de forma iterativa en **5 Sprints (etapas entregables)**:

| Sprint | Objetivo Principal | Entregables Clave | Estado |
| :--- | :--- | :--- | :--- |
| **Sprint 1** | **Estructura Arquitectónica, Fachada y Navegación Base** | • Extrusión 3D a escala real ($57\text{ px/m}$) y cotas del Plano de Cortes ($3.90\text{ m}$ entre pisos, $-3.50\text{ m}$ subsuelo).<br>• Fachada principal, losas casetonadas, escaleras en "U", escalera de emergencia y ascensor.<br>• Algoritmo de rutas (*pathfinding*) y cámara en 1ª persona. | ✅ **Completado** |
| **Sprint 2** | **Cerramientos Reales, Mobiliario y Contexto de Campus** | • **Planta Baja:** Puertas reales de madera y vidrio/aluminio, mamparas esmeriladas de ASTID y RRII, zócalos graníticos, revoque texturado, carteleras, señalética y matafuegos IRAM.<br>• **Carpinterías en todo el edificio (`1°`, `2°`, `3°` y `Subsuelo`):** Puertas dobles de madera en todas las aulas/laboratorios (`910`–`934`, `S-02`, `S-03`), puertas simples de madera en las terminadas en `5` (`915`, `925`, `935`), gabinetes `9n1` y locales de servicio, y puertas vidriadas de aluminio hacia el Balcón cubierto en `915/925/935`.<br>• **Pisos 1°, 2° y 3° (12 laboratorios completos — 378 PCs):** Modelado de Aulas `910/920/930` (**56 PCs c/u**), Aulas `912/922/932` + `913/923/933` (**21 PCs c/u**) y Aulas `914/924/934` (**28 PCs c/u**), todas con bancos pegados a las paredes laterales y repisa continua portagabinete unida a los bancos.<br>• **Contexto Campus (`PLANIMETIRA.pdf`):** Patio de Adoquinado, veredas, canteros verdes, Calle Maestro M. López y volúmenes traslúcidos de edificios vecinos.<br>• *Pendiente del Sprint:* Relevamiento de mobiliario interior de gabinetes, oficinas PB y laboratorios del Subsuelo. | 🔄 **En curso (90%)** |
| **Sprint 3** | **Arquitectura Modular: Template Base (Core) y Módulos Satélite** | • Desacople del visor en un **Template Base (Core Engine)** agnóstico y 3 aplicaciones satélite independientes (`alumnos`, `astid`, `planeamiento`).<br>• Catálogo unificado base (`core/datos/espacios_base.json` con 54 salas, geometría métrica, mobiliario y cantidad de PCs instaladas).<br>• Dataset técnico ASTID (`modulos/astid/datos/inventario_astid.json` con switches, VLANs, RJ45, APs Aruba y GLPI).<br>• Dataset Planeamiento (`modulos/planeamiento/datos/relevamiento_obras.json` con $2654.5\text{ m}^2$ cubiertos y $4060.5\text{ m}^2$ de muros para pintura).<br>• Reorganización limpia del repositorio (`core/js/`, `core/datos/`, `modulos/`) y Hub lanzador en `index.html`. | ✅ **Completado** |
| **Sprint 4** | **Integración en Vivo con GLPI / Monitoreo ASTID** | • Conexión mediante API REST / n8n con el servidor **GLPI** de ASTID.<br>• Actualización automática de alertas e incidencias reales sobre los laboratorios y equipos del modelo 3D. | ⏳ **Pendiente** |
| **Sprint 5** | **Despliegue Institucional y Puesta en Producción** | • Publicación en servidor interno/web de ASTID.<br>• Generación de accesos rápidos por código QR por piso/aula y pruebas de usuario. | ⏳ **Pendiente** |

---

## 📋 6. Planilla de Relevamiento Técnico (Checklist por Piso)

Para completar el **Sprint 2** sin suposiciones, se mantiene este relevamiento piso por piso:

### 6.1. Contexto Exterior del Campus (`entorno`)
- [x] **Calibración con `PLANIMETIRA.pdf`:** Escala $21.125\text{ px/m}$, Patio de Adoquinado, veredas internas, 7 canteros de área verde, árboles relevados, reja perimetral y Calle Maestro Marcelo López.
- [x] **Maqueta traslúcida de edificios vecinos:** Edificio Central, Ing. Inchaurrondo, Ing. Salcedo, Dr. Gallardo, Malvinas, Ing. Maders y Sanitarios (con auto-despeje de cámara y botón para ocultar contexto).

### 6.2. Planta Baja (`pb`)
- [x] **Hall de Ingreso:** Puertas dobles exteriores, columnas H°A°, cartelera mural, matafuegos IRAM, señalética direccional y placa UTN.
- [x] **Acceso ASTID y RRII:** Mampara vidriada con vinilo esmerilado a franjas y puerta doble vidriada que abre hacia el Hall.
- [x] **Puertas individuales de ASTID y RRII:** Puertas simples de cristal/aluminio que abren hacia el interior de cada oficina.
- [x] **Dirección Área Física [900] y Fís. Norte:** Puertas dobles de madera maciza lustrada con marco gris perla, cartel numérico, placa identificatoria y afiche.
- [x] **Acceso a Escalera del Subsuelo:** Puerta doble de aluminio blanco y vidrio esmerilado frente al Hall.
- [x] **Sanitarios PB y Accesible:** Puertas simples de madera con cartel y afiche preventivo.
- [ ] **Interior de oficinas ASTID y RRII:** Relevamiento de puestos de trabajo, racks/servidores y mobiliario interno.

### 6.3. Pisos Superiores — Planta Tipo (`1p`, `2p`, `3p`)
- [x] **Aulas 910, 920 y 930 (Ala Sur-Este):** 56 máquinas (7 filas × 8 PCs, 4 de cada lado con bancos pegados a las paredes Norte y Sur y gabinetes sobre repisa continua unida a lo largo de cada banco), tarima docente trapezoidal en el centro, pizarrón central y proyector.
- [x] **Aulas 912, 922 y 932 (Ala Norte-Este):** 21 máquinas en total con mesones pegados a ambas paredes laterales (3 filas lado ventana de 4+4+4 PCs alineadas sin PC desacomodada adelante y 3 filas lado puerta de 3+3+3 PCs con la 1ª fila desplazada para librar la mocheta y la puerta doble, gabinetes sobre repisa continua unida a cada banco y pizarrón blanco sobre pared interna).
- [x] **Aulas 913, 923 y 933 (Ala Norte-Oeste):** 21 máquinas en total con mesones pegados a ambas paredes laterales (3 filas lado ventana de 4+4+4 PCs alineadas sin PC desacomodada adelante y 3 filas lado puerta de 3+3+3 PCs con la 1ª fila desplazada para librar la mocheta y la puerta doble, gabinetes sobre repisa continua unida a cada banco y pizarrón blanco sobre pared interna).
- [x] **Puertas interactivas en 1°, 2° y 3° piso:** Puertas **dobles de madera** replicadas de PB en todas las aulas (`910/920/930`, `912/922/932`, `913/923/933`, `914/924/934`), puertas **simples de madera** en las terminadas en `5` (`915`, `925`, `935`), Gabinetes `9n1`, Sanitarios y Local Técnico, y **puertas vidriadas de aluminio** de salida al Balcón cubierto en `915`, `925` y `935`.
- [x] **Aulas 914, 924 y 934 (Ala Sur-Oeste):** 28 máquinas en total con bancos pegados a ambas paredes laterales (4 filas lado ventana Sur de 4×4 = 16 PCs y 3 filas lado puerta Norte de 3×4 = 12 PCs dejando libre el ingreso de la puerta doble), repisa continua unida a cada banco, escritorio docente blanco adosado delante de la 1ª fila Norte, pizarrón blanco con portaborrador sobre pared Este, proyector colgante y cartel acrílico LED `SALIDA`.
- [ ] **Gabinetes de Consulta (`9n1` y `9n5`) y Cuarto Técnico:** Relevar equipamiento interior.

### 6.4. Subsuelo (`subsuelo`)
- [x] **Puertas interactivas del Subsuelo:** Puertas dobles de madera en `Laboratorio de Física 2` (`S-02`) y `Laboratorio de Física 3` (`S-03`), y puertas simples de madera en `Lab. Física 1` (`S-01`), `Taller de Física` (`S-04`), `Local Técnico`, `Depósito` y `Escalera`.
- [ ] **Equipamiento interior de Física:** Relevar mesadas de laboratorio, instrumental y mobiliario de los Laboratorios 1, 2, 3 y Taller de Física.

---

## 🏗️ 7. Arquitectura Técnica del Software

El proyecto sigue una arquitectura modular en JavaScript (ES Modules) sin dependencias pesadas de compilación, facilitando su mantenimiento en ASTID:

```text
modelado_facultad/
├── index.html                  # Hub lanzador y portal de acceso al ecosistema
├── visor.html                  # Template Base · Core 3D agnóstico (espacialidad, mobiliario y PCs)
├── iniciar_visor.bat           # Script de arranque rápido (servidor local + navegador)
├── detener_visor.bat           # Script para detener el servidor
├── servidor.py                 # Servidor HTTP local Python
├── core/                       # Motor 3D compartido (Core Engine)
│   ├── js/                     # script.js, mobiliario.js, puertas.js, escaleras.js, entorno.js, nav.js
│   └── datos/                  # espacios_base.json (54 salas, geometría, PCs), walls.json
├── modulos/                    # Aplicaciones satélite desacopladas
│   ├── alumnos/                # Portal Alumnos (Wayfinding, búsqueda ágil, ruteo accesible 1-clic)
│   ├── astid/                  # Gestión Interna ASTID (Switches, VLANs, RJ45, APs y tickets GLPI)
│   │   └── datos/              # inventario_astid.json
│   └── planeamiento/           # Gestión Interna Obras (Cómputo métrico m², muros de pintura, solados)
│       └── datos/              # relevamiento_obras.json
├── planos/                     # Planos oficiales de arquitectura y planimetría general
├── assets/                     # Tipografías oficiales UTN FRC y logos vectoriales
├── scripts/                    # Scripts auxiliares de generación y análisis métrico
└── documentos/                 # Documentación funcional, técnica (Arquitectura, Gemelo Digital, etc.)
```
