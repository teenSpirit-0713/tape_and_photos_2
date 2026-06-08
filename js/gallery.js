/* ============================================
   gallery.js — 底部画廊 + 全屏磁带库
   ============================================ */

function initGallery() {
  /* Gallery scroll area already in DOM */
}

function renderGallery() {
  var scroll = document.getElementById('gallery-scroll');
  /* Clear existing tape items (keep add slot) */
  var existing = scroll.querySelectorAll('.tape-item');
  existing.forEach(function (el) { el.remove(); });

  /* Render each tape */
  tapesCache.forEach(function (tape) {
    var item = createTapeItem(tape);
    /* Insert before add slot */
    var addSlot = document.getElementById('gallery-add-slot');
    scroll.insertBefore(item, addSlot);
  });
}

function createTapeItem(tape) {
  var item = document.createElement('div');
  item.className = 'tape-item';
  item.dataset.tapeId = tape.id;
  item.innerHTML = renderCassetteHTML(tape, 'cassette-sm')
    + '<div class="tape-name-label">' + escapeHtml(tape.name) + '</div>';

  /* Hover action buttons */
  var actions = document.createElement('div');
  actions.className = 'tape-item-actions';
  actions.innerHTML = '<button class="tape-action-btn" data-action="play" title="播放">&#9654;</button>'
    + '<button class="tape-action-btn" data-action="edit" title="编辑">&#9998;</button>';
  item.appendChild(actions);

  /* Click to load tape (not on action buttons) */
  item.addEventListener('click', function (e) {
    if (e.target.closest('.tape-action-btn')) return;
    loadTapeToPlayer(tape);
    play();
  });

  /* Action buttons */
  actions.querySelector('[data-action="play"]').addEventListener('click', function (e) {
    e.stopPropagation();
    loadTapeToPlayer(tape);
    play();
  });
  actions.querySelector('[data-action="edit"]').addEventListener('click', function (e) {
    e.stopPropagation();
    openEditTapeModal(tape);
  });

  return item;
}

function updatePlayingState(activeId) {
  var items = document.querySelectorAll('.tape-item');
  items.forEach(function (item) {
    item.classList.toggle('playing', item.dataset.tapeId === activeId);
  });
}

/* Full gallery */
function renderFullGallery(query) {
  var grid = document.getElementById('full-gallery-grid');
  var tapes = searchTapes(query || '');
  document.getElementById('gallery-count').textContent = tapes.length + ' 盘磁带';
  grid.innerHTML = '';
  tapes.forEach(function (tape) {
    var item = createTapeItem(tape);
    item.style.margin = '0 auto';
    grid.appendChild(item);
  });
}

function closeFullGallery() {
  document.getElementById('modal-gallery').style.display = 'none';
}

function escapeHtml(str) {
  var div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* Expose globals */
window.initGallery = initGallery;
window.renderGallery = renderGallery;
window.updatePlayingState = updatePlayingState;
window.renderFullGallery = renderFullGallery;
window.closeFullGallery = closeFullGallery;
window.escapeHtml = escapeHtml;
