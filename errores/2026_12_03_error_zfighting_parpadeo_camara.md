# Parpadeo del suelo al mover la cámara (z-fighting)

## 1. Contexto / Qué se intentó
Simulador 3D de estacionamiento (`modulos/estacionamiento/index.html`). Al orbitar o hacer zoom en la vista General, el piso del campus parpadea.

## 2. Error exacto (síntoma)
Calzadas, veredas, césped, calco CAD y plazas "titilan" y se pisan entre sí (franjas que aparecen y desaparecen) mientras la cámara se mueve. Sin errores en consola.

## 3. Causa raíz verificada
Z-fighting por falta de precisión del buffer de profundidad:
- Las capas del suelo están separadas por milímetros: suelo `yS=-0.06`, calles `yS+0.012…0.016`, veredas `yS+0.022…0.028`, calco CAD `-0.039`, playón `-0.04`, plazas `-0.031` (diferencias de 1 a 15 mm).
- La cámara usaba `near = 0.5`, `far = 1400` con buffer de profundidad lineal (24 bits). La precisión a distancia `z` es ≈ `z² / (near · 2²⁴)`: a 250 m da ≈ 7 mm, del mismo orden que la separación entre capas. La vista normal está a 150-400 m, así que las capas empatan en profundidad y el ganador cambia con cada movimiento de cámara.

## 4. Solución / Cómo evitarlo
- `modulos/estacionamiento/estacionamiento.js`: `new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true })` y `near` de la cámara de `0.5` a `1.0` (la `minDistance` de OrbitControls es 6 m, no se recorta nada). Con buffer logarítmico la precisión a 250 m pasa a ≈ 0.1 mm.
- `index.html`: cache-bust `estacionamiento.js?v=17`.
- Regla: al apilar planos coplanares separar las capas al menos ~2 cm, o usar `polygonOffset`/`renderOrder` + `depthWrite:false`; nunca bajar `near` por debajo de lo necesario.

## 5. Segunda pasada (mismo día)
- El calco CAD (`yCAD = -0.039`) quedaba a 1 mm de la vereda (`yS+0.022 = -0.038`): era el par que más competía. Se subió a `yCAD = -0.012` (1-4 cm sobre todas las capas del piso, bajo las ruedas de los autos). Cache-bust `?v=18`.
- Otro hilo pisó `estacionamiento.js` a las 18:37 y se perdió el `logarithmicDepthBuffer`; se restauró a las 18:38. Si el parpadeo "sigue", verificar con Ctrl+F5 que el archivo cargado tenga ambos cambios.
- Prueba de descarte: botón "Calco CAD: OFF"; si con el calco apagado ya no parpadea, la causa es el calco y recién ahí vale la pena reemplazarlo por geometría propia.

## 6. Edificios fuera de la silueta del plano
Los volúmenes de `core/js/entorno.js` (`crearVolumenEdificio`) estaban como rectángulos aproximados, corridos y con otro tamaño que la silueta del calco (p. ej. A.V.E.I.T., Guardia/Dasuten, Servicios Grales., Auditorio, Laboratorios, Soro, Sueldo, Comedor, Planta Piloto, Malvinas, Maders, Gallardo, Salcedo). Se re-trazaron sus `polyUV` sobre `planos/planimetria_campus.png` (conversión: `u = (px-875)*3.03347+198`, `v = (py-1536)*3.03347+1576`). Cache-bust: `entorno.js?v=17`, `estacionamiento.js?v=19`. Pendiente de revisar a ojo: Inchaurrondo, Central, Sanitarios (no se tocaron).

## 7. Acceso de Maestro López, A.V.E.I.T. completo y calle vs. cordón del plano
- **Garita ML corrida:** estaba ~4 m al norte y ~1,5 m al oeste de la casilla "GUARDIA" del plano (px 720-755 × 2021-2077). Se movió todo el conjunto (+1.51 m x, -4.05 m z): `garitas.garita_maestro_lopez`, `accesos`, `vias_circulacion` ml* (JSON), loops/barreras/cámaras en uv (`estacionamiento.js`) y aristas ML-1/ML-2 (`trafico_gta.js`, uv +52/+75).
- **A.V.E.I.T.:** el volumen era un rectángulo (luego solo el octógono). Se trazaron por flood-fill sobre el plano los 3 cuerpos: principal, anexo en diagonal y octógono.
- **Calle Maestro López vs. cordón del plano:** el cordón del plano está en z≈17.7 (x=38) a 18.1 (x=91) — el plano está girado ~0.35° respecto del eje del mundo —, y el modelo tenía el borde de calzada en z=16.4 (la línea negra del calco cruzaba el asfalto). Se agregó `dzCalleML(x)` (0.4 m en x=-115 → 2.0 m en x=156 → 0 en la rotonda) y se aplica a calzada, vereda, cordón, cordón central, rayas y carriles del tráfico (`zML()` en `trafico_gta.js`). La rotonda no se movió.
- Pendiente conocido: el plano dibuja la calle Maestro López más ancha (cordón z≈18 → línea exterior z≈36.9); el modelo mantiene 10 m de calzada.

## 8. Veredas del plano que no estaban modeladas
Los senderos blancos entre canteros (frente a Guardia/Dasuten, hacia Edificio Central y Auditorio) solo existían como calco. Se extrajo del plano la región peatonal conexa (flood-fill sobre `planimetria_campus.png`, ver `veredasPlanoUV` en `core/js/entorno.js`, sección 5b) y se modeló con `mats.vereda` a `yS+0.027`. Además, el polígono de calzada "Acceso Real" (`[[-1150,2965]…]`) se corrió +75 en v (≈24 px) para que coincida con el Pavimento de Hormigón del plano. Cache-bust: `entorno.js?v=20`, `estacionamiento.js?v=23`.

## 9. Calles curvas internas sin modelar (junto a la garita)

**Síntoma:** las calles curvas al este de Servicios Generales (alrededor de la plaza de hormigón y las islas) no existían como calzada; había rectángulos de asfalto (Conector Este, Explanada Oeste) que no seguían el plano y pisaban veredas y canteros.

**Causa:** el asfalto se había modelado con rectángulos aproximados y no con la silueta real del plano.

**Corrección:** se extrajo del plano la región de calzada (plaza + curva, con la isla y el óvalo como huecos) y se agregó como superficie `calzada_plano` (y=0.017) con cordón `cordon_calzada_plano` en sus bordes (sin cordón en los cortes del recorte). Se eliminaron Conector Este y Explanada Oeste y se recortó Acceso Real a la zona de aproximación de la garita.

**Prevención:** modelar las calzadas desde la silueta del plano, nunca con rectángulos que se solapen con veredas.
