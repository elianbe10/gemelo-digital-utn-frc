---
trigger: always_on
description: Convención de documentación en documentos/ y registro de errores no triviales en errores/ para modelado_facultad.
---

## Documentación y Registro de Errores (`modelado_facultad`)

* **Documentación (`documentos/`):** No crear una carpeta `docs/` paralela; mantener toda la documentación técnica, arquitectura y guías en `documentos/` (actualizada con el estado real vigente, tablas y diagramas Mermaid cuando aporten claridad).
* **Registro de Errores (`errores/`):** Cuando aparezca un bug no trivial, falla de entorno o trampa de lógica (ej. caché `?v=`, colisiones en carriles reversibles), documentarlo en `errores/YYYY_MM_DD_error_[tema_corto].md` con:
  1. Contexto / qué se intentó
  2. Error exacto o síntoma observado
  3. Causa raíz verificada
  4. Solución / cómo evitarlo
* No registrar errores triviales de tipeo o sintaxis simple para evitar ruido.
