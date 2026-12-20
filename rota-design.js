(() => {
  const icons = {"alert":"<path d=\"M12 3 2 21h20L12 3Z\"/><path d=\"M12 9v5m0 3v.1\"/>","activity":"<path d=\"M2 12h5l3-8 4 16 3-8h5\"/>","cloud":"<path d=\"M6 18a5 5 0 1 1 1-10 7 7 0 0 1 13 5 3 3 0 0 1-2 5H6Z\"/>","route":"<circle cx=\"5\" cy=\"18\" r=\"2\"/><circle cx=\"19\" cy=\"6\" r=\"2\"/><path d=\"M7 18h8a4 4 0 0 0 0-8H9a3 3 0 0 1 0-6h5\"/>","users":"<circle cx=\"9\" cy=\"8\" r=\"3\"/><path d=\"M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1\"/>","bell":"<path d=\"M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9m-9 12a3 3 0 0 0 6 0\"/>"};
  document.querySelectorAll('[data-icon]').forEach(el => {
    el.setAttribute('aria-hidden','true');
    el.innerHTML = '<svg viewBox="0 0 24 24" focusable="false">' + (icons[el.dataset.icon] || '') + '</svg>';
  });
  const toggle = document.querySelector('.menu-toggle');
  const links = document.getElementById('main-links');
  function closeMenu() {
    toggle.setAttribute('aria-expanded','false');
    links.classList.remove('open');
  }
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', String(open));
    links.classList.toggle('open', open);
  });
  links.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  window.matchMedia('(min-width: 801px)').addEventListener('change', closeMenu);
})();
