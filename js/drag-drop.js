/* ============================================
   drag-drop.js - bi-directional drag (gallery <-> player)
   ============================================ */

var _ghost = null;
var _dragTape = null;
var _dragging = false;
var _dragSource = null;   /* "gallery" or "player" */
var _offsetX = 0, _offsetY = 0;
var _dragStartRect = null;
var _pDownX = 0, _pDownY = 0;  /* pointerdown position for click-vs-drag detection */

function initDragDrop() {
  var scroll = document.getElementById("gallery-scroll");
  scroll.addEventListener("pointerdown", onPointerDown);

  document.addEventListener("pointermove", onPointerMove);
  document.addEventListener("pointerup", onPointerUp);
  document.addEventListener("pointercancel", onPointerUp);

  /* Player slot: pointerdown for potential drag; play/pause handled in onPointerUp */
  var slot = document.getElementById("player-slot");
  slot.addEventListener("pointerdown", onPlayerPointerDown);
}

/* ---- Gallery tape pointerdown ---- */
function onPointerDown(e) {
  var tapeItem = e.target.closest(".tape-item");
  if (!tapeItem) return;
  if (e.target.closest(".tape-action-btn")) return;

  var tapeId = tapeItem.dataset.tapeId;
  var tape = getTapeById(tapeId);
  if (!tape) return;

  _dragging = true;
  _dragSource = "gallery";
  _dragTape = tape;
  var rect = tapeItem.getBoundingClientRect();
  _offsetX = e.clientX - rect.left;
  _offsetY = e.clientY - rect.top;
  _dragStartRect = rect;
  _pDownX = e.clientX;
  _pDownY = e.clientY;

  _ghost = document.createElement("div");
  _ghost.className = "tape-item";
  _ghost.style.position = "fixed";
  _ghost.style.left = rect.left + "px";
  _ghost.style.top = rect.top + "px";
  _ghost.style.width = rect.width + "px";
  _ghost.style.height = rect.height + "px";
  _ghost.style.zIndex = "500";
  _ghost.style.pointerEvents = "none";
  _ghost.style.transition = "none";
  _ghost.innerHTML = renderCassetteHTML(tape, "cassette-sm");
  document.body.appendChild(_ghost);

  tapeItem.classList.add("dragging");
  e.preventDefault();
}

/* ---- Player slot pointerdown ---- */
function onPlayerPointerDown(e) {
  var tapeId = getCurrentTapeId();
  if (!tapeId) return;
  var tape = getTapeById(tapeId);
  if (!tape) return;

  _dragSource = "player";
  _dragTape = tape;
  _dragging = false; /* wait for movement */
  _pDownX = e.clientX;
  _pDownY = e.clientY;

  var slot = document.getElementById("player-slot");
  var rect = slot.getBoundingClientRect();
  _offsetX = e.clientX - rect.left;
  _offsetY = e.clientY - rect.top;
  _dragStartRect = rect;

  e.preventDefault();
  e.stopPropagation();
}

/* ---- Pointer move ---- */
function onPointerMove(e) {
  if (!_dragSource) return;

  /* If waiting for drag-from-player, check movement threshold */
  if (!_dragging && _dragSource === "player") {
    var ddx = e.clientX - _pDownX;
    var ddy = e.clientY - _pDownY;
    if (Math.abs(ddx) < 6 && Math.abs(ddy) < 6) return;
    _dragging = true;
    createPlayerGhost();
  }

  if (!_dragging || !_ghost) return;

  var x = e.clientX - _offsetX;
  var y = e.clientY - _offsetY;

  var pr = getPlayerRect();
  var gw = _ghost.offsetWidth;
  var gh = _ghost.offsetHeight;
  var cx = x + gw / 2;
  var cy = y + gh / 2;
  var over = cx > pr.left && cx < pr.right && cy > pr.top && cy < pr.bottom;

  /* Magnetic snap only for gallery->player drags, not player->out */
  if (over && _dragSource === "gallery") {
    var curL = parseFloat(_ghost.style.left) || x;
    var curT = parseFloat(_ghost.style.top)  || y;
    var targetX = pr.left + pr.width / 2 - gw / 2;
    var targetY = pr.top + pr.height / 2 - gh / 2;
    _ghost.style.left = (curL * 0.1 + x * 0.2 + targetX * 0.7) + "px";
    _ghost.style.top  = (curT * 0.1 + y * 0.2 + targetY * 0.7) + "px";
  } else {
    _ghost.style.left = x + "px";
    _ghost.style.top = y + "px";
  }

  var dz = document.getElementById("player-drop-zone");
  if (dz) dz.classList.toggle("drag-hover", over);
}

/* ---- Pointer up ---- */
function onPointerUp(e) {
  /* Player drag cancelled (was click, not drag) */
  if (_dragSource === "player" && !_dragging) {
    togglePlayPause();
    _resetDrag();
    return;
  }

  if (!_dragging || !_ghost) return;

  _dragging = false;
  var ghost = _ghost;
  _ghost = null;
  var tape = _dragTape;
  _dragTape = null;
  var source = _dragSource;
  _dragSource = null;
  var startRect = _dragStartRect;
  _dragStartRect = null;

  var dz = document.getElementById("player-drop-zone");
  if (dz) dz.classList.remove("drag-hover");

  var items = document.querySelectorAll(".tape-item.dragging");
  items.forEach(function (i) { i.classList.remove("dragging"); });

  var x = parseFloat(ghost.style.left);
  var y = parseFloat(ghost.style.top);
  var pr = getPlayerRect();
  var gw = ghost.offsetWidth;
  var gh = ghost.offsetHeight;
  var cx = x + gw / 2;
  var cy = y + gh / 2;
  var overPlayer = cx > pr.left && cx < pr.right && cy > pr.top && cy < pr.bottom;

  if (source === "gallery" && overPlayer) {
    /* Gallery -> Player: fly in */
    var tx = pr.left + pr.width / 2 - gw / 2;
    var ty = pr.top + pr.height / 2 - gh / 2;
    gsap.to(ghost, {
      left: tx, top: ty,
      scaleX: 380 / gw, scaleY: 280 / gh,
      duration: 0.45, ease: "power3.inOut",
      onComplete: function () {
        loadTape(tape);
        gsap.to(ghost, { opacity: 0, duration: 0.12, onComplete: function () { ghost.remove(); } });
        play();
        updatePlayingState(tape.id);
        if (typeof startBreathing === "function") startBreathing(tape.id);
      }
    });
  } else if (source === "player" && !overPlayer) {
    /* Player -> Gallery: fly back to gallery item */
    var galleryEl = document.querySelector('.tape-item[data-tape-id="' + tape.id + '"]');
    var gRect = galleryEl ? galleryEl.getBoundingClientRect() : startRect;
    gsap.to(ghost, {
      left: gRect.left, top: gRect.top,
      duration: 0.4, ease: "power3.inOut",
      onComplete: function () {
        ghost.remove();
        stop();
        updatePlayingState(null);
      }
    });
  } else if (source === "player" && overPlayer) {
    /* Player drag stayed in player: return to center */
    var tx2 = pr.left + pr.width / 2 - gw / 2;
    var ty2 = pr.top + pr.height / 2 - gh / 2;
    gsap.to(ghost, {
      left: tx2, top: ty2,
      duration: 0.25, ease: "power2.out",
      onComplete: function () { ghost.remove(); }
    });
  } else {
    /* Gallery drag missed: bounce back */
    gsap.to(ghost, {
      left: startRect.left, top: startRect.top,
      duration: 0.3, ease: "back.out(1.7)",
      onComplete: function () { ghost.remove(); }
    });
  }
}

/* ---- Helpers ---- */
function createPlayerGhost() {
  if (!_dragTape) return;
  /* Reset offsets: ghost centered under cursor (80x55 = half of 160x110) */
  _offsetX = 80;
  _offsetY = 55;
  _ghost = document.createElement("div");
  _ghost.className = "tape-item";
  _ghost.style.position = "fixed";
  _ghost.style.left = (_pDownX - _offsetX) + "px";
  _ghost.style.top  = (_pDownY - _offsetY) + "px";
  _ghost.style.width = "160px";
  _ghost.style.height = "110px";
  _ghost.style.zIndex = "500";
  _ghost.style.pointerEvents = "none";
  _ghost.style.transition = "none";
  _ghost.innerHTML = renderCassetteHTML(_dragTape, "cassette-sm");
  document.body.appendChild(_ghost);

  var slot = document.getElementById("player-slot");
  if (slot) slot.style.opacity = "0.3";
}

function _resetDrag() {
  _dragging = false;
  _dragSource = null;
  _dragTape = null;
  _dragStartRect = null;
  if (_ghost) { _ghost.remove(); _ghost = null; }
  /* Restore player slot opacity */
  var slot = document.getElementById("player-slot");
  if (slot) slot.style.opacity = "1";
}

/* ---- loadTapeToPlayer (for gallery click) ---- */
function loadTapeToPlayer(tape) { loadTape(tape); }

/* ---- Callback overrides ---- */
var onTapeLoadedCallback = null;
var onTapeUnloadedCallback = null;
function onTapeLoaded(cb) { onTapeLoadedCallback = cb; }
function onTapeUnloaded(cb) { onTapeUnloadedCallback = cb; }

var _origLoadTape = loadTape;
loadTape = function (tape) {
  _origLoadTape(tape);
  if (onTapeLoadedCallback) onTapeLoadedCallback(tape);
  /* Restore slot opacity after load */
  var slot = document.getElementById("player-slot");
  if (slot) slot.style.opacity = "1";
};
var _origStop = stop;
stop = function () {
  var prev = _currentTape;
  _origStop();
  if (onTapeUnloadedCallback) onTapeUnloadedCallback(prev);
  var slot = document.getElementById("player-slot");
  if (slot) slot.style.opacity = "1";
};

window.initDragDrop = initDragDrop;
window.loadTapeToPlayer = loadTapeToPlayer;
window.onTapeLoaded = onTapeLoaded;
window.onTapeUnloaded = onTapeUnloaded;
