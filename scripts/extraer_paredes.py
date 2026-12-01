"""
Extrae las PAREDES de los planos del Edificio Possetto.

Idea: en los planos las paredes son lineas negras GRUESAS (12-20 px) y todo lo
demas (cotas, textos, puertas, escaleras) son lineas finas (1-3 px).
Con una "apertura morfologica" se borran las lineas finas y quedan solo las
paredes. Luego se descomponen en rectangulos para poder levantarlos en 3D.

Salida: walls.json  ->  { "1p": [[x1,y1,x2,y2], ...], ... }  (en pixeles del plano)
Uso:    python extraer_paredes.py
"""
import json
import os
import cv2
import numpy as np

# Rutas relativas a la carpeta raíz del proyecto (modelado_facultad)
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLANOS_DIR = os.path.join(BASE_DIR, "planos")
WALLS_PATH = os.path.join(BASE_DIR, "walls.json")

PISOS = ["subsuelo", "pb", "1p", "2p", "3p", "azotea"]
KERNEL = 7          # todo lo mas fino que esto se descarta (no es pared)
UMBRAL = 110        # gris < UMBRAL = "negro"


def recortar_titulo(gris):
    """Quita el cartel inferior ('EDIF. POSSETTO - 1°PISO'): queda tras un hueco en blanco."""
    h = gris.shape[0]
    filas_con_tinta = (gris < UMBRAL).sum(axis=1) > 0
    # buscamos, desde abajo, un hueco blanco grande que separe plano y titulo
    corte = h
    en_hueco = 0
    for y in range(h - 1, h // 2, -1):
        if not filas_con_tinta[y]:
            en_hueco += 1
        else:
            if en_hueco > 60:           # hueco de mas de 60 px => ahi termina el plano
                corte = y + 1
                break
            en_hueco = 0
    # si el primer bloque de tinta desde abajo es el titulo, el corte queda justo sobre el hueco
    return corte


def descomponer_en_rectangulos(mascara, paso=2):
    """Barrido por filas: une tramos horizontales iguales de filas consecutivas."""
    m = mascara[::paso, ::paso]
    h, w = m.shape
    activos = {}      # (x1,x2) -> y de inicio
    rects = []
    for y in range(h + 1):
        fila = m[y] if y < h else np.zeros(w, dtype=np.uint8)
        # tramos de unos en esta fila
        d = np.diff(np.concatenate(([0], fila, [0])))
        ini = np.where(d == 1)[0]
        fin = np.where(d == -1)[0]
        tramos = list(zip(ini, fin))
        nuevos = {}
        for (x1, x2) in tramos:
            clave = None
            for (a1, a2) in activos:
                if abs(a1 - x1) <= 1 and abs(a2 - x2) <= 1:   # misma columna (con tolerancia)
                    clave = (a1, a2)
                    break
            if clave is not None:
                nuevos[clave] = activos.pop(clave)
            else:
                nuevos[(x1, x2)] = y
        for (a1, a2), y0 in activos.items():       # los que no continuaron se cierran
            rects.append([int(a1 * paso), int(y0 * paso), int(a2 * paso), int(y * paso)])
        activos = nuevos
    return rects


def main():
    salida = {}
    for piso in PISOS:
        path_plano = os.path.join(PLANOS_DIR, f"plano_{piso}.png")
        img = cv2.imread(path_plano, cv2.IMREAD_GRAYSCALE)
        if img is None:
            print(f"Error: No se pudo cargar {path_plano}")
            continue
        corte = recortar_titulo(img)
        img = img[:corte, :]
        negro = (img < UMBRAL).astype(np.uint8)

        k = cv2.getStructuringElement(cv2.MORPH_RECT, (KERNEL, KERNEL))
        paredes = cv2.morphologyEx(negro, cv2.MORPH_OPEN, k)

        # descartar manchas minusculas
        n, etiquetas, stats, _ = cv2.connectedComponentsWithStats(paredes, connectivity=8)
        limpio = np.zeros_like(paredes)
        for i in range(1, n):
            if stats[i, cv2.CC_STAT_AREA] >= 150:
                limpio[etiquetas == i] = 1

        rects = descomponer_en_rectangulos(limpio)
        salida[piso] = {"alto_px": int(img.shape[0]), "rects": rects}
        print(f"{piso:9s} corte_y={corte:5d}  paredes={int(limpio.sum()):7d} px  rectangulos={len(rects)}")

        # vista previa para verificar a ojo
        vista = cv2.cvtColor((255 - img), cv2.COLOR_GRAY2BGR) * 0 + 255
        vista[limpio == 1] = (40, 40, 40)
        path_debug = os.path.join(PLANOS_DIR, f"debug_paredes_{piso}.png")
        cv2.imwrite(path_debug, vista)

    with open(WALLS_PATH, "w", encoding="utf-8") as f:
        json.dump(salida, f)
    print(f"walls.json generado en {WALLS_PATH}")


if __name__ == "__main__":
    main()
