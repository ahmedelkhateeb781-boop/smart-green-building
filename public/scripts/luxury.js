/* Smart Green Building — luxury layer (prototype)
   Vanilla tilt parallax, scroll reveal, self-drawing floor plan.
   No dependencies. Pointer-only tilt; respects prefers-reduced-motion. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- 3D tilt parallax (Vanilla-Tilt style, hand-rolled) ---------- */
  function addTilt(el) {
    if (el.dataset.luxTilt) return;
    el.dataset.luxTilt = '1';
    var raf = 0, tx = 0, ty = 0;
    function apply() {
      raf = 0;
      el.style.transform = 'perspective(900px) rotateX(' + tx.toFixed(2) + 'deg) rotateY(' + ty.toFixed(2) + 'deg) translateY(-2px)';
    }
    el.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      var r = el.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - 0.5;
      var py = (e.clientY - r.top) / r.height - 0.5;
      ty = px * 7;   /* max ~3.5deg each way: subtle, luxury restraint */
      tx = -py * 7;
      if (!raf) raf = requestAnimationFrame(apply);
    });
    el.addEventListener('pointerleave', function () {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      el.style.transition = 'transform .45s cubic-bezier(.16,1,.3,1)';
      el.style.transform = '';
      setTimeout(function () { el.style.transition = ''; }, 480);
    });
  }

  /* ---------- reveal on scroll ---------- */
  var io = ('IntersectionObserver' in window && !reduce)
    ? new IntersectionObserver(function (rows) {
        rows.forEach(function (r) {
          if (r.isIntersecting) { r.target.classList.add('lux-in'); io.unobserve(r.target); }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' })
    : null;

  function addReveal(el) {
    if (el.dataset.luxReveal) return;
    el.dataset.luxReveal = '1';
    if (!io) return; /* reduced motion / no IO: leave fully visible */
    var r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return; /* already on screen: no flash */
    el.classList.add('lux-reveal');
    io.observe(el);
    /* safety: never leave content hidden if IO misfires */
    setTimeout(function () { el.classList.add('lux-in'); }, 4000);
  }

  /* ---------- self-drawing SVG floor plan (plans page) ---------- */
  var PLAN_SVG =
    '<div class="lux-plan-copy">' +
      '<p class="lux-plan-eyebrow">Typical guest floor</p>' +
      '<h3>One floor, drawn as you arrive <span class="ar" lang="ar">دور نموذجي</span></h3>' +
      '<p>Nine rooms with balconies off a central corridor, core and risers at the heart of the plate — the same typical floor repeated up the tower. The sheets below are the real drawings.</p>' +
    '</div>' +
    '<svg class="lux-plan-svg" viewBox="0 0 520 240" role="img" aria-label="Decorative outline of a typical guest floor: nine rooms around a central corridor and core">' +
      /* outer plate + balconies */
      '<path class="draw" pathLength="100" d="M30 40 H490 V200 H30 Z"/>' +
      '<path class="draw thin d2" pathLength="100" d="M30 26 H490 M30 214 H490"/>' +
      /* corridor */
      '<path class="draw thin d1" pathLength="100" d="M30 104 H490 M30 136 H490"/>' +
      /* room dividers, top row */
      '<path class="draw thin d2" pathLength="100" d="M122 40 V104 M214 40 V104 M306 40 V104 M398 40 V104"/>' +
      /* room dividers, bottom row */
      '<path class="draw thin d3" pathLength="100" d="M122 136 V200 M214 136 V200 M306 136 V200 M398 136 V200"/>' +
      /* core / lifts / riser */
      '<path class="draw d3" pathLength="100" d="M228 104 H292 V136 H228 Z"/>' +
      '<path class="draw faint d4" pathLength="100" d="M244 104 V136 M260 104 V136 M276 104 V136"/>' +
      /* door swings */
      '<path class="draw faint d4" pathLength="100" d="M70 104 a18 18 0 0 1 18 -18 M160 104 a18 18 0 0 1 18 -18 M350 104 a18 18 0 0 1 18 -18 M440 104 a18 18 0 0 1 18 -18"/>' +
      '<path class="draw faint d4" pathLength="100" d="M70 136 a18 18 0 0 0 18 18 M160 136 a18 18 0 0 0 18 18 M350 136 a18 18 0 0 0 18 18 M440 136 a18 18 0 0 0 18 18"/>' +
      /* soft room fills + labels, fade in after the lines */
      '<rect class="fill-room" x="32" y="42" width="88" height="60"/><rect class="fill-room" x="400" y="138" width="88" height="60"/>' +
      '<text x="46" y="76">Room</text><text x="414" y="172">Room</text>' +
      '<text x="238" y="124">Core</text><text x="40" y="124">Corridor</text>' +
      '<text x="404" y="20">Balconies</text>' +
    '</svg>';

  function injectPlanDraw(main) {
    if (main.querySelector('.lux-plan-draw')) return;
    var anchor = main.querySelector('.plans-hero-strip');
    if (!anchor) return;
    var box = document.createElement('div');
    box.className = 'lux-plan-draw';
    box.innerHTML = PLAN_SVG;
    anchor.insertAdjacentElement('afterend', box);
    if (reduce || !('IntersectionObserver' in window)) { box.classList.add('drawn'); return; }
    var po = new IntersectionObserver(function (rows) {
      rows.forEach(function (r) {
        if (r.isIntersecting) { box.classList.add('drawn'); po.disconnect(); }
      });
    }, { threshold: 0.35 });
    po.observe(box);
  }

  /* ---------- editorial gallery of the plan sheets (plans page) ---------- */
  function injectGallery(main) {
    var grid = main.querySelector('.plans-grid');
    if (!grid) return;
    var existing = main.querySelector('.lux-gallery');
    var imgs = Array.prototype.slice.call(grid.querySelectorAll('img'));
    if (existing && !(existing.dataset.fallback && imgs.length >= 2)) return;
    if (existing) existing.remove(); /* upgrade fallback gallery to real sheets */
    var isFallback = false;
    if (imgs.length < 2) {
      isFallback = true;
      /* Baked-in data has no sheet images until the cloud state arrives;
         fall back to the published blueprint files so the gallery works. */
      imgs = ['PL10', 'PL11', 'PL15', 'PL16', 'PL17', 'PL18', 'PL19', 'PL20'].map(function (n) {
        return { getAttribute: function (a) { return a === 'src' ? 'media/plans/' + n + '.webp' : 'Blueprint sheet ' + n; } };
      });
    }
    var total = imgs.length;
    var box = document.createElement('section');
    box.className = 'lux-gallery';
    if (isFallback) box.dataset.fallback = '1';
    box.setAttribute('aria-label', 'Blueprint gallery');
    var cards = imgs.map(function (img, i) {
      var title = (img.getAttribute('alt') || 'Drawing').replace(/</g, '&lt;');
      var n = ('0' + (i + 1)).slice(-2);
      return '<figure class="lux-gallery-card"><img src="' + img.getAttribute('src') +
        '" alt="' + title + '" loading="lazy" decoding="async">' +
        '<figcaption><b>' + title + '</b><span class="n">' + n + ' / ' + ('0' + total).slice(-2) + '</span></figcaption></figure>';
    }).join('');
    box.innerHTML =
      '<div class="lux-gallery-head">' +
        '<p class="lux-gallery-eyebrow">The drawings</p><h3>Sheet by sheet</h3>' +
        '<span class="lux-gallery-count"><b>01</b> / ' + ('0' + total).slice(-2) + '</span>' +
        '<span class="lux-gallery-nav">' +
          '<button type="button" data-dir="-1" aria-label="Previous sheet">‹</button>' +
          '<button type="button" data-dir="1" aria-label="Next sheet">›</button>' +
        '</span></div>' +
      '<div class="lux-gallery-track" tabindex="0" aria-label="Scrollable blueprint gallery, use arrow keys">' + cards + '</div>';
    grid.insertAdjacentElement('afterend', box);

    var track = box.querySelector('.lux-gallery-track');
    var count = box.querySelector('.lux-gallery-count b');
    function cardStep() {
      var card = track.querySelector('.lux-gallery-card');
      return card ? card.offsetWidth + 16 : track.clientWidth;
    }
    function current() {
      return Math.min(total - 1, Math.max(0, Math.round(Math.abs(track.scrollLeft) / cardStep())));
    }
    track.addEventListener('scroll', function () {
      count.textContent = ('0' + (current() + 1)).slice(-2);
    }, { passive: true });
    function go(dir) {
      var rtl = document.documentElement.getAttribute('dir') === 'rtl';
      track.scrollBy({ left: (rtl ? -dir : dir) * cardStep(), behavior: reduce ? 'auto' : 'smooth' });
    }
    box.querySelectorAll('.lux-gallery-nav button').forEach(function (b) {
      b.addEventListener('click', function () { go(+b.dataset.dir); });
    });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    });
  }

  /* ---------- scan / rescan after SPA renders ---------- */
  function scan() {
    var main = document.getElementById('main');
    if (!main) return;
    if (finePointer && !reduce) {
      main.querySelectorAll('.card.kpi, .card.tile').forEach(addTilt);
    }
    main.querySelectorAll('.card, .plan-card, .concept-video-card').forEach(addReveal);
    /* plan sheets are already loading=lazy in plans-manager; enforce anyway */
    main.querySelectorAll('.plans-grid img').forEach(function (img) {
      if (!img.getAttribute('loading')) img.setAttribute('loading', 'lazy');
      img.setAttribute('decoding', 'async');
    });
    injectPlanDraw(main);
    injectGallery(main);
  }

  function init() {
    scan();
    var main = document.getElementById('main');
    if (!main || !('MutationObserver' in window)) return;
    var queued = false;
    new MutationObserver(function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; scan(); });
    }).observe(main, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
