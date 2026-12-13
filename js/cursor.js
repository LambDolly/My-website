// Pointer graphic adapted from https://codepen.io/fuzionix/pen/PoRWVRg
(() => {
  'use strict';
  const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const root = document.documentElement;
  const dialog = document.getElementById('imageModal');
  const arrow = document.createElement('div');
  arrow.className = 'curzr-arrow-pointer';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.hidden = true;
  arrow.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
		<path class="inner" d="M25,30a5.82,5.82,0,0,1-1.09-.17l-.2-.07-7.36-3.48a.72.72,0,0,0-.35-.08.78.78,0,0,0-.33.07L8.24,29.54a.66.66,0,0,1-.2.06,5.17,5.17,0,0,1-1,.15,3.6,3.6,0,0,1-3.29-5L12.68,4.2a3.59,3.59,0,0,1,6.58,0l9,20.74A3.6,3.6,0,0,1,25,30Z" fill="#F2F5F8" />
		<path class="outer" d="M16,3A2.59,2.59,0,0,1,18.34,4.6l9,20.74A2.59,2.59,0,0,1,25,29a5.42,5.42,0,0,1-.86-.15l-7.37-3.48a1.84,1.84,0,0,0-.77-.17,1.69,1.69,0,0,0-.73.16l-7.4,3.31a5.89,5.89,0,0,1-.79.12,2.59,2.59,0,0,1-2.37-3.62L13.6,4.6A2.58,2.58,0,0,1,16,3m0-2h0A4.58,4.58,0,0,0,11.76,3.8L2.84,24.33A4.58,4.58,0,0,0,7,30.75a6.08,6.08,0,0,0,1.21-.17,1.87,1.87,0,0,0,.4-.13L16,27.18l7.29,3.44a1.64,1.64,0,0,0,.39.14A6.37,6.37,0,0,0,25,31a4.59,4.59,0,0,0,4.21-6.41l-9-20.75A4.62,4.62,0,0,0,16,1Z" fill="#111920" />
	</svg>`;
  let frame = 0;
  let x, y;
  let active = false;
  function layer() {
    if (active) (dialog?.open ? dialog : document.body).appendChild(arrow);
  }
  function hide() {
    cancelAnimationFrame(frame);
    frame = 0;
    arrow.hidden = true;
    root.classList.remove('custom-pointer');
    x = y = undefined;
  }
  function paint() {
    frame = 0;
    arrow.style.transform = 'translate(' + x + 'px, ' + y + 'px) rotate(-45deg)';
    if (arrow.hidden) {
      arrow.hidden = false;
      root.classList.add('custom-pointer');
    }
  }
  function move(event) {
    if (event.pointerType === 'touch') return hide();
    if (x === event.clientX && y === event.clientY) return;
    x = event.clientX;
    y = event.clientY;
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function over(event) {
    const control = event.target.closest('a,button,[role="button"]');
    arrow.classList.toggle('invert', Boolean(control && !control.closest('.gallery-grid')));
  }
  function visibility() {
    if (document.hidden) hide();
  }
  function configure() {
    if (fine.matches === active) return;
    active = fine.matches;
    if (active) {
      layer();
      document.addEventListener('pointermove', move, { passive: true });
      document.addEventListener('pointerover', over);
      document.addEventListener('pointerleave', hide);
      document.addEventListener('pointercancel', hide);
      document.addEventListener('visibilitychange', visibility);
      document.addEventListener('gallery-layer', layer);
      window.addEventListener('blur', hide);
      window.addEventListener('pagehide', hide);
    } else {
      hide();
      arrow.remove();
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerleave', hide);
      document.removeEventListener('pointercancel', hide);
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('gallery-layer', layer);
      window.removeEventListener('blur', hide);
      window.removeEventListener('pagehide', hide);
    }
  }
  fine.addEventListener('change', configure);
  configure();
})();
