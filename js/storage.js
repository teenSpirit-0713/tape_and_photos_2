/* ============================================
   storage.js - IndexedDB (v3 binary export)
   ============================================ */

const DB_NAME = "tape-memories";
const DB_VERSION = 1;

function openDB() {
  return new Promise(function (resolve, reject) {
    var req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = function (e) {
      var db = e.target.result;
      if (!db.objectStoreNames.contains("tapes")) {
        var ts = db.createObjectStore("tapes", { keyPath: "id" });
        ts.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains("photos")) {
        var ps = db.createObjectStore("photos", { keyPath: "id" });
        ps.createIndex("tapeId", "tapeId", { unique: false });
      }
    };
    req.onsuccess = function (e) { resolve(e.target.result); };
    req.onerror = function (e) { reject(e.target.error); };
  });
}

function getAllTapes() {
  return openDB().then(function (db) {
    return new Promise(function (resolve) {
      var tx = db.transaction("tapes", "readonly");
      var idx = tx.objectStore("tapes").index("createdAt");
      var req = idx.getAll();
      req.onsuccess = function () { resolve(req.result || []); };
      tx.oncomplete = function () { db.close(); };
    });
  });
}

function saveTape(tape) {
  return openDB().then(function (db) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction("tapes", "readwrite");
      tx.objectStore("tapes").put(tape);
      tx.oncomplete = function () { db.close(); resolve(); };
      tx.onerror = function (e) { db.close(); reject(e.target.error); };
    });
  });
}

function deleteTape(id) {
  return openDB().then(function (db) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(["tapes", "photos"], "readwrite");
      tx.objectStore("tapes").delete(id);
      var idx = tx.objectStore("photos").index("tapeId");
      var cr = idx.openCursor(IDBKeyRange.only(id));
      cr.onsuccess = function (e) { var c = e.target.result; if (c) { c.delete(); c.continue(); } };
      tx.oncomplete = function () { db.close(); resolve(); };
      tx.onerror = function (e) { db.close(); reject(e.target.error); };
    });
  });
}

function savePhoto(photo) {
  return openDB().then(function (db) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction("photos", "readwrite");
      tx.objectStore("photos").put(photo);
      tx.oncomplete = function () { db.close(); resolve(); };
      tx.onerror = function (e) { db.close(); reject(e.target.error); };
    });
  });
}

function getPhotosForTape(tapeId) {
  return openDB().then(function (db) {
    return new Promise(function (resolve) {
      var tx = db.transaction("photos", "readonly");
      var idx = tx.objectStore("photos").index("tapeId");
      var req = idx.getAll(tapeId);
      req.onsuccess = function () { resolve(req.result || []); };
      tx.oncomplete = function () { db.close(); };
    });
  });
}

function deleteSinglePhoto(photoId) {
  return openDB().then(function (db) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction("photos", "readwrite");
      tx.objectStore("photos").delete(photoId);
      tx.oncomplete = function () { db.close(); resolve(); };
      tx.onerror = function (e) { db.close(); reject(e.target.error); };
    });
  });
}

/* =================================================================
   EXPORT (binary format: single Uint8Array -> Blob)
   ================================================================= */

function exportAllData() {
  console.log("[export] fetching from IndexedDB...");
  return Promise.all([getAllTapes(), openDB().then(function (db) {
    return new Promise(function (resolve) {
      var tx = db.transaction("photos", "readonly");
      var req = tx.objectStore("photos").getAll();
      req.onsuccess = function () { resolve(req.result || []); };
      tx.oncomplete = function () { db.close(); };
    });
  })]).then(function (results) {
    var tapes = results[0];
    var photos = results[1];
    console.log("[export] tapes:", tapes.length, "photos:", photos.length);

    var meta = {
      v: 3,
      ts: Date.now(),
      tapes: tapes.map(function (t) { return {
        id: t.id, n: t.name, c: t.color,
        mfn: t.musicFileName || "", mt: t.musicType || "audio/mpeg",
        pids: t.photoIds || [], ca: t.createdAt
      }; }),
      photos: photos.map(function (p) { return {
        id: p.id, tid: p.tapeId, fn: p.fileName || "", mt: p.mimeType || "image/jpeg"
      }; })
    };

    var blobList = [];
    tapes.forEach(function (t) {
      if (t.musicBlob) { console.log("[export] +music:", t.musicFileName, t.musicBlob.size); blobList.push(t.musicBlob); }
    });
    photos.forEach(function (p) {
      if (p.blob) { console.log("[export] +photo:", p.fileName, p.blob.size); blobList.push(p.blob); }
    });
    console.log("[export] blobs:", blobList.length);

    return buildBundle(meta, blobList);
  });
}

function buildBundle(meta, blobList) {
  return readAllBlobs(blobList).then(function (blobBufs) {
    var json = JSON.stringify(meta);
    var hdr = str2utf8(json);
    console.log("[export] header:", json.length, "chars ->", hdr.length, "bytes");

    var total = 4 + hdr.length;
    blobBufs.forEach(function (b) { total += 4 + b.byteLength; });
    console.log("[export] total:", total, "bytes");

    var out = new Uint8Array(total);
    var p = 0;

    /* header len (LE u32) */
    out[p] = hdr.length & 0xFF; out[p+1] = (hdr.length>>8) & 0xFF; out[p+2] = (hdr.length>>16) & 0xFF; out[p+3] = (hdr.length>>24) & 0xFF; p += 4;
    /* header bytes */
    out.set(hdr, p); p += hdr.length;
    /* blobs */
    blobBufs.forEach(function (b) {
      var bl = b.byteLength;
      out[p] = bl & 0xFF; out[p+1] = (bl>>8) & 0xFF; out[p+2] = (bl>>16) & 0xFF; out[p+3] = (bl>>24) & 0xFF; p += 4;
      out.set(new Uint8Array(b), p); p += bl;
    });

    console.log("[export] building Blob from Uint8Array (size:", out.length, ")");
    return new Blob([out]);
  });
}

function readAllBlobs(list) {
  return Promise.all(list.map(function (blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function (e) { resolve(e.target.result); };
      r.onerror = reject;
      r.readAsArrayBuffer(blob);
    });
  }));
}

/* =================================================================
   IMPORT
   ================================================================= */

function importAllData(fileBlob) {
  return new Promise(function (resolve, reject) {
    var r = new FileReader();
    r.onload = function (e) {
      try {
        var buf = e.target.result;
        var total = buf.byteLength;
        if (total < 4) { reject(new Error("file too small")); return; }
        var arr = new Uint8Array(buf);
        var p = 0;

        var hLen = arr[p]|(arr[p+1]<<8)|(arr[p+2]<<16)|(arr[p+3]<<24); p += 4;
        if (p + hLen > total) { reject(new Error("header overflow")); return; }

        var hdr = utf82str(arr.slice(p, p + hLen));
        var meta = JSON.parse(hdr);
        p += hLen;

        if (!meta.tapes) { reject(new Error("invalid backup")); return; }

        var tapes = [], photos = [];
        meta.tapes.forEach(function (t) {
          var e = { id: t.id, name: t.n||t.name, color: t.c||t.color,
            musicFileName: t.mfn||t.musicFileName, musicType: t.mt||t.musicType,
            photoIds: t.pids||t.photoIds||[], createdAt: t.ca||t.createdAt };
          if (p + 4 <= total) {
            var bl = arr[p]|(arr[p+1]<<8)|(arr[p+2]<<16)|(arr[p+3]<<24); p += 4;
            if (bl > 0 && p + bl <= total) {
              e.musicBlob = new Blob([arr.slice(p, p + bl)], { type: e.musicType || "audio/mpeg" });
              p += bl;
            }
          }
          tapes.push(e);
        });

        meta.photos.forEach(function (p2) {
          var e = { id: p2.id, tapeId: p2.tid||p2.tapeId, fileName: p2.fn||p2.fileName, mimeType: p2.mt||p2.mimeType };
          if (p + 4 <= total) {
            var bl = arr[p]|(arr[p+1]<<8)|(arr[p+2]<<16)|(arr[p+3]<<24); p += 4;
            if (bl > 0 && p + bl <= total) {
              e.blob = new Blob([arr.slice(p, p + bl)], { type: e.mimeType || "image/jpeg" });
              p += bl;
            }
          }
          photos.push(e);
        });

        openDB().then(function (db) {
          var tx = db.transaction(["tapes", "photos"], "readwrite");
          var ts = tx.objectStore("tapes"), ps = tx.objectStore("photos");
          ts.clear(); ps.clear();
          tapes.forEach(function (t) { ts.put(t); });
          photos.forEach(function (p2) { ps.put(p2); });
          tx.oncomplete = function () { db.close(); resolve(); };
          tx.onerror = function () { db.close(); reject(new Error("write failed")); };
        }).catch(reject);
      } catch (ex) { reject(new Error("parse: " + ex.message)); }
    };
    r.onerror = function () { reject(new Error("read failed")); };
    r.readAsArrayBuffer(fileBlob);
  });
}

/* UTF-8 helpers (no TextEncoder/TextDecoder dependency) */
function str2utf8(s) {
  var b = [];
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    if (c < 0x80) { b.push(c); }
    else if (c < 0x800) { b.push(0xC0|(c>>6), 0x80|(c&0x3F)); }
    else if (c < 0xD800 || c >= 0xE000) { b.push(0xE0|(c>>12), 0x80|((c>>6)&0x3F), 0x80|(c&0x3F)); }
    else { i++; var c2=s.charCodeAt(i); var cp=0x10000+((c-0xD800)<<10)+(c2-0xDC00); b.push(0xF0|(cp>>18), 0x80|((cp>>12)&0x3F), 0x80|((cp>>6)&0x3F), 0x80|(cp&0x3F)); }
  }
  return new Uint8Array(b);
}

function utf82str(a) {
  var s="", i=0;
  while (i<a.length) {
    var b=a[i];
    if (b<0x80) { s+=String.fromCharCode(b); i++; }
    else if ((b&0xE0)===0xC0) { s+=String.fromCharCode(((b&0x1F)<<6)|(a[i+1]&0x3F)); i+=2; }
    else if ((b&0xF0)===0xE0) { s+=String.fromCharCode(((b&0x0F)<<12)|((a[i+1]&0x3F)<<6)|(a[i+2]&0x3F)); i+=3; }
    else if ((b&0xF8)===0xF0) { var cp=((b&0x07)<<18)|((a[i+1]&0x3F)<<12)|((a[i+2]&0x3F)<<6)|(a[i+3]&0x3F); cp-=0x10000; s+=String.fromCharCode(0xD800+(cp>>10),0xDC00+(cp&0x3FF)); i+=4; }
    else { i++; }
  }
  return s;
}

function requestPersistence() {
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().then(function (g) { if (g) console.log("[storage] persistent"); });
  }
}

window.openDB = openDB;
window.getAllTapes = getAllTapes;
window.saveTape = saveTape;
window.deleteTape = deleteTape;
window.savePhoto = savePhoto;
window.getPhotosForTape = getPhotosForTape;
window.deleteSinglePhoto = deleteSinglePhoto;
window.exportAllData = exportAllData;
window.importAllData = importAllData;
window.requestPersistence = requestPersistence;
