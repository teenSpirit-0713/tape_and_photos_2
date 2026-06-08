/* ============================================
   photos.js — 照片呼吸效果（修复版）
   ============================================ */

var _breathInterval = null;
var _breathActive = false;
var _breathPhotos = [];
var _breathMax = 3;

function initPhotos() {}

function startBreathing(tapeId) {
  console.log('[photos] startBreathing called for', tapeId);
  stopBreathing();
  _breathActive = true;

  getPhotosForTapeId(tapeId).then(function (photos) {
    console.log('[photos] fetched', photos.length, 'photos for tape', tapeId);
    _breathPhotos = photos;
    if (photos.length === 0) {
      console.log('[photos] no photos — breathing skipped');
      return;
    }
    spawnBreathPhoto();
    _breathInterval = setInterval(function () {
      var active = document.querySelectorAll('.breathing-photo').length;
      if (active < _breathMax) spawnBreathPhoto();
    }, 2200);
  }).catch(function (err) {
    console.error('[photos] fetch failed:', err);
  });
}

function spawnBreathPhoto() {
  if (_breathPhotos.length === 0) return;
  var idx = Math.floor(Math.random() * _breathPhotos.length);
  var photo = _breathPhotos[idx];
  var url = getPhotoBlobURL(photo);

  var img = document.createElement('img');
  img.className = 'breathing-photo';

  var maxW = window.innerWidth;
  var maxH = window.innerHeight;
  var size = 140 + Math.random() * 160;

  /* Get cassette bounds (much smaller than full player area) */
  var playerEl = document.querySelector('.player-center');
  var pr = playerEl ? playerEl.getBoundingClientRect()
    : { left: maxW/2 - 190, top: maxH/2 - 140, width: 380, height: 280 };

  /* Only the visible middle band (below top bar, above gallery) */
  var topMin = 66;
  var topMax = maxH - 190 - size;
  var leftMin = 10;
  var leftMax = maxW - size - 10;

  /* Try to find a non-overlapping position */
  var margin = 30;
  var top, left, attempts = 0;
  do {
    top  = topMin  + Math.random() * Math.max(0, topMax - topMin);
    left = leftMin + Math.random() * Math.max(0, leftMax - leftMin);
    attempts++;
  } while (
    attempts < 30 &&
    left + size > pr.left - margin &&
    left < pr.left + pr.width + margin &&
    top + size > pr.top - margin &&
    top < pr.top + pr.height + margin
  );

  img.style.top = top + 'px';
  img.style.left = left + 'px';
  img.style.width = size + 'px';
  var rot = (Math.random() - 0.5) * 18;

  img.onload = function () {
    console.log('[photos] image loaded, appending to layer');
    document.getElementById('photos-layer').appendChild(img);
    gsap.set(img, { opacity: 0, scale: 0.88, rotation: rot });
    gsap.to(img, { opacity: 1, scale: 1.02, duration: 1.8, ease: 'power2.inOut' });
    gsap.to(img, { scale: 1.04, duration: 3.5, ease: 'none', delay: 1.8 });
    gsap.to(img, { opacity: 0, scale: 1.08, duration: 2.2, delay: 5.6, ease: 'power2.out',
      onComplete: function () {
        img.remove();
        URL.revokeObjectURL(url);
      }
    });
  };

  img.onerror = function () {
    console.error('[photos] image failed to load:', url);
    URL.revokeObjectURL(url);
  };

  img.src = url;
}

function stopBreathing() {
  _breathActive = false;
  if (_breathInterval) { clearInterval(_breathInterval); _breathInterval = null; }
  var photos = document.querySelectorAll('.breathing-photo');
  photos.forEach(function (p) {
    gsap.killTweensOf(p);
    p.remove();
  });
  _breathPhotos = [];
}

function pauseBreathing() {
  _breathActive = false;
  if (_breathInterval) { clearInterval(_breathInterval); _breathInterval = null; }
  var photos = document.querySelectorAll('.breathing-photo');
  photos.forEach(function (p) {
    gsap.killTweensOf(p);
  });
}

function resumeBreathing() {
  _breathActive = true;
  _breathInterval = setInterval(function () {
    var active = document.querySelectorAll('.breathing-photo').length;
    if (active < _breathMax) spawnBreathPhoto();
  }, 2200);
}

window.initPhotos = initPhotos;
window.startBreathing = startBreathing;
window.stopBreathing = stopBreathing;
window.pauseBreathing = pauseBreathing;
window.resumeBreathing = resumeBreathing;
