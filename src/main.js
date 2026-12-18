const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 960,
    height: 760,
    minWidth: 760,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 22, y: 22 },
    backgroundColor: '#E4EFE9',  // = --bg del CSS, evita destello al abrir
    show: false
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });
}

app.whenReady().then(() => {
  // Empaquetada, macOS usa assets/icon.icns; en `npm start` hay que ponerlo a mano
  if (!app.isPackaged && app.dock) app.dock.setIcon(path.join(__dirname, '..', 'assets', 'icon.png'));
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ─── IPC: Procesar imágenes ────────────────────────────────────────────────

const MAX_OUTPUT_BYTES = 10 * 1024 * 1024; // 10 MB por imagen en el ZIP

// Escribe la imagen y, si supera MAX_OUTPUT_BYTES, baja calidad y luego
// redimensiona hasta entrar en el límite (o hasta alcanzar un piso razonable).
async function writeWithinSizeLimit(pipeline, ext, outputPath, originalWidth) {
  const isJpeg = ext === '.jpg' || ext === '.jpeg';
  const isPng = ext === '.png';
  const isWebp = ext === '.webp';

  let quality = 95;
  let scale = 1;

  while (true) {
    const stage = scale < 1
      ? pipeline.clone().resize(Math.max(200, Math.round(originalWidth * scale)))
      : pipeline.clone();

    if (isJpeg) {
      await stage.jpeg({ quality, mozjpeg: true }).toFile(outputPath);
    } else if (isPng) {
      await stage.png({ compressionLevel: 9, quality, palette: quality < 100 }).toFile(outputPath);
    } else if (isWebp) {
      await stage.webp({ quality }).toFile(outputPath);
    } else {
      await stage.toFile(outputPath);
      return;
    }

    if (fs.statSync(outputPath).size <= MAX_OUTPUT_BYTES) return;

    if (quality > 40) {
      quality -= 15;
    } else if (scale > 0.4) {
      scale -= 0.15;
    } else {
      return; // no se pudo bajar más sin degradar demasiado la imagen
    }
  }
}

ipcMain.handle('process-images', async (event, { imagePaths, options }) => {
  let sharp, archiver;
  try {
    sharp = require('sharp');
    archiver = require('archiver');
  } catch (err) {
    throw new Error(`Dependencia faltante: ${err.message}`);
  }

  const {
    opacity = 0.6,
    position = 'southeast',
    size = 25   // % del ancho de la imagen destino
  } = options;

  const iconPath = app.isPackaged
    ? path.join(process.resourcesPath, 'icon-garden.png')
    : path.join(__dirname, '..', 'icon-garden.png');

  if (!fs.existsSync(iconPath)) {
    throw new Error(`No se encontró icon-garden.png en: ${iconPath}`);
  }

  const validExts = ['.jpg', '.jpeg', '.png', '.webp'];
  const validPaths = imagePaths.filter(p => validExts.includes(path.extname(p).toLowerCase()));

  if (validPaths.length === 0) {
    throw new Error('No se encontraron imágenes válidas (JPG, PNG, WEBP).');
  }

  // Elegir dónde guardar el ZIP antes de procesar (por defecto, Descargas)
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const save = await dialog.showSaveDialog(mainWindow, {
    title: 'Guardar fotos con marca de agua',
    buttonLabel: 'Guardar',
    defaultPath: path.join(app.getPath('downloads'), `watermarked_${timestamp}.zip`),
    filters: [{ name: 'Archivo ZIP', extensions: ['zip'] }],
    properties: ['createDirectory', 'showOverwriteConfirmation']
  });
  if (save.canceled || !save.filePath) return { canceled: true };
  const zipPath = save.filePath.toLowerCase().endsWith('.zip') ? save.filePath : `${save.filePath}.zip`;

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'watermark-'));
  const processed = [];
  const failed = [];   // fotos que no se pudieron procesar, para avisar al usuario
  let lastError = '';

  for (let i = 0; i < validPaths.length; i++) {
    const imgPath = validPaths[i];
    const ext = path.extname(imgPath).toLowerCase();
    // Nombre = posición elegida por el usuario en la grilla (1, 2, 3…)
    const filename = `${i + 1}${ext}`;

    try {
      const img = sharp(imgPath);
      const meta = await img.metadata();
      const { width, height } = meta;

      // Calcular tamaño del watermark como % del ancho
      const wmWidth = Math.max(50, Math.round(width * size / 100));

      // Redimensionar icon-garden y aplicar opacidad sobre canal alpha
      const { data, info } = await sharp(iconPath)
        .ensureAlpha()
        .resize(wmWidth, null, { fit: 'inside' })
        .raw()
        .toBuffer({ resolveWithObject: true });

      // Multiplicar canal alpha por la opacidad deseada
      for (let px = 3; px < data.length; px += 4) {
        data[px] = Math.round(data[px] * opacity);
      }

      const watermarkBuffer = await sharp(data, {
        raw: { width: info.width, height: info.height, channels: 4 }
      }).png().toBuffer();

      const gravity = position || 'southeast';
      const outputPath = path.join(tempDir, filename);

      let pipeline = img.clone().composite([
        { input: watermarkBuffer, gravity }
      ]);

      // Mantener formato original con calidad alta, sin superar 10 MB
      await writeWithinSizeLimit(pipeline, ext, outputPath, width);

      processed.push(outputPath);
    } catch (imgErr) {
      console.error(`Error procesando ${filename}:`, imgErr.message);
      lastError = imgErr.message;
      failed.push(`${path.basename(imgPath)} (foto ${i + 1})`);
    }

    // Reportar progreso
    const progress = Math.round(((i + 1) / validPaths.length) * 90);
    event.sender.send('progress-update', progress);
  }

  if (processed.length === 0) {
    fs.rmSync(tempDir, { recursive: true, force: true });
    throw new Error(`No se pudo procesar ninguna imagen.${lastError ? '\n\nDetalle: ' + lastError : ''}`);
  }

  // Crear ZIP en la ubicación elegida
  try {
    await new Promise((resolve, reject) => {
      const output = fs.createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', resolve);
      output.on('error', reject);   // sin permiso, disco lleno, volumen de solo lectura…
      archive.on('error', reject);
      archive.pipe(output);

      for (const f of processed) {
        archive.file(f, { name: path.basename(f) });
      }
      archive.finalize();
    });
  } catch (zipErr) {
    fs.rmSync(zipPath, { force: true });   // no dejar un ZIP a medio escribir
    throw new Error(`No se pudo guardar el ZIP en:\n${zipPath}\n\nDetalle: ${zipErr.message}`);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  event.sender.send('progress-update', 100);

  return {
    count: processed.length,
    failed,
    zipPath
  };
});

// ─── IPC: Abrir diálogo de archivos ───────────────────────────────────────

ipcMain.handle('open-file-dialog', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Seleccionar imágenes',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Imágenes', extensions: ['jpg', 'jpeg', 'png', 'webp'] }
    ]
  });
  return result.canceled ? [] : result.filePaths;
});

// ─── IPC: Revelar archivo en Finder ───────────────────────────────────────

ipcMain.handle('reveal-in-finder', async (event, filePath) => {
  const { shell } = require('electron');
  shell.showItemInFolder(filePath);
});

// ─── IPC: Mostrar diálogo de resultado ────────────────────────────────────

ipcMain.handle('show-result-dialog', async (event, { success, message, zipPath }) => {
  if (success) {
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Maker Pro',
      message: '¡Procesamiento completado!',
      detail: message,
      buttons: ['Abrir en Finder', 'Cerrar'],
      defaultId: 0
    });
    if (result.response === 0 && zipPath) {
      const { shell } = require('electron');
      shell.showItemInFolder(zipPath);
    }
  } else {
    await dialog.showMessageBox(mainWindow, {
      type: 'error',
      title: 'Error',
      message: 'Error durante el procesamiento',
      detail: message,
      buttons: ['Cerrar']
    });
  }
});

