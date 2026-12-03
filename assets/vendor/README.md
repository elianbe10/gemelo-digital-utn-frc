# Dependencias de terceros servidas en local

Todo lo que antes venía de CDN (unpkg, cdn.tailwindcss.com) se sirve desde acá,
así el visor y los simuladores funcionan sin internet con `python servidor.py`.

## Three.js 0.160.0 (`three@0.160.0/`)

- `build/three.module.js` y `examples/jsm/controls/OrbitControls.js`, copiados
  sin cambios del paquete npm `three@0.160.0` (licencia MIT, ver `LICENSE`).
- Las páginas los cargan con un importmap relativo (`"three"` y `"three/addons/"`).
- Si se usa otro addon (p. ej. `GLTFLoader`), copiarlo desde el mismo paquete
  respetando la ruta `examples/jsm/...`:
  `npm pack three@0.160.0 && tar xzf three-0.160.0.tgz`.

## Tailwind CSS (`tailwind/`)

- `simulador_2d_jc.css` es el CSS compilado (Tailwind 3.4.17) con solo las
  clases que usa `modulos/estacionamiento/simulador_2d_jc.html`.
- Si se agregan clases nuevas al simulador, regenerar desde la raíz del repo:

```
npx tailwindcss@3.4.17 -c assets/vendor/tailwind/tailwind.config.js -i assets/vendor/tailwind/input.css -o assets/vendor/tailwind/simulador_2d_jc.css --minify
```

  Las clases armadas en JS tienen que aparecer completas en el archivo
  (`'bg-rose-500'`, no `` `bg-${color}-500` ``) para que Tailwind las detecte.
