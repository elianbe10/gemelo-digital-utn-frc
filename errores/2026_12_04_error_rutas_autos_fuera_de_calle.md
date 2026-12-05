# Error: los autos no respetan las calles internas del campus (04/12/2026)

## 1. Síntoma
En el simulador de estacionamiento, varios autos atraviesan edificios, canteros y filas de plazas en lugar de ir por las calles internas.

## 2. Diagnóstico
- Se midió cada ruta de `trafico_gta.js` contra la escena (qué superficie hay debajo de cada punto) y se dibujaron las rutas sobre `planos/planimetria_campus.png`, junto con las 680 plazas del JSON.
- Tramos fuera de calle encontrados:
  - `cr_inside_to_este`: cruzaba en diagonal el Edificio Soro.
  - `cr_inside_to_norte` y `cr1_out_from_norte`: cruzan Maders, su anexo y canteros (30 a 80 m fuera del asfalto).
  - `ml_inside_to_frontal`: iba por encima de la primera fila de plazas de la Playa Frontal.
  - `cr_inside_to_frontal`: terminaba sobre una isla de árboles y la mano por la calle de hormigón rozaba plazas en espiga.
  - `ml_inside_to_cubierto`: vuelve a cruzar la garita en contramano, pasa por la isla ovalada y por la esquina de Servicios Generales.
  - `ml2_out_approach`: según el plano cruza la isla en media luna. En el 3D esa isla no existe (hay un rectángulo de asfalto).

## 3. Causa
Las rutas se trazaron con las calles y edificios anteriores. Cuando el 03/12 se re-trazaron los edificios al plano (`v=19`) y se corrieron calles y accesos, las rutas no se actualizaron.

Además, la tarea 9 del 03/12 (calles curvas junto a la garita, superficie `calzada_plano`) **no estaba en `core/js/entorno.js`** ni en ninguna rama de GitHub: se perdió. Seguían los rectángulos "Conector Este" y "Explanada Oeste". Se rehízo el 04/12.

## 4. Solución (04/12)
- `cr_inside_to_este`: termina en el pasillo inferior de la Playa Este, que es la parte a la que se llega desde la Garita Cruz Roja.
- `ml_inside_to_frontal`: baja por la calle interna entre Servicios Generales y la media luna, sigue por la calle de hormigón y entra en un pasillo de la Frontal.
- `cr_inside_to_frontal`: entra en un pasillo de la Frontal. La mano por la calle de hormigón pasa a v = 3502.
- Verificado: las tres rutas quedan completas sobre asfalto (centro y ±0,95 m), no pisan plazas, y en Hora Pico Ingreso los autos las recorren a ~7,5 m/s sin errores de consola.
- `ml_a_cubierto` (reemplaza a `ml_inside_to_cubierto`): al Cubierto se entra desde la plaza de acceso, antes de la barrera, por la calle al oeste de la isla ovalada. La ocupación se suma con el nuevo callback `onIngresoSinBarrera`.
- Playa Norte (`cr_inside_to_norte` y `cr1_out_from_norte`): Elian marcó que los autos cruzaban el Edificio Malvinas y que el camino es por la calle entre Soro y el Comedor, que no estaba hecha. Nuevo recorrido: calle de hormigón → franja Soro–Comedor → pasillo de la Playa Este → calle superior → calle al norte de Maders. Se agregaron al 3D esa franja, el remate norte del pavimento de hormigón, el adoquinado al oeste del anexo de Maders y el asfalto de la calle superior de la Playa Este donde la dibuja el plano. Verificado: 100 % sobre asfalto, sin plazas pisadas, ida y vuelta completas en simulación.
- Garita de Maestro López (tarea 9 del 03/12 rehecha): calzada con la silueta del plano (`calzada_plano`) en lugar de los rectángulos Conector Este y Explanada Oeste. `ml2_out_approach` sube por la calle exterior de la media luna (antes la cruzaba), la entrada ML-1 baja por la calle interior y ML-2 (modo 3-1) por la exterior, con un tramo común `ml_frontal_tail`. Verificado en los tres modos.

## 5. Prevención
Cada vez que se cambie una calle, un acceso o un edificio en `entorno.js`, volver a dibujar las rutas sobre el plano y medir que queden sobre asfalto y fuera de las plazas. El script de dibujo y validación usado está descripto en la bitácora del 04/12.
