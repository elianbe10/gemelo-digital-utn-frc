# Registro de Errores (`errores/`)

En esta carpeta se documentan **en el momento** únicamente errores no triviales, fallas de entorno, bugs de librería o reglas de negocio críticas para no repetir tropiezos entre sesiones.

## Convención de nombre
`YYYY_MM_DD_error_[tema_corto].md`

## Estructura mínima
1. **Contexto / Qué se intentó:** comando, archivo o flujo ejecutado.
2. **Error exacto:** código de salida, mensaje literal o síntoma observado.
3. **Causa raíz verificada:** por qué falló realmente (sin suposiciones).
4. **Solución / Cómo evitarlo:** qué lo resolvió o qué regla seguir para no volver a caer en lo mismo.
