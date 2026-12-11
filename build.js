/* The signature move: every map snaps together part by part on an empty
   baseplate, and the part counter runs to the map's real part count.

   <figure class="plate" data-build="load|scroll" data-parts="1688"><img></figure>
   - load:   builds once over ~1.5s when the page opens (the hero).
   - scroll: build progress follows the pinned act's --sc-p, so the reader's
             hand builds it (and un-builds it scrolling back up).
   The <img> is the real content. Without JS, or with reduced motion, it just
   shows, finished, with the real number. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n) => n.toLocaleString('en-US');
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--sc-ink').trim() || '#15171A';

  // Seeded random so the build order is the same every visit.
  const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  const builds = [...document.querySelectorAll('.plate[data-build]')].map((plate) => {
    const img = plate.querySelector('img');
    const piece = plate.closest('.map');
    const counter = piece && piece.querySelector('[data-parts-count]');
    const total = parseInt(plate.dataset.parts, 10) || 0;
    const b = { plate, img, counter, total, mode: plate.dataset.build, act: plate.closest('[data-sc-act]'),
                canvas: null, ctx: null, tiles: [], w: 0, h: 0, last: -1, start: 0, visible: true };
    return b;
  });

  if (reduce || !builds.length) return; // finished images, real numbers, already in the HTML

  function layout(b) {
    const r = b.plate.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    b.w = r.width; b.h = r.height;
    b.canvas.width = Math.round(r.width * dpr);
    b.canvas.height = Math.round(r.height * dpr);
    b.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const target = Math.max(26, Math.min(54, r.width / 26));
    const cols = Math.max(6, Math.round(r.width / target));
    const rows = Math.max(4, Math.round(r.height / target));
    const tw = r.width / cols, th = r.height / rows;
    const cx = r.width / 2, cy = r.height / 2, maxD = Math.hypot(cx, cy);
    const rand = rng(1009 + cols * 31 + rows);
    b.tiles = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const px = x * tw, py = y * th;
      const d = Math.hypot(px + tw / 2 - cx, py + th / 2 - cy) / maxD;
      const key = 0.72 * d + 0.28 * rand();
      b.tiles.push({ x: px, y: py, s: key * 0.78 });
    }
    b.tw = tw; b.th = th; b.last = -1;
  }

  function draw(b, p) {
    const { ctx, img, w, h, tw, th } = b;
    // object-fit: cover mapping from the image to the plate
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const sc = Math.max(w / iw, h / ih);
    const ox = (w - iw * sc) / 2, oy = (h - ih * sc) / 2;
    ctx.clearRect(0, 0, w, h);
    const studR = Math.min(tw, th) * 0.17;
    for (const t of b.tiles) {
      const k = clamp((p - t.s) / 0.22);
      if (k < 1) { // empty baseplate stud under a part that has not landed
        ctx.globalAlpha = 0.09 * (1 - k);
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(t.x + tw / 2, t.y + th / 2, studR, 0, Math.PI * 2);
        ctx.fill();
      }
      if (k <= 0) continue;
      const e = easeOut(k);
      const lift = (1 - e) * th * 0.45;
      ctx.globalAlpha = e;
      const sx = (t.x - ox) / sc, sy = (t.y - oy) / sc;
      ctx.drawImage(img, sx, sy, (tw + 0.6) / sc, (th + 0.6) / sc, t.x, t.y - lift, tw + 0.6, th + 0.6);
    }
    ctx.globalAlpha = 1;
  }

  function setCount(b, p) {
    if (!b.counter) return;
    // Parts land with the tiles, so the count follows the same curve.
    const n = p >= 1 ? b.total : Math.floor(b.total * easeOut(clamp(p)));
    b.counter.textContent = fmt(n);
  }

  function progressOf(b, now) {
    if (b.mode === 'load') return b.start ? clamp((now - b.start) / 1500) : 0;
    const p = parseFloat(b.act && b.act.style.getPropertyValue('--sc-p')) || 0;
    return clamp(p / 0.9);
  }

  function frame(now) {
    for (const b of builds) {
      if (!b.ctx || !b.visible) continue;
      const p = progressOf(b, now);
      if (Math.abs(p - b.last) < 0.0005) continue;
      b.last = p;
      if (p >= 1) {
        b.plate.classList.remove('is-building'); // hand back to the crisp <img>
      } else {
        b.plate.classList.add('is-building');
        draw(b, p);
      }
      setCount(b, p);
    }
    requestAnimationFrame(frame);
  }

  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const b = builds.find((x) => x.plate === en.target);
      if (b) b.visible = en.isIntersecting;
    }
  }, { rootMargin: '20% 0px' });

  const ro = new ResizeObserver((entries) => {
    for (const en of entries) {
      const b = builds.find((x) => x.plate === en.target);
      if (b && b.ctx) layout(b);
    }
  });

  for (const b of builds) {
    b.plate.classList.add('is-building');
    if (b.counter) b.counter.textContent = '0';
    const ready = () => {
      b.canvas = document.createElement('canvas');
      b.canvas.setAttribute('aria-hidden', 'true');
      b.plate.appendChild(b.canvas);
      b.ctx = b.canvas.getContext('2d');
      layout(b);
      if (b.mode === 'load') b.start = performance.now() + 250;
      io.observe(b.plate);
      ro.observe(b.plate);
    };
    if (b.mode === 'scroll') b.img.loading = 'eager';
    if (b.img.complete && b.img.naturalWidth) ready();
    else b.img.addEventListener('load', ready, { once: true });
    b.img.addEventListener('error', () => { b.plate.classList.remove('is-building'); setCount(b, 1); }, { once: true });
  }
  requestAnimationFrame(frame);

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
