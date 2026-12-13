// Every card is also an ordinary link when scripts or native dialogs are unavailable.
(() => {
  'use strict';
  const grid = document.querySelector('.gallery-grid');
  const modal = document.getElementById('imageModal');
  if (!grid || typeof modal?.showModal !== 'function') return;
  const status = modal.querySelector('.status');
  let displayed = modal.querySelector('img');
  let trigger;
  let version = 0;

  function notifyLayerChange() {
    document.documentElement.classList.toggle('viewing', modal.open);
    document.dispatchEvent(new Event('gallery-layer'));
  }
  grid.addEventListener('click', async event => {
    const link = event.target.closest('a');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const thumb = link.querySelector('img');
    const id = ++version;
    trigger = link;
    status.textContent = '';
    displayed.alt = thumb.alt;
    displayed.src = thumb.currentSrc || thumb.src;
    if (!modal.open) modal.showModal();
    notifyLayerChange();

    // Keep the preview on screen until the selected full photograph is decoded.
    const full = new Image();
    full.className = 'modal-content';
    full.alt = thumb.alt;
    full.decoding = 'async';
    full.src = link.href;
    try {
      await full.decode();
      if (id !== version || !modal.open) return;
      displayed.replaceWith(full);
      displayed = full;
    } catch {
      if (id === version && modal.open) status.textContent = 'Full-size photo unavailable.';
    }
  });
  modal.querySelector('.close').addEventListener('click', () => modal.close());
  modal.addEventListener('click', event => {
    if (event.target === modal) modal.close();
  });
  // Escape is handled by <dialog>. Guard a queued close after a rapid reopen.
  modal.addEventListener('close', () => {
    if (modal.open) return;
    ++version;
    displayed.removeAttribute('src');
    displayed.alt = '';
    status.textContent = '';
    notifyLayerChange();
    trigger?.focus({ preventScroll: true });
  });
})();
