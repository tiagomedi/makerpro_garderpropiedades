'use strict';

// ─── Estado ────────────────────────────────────────────────────────────────
const state = {
  images: [],        // [{ id, path, name, dataUrl }] — en orden de descarga
  position: 'southeast',
  processing: false
};

// ─── Elementos DOM ─────────────────────────────────────────────────────────
const dropZone        = document.getElementById('drop-zone');
const selectBtn       = document.getElementById('select-btn');
const addBtn          = document.getElementById('add-btn');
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

// ─── Soltar archivos desde Finder (en cualquier parte de la ventana) ──────
// También evita que Electron navegue a la imagen si se suelta fuera de la zona.
let dragCard = null; // tarjeta que se está reordenando (null = arrastre de archivos)

document.addEventListener('dragover', e => {
  e.preventDefault();
  if (!dragCard) document.body.classList.add('file-over');
});
document.addEventListener('dragleave', e => {
  if (!e.relatedTarget) document.body.classList.remove('file-over');
});
document.addEventListener('drop', e => {
  e.preventDefault();
  document.body.classList.remove('file-over');
  if (!dragCard) addFiles([...e.dataTransfer.files]);
});

// ─── Seleccionar via diálogo ───────────────────────────────────────────────
async function pickFiles() {
  const paths = await window.watermarkAPI.openFileDialog();
  if (paths.length) addFilesByPath(paths);
}
selectBtn.addEventListener('click', pickFiles);
addBtn.addEventListener('click', pickFiles);

// ─── Agregar imágenes ──────────────────────────────────────────────────────
const VALID_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VALID_EXTS  = ['.jpg', '.jpeg', '.png', '.webp'];
let nextId = 1;

function addFiles(fileList) {
  const valid = fileList.filter(f => VALID_TYPES.includes(f.type));

  valid.forEach(file => {
    if (state.images.find(i => i.path === file.path)) return;
    const reader = new FileReader();
    reader.onload = e => {
      state.images.push({ id: nextId++, path: file.path, name: file.name, dataUrl: e.target.result });
      renderPreviews();
      updateUI();
    };
    reader.readAsDataURL(file);
  });
}

function addFilesByPath(paths) {
  paths.forEach(p => {
    const ext = p.substring(p.lastIndexOf('.')).toLowerCase();
    if (!VALID_EXTS.includes(ext) || state.images.find(i => i.path === p)) return;
    state.images.push({ id: nextId++, path: p, name: p.split('/').pop(), dataUrl: `file://${encodeURI(p).replace(/#/g, '%23').replace(/\?/g, '%3F')}` });
  });
  renderPreviews();
  updateUI();
}

// ─── Renderizar tarjetas (el orden del array = orden de descarga) ─────────
function renderPreviews() {
  previewGrid.replaceChildren(...state.images.map((img, idx) => {
    const card = document.createElement('li');
    card.className = 'preview-card';
    card.draggable = true;
    card.tabIndex = 0;
    card.dataset.id = img.id;
    card.title = 'Arrastra para mover (o Alt + ← / →)';
    card.innerHTML = `
      <div class="card-photo">
        <img alt="" draggable="false" />
        <span class="card-num"></span>
        <button class="remove-card" aria-label="Quitar foto">✕</button>
      </div>
      <span class="card-name"></span>`;
    card.querySelector('img').src = img.dataUrl;
    card.querySelector('.card-num').textContent = idx + 1;
    card.querySelector('.card-name').textContent = img.name;
    return card;
  }));
}

function renumber() {
  [...previewGrid.children].forEach((c, i) => {
    c.querySelector('.card-num').textContent = i + 1;
  });
}

// ─── Quitar una foto ───────────────────────────────────────────────────────
previewGrid.addEventListener('click', e => {
  const btn = e.target.closest('.remove-card');
  if (!btn) return;
  const id = Number(btn.closest('.preview-card').dataset.id);
  state.images = state.images.filter(i => i.id !== id);
  renderPreviews();
  updateUI();
});

// ─── Reordenar arrastrando: se mueve el nodo en vivo y al soltar se
//     sincroniza el estado con el orden del DOM ───────────────────────────
previewGrid.addEventListener('dragstart', e => {
  dragCard = e.target.closest('.preview-card');
  if (!dragCard) return;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', dragCard.dataset.id);
  requestAnimationFrame(() => dragCard && dragCard.classList.add('dragging'));
});

previewGrid.addEventListener('dragover', e => {
  if (!dragCard) return;
  const over = e.target.closest('.preview-card');
  if (!over || over === dragCard) return;
  const r = over.getBoundingClientRect();
  const after = e.clientX > r.left + r.width / 2;
  const ref = after ? over.nextSibling : over;
  if (ref !== dragCard && ref !== dragCard.nextSibling) {
    previewGrid.insertBefore(dragCard, ref);
    renumber();
  }
});

previewGrid.addEventListener('dragend', () => {
  if (!dragCard) return;
  dragCard.classList.remove('dragging');
  dragCard = null;
  const byId = new Map(state.images.map(i => [String(i.id), i]));
  state.images = [...previewGrid.children].map(c => byId.get(c.dataset.id));
});

// ─── Reordenar con teclado: Alt + ← / → sobre una foto enfocada ──────────
previewGrid.addEventListener('keydown', e => {
  const card = e.target.closest('.preview-card');
  if (!card || !e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  e.preventDefault();
  const from = state.images.findIndex(i => String(i.id) === card.dataset.id);
  const to = from + (e.key === 'ArrowLeft' ? -1 : 1);
  if (to < 0 || to >= state.images.length) return;
  const [moved] = state.images.splice(from, 1);
  state.images.splice(to, 0, moved);
  renderPreviews();
  previewGrid.querySelector(`[data-id="${moved.id}"]`).focus();
});

// ─── Actualizar UI según estado ────────────────────────────────────────────
function updateUI() {
  const hasImages = state.images.length > 0;

  dropZone.style.display    = hasImages ? 'none' : 'flex';
  previewGrid.style.display = hasImages ? 'grid' : 'none';
  imageToolbar.style.display = hasImages ? 'flex' : 'none';

  imageCountLabel.textContent = hasImages
    ? `${state.images.length} foto${state.images.length !== 1 ? 's' : ''}`
    : 'Fotos de la propiedad';
  processBtn.disabled = !hasImages || state.processing;

  if (!hasImages) setStatus('waiting', 'Esperando imágenes');
  else setStatus('waiting', `${state.images.length} foto${state.images.length !== 1 ? 's' : ''} lista${state.images.length !== 1 ? 's' : ''}`);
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

    if (result.canceled) {
      updateUI();
      progressContainer.style.display = 'none';
      return;
    }

    const failedNote = result.failed.length
      ? `\n\nNo se pudo procesar (no están en el ZIP):\n${result.failed.join('\n')}`
      : '';
    setStatus(result.failed.length ? 'error' : 'success', result.failed.length
      ? `${result.count} procesadas, ${result.failed.length} con error`
      : `✓ ${result.count} imágenes procesadas`);
    progressLabel.textContent = '¡Completado!';

    await window.watermarkAPI.showResultDialog({
      success: true,
      message: `Se procesaron ${result.count} imágenes.\nZIP guardado en:\n${result.zipPath}${failedNote}`,
      zipPath: result.zipPath
    });
  } catch (err) {
    console.error(err);
    setStatus('error', 'Error en procesamiento');
    progressLabel.textContent = 'Error';
    await window.watermarkAPI.showResultDialog({
      success: false,
      // Electron antepone "Error invoking remote method '…': Error:"; se lo quitamos
      message: (err.message || '').replace(/^Error invoking remote method '[^']+': (Error: )?/, '') || 'Error desconocido durante el procesamiento.'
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
