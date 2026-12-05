# Autos trabados en los pasillos de la playa (estacionamiento real)

**Fecha:** 2026-12-04 · **Módulo:** `modulos/estacionamiento/trafico_gta.js`, `scripts/caminos_plazas/generar.py`

## 1. Contexto / Qué se intentó
Simulación de estacionamiento real: cada auto recorre los pasillos hasta su plaza y sale marcha atrás. Se probó con el visor, simulando por pasos desde la consola (`motor.update(1/30)` en bucle) en 2-2, 3-1, 1-3 y con carga alta.

## 2. Error exacto (síntomas)
1. Fila entera detenida en la entrada Frontal desde la Garita CR (`cr_inside_to_frontal`): el primer auto, ya en su pasillo, quedó de frente contra la fila que venía entrando (espera > 130 s).
2. Con muchos egresos, cientos de autos detenidos en los empalmes de los pasillos con las salidas: A esperaba a B, B a C, C a A.
3. Autos clavados en `ml1/ml2_exit_to_north` más de 3 minutos.

## 3. Causa raíz verificada
1. El camino calculado daba **media vuelta** pegado al ancla de llegada. El Dijkstra no tiene en cuenta el rumbo y solo bloqueaba 5 m detrás del ancla.
2. En la playa, los sensores frontales de autos que se cruzan en ángulo se ven mutuamente y ambos frenan. Son esperas circulares de 3 o más autos que el desempate por pares no detecta.
3. `debeCederPasoEnCruceT` esperaba un hueco de 28 m que nunca llegaba porque esperaba también a la **mano contraria** y a los autos ya pasados. Además contaba como tránsito a los que esperaban detrás en la misma salida.

## 4. Solución / Cómo evitarlo
1. Generador:
   - Cerca del ancla, el auto tiene que seguir ~3 m derecho antes de doblar y no puede volver hacia atrás (9 m).
   - Se rechazan los caminos con giros de más de ~110° en 3–5 m, contando el tramo de llegada (`sin_horquilla`, `sigue_sentido`).
   - Regla: **todo camino nuevo hay que revisarlo con el rumbo de llegada incluido.**
2. Motor:
   - Cada auto anota a quién espera (`_bloq`). `destrabarCiclos` busca rondas cada 0,5 s y hace que uno de la ronda deje de esperar a su bloqueador por 3,5 s, prefiriendo al de la calle principal.
   - En los cruces en ángulo de la playa vuelve a regir la prioridad: el que sale del pasillo cede.
3. Ceder en T:
   - Se ignora la mano contraria, a los que ya pasaron y a los que esperan detrás en la misma salida.
   - Tras 7 s de espera alcanza un hueco de 14 m.
4. Para probar sin depender de que el panel del navegador esté visible: simular por pasos y buscar cadenas de espera que no terminan en un auto en movimiento, una barrera o un ceda el paso.
