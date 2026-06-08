/* ============================================
   player.js — 音频播放 + 播放器磁带渲染
   ============================================ */

var _audio = null;
var _currentTape = null;
var _playing = false;

var _playerRectCache = null;
var _playerRectTime = 0;

function initPlayer() {
  _audio = new Audio();
  _audio.preload = 'auto';
}

/* Render cassette HTML for both sizes */
function renderCassetteHTML(tape, cls) {
  var body = tape.color;
  var label = deriveLabelColor(body);
  if (!label) label = '#f5f0e5';
  var reelBase = deriveReelColor(body);
  if (!reelBase) reelBase = '#e6dac0';
  var reelHub = deriveReelHub(body);
  if (!reelHub) reelHub = '#3a3a3a';

  var isLarge = cls === 'cassette-lg';
  var bottomHTML = '';
  if (isLarge) {
    bottomHTML = '<div class="cassette-bottom-notch left"></div><div class="cassette-bottom-notch right"></div>';
  }
  var tapePathHTML = '';
  if (isLarge) {
    tapePathHTML = '<div class="cassette-tape-path-h"></div><div class="cassette-tape-path-v left"></div><div class="cassette-tape-path-v right"></div>';
  }

  return '<div class="' + cls + '" style="--cassette-body:' + body
    + ';--cassette-label-bg:' + label
    + ';--cassette-reel-base:' + reelBase
    + ';--cassette-reel-hub:' + reelHub
    + ';--cassette-tape:#4a2a0a">'
    + '<div class="cassette-head-slot"></div>'
    + bottomHTML
    + '<div class="cassette-window">'
    + tapePathHTML
    + '<div class="cassette-reel left" data-reel="left"></div>'
    + '<div class="cassette-reel right" data-reel="right"></div>'
    + '</div>'
    + '<div class="cassette-label"></div>'
    + '<div class="cassette-screw tl"></div>'
    + '<div class="cassette-screw tr"></div>'
    + '<div class="cassette-screw bl"></div>'
    + '<div class="cassette-screw br"></div>'
    + '</div>';
}

function loadTape(tape) {
  stop();
  _currentTape = tape;
  setActiveTape(tape.id);

  var slot = document.getElementById('player-slot');
  var empty = document.getElementById('player-empty');
  slot.innerHTML = renderCassetteHTML(tape, 'cassette-lg');
  slot.style.display = 'block';
  slot.style.opacity = '0';
  slot.style.transform = 'scale(0.92)';
  empty.style.display = 'none';

  /* Animate slot in */
  requestAnimationFrame(function () {
    slot.style.transition = 'opacity 0.3s, transform 0.3s';
    slot.style.opacity = '1';
    slot.style.transform = 'scale(1)';
  });

  /* Load audio — handle missing music (e.g. imported without blob) */
  var src = getMusicURL(tape);
  if (src) {
    _audio.src = src;
    _audio.load();
  }
}

function play() {
  if (!_currentTape) return;
  _audio.play().then(function () {
    _playing = true;
    spinReels(true);
    /* Visual: playing glow + equalizer */
    var pc = document.querySelector('.player-center');
    if (pc) pc.classList.add('playing');
    showEqualizer(true);
  }).catch(function (e) {
    console.warn('[player] play failed:', e.message);
  });
}

function pause() {
  _audio.pause();
  _playing = false;
  spinReels(false);
  var pc = document.querySelector('.player-center');
  if (pc) pc.classList.remove('playing');
  showEqualizer(false);
}

function stop() {
  _audio.pause();
  _audio.currentTime = 0;
  _playing = false;
  spinReels(false);
  if (_currentTape) {
    clearActiveTape();
  }
  _currentTape = null;

  var slot = document.getElementById('player-slot');
  slot.style.display = 'none';
  slot.innerHTML = '';
  document.getElementById('player-empty').style.display = 'flex';
  var pc = document.querySelector('.player-center');
  if (pc) pc.classList.remove('playing');
  showEqualizer(false);
}

function togglePlayPause() {
  if (!_currentTape) return;
  if (_playing) { pause(); } else { play(); }
}

function getCurrentTapeId() {
  return _currentTape ? _currentTape.id : null;
}

function isAudioPlaying() {
  return _playing;
}

function getPlayerRect() {
  var now = Date.now();
  if (_playerRectCache && (now - _playerRectTime) < 100) return _playerRectCache;
  var area = document.getElementById('player-area');
  _playerRectCache = area.getBoundingClientRect();
  _playerRectTime = now;
  return _playerRectCache;
}

function spinReels(spin) {
  var reels = document.querySelectorAll('.cassette-lg .cassette-reel');
  reels.forEach(function (r) {
    if (spin) { r.classList.add('spinning'); }
    else { r.classList.remove('spinning'); }
  });
}

/* Equalizer bars */
function showEqualizer(show) {
  var existing = document.querySelector('.player-equalizer');
  if (existing) existing.remove();
  if (!show) return;
  var eq = document.createElement('div');
  eq.className = 'player-equalizer';
  for (var i = 0; i < 5; i++) {
    var bar = document.createElement('div');
    bar.className = 'eq-bar';
    eq.appendChild(bar);
  }
  var pc = document.querySelector('.player-center');
  if (pc) pc.appendChild(eq);
}

/* Expose globals */
window.initPlayer = initPlayer;
window.loadTape = loadTape;
window.play = play;
window.pause = pause;
window.stop = stop;
window.togglePlayPause = togglePlayPause;
window.getCurrentTapeId = getCurrentTapeId;
window.isAudioPlaying = isAudioPlaying;
window.getPlayerRect = getPlayerRect;
window.renderCassetteHTML = renderCassetteHTML;
