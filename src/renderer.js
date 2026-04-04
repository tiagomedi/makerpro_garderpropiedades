'use strict';

// ─── Estado ────────────────────────────────────────────────────────────────
const state = {
  images: [],        // [{ path, name, dataUrl }]
  position: 'southeast',
  processing: false
};

// ─── Elementos DOM ─────────────────────────────────────────────────────────
const dropZone        = document.getElementById('drop-zone');
const selectBtn       = document.getElementById('select-btn');
const previewGrid     = document.getElementById('preview-grid');
const imageToolbar    = document.getElementById('image-toolbar');
const imageCountLabel = document.getElementById('image-count-label');
const clearBtn        = document.getElementById('clear-btn');
const processBtn      = document.getElementById('process-btn');
const progressContainer = document.getElementById('progress-container');
const progressBar     = document.getElementById('progress-bar');
const progressLabel   = document.getElementById('progress-label');
const statusPill      = document.getElementById('status-pill');
const statusDot       = statusPill.querySelector('.status-dot');
const statusText      = document.getElementById('status-text');
const opacitySlider   = document.getElementById('opacity-slider');
const opacityValue    = document.getElementById('opacity-value');
const sizeSlider      = document.getElementById('size-slider');
const sizeValue       = document.getElementById('size-value');
const positionGrid    = document.getElementById('position-grid');

// ─── Sliders: actualizar badges ────────────────────────────────────────────
opacitySlider.addEventListener('input', () => {
  opacityValue.textContent = `${opacitySlider.value}%`;
});
sizeSlider.addEventListener('input', () => {
  sizeValue.textContent = `${sizeSlider.value}%`;
});

// ─── Posición ──────────────────────────────────────────────────────────────
positionGrid.addEventListener('click', e => {
  const btn = e.target.closest('.pos-btn');
  if (!btn) return;
  positionGrid.querySelectorAll('.pos-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.position = btn.dataset.pos;
});

// ─── Drag & Drop ───────────────────────────────────────────────────────────
dropZone.addEventListener('dragover', e => {
  e.preventDefault();
  dropZone.classList.add('drag-over');
});
dropZone.addEventListener('dragleave', e => {
  if (!dropZone.contains(e.relatedTarget)) dropZone.classList.remove('drag-over');
});
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  const files = [...e.dataTransfer.files];
  addFiles(files);
});

// ─── Seleccionar via diálogo ───────────────────────────────────────────────
selectBtn.addEventListener('click', async () => {
  const paths = await window.watermarkAPI.openFileDialog();
  if (paths.length) addFilesByPath(paths);
});

// ─── Agregar imágenes ──────────────────────────────────────────────────────
const VALID_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VALID_EXTS  = ['.jpg', '.jpeg', '.png', '.webp'];

function addFiles(fileList) {
  const valid = fileList.filter(f => VALID_TYPES.includes(f.type));
  if (!valid.length) return;

  valid.forEach(file => {
    if (state.images.find(i => i.name === file.name && i.size === file.size)) return;
    const reader = new FileReader();
    reader.onload = e => {
      state.images.push({ path: file.path, name: file.name, dataUrl: e.target.result, size: file.size });
      renderPreviews();
      updateUI();
    };
    reader.readAsDataURL(file);
  });
}

function addFilesByPath(paths) {
  const newPaths = paths.filter(p => {
    const ext = p.substring(p.lastIndexOf('.')).toLowerCase();
    return VALID_EXTS.includes(ext) && !state.images.find(i => i.path === p);
  });

  newPaths.forEach(p => {
    const name = p.split('/').pop();
    // Usar URL del archivo local — Electron permite esto en el renderer
    const dataUrl = `file://${p}`;
    state.images.push({ path: p, name, dataUrl });
    renderPreviews();
    updateUI();
  });
}

// ─── Renderizar cards de preview ───────────────────────────────────────────
function renderPreviews() {
  previewGrid.innerHTML = '';
  state.images.forEach((img, idx) => {
    const card = document.createElement('div');
    card.className = 'preview-card';
    card.innerHTML = `
      <img src="${img.dataUrl}" alt="${img.name}" loading="lazy" />
      <span class="card-name">${img.name}</span>
      <button class="remove-card" data-idx="${idx}" title="Eliminar">✕</button>
    `;
    previewGrid.appendChild(card);
  });

  previewGrid.addEventListener('click', e => {
    const btn = e.target.closest('.remove-card');
    if (!btn) return;
    const idx = parseInt(btn.dataset.idx, 10);
    state.images.splice(idx, 1);
    renderPreviews();
    updateUI();
  }, { once: true });
}

// ─── Actualizar UI según estado ────────────────────────────────────────────
function updateUI() {
  const hasImages = state.images.length > 0;

  dropZone.style.display    = hasImages ? 'none' : 'flex';
  previewGrid.style.display = hasImages ? 'grid' : 'none';
  imageToolbar.style.display = hasImages ? 'flex' : 'none';

  imageCountLabel.textContent = `${state.images.length} imagen${state.images.length !== 1 ? 'es' : ''}`;
  processBtn.disabled = !hasImages || state.processing;

  if (!hasImages) setStatus('waiting', 'Esperando imágenes');
  else setStatus('waiting', `${state.images.length} imagen${state.images.length !== 1 ? 'es' : ''} lista${state.images.length !== 1 ? 's' : ''}`);
}

// ─── Limpiar selección ─────────────────────────────────────────────────────
clearBtn.addEventListener('click', () => {
  state.images = [];
  renderPreviews();
  updateUI();
  progressContainer.style.display = 'none';
  progressBar.style.width = '0%';
});

// ─── Procesar ─────────────────────────────────────────────────────────────
processBtn.addEventListener('click', async () => {
  if (state.processing || state.images.length === 0) return;

  state.processing = true;
  processBtn.disabled = true;
  progressContainer.style.display = 'flex';
  progressBar.style.width = '0%';
  progressLabel.textContent = 'Iniciando procesamiento…';
  setStatus('processing', 'Procesando imágenes…');

  // Registrar listener de progreso
  window.watermarkAPI.removeProgressListener();
  window.watermarkAPI.onProgress(value => {
    progressBar.style.width = `${value}%`;
    if (value < 100) progressLabel.textContent = `Procesando… ${value}%`;
    else progressLabel.textContent = 'Creando archivo ZIP…';
  });

  const options = {
    opacity:  parseInt(opacitySlider.value, 10) / 100,
    position: state.position,
    size:     parseInt(sizeSlider.value, 10)
  };

  const imagePaths = state.images.map(i => i.path);

  try {
    const result = await window.watermarkAPI.processImages(imagePaths, options);

    setStatus('success', `✓ ${result.count} imágenes procesadas`);
    progressLabel.textContent = '¡Completado!';

    await window.watermarkAPI.showResultDialog({
      success: true,
      message: `Se procesaron ${result.count} imágenes.\nZIP guardado en:\n${result.zipPath}`,
      zipPath: result.zipPath
    });
  } catch (err) {
    console.error(err);
    setStatus('error', 'Error en procesamiento');
    progressLabel.textContent = 'Error';
    await window.watermarkAPI.showResultDialog({
      success: false,
      message: err.message || 'Error desconocido durante el procesamiento.'
    });
  } finally {
    state.processing = false;
    processBtn.disabled = state.images.length === 0;
    setTimeout(() => {
      progressContainer.style.display = 'none';
      progressBar.style.width = '0%';
    }, 2000);
  }
});

// ─── Helper: estado visual ─────────────────────────────────────────────────
function setStatus(type, text) {
  statusDot.className = `status-dot ${type}`;
  statusText.textContent = text;
}

// ─── Init ──────────────────────────────────────────────────────────────────
updateUI();
