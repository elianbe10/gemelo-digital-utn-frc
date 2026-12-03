# Warning de `clearcoat` en `MeshStandardMaterial` (matafuegos de pared)

1. **Contexto / Qué se intentó:** al cargar el visor 3D, `crearMatafuegosPared()` en `core/js/puertas.js` crea el material rojo del extintor (`matExtintor`) con `clearcoat` y `clearcoatRoughness`.
2. **Error exacto:** Three.js avisa en consola `THREE.Material: 'clearcoat' is not a property of THREE.MeshStandardMaterial.` (y lo mismo para `clearcoatRoughness`). El barniz no se aplicaba.
3. **Causa raíz verificada:** `clearcoat`, `clearcoatRoughness`, `transmission`, `sheen` e `iridescence` solo existen en `MeshPhysicalMaterial`. `MeshStandardMaterial` ignora esas claves y emite el warning.
4. **Solución / Cómo evitarlo:** el material pasó a `new THREE.MeshPhysicalMaterial({...})`. Regla: si un material usa alguna de esas propiedades, crearlo como `MeshPhysicalMaterial`. Buscar antes de commitear con `grep -n "clearcoat\|transmission\|sheen" core modulos -r`.
