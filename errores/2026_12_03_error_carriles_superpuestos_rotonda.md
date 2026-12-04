# 2026-12-03 — Choques y bloqueos en la rotonda chica por carriles superpuestos

## 1. Contexto / Qué se intentó
Verificar que el tráfico de `modulos/estacionamiento/trafico_gta.js` respete las orientaciones 2-2, 3-1 y 1-3 sin
cruzar el cordón central ni chocar en los 2 carriles chicos de Maestro López y Av. Cruz Roja. Se armó un arnés
headless (`scripts/test_trafico/sim.mjs`) que corre 15 escenarios de 240 s y audita choques OBB, cordones,
contramano, orientación de garitas y autos trabados.

## 2. Error exacto / síntoma
- Ningún auto pisó los cordones centrales ni usó un carril de garita contra la orientación (eso estaba bien).
- Sí había autos encimados y la rotonda quedaba trabada para siempre (> 45 s sin moverse) en casi todos los
  escenarios. Peores casos: `cr1_exit_to_rot x cre_west_2` (más de 20.000 frames encimados) y
  `crw_in x crw_in_L2` / `ml_south_2 x ml_south_2_L2` en la entrada al anillo.
- Además, Av. Cruz Roja Oeste (tramo entre la rotonda y Vélez Sársfield) estaba dibujada con 2 carriles por
  sentido, pero en la realidad tiene uno solo por sentido.

## 3. Causa raíz verificada
1. **Aristas superpuestas:** la salida de CR-1 (`cr1_exit_to_rot`) y las salidas de Garita ML (`ml1/ml2_exit_to_north`)
   eran aristas propias que se dibujaban *encima* de los carriles de la calle hasta la rotonda o hasta x = -114.
   El IDM solo sigue al auto de adelante en la misma arista o en la ruta, así que dos autos en aristas superpuestas
   no se veían y se pisaban.
2. **2 carriles que entran a un anillo de 1 carril:** `crw_in`/`crw_in_L2`, `cre_west_*`/`cre_west_2_L2` y
   `ml_south_2`/`ml_south_2_L2` terminan en el mismo punto del anillo sin ninguna regla de cremallera. Lo mismo al
   salir del anillo hacia 2 carriles (bifurcación).
3. **Espera cruzada en la unión con el anillo:** el auto del anillo frenaba para dejar entrar al que ya cruzó el Ceda
   el Paso (B1-bis) y el que entraba frenaba por el auto del anillo (sensor de cono / OBB). Los dos quedaban parados
   y toda la rotonda se trababa. Se agravaba cuando dos ramas entraban a la vez (la de Cruz Roja Este está a solo
   6,6 m aguas arriba de la de Maestro López).

## 4. Solución / cómo evitarlo
- Cruz Roja Oeste: 1 carril por sentido (`crw_in` v = 4398, `crw_out` v = 4322), calzada angosta en `entorno.js`.
- `cre_west_2` se partió en u = 2560: la salida CR-1 termina ahí y sigue por `cre_west_3`, el mismo carril que los pasantes.
- `ml_north_to_end(_L2)` se partió en x = 84: las salidas ML-1/ML-2 terminan ahí y siguen por `ml_north_west(_L2)`.
- Aristas hermanas (que terminan o nacen en el mismo punto) se detectan solas y se ordenan con un líder virtual
  (`liderVirtualHermanos`). Un auto esperando en la línea de una salida de garita no es líder de nadie.
- Unión con el anillo: el del anillo cede solo si el que entra le lleva `MARGEN_UNION_ANILLO` (2,5 m); el que entra no
  frena por el del anillo que le está cediendo; y nadie entra si otra rama aguas arriba ya tiene un auto comprometido.
- **Regla:** nunca dibujar una arista de tráfico encima de un carril existente; partir el carril y unir la ruta.
  Correr `scripts/test_trafico/sim.mjs` después de tocar el grafo vial.
