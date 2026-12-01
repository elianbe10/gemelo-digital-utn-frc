# Guía de Fundamentos: Desarrollo Web, JavaScript y Three.js

Esta guía resume todos los conceptos fundamentales explicados durante el inicio del proyecto de **Modelado 3D de la Facultad**, orientada a conectar los conocimientos previos en **Python, Algoritmos y Paradigmas de Programación** con el ecosistema Web.

---

## 🧱 1. El Trío Fundamental de la Web (HTML, CSS, JavaScript)

En la web, el desarrollo visual e interactivo se divide en 3 capas principales:

```
┌─────────────────────────────────────────────────────────────┐
│ 1. HTML  ──> Estructura y Contenido (El Esqueleto)           │
│ 2. CSS   ──> Estética, Colores y Layout (La Pintura/Diseño) │
│ 3. JS    ──> Lógica, 3D e Interacciones (El Motor/Cerebro)  │
└─────────────────────────────────────────────────────────────┘
```

| Tecnología | Nombre Completo | Rol | Analogía |
| :--- | :--- | :--- | :--- |
| **HTML** | *HyperText Markup Language* | Define qué elementos existen en pantalla (`<h1>`, `<div>`, `<canvas>`). | El esqueleto o ladrillos de una casa. |
| **CSS** | *Cascading Style Sheets* | Define cómo se ven los elementos (colores, sombras, tamaños, posiciones). | La pintura, muebles e iluminación. |
| **JavaScript** | *JavaScript (JS)* | Código de programación real (variables, funciones, 3D, eventos). | El sistema eléctrico y la domótica. |

---

## 🧠 2. Paradigmas de Programación en JavaScript

Al igual que Python, JavaScript es **Multiparadigma**:

1. **Orientado a Objetos (POO):**
   - Creación de instancias: `const scene = new THREE.Scene();`
   - Métodos y propiedades: `camera.position.set(30, 25, 35);`
2. **Orientado a Eventos (Event-Driven):**
   - Escuchadores de eventos para interactuar con el usuario:  
     `window.addEventListener('click', (event) => { ... });`
3. **Programación Funcional:**
   - Funciones flecha `(ev) => { ... }`, métodos inmutables y de orden superior (`.forEach()`, `.map()`).
4. **Programación Imperativa:**
   - Condicionales `if/else` y bucles tradicionales para recorrer objetos 3D.

---

## ⚡ 3. ¿Cómo Ejecuta el Navegador el Código? (C++ y V8)

Aunque el usuario escribe en **JavaScript**, los navegadores (Chrome, Edge) están programados en **C++** por razones de rendimiento:

- **Motor V8 (de Google):** Es un componente interno de Chrome programado en C++ que toma el código de JavaScript y lo **traduce a velocidad luz a código de máquina**.
- **Three.js + WebGL:** La librería Three.js le da instrucciones al motor V8, el cual se comunica directamente con la **Tarjeta Gráfica (GPU)** de la computadora para renderizar luces, sombras y polígonos en 3D.

---

## 🌐 4. Servidor Web Local (`localhost`) vs Protocolo de Archivo (`file://`)

### ❌ ¿Por qué no funciona el 3D con doble clic (`file://`)?
Cuando abres un archivo HTML haciendo doble clic en Windows, la barra de direcciones muestra `file:///C:/Users/...`. 
Por reglas estrictas de seguridad (CORS), los navegadores **bloquean la importación de módulos JavaScript (`import * as THREE`)** en archivos locales en el disco.

### 🟢 ¿Qué es un Servidor Web Local (`http://localhost:8000`)?
Un servidor local es un pequeño programa (ejecutado por ejemplo con `python -m http.server 8000`) que vive dentro de tu propia máquina.
- **`localhost`** significa *"mi propia computadora"*.
- Le permite a Chrome tratar a tus archivos locales como si estuvieran en una página web real (`http://`), desbloqueando todas las capacidades 3D y de JavaScript.
- **Es 100% privado:** Nadie más en internet puede ver tu `localhost`.

---

## 📂 5. Arquitectura de Archivos del Proyecto

Para mantener el código limpio y profesional, el proyecto se separa en archivos especializados:

- **`index.html`:** Contiene solo la estructura HTML y la carga de estilos CSS.
- **`script.js`:** Contiene el código de programación pura en JavaScript con la lógica de Three.js.
- **`EDIF.POSSETTO-Modelo.pdf`:** Plano arquitectónico del edificio Possetto (base para el modelado 3D definitivo).

---

> 📌 **Nota:** Este documento sirve como material de consulta y estudio para conectar los conceptos de la facultad con el desarrollo del proyecto 3D.
