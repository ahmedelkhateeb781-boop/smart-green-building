/* Smart Green Building — luxury layer (prototype)
   Scroll reveal, self-drawing floor plan. No dependencies.
   Respects prefers-reduced-motion. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
      /* Captions only where the sheet itself is titled (PL17-PL20);
         untitled CAD sheets keep their sheet number — no guessed floor/system. */
      var SHEETS = {
        PL10: 'CAD plan sheet PL10', PL11: 'CAD plan sheet PL11',
        PL15: 'CAD plan sheet PL15', PL16: 'CAD plan sheet PL16',
        PL17: 'Technical Floor Plan · PL17', PL18: 'Roof Plan · PL18',
        PL19: 'Building Elevations · PL19', PL20: 'Load Estimation · PL20'
      };
      imgs = Object.keys(SHEETS).map(function (n) {
        return { getAttribute: function (a) { return a === 'src' ? 'media/plans/' + n + '.webp' : SHEETS[n]; } };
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


  /* ======================================================================
     Cinematic hero film, count-ups, section numerals, signature.
     v8.4 simplify: preloader/marquee/cursor/magnetic/tilt/parallax removed
     (one signature moment: the hero film; everything else quiet).
     Guidance: agami-ui (tokens, states, hero discipline), agami-motion
     (one subject per beat, deterministic, stops when unseen),
     awwwards-web-design (one signature, visible-by-default, honest loader).
     ====================================================================== */
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };

  /* ---- count-up: real numbers only, once, tabular ---- */
  function addCountUp(el) {
    if (el.dataset.luxCount) return;
    el.dataset.luxCount = '1';
    var target = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length;
    if (reduce || !('IntersectionObserver' in window)) { el.firstChild.nodeValue = target.toFixed(dec); return; }
    var io2 = new IntersectionObserver(function (rows) {
      if (!rows[0].isIntersecting) return;
      io2.disconnect();
      var t0 = performance.now();
      (function step(now) {
        var t = Math.min(1, (now - t0) / 1500);
        el.firstChild.nodeValue = (target * easeOut(t)).toFixed(dec);
        if (t < 1) requestAnimationFrame(step);
      })(t0);
    }, { threshold: 0.4 });
    io2.observe(el);
  }

  /* ---- cinematic hero: film bg, monument type, stats, actions, cue ---- */
  function enhanceHero(main) {
    var hero = main.querySelector('#twinHero');
    if (!hero || hero.dataset.luxHero) return;
    hero.dataset.luxHero = '1';
    var copy = hero.querySelector('.hero-copy');
    var poster = hero.querySelector('.twin-poster');
    if (poster && !poster.getAttribute('src')) poster.src = 'media/tower-dusk.webp';
    /* Inset card film (markup in app.js): the only moving image in the hero.
       Poster backdrop stays still behind it — no duplicate clip, one decode.
       Pauses offscreen/hidden; poster-only for reduced motion, data saver,
       and narrow screens where the card is hidden by CSS. */
    var vid = hero.querySelector('.lux-twin-card video');
    var cardHidden = window.matchMedia('(max-width: 1100px)').matches;
    var saveData = !!(navigator.connection && navigator.connection.saveData);
    if (vid && (reduce || saveData || cardHidden)) {
      vid.removeAttribute('autoplay');
      vid.pause();
      if (cardHidden || saveData) {
        vid.querySelectorAll('source').forEach(function (s) { s.remove(); });
        vid.removeAttribute('src');
        try { vid.load(); } catch (e) {}
      }
    } else if (vid) {
      vid.muted = true;
      var playCard = function () { vid.play().catch(function () {}); };
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (rows) {
          rows.forEach(function (r) {
            if (r.isIntersecting && !document.hidden) playCard();
            else vid.pause();
          });
        }, { threshold: 0.08 }).observe(hero);
      } else playCard();
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) vid.pause();
      });
    }
    if (!copy) return;
    var h1 = copy.querySelector('h1');
    if (h1 && !h1.dataset.luxSplit) {
      h1.dataset.luxSplit = '1';
      h1.setAttribute('aria-label', 'Smart Green Building');
      h1.innerHTML = '<span class="lux-line" aria-hidden="true"><span>Smart</span></span>' +
                     '<span class="lux-line" aria-hidden="true"><span>Green</span></span>' +
                     '<span class="lux-line" aria-hidden="true"><span>Building</span></span>';
    }
    var lead = copy.querySelector('p:not(.hero-eyebrow)');
    if (lead && !copy.querySelector('.lux-hero-ar')) {
      var ar = document.createElement('p');
      ar.className = 'lux-hero-ar'; ar.lang = 'ar';
      ar.textContent = 'فندق يولّد طاقته بنفسه — شمسية وهيدروجين أخضر في قلب القاهرة';
      lead.insertAdjacentElement('beforebegin', ar);
    }
    var cta = copy.querySelector('.hero-cta');
    if (cta && !copy.querySelector('.lux-hero-stats')) {
      var stats = document.createElement('div');
      stats.className = 'lux-hero-stats';
      stats.innerHTML =
        '<div class="st"><b data-count="17">0</b><span>Storeys</span></div>' +
        '<div class="st"><b data-count="117">0</b><span>Rooms</span></div>' +
        '<div class="st"><b data-count="145">0<small>kWp</small></b><span>Rooftop PV</span></div>' +
        '<div class="st"><b data-count="50">0<small>kW</small></b><span>Electrolyzer</span></div>' +
        '<div class="st"><b data-count="833.9">0<small>kVA</small></b><span>Max demand</span></div>';
      cta.insertAdjacentElement('beforebegin', stats);
      stats.querySelectorAll('[data-count]').forEach(addCountUp);
      var actions = document.createElement('div');
      actions.className = 'lux-hero-actions';
      cta.insertAdjacentElement('beforebegin', actions);
      actions.appendChild(cta);
      var cta2 = document.createElement('a');
      cta2.className = 'lux-cta2'; cta2.href = '/journey/';
      cta2.innerHTML = 'Take the scroll journey <span aria-hidden="true">→</span>';
      actions.appendChild(cta2);
    }
    if (!hero.querySelector('.lux-scroll-cue')) {
      var cue = document.createElement('div');
      cue.className = 'lux-scroll-cue'; cue.setAttribute('aria-hidden', 'true');
      cue.innerHTML = 'Scroll<i></i>';
      hero.appendChild(cue);
    }
  }

  /* ---- section numerals + footer signature ---- */
  var PAGE_NUM = { home: '01', projA: '02', projB: '03', plans: '04', schedule: '05', team: '06', twin: '07', media: '08' };
  function enhanceChrome(main) {
    var page = main.querySelector('.page.active');
    var ph = main.querySelector('.ph');
    if (ph && page) {
      var num = PAGE_NUM[page.id.replace('pg-', '')];
      if (num) ph.dataset.luxNum = num;
    }
    var foot = main.querySelector('.site-foot');
    if (foot && !foot.querySelector('.lux-sign')) {
      var sign = document.createElement('div');
      sign.className = 'lux-sign';
      sign.innerHTML = '<span class="word">Smart <em>Green</em> Building</span>' +
        '<span class="cred">Designed &amp; built with <b>Muse</b> · MUST Electrical Power &amp; Machines</span>';
      foot.appendChild(sign);
    }
  }

  /* ---- fullscreen hero chrome (home only) ----
     body.lux-home: sidebar + topbar become fixed overlays and #main reserves
     their space in padding, so the hero can break out to 100vw x 100svh
     inside #main without being clipped and without any reflow when the
     chrome returns. body.lux-hero-on (hero mostly in view): chrome fades /
     slides away; a glass Menu pill stays reachable (incl. mobile), opening
     the sidebar as an overlay via its existing .open class. */
  var chromeBound = false;
  function ensureMenuPill() {
    if (document.querySelector('.lux-menu-pill')) return;
    var side = document.getElementById('side');
    var pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'lux-menu-pill';
    pill.setAttribute('aria-label', 'Open navigation menu');
    pill.setAttribute('aria-expanded', 'false');
    pill.innerHTML = '<span aria-hidden="true">☰</span> Menu';
    pill.addEventListener('click', function (e) {
      e.stopPropagation(); /* app.js closes the sidebar on outside clicks */
      if (!side) return;
      var open = side.classList.toggle('open');
      pill.setAttribute('aria-expanded', String(open));
      pill.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    });
    document.body.appendChild(pill);
    if (side && 'MutationObserver' in window) {
      new MutationObserver(function () {
        var open = side.classList.contains('open');
        pill.setAttribute('aria-expanded', String(open));
        pill.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
      }).observe(side, { attributes: true, attributeFilter: ['class'] });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && side) side.classList.remove('open');
    });
  }
  function updateChrome() {
    var main = document.getElementById('main');
    var hero = main ? main.querySelector('#twinHero') : null;
    document.body.classList.toggle('lux-home', !!hero);
    var on = !!hero && main.scrollTop < hero.offsetHeight * 0.55;
    document.body.classList.toggle('lux-hero-on', on);
  }
  function initChrome() {
    ensureMenuPill();
    if (chromeBound) { updateChrome(); return; }
    chromeBound = true;
    var main = document.getElementById('main');
    var raf = 0;
    if (main) main.addEventListener('scroll', function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; updateChrome(); });
    }, { passive: true });
    window.addEventListener('resize', updateChrome);
    updateChrome();
  }

  /* ---- lazy twin embed (twin page): poster placeholder until in view ---- */
  function lazyTwin(main) {
    main.querySelectorAll('iframe[data-src]').forEach(function (frame) {
      if (frame.dataset.luxLazy) return;
      frame.dataset.luxLazy = '1';
      var load = function () {
        if (!frame.getAttribute('src')) frame.src = frame.dataset.src;
      };
      if (!('IntersectionObserver' in window)) { load(); return; }
      var io3 = new IntersectionObserver(function (rows) {
        if (rows[0].isIntersecting) { load(); io3.disconnect(); }
      }, { rootMargin: '240px 0px' });
      io3.observe(frame);
    });
  }

  /* ---------- scan / rescan after SPA renders ---------- */
  function scan() {
    var main = document.getElementById('main');
    if (!main) return;
    main.querySelectorAll('.card, .plan-card, .concept-video-card').forEach(addReveal);
    enhanceHero(main);
    enhanceChrome(main);
    initChrome();
    lazyTwin(main);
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
