# Watermark Pro — Garden Propiedades

Aplicación Electron profesional para macOS que agrega marcas de agua personalizables a imágenes JPG, PNG y WEBP, y las empaqueta en un ZIP listo para descargar.

## Requisitos

- macOS 10.15+
- Node.js 18+
- npm 9+

## Instalación

```bash
npm install
```

## Uso en desarrollo

````bash
npm start
```PROYECTO: Aplicación Electron para Watermark de Imágenes en macOS

OBJETIVO:
Crear una aplicación Electron profesional para macOS que permita:
1. Seleccionar/arrastra múltiples imágenes (JPG, PNG, WEBP)
2. Agregar automáticamente una marca de agua personalizable
3. Descargar todas las imágenes procesadas en un archivo ZIP

REQUISITOS TÉCNICOS:

Stack:
- Electron 28+
- Node.js 18+
- Sharp (procesamiento de imágenes)
- Archiver (compresión ZIP)
- Fluent UI o similar para diseño moderno

Estructura del proyecto:
watermark-app/
├── src/
│   ├── main.js (main process)
│   ├── preload.js (context bridge)
│   ├── index.html (UI)
│   ├── styles.css (estilos)
│   └── renderer.js (evento handler)
├── package.json
└── forge.config.js

CARACTERÍSTICAS FUNCIONALES:

1. **Interfaz (index.html + styles.css)**
   - Drag-and-drop zone centrada, profesional
   - Preview de imágenes seleccionadas
   - Control deslizante para opacidad del watermark (0-100%)
   - Input de texto para customizar el texto del watermark
   - Selector de posición (esquinas + centro)
   - Selector de tamaño de fuente
   - Botón "Procesar y Descargar"
   - Barra de progreso durante procesamiento
   - Indicador de estado (esperando, procesando, listo)

2. **Funcionalidad (main.js)**
   - IPC handlers para comunicación con renderer
   - Procesar imágenes con Sharp:
     * Agregar watermark con parámetros (posición, opacidad, fuente, texto)
     * Mantener calidad original
     * Soportar EXIF data
   - Crear ZIP automáticamente con archivos procesados
   - Guardar en ~/Downloads automáticamente
   - Manejo robusto de errores
   - Validación de tipos de archivo

3. **Seguridad**
   - Context isolation: true
   - Node integration: false
   - Preload script con exposeInMainWorld

4. **Build/Packaging**
   - Configurar @electron-forge para generar .dmg
   - Icono profesional (placeholder SVG)
   - Versión: 1.0.0
   - Nombre: "Watermark Pro"

ESPECIFICACIONES DE DISEÑO:

- Color scheme: Azul profesional (#007AFF) + gris moderno (#f5f5f5)
- Font: -apple-system, BlinkMacSystemFont (nativa Mac)
- Padding/spacing: 20px estándar
- Border radius: 8px para elementos principales
- Sombras sutiles para profundidad
- Dark mode compatible

WATERMARK POR DEFECTO:
- Texto: "© 2024"
- Posición: esquina inferior derecha
- Opacidad: 60%
- Tamaño fuente: 40px
- Color: Blanco

REQUISITOS DE UX:
- Sin lag durante drag-drop
- Feedback visual claro (spinner durante procesamiento)
- Mensajes de éxito/error nativos de macOS (dialog.showMessageBox)
- Prevenir múltiples clicks simultáneos
- Validar al menos 1 imagen antes de procesar

OUTPUT ESPERADO:
- Ejecutable .app en ~/out/make
- Archivo .dmg listo para distribución
- Todas las dependencias resueltas en package.json
- README.md con instrucciones de instalación

INSTRUCCIONES FINALES:
1. Genera el proyecto completo con estructura correcta
2. Implementa todas las características descritas
3. Instala dependencias (npm install)
4. Prueba que funcione (npm start)
5. Configura Electron Forge para build (.dmg)
6. Proporciona comando para compilar: npm run make

## Compilar .app y .dmg

```bash
npm run make
````

El resultado queda en `out/make/`.

## Características

- Drag & drop de múltiples imágenes
- Preview en grilla antes de procesar
- Control de opacidad (0–100%)
- Texto del watermark personalizable
- Selector de posición (9 zonas)
- Selector de tamaño de fuente (12–120 px)
- Selector de color
- ZIP guardado automáticamente en `~/Downloads`
- Barra de progreso en tiempo real
- Diálogo nativo macOS con opción "Abrir en Finder"
- Dark mode compatible
