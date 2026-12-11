/* Each map snaps together part by part on an empty baseplate the first time
   it comes into view, and the part counter runs to the map's real count.

   <figure class="plate" data-build data-parts="1688"><img></figure>

   - Plays on its own (about a second), it does not wait on scrolling.
   - Plays once per visitor: a built map is remembered in localStorage and
     shows finished on every later visit.
   - The <img> is the real content. Without JS, or with reduced motion, it
     just shows, finished, with the real number. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n) => n.toLocaleString('en-US');
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--sc-ink').trim() || '#15171A';
  const DURATION = 1100;

  const store = {
    has(k) { try { return localStorage.getItem(k) === '1'; } catch { return false; } },
    set(k) { try { localStorage.setItem(k, '1'); } catch {} },
  };

  // Seeded random so the build order is the same every visit.
  const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  const builds = [...document.querySelectorAll('.plate[data-build]')].map((plate) => {
    const map = plate.closest('.map');
    return {
      plate, img: plate.querySelector('img'),
      counter: map && map.querySelector('[data-parts-count]'),
      total: parseInt(plate.dataset.parts, 10) || 0,
      key: 'ironic-built:' + (map ? map.id : ''),
      canvas: null, ctx: null, tiles: [], w: 0, h: 0, start: 0, done: false,
    };
  }).filter((b) => !reduce && !store.has(b.key)); // already built once: leave the finished image

  if (!builds.length) return;

  function layout(b) {
    const r = b.plate.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    b.w = r.width; b.h = r.height;
    b.canvas.width = Math.round(r.width * dpr);
    b.canvas.height = Math.round(r.height * dpr);
    b.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.max(28, Math.min(56, r.width / 24));
    const cols = Math.max(6, Math.round(r.width / target));
    const rows = Math.max(4, Math.round(r.height / target));
    const tw = r.width / cols, th = r.height / rows;
    const cx = r.width / 2, cy = r.height / 2, maxD = Math.hypot(cx, cy);
    const rand = rng(1009 + cols * 31 + rows);
    b.tiles = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const d = Math.hypot(x * tw + tw / 2 - cx, y * th + th / 2 - cy) / maxD;
      b.tiles.push({ x: x * tw, y: y * th, s: (0.72 * d + 0.28 * rand()) * 0.75 });
    }
    b.tw = tw; b.th = th;
  }

  function draw(b, p) {
    const { ctx, img, w, h, tw, th } = b;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const sc = Math.max(w / iw, h / ih); // object-fit: cover
    const ox = (w - iw * sc) / 2, oy = (h - ih * sc) / 2;
    ctx.clearRect(0, 0, w, h);
    const studR = Math.min(tw, th) * 0.17;
    for (const t of b.tiles) {
      const k = clamp((p - t.s) / 0.25);
      if (k < 1) { // empty baseplate stud under a part that has not landed
        ctx.globalAlpha = 0.09 * (1 - k);
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(t.x + tw / 2, t.y + th / 2, studR, 0, Math.PI * 2);
        ctx.fill();
      }
      if (k <= 0) continue;
      const e = easeOut(k);
      ctx.globalAlpha = e;
      ctx.drawImage(img, (t.x - ox) / sc, (t.y - oy) / sc, (tw + 0.6) / sc, (th + 0.6) / sc,
                    t.x, t.y - (1 - e) * th * 0.4, tw + 0.6, th + 0.6);
    }
    ctx.globalAlpha = 1;
  }

  function setCount(b, p) {
    if (b.counter) b.counter.textContent = fmt(p >= 1 ? b.total : Math.floor(b.total * easeOut(p)));
  }

  function finish(b) {
    b.done = true;
    b.plate.classList.remove('is-building'); // hand back to the crisp <img>
    setCount(b, 1);
    if (b.canvas) b.canvas.remove();
    store.set(b.key);
  }

  function frame(now) {
    let running = false;
    for (const b of builds) {
      if (b.done || !b.start) continue;
      const p = clamp((now - b.start) / DURATION);
      if (p >= 1) { finish(b); continue; }
      running = true;
      draw(b, p);
      setCount(b, p);
    }
    if (running) requestAnimationFrame(frame);
  }

  const go = (b) => {
    if (b.start || b.done || !b.ctx) return;
    b.start = performance.now() + 120;
    requestAnimationFrame(frame);
  };

  // Starts when a map is mostly on screen, wherever the visitor arrived from.
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const b = builds.find((x) => x.plate === en.target);
      if (b && en.isIntersecting) { b.seen = true; go(b); }
    }
  }, { threshold: 0.2 });

  const ro = new ResizeObserver(() => builds.forEach((b) => {
    if (b.ctx && !b.done) { layout(b); if (!b.start) draw(b, 0); }
  }));

  for (const b of builds) {
    b.plate.classList.add('is-building');
    if (b.counter) b.counter.textContent = '0';
    b.img.loading = 'eager';
    const ready = () => {
      b.canvas = document.createElement('canvas');
      b.canvas.setAttribute('aria-hidden', 'true');
      b.plate.appendChild(b.canvas);
      b.ctx = b.canvas.getContext('2d');
      layout(b);
      draw(b, 0);
      io.observe(b.plate);
      ro.observe(b.plate);
    };
    if (b.img.complete && b.img.naturalWidth) ready();
    else b.img.addEventListener('load', ready, { once: true });
    b.img.addEventListener('error', () => finish(b), { once: true });
  }
})();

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
