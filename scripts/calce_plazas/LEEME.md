# Calce de plazas al plano CAD (planimetria_campus.png)

Requiere: `pip install opencv-python-headless numpy pillow`.
Correr desde esta carpeta, en orden:

1. `python det.py`   -> detecta los topes "o" de cada plaza (rings.json)
2. `python north.py` -> detecta las marcas oscuras de la playa Norte (north.json)
3. `python gen.py`   -> arma nuevo.json con las plazas calzadas (una plaza por tope del plano)
4. `python ov2.py nuevo.json x0 y0 x1 y1 zoom salida.png` -> superpone las plazas sobre el plano para controlar

Las filas se definen a mano en gen.py (columna/fila de topes, rango, profundidad y sentido),
en píxeles de planimetria_campus.png. Copiar nuevo.json a modulos/estacionamiento/datos/datos_estacionamiento.json.
