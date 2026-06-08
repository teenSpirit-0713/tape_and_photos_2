/* ============================================
   ui.js — 模态框管理 / Toast / 导出导入 UI
   ============================================ */

var _editingTapeId = null;
var _pendingDeleteTapeId = null;

/* ---- Color Palette Rendering ---- */
function renderColorPalette(containerId, hiddenInputId) {
  var container = document.getElementById(containerId);
  var hidden = document.getElementById(hiddenInputId);
  container.innerHTML = '';
  RETRO_PALETTE.forEach(function (color, i) {
    var swatch = document.createElement('div');
    swatch.className = 'color-swatch';
    swatch.style.background = color.value;
    swatch.title = color.name;
    swatch.dataset.color = color.value;
    if (i === 0) { swatch.classList.add('selected'); hidden.value = color.value; }
    swatch.addEventListener('click', function () {
      container.querySelectorAll('.color-swatch').forEach(function (s) { s.classList.remove('selected'); });
      swatch.classList.add('selected');
      hidden.value = color.value;
    });
    container.appendChild(swatch);
  });
}

/* ---- Add Tape Modal ---- */
function openAddTapeModal() {
  renderColorPalette('add-color-palette', 'add-color');
  document.getElementById('add-name').value = '';
  document.getElementById('add-music').value = '';
  document.getElementById('add-photos').value = '';
  document.getElementById('add-music-placeholder').style.display = 'flex';
  document.getElementById('add-music-info').style.display = 'none';
  document.getElementById('add-photos-placeholder').style.display = 'flex';
  document.getElementById('add-photos-info').style.display = 'none';
  document.getElementById('modal-add').style.display = 'flex';
}

function closeAddTapeModal() {
  document.getElementById('modal-add').style.display = 'none';
}

/* ---- Edit Tape Modal ---- */
function openEditTapeModal(tape) {
  _editingTapeId = tape.id;
  _editMusicFile = null;

  renderColorPalette('edit-color-palette', 'edit-color');
  var palette = document.getElementById('edit-color-palette');
  var hidden = document.getElementById('edit-color');
  palette.querySelectorAll('.color-swatch').forEach(function (s) {
    s.classList.toggle('selected', s.dataset.color === tape.color);
    if (s.dataset.color === tape.color) hidden.value = tape.color;
  });

  document.getElementById('edit-name').value = tape.name;

  /* Music section */
  document.getElementById('edit-music-name').textContent = tape.musicFileName || '(无音乐)';
  document.getElementById('edit-music-input').value = '';

  /* Photos grid */
  document.getElementById('edit-photos').value = '';
  document.getElementById('edit-photos-placeholder').style.display = 'flex';
  document.getElementById('edit-photos-info').style.display = 'none';
  renderEditPhotoGrid(tape.id);

  document.getElementById('modal-edit').style.display = 'flex';
}

function closeEditTapeModal() {
  _editingTapeId = null;
  document.getElementById('modal-edit').style.display = 'none';
}

/* ---- Upload Zone Click ---- */
function setupUploadZone(zoneId, inputId, placeholderId, infoId) {
  var zone = document.getElementById(zoneId);
  var input = document.getElementById(inputId);
  zone.addEventListener('click', function () { input.click(); });
  input.addEventListener('change', function () {
    var files = input.files;
    if (files.length > 0) {
      document.getElementById(placeholderId).style.display = 'none';
      var info = document.getElementById(infoId);
      info.style.display = 'block';
      info.textContent = files.length + ' 个文件已选择';
    }
  });
}

/* ---- Toast ---- */
function showToast(msg) {
  var container = document.getElementById('toast-container');
  var toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(function () {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s';
    setTimeout(function () { toast.remove(); }, 300);
  }, 2500);
}

/* ---- Refresh Gallery ---- */
function refreshGallery() {
  renderGallery();
}

/* ---- Confirm Add ---- */
function handleAddConfirm() {
  var name = document.getElementById('add-name').value.trim();
  if (!name) { showToast('请输入磁带名称'); return; }
  var musicFile = document.getElementById('add-music').files[0];
  if (!musicFile) { showToast('请选择音乐文件'); return; }
  var color = document.getElementById('add-color').value;
  var photoFiles = document.getElementById('add-photos').files;

  var btn = document.getElementById('btn-add-confirm');
  btn.disabled = true;
  btn.textContent = '创建中...';

  createTape(name, color, musicFile, photoFiles).then(function (tape) {
    showToast('回忆 "' + tape.name + '" 已创建');
    refreshGallery();
    closeAddTapeModal();
  }).catch(function (err) {
    showToast('创建失败: ' + err);
  }).finally(function () {
    btn.disabled = false;
    btn.textContent = '\u2714 创建回忆';
  });
}

/* ---- Confirm Edit ---- */
function handleEditConfirm() {
  if (!_editingTapeId) return;
  var name = document.getElementById('edit-name').value.trim();
  if (!name) { showToast('请输入磁带名称'); return; }
  var color = document.getElementById('edit-color').value;
  var photoFiles = document.getElementById('edit-photos').files;

  var promises = [updateTape(_editingTapeId, { name: name, color: color })];
  if (_editMusicFile) {
    promises.push(updateTapeMusic(_editingTapeId, _editMusicFile));
  }
  if (photoFiles.length > 0) {
    promises.push(addPhotosToTape(_editingTapeId, photoFiles));
  }

  Promise.all(promises).then(function () {
    showToast('回忆已更新');
    refreshGallery();
    closeEditTapeModal();
  }).catch(function (err) {
    showToast('更新失败: ' + (err.message || err));
  });
}

/* ---- Delete Tape ---- */
function openDeleteConfirm(tapeId) {
  _pendingDeleteTapeId = tapeId;
  document.getElementById('modal-delete-confirm').style.display = 'flex';
}

function handleDeleteConfirm() {
  if (!_pendingDeleteTapeId) return;
  var id = _pendingDeleteTapeId;
  removeTape(id).then(function () {
    if (getActiveTapeId() === id) stop();
    showToast('回忆已删除');
    refreshGallery();
    document.getElementById('modal-delete-confirm').style.display = 'none';
    closeEditTapeModal();
    _pendingDeleteTapeId = null;
  });
}

/* ---- Export / Import ---- */
function handleExport() {
  var btn = document.getElementById('btn-export');
  btn.disabled = true;
  btn.textContent = '处理中...';
  showToast('正在导出备份...');
  console.log('[export] 开始导出（二进制格式）...');
  exportAllData().then(function (blob) {
    if (!blob || !(blob instanceof Blob) || blob.size === 0) {
      throw new Error('导出数据为空，请检查是否有内容');
    }
    console.log('[export] 完成，大小: ' + (blob.size / 1024 / 1024).toFixed(1) + 'MB');
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'tape-memories-' + new Date().toISOString().slice(0,10) + '.tapebackup';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    showToast('导出完成');
  }).catch(function (err) {
    console.error('[export] 失败:', err);
    showToast('导出失败: ' + (err.message || String(err)));
  }).finally(function () {
    btn.disabled = false;
    btn.textContent = '导 出';
  });
}

function handleImport(file) {
  showToast('正在导入...');
  importAllData(file).then(function () {
    return loadAllTapes();
  }).then(function () {
    stop();
    refreshGallery();
    showToast('导入成功（含音乐和照片）');
  }).catch(function (err) {
    showToast('导入失败: ' + (err.message || err));
  });
}

/* Expose globals */
/* ---- Edit modal: photo grid ---- */
function renderEditPhotoGrid(tapeId) {
  var grid = document.getElementById('edit-photo-grid');
  grid.innerHTML = '';
  getPhotosForTapeId(tapeId).then(function (photos) {
    if (photos.length === 0) {
      grid.innerHTML = '<div class="photo-thumb-placeholder">暂无照片</div>';
      return;
    }
    photos.forEach(function (photo) {
      var url = getPhotoBlobURL(photo);
      var thumb = document.createElement('div');
      thumb.className = 'photo-thumb';
      thumb.innerHTML = '<img src="' + url + '" alt="">'
        + '<button class="photo-thumb-delete" data-photo-id="' + photo.id + '">&times;</button>';
      thumb.querySelector('.photo-thumb-delete').addEventListener('click', function (e) {
        e.stopPropagation();
        handleDeletePhoto(tapeId, photo.id);
      });
      grid.appendChild(thumb);
    });
  });
}

function handleDeletePhoto(tapeId, photoId) {
  removePhotoFromTape(tapeId, photoId).then(function () {
    showToast('照片已删除');
    renderEditPhotoGrid(tapeId);
    refreshGallery();
  }).catch(function (err) {
    showToast('删除失败');
  });
}

/* ---- Edit modal: music section ---- */
var _editMusicFile = null;

function setupEditMusicEvents() {
  document.getElementById('btn-edit-music-replace').addEventListener('click', function () {
    document.getElementById('edit-music-input').click();
  });
  document.getElementById('edit-music-input').addEventListener('change', function () {
    var file = this.files[0];
    if (file) {
      _editMusicFile = file;
      document.getElementById('edit-music-name').textContent = file.name + ' (已选择)';
    }
  });
}

window.openAddTapeModal = openAddTapeModal;
window.closeAddTapeModal = closeAddTapeModal;
window.openEditTapeModal = openEditTapeModal;
window.closeEditTapeModal = closeEditTapeModal;
window.setupUploadZone = setupUploadZone;
window.showToast = showToast;
window.refreshGallery = refreshGallery;
window.handleAddConfirm = handleAddConfirm;
window.handleEditConfirm = handleEditConfirm;
window.openDeleteConfirm = openDeleteConfirm;
window.handleDeleteConfirm = handleDeleteConfirm;
window.handleExport = handleExport;
window.handleImport = handleImport;
