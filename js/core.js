// Shared controls. Only the welcome page changes the browser theme on scroll.
(() => {
  'use strict';
  const button = document.getElementById('backToTop');
  const university = document.getElementById('buLink');
  const hero = document.querySelector('.header-section');
  const meta = hero && document.querySelector('meta[name="theme-color"]');
  let boundary = Infinity;
  let pending = false;
  let lastVisible;
  let lastDark;
  let colorFrame;

  function setTheme(dark) {
    const end = dark ? '#000000' : '#ffec1c';
    // Keep the original six-millisecond easing, including rapid direction changes.
    cancelAnimationFrame(colorFrame);
    const start = performance.now();
    const initial = parseInt(meta.content.slice(1), 16);
    const target = parseInt(end.slice(1), 16);
    function step(time) {
      const t = Math.min(1, Math.max(0, (time - start) / 6));
      if (t === 1) {
        meta.content = end;
        return;
      }
      const ease = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      const channels = [16, 8, 0].map(shift => {
        const a = (initial >> shift) & 255;
        const b = (target >> shift) & 255;
        return Math.round(a + (b - a) * ease).toString(16).padStart(2, '0');
      });
      meta.content = '#' + channels.join('');
      colorFrame = requestAnimationFrame(step);
    }
    colorFrame = requestAnimationFrame(step);
  }
  function update() {
    pending = false;
    const y = window.scrollY;
    const visible = y > 300;
    if (button && lastVisible !== visible) {
      button.disabled = !visible;
      button.classList.toggle('show', visible);
      lastVisible = visible;
    }
    if (meta && lastDark !== (y > boundary)) {
      lastDark = y > boundary;
      if (meta.content !== (lastDark ? '#000000' : '#ffec1c') || colorFrame) {
        setTheme(lastDark);
      }
    }
  }
  function schedule() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(update);
    }
  }
  function measure() {
    if (hero) boundary = window.scrollY + hero.getBoundingClientRect().bottom - 51;
    schedule();
  }
  if (hero) {
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(measure);
      observer.observe(hero);
      observer.observe(document.querySelector('nav'));
    }
    window.addEventListener('resize', measure, { passive: true });
    document.fonts?.ready.then(measure);
  }
  button?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  university?.addEventListener('click', () => university.classList.add('visited'));
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('pageshow', measure);
  measure();
})();
