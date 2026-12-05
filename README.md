# 🏛️ Gemelo Digital 3D & Simulación de Campus — UTN-FRC

Plataforma web interactiva desarrollada para la **Universidad Tecnológica Nacional – Facultad Regional Córdoba (UTN-FRC / Área ASTID)**. Combina un **Gemelo Digital 3D** del Edificio Ing. Possetto con un **Simulador de Movilidad y Estacionamiento Inteligente** sobre planimetría CAD oficial.

## 🧩 Módulos del Proyecto

### 1. Gemelo Digital 3D — Edificio Ing. Possetto (`core/`, `visor.html`)
- **Relevamiento e Infraestructura:** Modelado de 5 niveles (Subsuelo, Planta Baja, 1°, 2°, 3° Piso y Azotea), 54 salas, 12 laboratorios y 410 puestos de trabajo.
- **Arquitectura Modular (*Template Base* + Módulos Satélite):** Core reutilizable (`possetto-core.js`) consumido por módulos independientes:
  - `modulos/astid/`: Gestión de infraestructura IT e integración visual de tickets **GLPI** en vivo.
  - `modulos/alumnos/`: Navegación y orientación estudiantil.
  - `modulos/planeamiento/`: Visualización de espacios y ocupación.
- **Motor de Ruteo (Wayfinding A\*):** Cálculo de rutas óptimas entre salas considerando accesibilidad (escaleras y ascensores).

### 2. Movilidad y Estacionamiento Inteligente (`modulos/estacionamiento/`)
- **Simulación Vial 2D/3D:** Modelado de accesos, 680 plazas de estacionamiento, 4 carriles reversibles y flujo vehicular (`simulador_2d_jc.html`, `estacionamiento.js`, `trafico_gta.js`).
- **Control de Acceso:** Simulación de 8 cámaras **ALPR** sobre loops inductivos, tótems QR y validación con sistema Solutia.

## 🛠️ Stack Tecnológico

- **Frontend / 3D:** HTML5, CSS3, JavaScript (ES Modules), **Three.js**
- **Datos y Scripts:** JSON georreferenciado, Python 3 (extracción de geometrías CAD y servidor local sin caché)

## 🚀 Ejecución en Local

```powershell
# Levantar el servidor local sin caché
python servidor.py
```

Luego abrir en el navegador:
- **Portal principal:** `http://localhost:8000/`
- **Visor 3D:** `http://localhost:8000/visor.html`
- **Simulador de Estacionamiento:** `http://localhost:8000/modulos/estacionamiento/`
