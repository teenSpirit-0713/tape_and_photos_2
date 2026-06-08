/* ============================================
   app.js — 入口：初始化、入场动画、事件绑定
   ============================================ */

(function () {
  'use strict';

  /* Ensure GSAP is loaded */
  function waitForGSAP(cb) {
    if (typeof gsap !== 'undefined') { cb(); return; }
    var check = setInterval(function () {
      if (typeof gsap !== 'undefined') { clearInterval(check); cb(); }
    }, 50);
  }

  waitForGSAP(function () {

    /* ---- Init modules ---- */
    initPlayer();
    initDragDrop();
    initGallery();
    initPhotos();

    /* ---- Setup callbacks ---- */
    onTapeLoaded(function (tape) {
      updatePlayingState(tape.id);
      startBreathing(tape.id);
    });
    onTapeUnloaded(function (tape) {
      updatePlayingState(null);
      stopBreathing();
    });

    /* ---- Setup UI events ---- */
    setupUploadZone('add-music-zone', 'add-music', 'add-music-placeholder', 'add-music-info');
    setupUploadZone('add-photos-zone', 'add-photos', 'add-photos-placeholder', 'add-photos-info');
    setupUploadZone('edit-photos-zone', 'edit-photos', 'edit-photos-placeholder', 'edit-photos-info');
    setupEditMusicEvents();

    /* Add tape modal */
    document.getElementById('btn-add-tape').addEventListener('click', openAddTapeModal);
    document.getElementById('gallery-add-slot').addEventListener('click', openAddTapeModal);
    document.getElementById('btn-add-cancel').addEventListener('click', closeAddTapeModal);
    document.getElementById('btn-add-confirm').addEventListener('click', handleAddConfirm);

    /* Edit tape modal */
    document.getElementById('btn-edit-cancel').addEventListener('click', closeEditTapeModal);
    document.getElementById('btn-edit-confirm').addEventListener('click', handleEditConfirm);
    document.getElementById('btn-edit-delete').addEventListener('click', function () {
      openDeleteConfirm(_editingTapeId);
    });

    /* Delete confirm */
    document.getElementById('btn-delete-cancel').addEventListener('click', function () {
      document.getElementById('modal-delete-confirm').style.display = 'none';
      _pendingDeleteTapeId = null;
    });
    document.getElementById('btn-delete-confirm').addEventListener('click', handleDeleteConfirm);

    /* Full gallery */
    document.getElementById('btn-expand').addEventListener('click', function () {
      renderFullGallery('');
      document.getElementById('modal-gallery').style.display = 'flex';
    });
    document.getElementById('btn-full-gallery-close').addEventListener('click', function () {
      closeFullGallery();
      document.getElementById('modal-gallery').style.display = 'none';
    });
    document.getElementById('modal-gallery').addEventListener('click', function (e) {
      if (e.target === document.getElementById('modal-gallery')) {
        closeFullGallery();
        document.getElementById('modal-gallery').style.display = 'none';
      }
    });
    document.getElementById('gallery-search').addEventListener('input', function () {
      renderFullGallery(this.value);
    });

    /* Close modals on overlay click */
    document.querySelectorAll('.modal-overlay').forEach(function (overlay) {
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) overlay.style.display = 'none';
      });
    });

    /* Export / Import */
    document.getElementById('btn-export').addEventListener('click', handleExport);
    document.getElementById('btn-import').addEventListener('click', function () {
      document.getElementById('import-file-input').click();
    });
    document.getElementById('import-file-input').addEventListener('change', function () {
      var file = this.files[0];
      if (file) handleImport(file);
    });

    /* Request persistent storage */
    requestPersistence();

    /* ---- Load data and render ---- */
    loadAllTapes().then(function () {
      renderGallery();

      /* Loading screen hide */
      var ls = document.getElementById('loading-screen');
      gsap.to(ls, { opacity: 0, duration: 0.4, delay: 0.3, onComplete: function () {
        ls.style.display = 'none';
      }});

      /* Entrance animation timeline */
      var tl = gsap.timeline();

      /* Top bar */
      var topBar = document.getElementById('top-bar');
      gsap.set(topBar, { y: -60, opacity: 0 });
      tl.to(topBar, { y: 0, opacity: 1, duration: 0.5, ease: 'power2.out' }, 0.1);

      /* Player empty hint */
      var empty = document.getElementById('player-empty');
      gsap.set(empty, { scale: 0.7, opacity: 0 });
      tl.to(empty, { scale: 1, opacity: 1, duration: 0.7, ease: 'back.out(1.4)' }, 0.3);

      /* Gallery bar */
      var gallery = document.getElementById('gallery-bar');
      gsap.set(gallery, { y: 60, opacity: 0 });
      tl.to(gallery, { y: 0, opacity: 1, duration: 0.6, ease: 'power2.out' }, 0.5);

      /* Stagger tape items */
      var items = document.querySelectorAll('.tape-item');
      gsap.set(items, { y: 40, scale: 0.85, opacity: 0 });
      tl.to(items, { y: 0, scale: 1, opacity: 1, duration: 0.5, stagger: 0.08, ease: 'back.out(1.3)' }, 0.8);
    });

  });

})();
