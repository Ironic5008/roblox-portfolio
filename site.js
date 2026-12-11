/* Ironic - Roblox maps. The images show as they are: no build, no reveal.
   This file only marks the map in view in the index and copies the Discord handle. */

(() => {
  /* Index: mark the map in view. */
  const links = new Map([...document.querySelectorAll('.bar__index a')].map((a) => [a.getAttribute('href').slice(1), a]));
  const spy = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      links.forEach((a) => a.removeAttribute('aria-current'));
      const a = links.get(en.target.id);
      if (a) a.setAttribute('aria-current', 'true');
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('[data-index]').forEach((s) => spy.observe(s));
})();

/* Copy the Discord handle. */
document.querySelectorAll('.copy[data-copy]').forEach((btn) => {
  const hint = btn.querySelector('.copy__hint');
  btn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(btn.dataset.copy); hint.textContent = 'Copied'; }
    catch { hint.textContent = btn.dataset.copy; }
    setTimeout(() => { hint.textContent = 'Copy'; }, 1800);
  });
});
