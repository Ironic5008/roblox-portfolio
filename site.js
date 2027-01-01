/* Ironic - Roblox maps. The images show as they are: no build, no reveal.
   A small or round map may turn in a slow loop instead (video.spin): it plays
   only while on screen, and readers who ask for less motion get the still. */

/* Tabs: one per kind of work. The address follows the tab (#maps,
   #scripting, ...) so a link can open straight on one; a link to a single
   map (#main-street) opens the tab it sits in. */
(() => {
  const tabs = [...document.querySelectorAll('.tabs__tab')];
  if (!tabs.length) return;
  const panelOf = (t) => document.getElementById(t.getAttribute('aria-controls'));
  const select = (id, scroll) => {
    const tab = tabs.find((t) => t.getAttribute('aria-controls') === id);
    if (!tab) return false;
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panelOf(t).hidden = !on;
    });
    /* On a phone the strip scrolls sideways: keep the chosen tab in view. */
    const strip = tab.parentElement;
    const l = tab.offsetLeft - strip.offsetLeft, r = l + tab.offsetWidth;
    if (l < strip.scrollLeft + 24 || r > strip.scrollLeft + strip.clientWidth - 64) {
      strip.scrollTo({ left: l - (strip.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' });
    }
    if (scroll) {
      /* If the reader is further down, bring the new tab's top into view. */
      const bar = document.querySelector('.bar').offsetHeight;
      const strip = document.querySelector('.tabs').offsetHeight;
      const top = panelOf(tab).getBoundingClientRect().top + scrollY - bar - strip;
      if (scrollY > top) scrollTo({ top, behavior: 'instant' });
    }
    return true;
  };
  tabs.forEach((t, n) => {
    t.addEventListener('click', (e) => {
      e.preventDefault();
      const id = t.getAttribute('aria-controls');
      select(id, true);
      history.replaceState(null, '', '#' + id);
    });
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const next = tabs[(n + d + tabs.length) % tabs.length];
      next.focus();
      next.click();
    });
  });
  const fromHash = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id || select(id)) return;
    const el = document.getElementById(id);
    const panel = el && el.closest('[role="tabpanel"]');
    if (panel) { select(panel.id); el.scrollIntoView(); }
  };
  fromHash();
  addEventListener('hashchange', fromHash);
})();

/* Contact links (Contact in the bar, the Buy row on a map): slide down to the contact
   section with one eased move, the same in every browser (Ironic, 2027-01-01). The
   visitor can take over at any moment: wheel, touch, a key or a press stops the slide. */
(() => {
  const target = document.getElementById('contact');
  if (!target) return;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let raf = 0;
  const stop = () => {
    if (!raf) return;
    cancelAnimationFrame(raf); raf = 0;
    root.style.scrollBehavior = '';
  };
  const dest = () => {
    const pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    const y = target.getBoundingClientRect().top + scrollY - pad;
    return Math.max(0, Math.min(y, root.scrollHeight - innerHeight));
  };
  const slide = () => {
    stop();
    const from = scrollY;
    const ms = Math.max(650, Math.min(1500, Math.abs(dest() - from) * 0.25));
    const t0 = performance.now();
    root.style.scrollBehavior = 'auto';   /* the engine's own smooth scroll would fight each step */
    const step = (now) => {
      const t = Math.min(1, (now - t0) / ms);
      scrollTo(0, from + (dest() - from) * ease(t));
      if (t < 1) { raf = requestAnimationFrame(step); return; }
      stop();
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    };
    raf = requestAnimationFrame(step);
  };
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((type) =>
    addEventListener(type, stop, { passive: true }));
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href="#contact"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash !== '#contact') history.pushState(null, '', '#contact');
    if (reduce.matches) { root.style.scrollBehavior = 'auto'; scrollTo(0, dest()); root.style.scrollBehavior = ''; return; }
    slide();
  });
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

/* Spin loops and showcase reels: play while in view, pause when not. No sound.
   Reduced motion: a spin loop becomes its sharp still; a reel stays on its
   poster frame and gets the browser's own controls instead. */
(() => {
  const vids = [...document.querySelectorAll('video.spin, video.reel')];
  if (!vids.length) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    vids.forEach((v) => {
      if (v.classList.contains('reel')) { v.controls = true; return; }
      const im = new Image(2560, 1440);
      im.src = v.dataset.full;
      im.alt = v.getAttribute('aria-label');
      im.loading = 'lazy';
      v.replaceWith(im);
    });
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.muted = true; e.target.play().catch(() => {}); }
      else e.target.pause();
    });
  }, { threshold: 0.25 });
  vids.forEach((v) => io.observe(v));
})();

/* Viewer: click any map image to see it whole. Arrows step through the
   pictures of the same map; Esc, the close button or a click outside closes. */
(() => {
  const dlg = document.createElement('dialog');
  dlg.className = 'viewer';
  dlg.setAttribute('aria-label', 'Image viewer');
  dlg.innerHTML = `
    <figure class="viewer__fig"><img alt=""></figure>
    <div class="viewer__bar">
      <p class="viewer__cap"><strong></strong> <span></span></p>
      <div class="viewer__nav">
        <button type="button" data-step="-1" aria-label="Previous image">&larr;</button>
        <span class="viewer__pos"></span>
        <button type="button" data-step="1" aria-label="Next image">&rarr;</button>
        <button type="button" class="viewer__close" aria-label="Close">Close</button>
      </div>
    </div>`;
  document.body.append(dlg);
  const img = dlg.querySelector('img');
  const fig = dlg.querySelector('.viewer__fig');
  const name = dlg.querySelector('.viewer__cap strong');
  const cap = dlg.querySelector('.viewer__cap span');
  const pos = dlg.querySelector('.viewer__pos');
  const nav = dlg.querySelector('.viewer__nav');
  let set = [], i = 0;

  const show = () => {
    const src = set[i];
    const isVid = src.tagName === 'VIDEO';
    img.src = isVid ? src.dataset.full : (src.currentSrc || src.src);
    img.alt = isVid ? src.getAttribute('aria-label') : src.alt;
    const fc = src.closest('figure').querySelector('figcaption');
    cap.textContent = fc ? fc.textContent : '';
    pos.textContent = set.length > 1 ? `${i + 1} / ${set.length}` : '';
    /* On a phone the picture is wider than the screen: start in its middle. */
    const centre = () => { fig.scrollLeft = (fig.scrollWidth - fig.clientWidth) / 2; };
    if (img.complete) requestAnimationFrame(centre); else img.onload = centre;
  };
  const step = (d) => { if (set.length > 1) { i = (i + d + set.length) % set.length; show(); } };

  document.querySelectorAll('.map').forEach((map) => {
    /* A showcase reel (video.reel) loops by itself and is not part of the viewer:
       its stills right under it are. */
    const imgs = [...map.querySelectorAll('figure img, figure video.spin')];
    const title = map.querySelector('h2').textContent;
    imgs.forEach((im, n) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'zoom';
      btn.setAttribute('aria-label', `View full size: ${im.alt || im.getAttribute('aria-label')}`);
      im.replaceWith(btn);
      btn.append(im);
      btn.addEventListener('click', () => {
        set = imgs; i = n; name.textContent = title;
        nav.classList.toggle('is-single', imgs.length < 2);
        show();
        dlg.showModal();
      });
    });
  });

  dlg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.step) return step(+b.dataset.step);
    if (b?.classList.contains('viewer__close') || e.target === dlg || e.target.classList.contains('viewer__fig')) dlg.close();
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  /* Swipe on phones, only where the picture is not being panned. */
  let x0 = null;
  dlg.addEventListener('touchstart', (e) => {
    const onPan = fig.contains(e.target) && fig.scrollWidth > fig.clientWidth + 1;
    x0 = e.touches.length === 1 && !onPan ? e.touches[0].clientX : null;
  }, { passive: true });
  dlg.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    x0 = null;
  });
})();

/* The brick in the bar: press it and it snaps to the next brick colour.
   The whole site's accent follows, and the browser remembers the pick. */
(() => {
  const brick = document.querySelector('.brick');
  if (!brick) return;
  const colours = [
    ['Blue', '#2F4BEF'], ['Red', '#C8202A'], ['Green', '#1E7A3C'],
    ['Orange', '#B8520F'], ['Purple', '#6A35C9'], ['Black', '#15171A'],
  ];
  let n = 0;
  try { n = Math.max(0, colours.findIndex(([k]) => k === localStorage.getItem('ironic-brick'))); } catch {}
  const apply = () => {
    const [label, hex] = colours[n];
    document.documentElement.style.setProperty('--sc-accent', hex);
    brick.setAttribute('aria-label', `Brick colour: ${label}. Press for the next one.`);
  };
  apply();
  brick.addEventListener('click', () => {
    n = (n + 1) % colours.length;
    apply();
    try { localStorage.setItem('ironic-brick', colours[n][0]); } catch {}
    brick.classList.remove('is-snap'); void brick.offsetWidth; brick.classList.add('is-snap');
  });
})();
