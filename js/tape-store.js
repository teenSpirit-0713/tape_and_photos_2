/* ============================================
   tape-store.js — 磁带数据管理
   ============================================ */

var tapesCache = [];

/* Retro color palette */
var RETRO_PALETTE = [
  { name: '炭黑', value: '#2d2d2d' },
  { name: '锈红', value: '#8b3a2a' },
  { name: '芥黄', value: '#b8942a' },
  { name: '森绿', value: '#3a5a2a' },
  { name: '复古青', value: '#1a6b6b' },
  { name: '焦橙', value: '#c75b39' },
  { name: '酒红', value: '#6b2d3e' },
  { name: '灰蓝', value: '#3d4a5c' }
];

/* Derive label color (lighter version) from body color */
function deriveLabelColor(bodyHex) {
  var r = parseInt(bodyHex.slice(1,3), 16);
  var g = parseInt(bodyHex.slice(3,5), 16);
  var b = parseInt(bodyHex.slice(5,7), 16);
  r = Math.min(255, r + 70);
  g = Math.min(255, g + 70);
  b = Math.min(255, b + 70);
  var hr = r.toString(16).padStart(2,'0');
  var hg = g.toString(16).padStart(2,'0');
  var hb = b.toString(16).padStart(2,'0');
  return '#' + hr + hg + hb;
}

/* Derive reel color (warm cream) */
function deriveReelColor(bodyHex) {
  return '#e6dac0';
}

/* Derive reel hub color */
function deriveReelHub(bodyHex) {
  var r = parseInt(bodyHex.slice(1,3), 16);
  var g = parseInt(bodyHex.slice(3,5), 16);
  var b = parseInt(bodyHex.slice(5,7), 16);
  r = Math.max(0, r - 10);
  g = Math.max(0, g - 10);
  b = Math.max(0, b - 10);
  var hr = r.toString(16).padStart(2,'0');
  var hg = g.toString(16).padStart(2,'0');
  var hb = b.toString(16).padStart(2,'0');
  return '#' + hr + hg + hb;
}

function genId(prefix) {
  return prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
}

function loadAllTapes() {
  return getAllTapes().then(function (tapes) {
    tapesCache = tapes;
    return tapes;
  });
}

function createTape(name, color, musicFile, photoFiles) {
  return compressPhotos(photoFiles).then(function (photos) {
    var tapeId = genId('tape');
    var photoIds = [];
    var photoPromises = photos.map(function (p) {
      var pid = genId('photo');
      photoIds.push(pid);
      return savePhoto({ id: pid, tapeId: tapeId, blob: p.blob, fileName: p.fileName, mimeType: p.mimeType });
    });
    return Promise.all(photoPromises).then(function () {
      var tape = {
        id: tapeId,
        name: name,
        color: color,
        musicBlob: musicFile,
        musicFileName: musicFile.name,
        musicType: musicFile.type || 'audio/mpeg',
        photoIds: photoIds,
        createdAt: Date.now()
      };
      return saveTape(tape).then(function () {
        tapesCache.push(tape);
        return tape;
      });
    });
  });
}

function updateTape(id, updates) {
  var tape = tapesCache.find(function (t) { return t.id === id; });
  if (!tape) return Promise.reject('Tape not found');
  Object.assign(tape, updates);
  return saveTape(tape);
}

function removeTape(id) {
  return deleteTape(id).then(function () {
    tapesCache = tapesCache.filter(function (t) { return t.id !== id; });
  });
}

function addPhotosToTape(tapeId, photoFiles) {
  return compressPhotos(photoFiles).then(function (photos) {
    var tape = tapesCache.find(function (t) { return t.id === tapeId; });
    if (!tape) return Promise.reject('Tape not found');
    var photoPromises = photos.map(function (p) {
      var pid = genId('photo');
      tape.photoIds.push(pid);
      return savePhoto({ id: pid, tapeId: tapeId, blob: p.blob, fileName: p.fileName, mimeType: p.mimeType });
    });
    return Promise.all(photoPromises).then(function () {
      return saveTape(tape);
    });
  });
}

function getPhotosForTapeId(tapeId) {
  return getPhotosForTape(tapeId);
}

function getTapeById(id) {
  return tapesCache.find(function (t) { return t.id === id; }) || null;
}

var _musicURL = null;
function getMusicURL(tape) {
  if (_musicURL) URL.revokeObjectURL(_musicURL);
  _musicURL = URL.createObjectURL(tape.musicBlob);
  return _musicURL;
}

function getPhotoBlobURL(photo) {
  if (!photo || !photo.blob || !(photo.blob instanceof Blob)) return '';
  try { return URL.createObjectURL(photo.blob); }
  catch (e) { console.error('[tape-store] createObjectURL:', e); return ''; }
}

var activeTapeId = null;
function getActiveTapeId() { return activeTapeId; }
function setActiveTape(id) { activeTapeId = id; }
function clearActiveTape() { activeTapeId = null; }

function searchTapes(query) {
  if (!query) return tapesCache;
  var q = query.toLowerCase();
  return tapesCache.filter(function (t) { return t.name.toLowerCase().indexOf(q) !== -1; });
}

function compressPhotos(files) {
  files = Array.from(files || []).filter(function (f) { return f.type.startsWith('image/'); });
  if (files.length === 0) return Promise.resolve([]);
  return Promise.all(files.map(function (file) {
    return new Promise(function (resolve) {
      if (file.size < 500 * 1024) { resolve({ blob: file, fileName: file.name, mimeType: file.type }); return; }
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var maxW = 1920;
        var w = img.width, h = img.height;
        if (w > maxW) { h = h * (maxW / w); w = maxW; }
        var canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(function (blob) {
          resolve({ blob: blob, fileName: file.name, mimeType: 'image/jpeg' });
        }, 'image/jpeg', 0.78);
      };
      img.src = url;
    });
  }));
}

/* Expose globals */
window.RETRO_PALETTE = RETRO_PALETTE;
window.deriveLabelColor = deriveLabelColor;
window.deriveReelColor = deriveReelColor;
window.deriveReelHub = deriveReelHub;
window.loadAllTapes = loadAllTapes;
window.createTape = createTape;
window.updateTape = updateTape;
window.removeTape = removeTape;
window.addPhotosToTape = addPhotosToTape;
window.getPhotosForTapeId = getPhotosForTapeId;
window.getTapeById = getTapeById;
window.getMusicURL = getMusicURL;
window.getPhotoBlobURL = getPhotoBlobURL;
window.getActiveTapeId = getActiveTapeId;
window.setActiveTape = setActiveTape;
window.clearActiveTape = clearActiveTape;
window.searchTapes = searchTapes;

function removePhotoFromTape(tapeId, photoId) {
  var tape = tapesCache.find(function (t) { return t.id === tapeId; });
  if (!tape) return Promise.reject('Tape not found');
  tape.photoIds = tape.photoIds.filter(function (id) { return id !== photoId; });
  return deleteSinglePhoto(photoId).then(function () {
    return saveTape(tape);
  });
}

function updateTapeMusic(tapeId, musicFile) {
  var tape = tapesCache.find(function (t) { return t.id === tapeId; });
  if (!tape) return Promise.reject('Tape not found');
  tape.musicBlob = musicFile;
  tape.musicFileName = musicFile.name;
  tape.musicType = musicFile.type || 'audio/mpeg';
  return saveTape(tape);
}

window.removePhotoFromTape = removePhotoFromTape;
window.updateTapeMusic = updateTapeMusic;
window.tapesCache = tapesCache;
