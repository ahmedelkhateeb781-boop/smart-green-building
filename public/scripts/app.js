/**
 * Smart Green Building — Graduation Project Web Application
 * Streamlined 6-Module Architecture for Engineering Graduation Defense
 */

(function (window) {
  'use strict';

  const esc = str => String(str == null ? '' : str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  // One inline icon set for the site chrome: 24px grid, stroke, currentColor.
  // Keeps the sidebar and page headings off emoji, which render differently on
  // every OS and projector.
  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
    layout: '<path d="M3 4h18v16H3zM3 10h18M9 10v10"/>',
    table: '<path d="M3 4h18v16H3zM3 9h18M9 9v11M15 9v11"/>',
    users: '<path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 20v-1.5a3.5 3.5 0 0 0-2.6-3.4"/>',
    building: '<path d="M3 21h18M5 21V4h9v17M14 9h5v12M8 8h3M8 12h3M8 16h3M17 13h.01M17 17h.01"/>',
    film: '<path d="M3 4h18v16H3zM7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>'
  };
  const svgIcon = (name, size) => {
    const body = ICONS[name];
    if (!body) return '';
    const s = size || 18;
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  };

  // Streamlined 6 core modules
  const PAGES = [
    { id: 'home', title: 'Executive Overview', ar: 'الرئيسية ونظرة عامة', icon: 'home', section: 'Overview' },
    { id: 'projA', title: 'Project A · Electrical', ar: 'مشروع أ: التصميم الكهربي', icon: 'bolt', section: 'Engineering' },
    { id: 'projB', title: 'Project B · H₂ & EMS', ar: 'مشروع ب: الهيدروجين وإدارة الطاقة', icon: 'sun', section: 'Engineering' },
    { id: 'plans', title: 'Blueprints & CAD Hub', ar: 'البلانات واللوحات الهندسية', icon: 'layout', section: 'Engineering' },
    { id: 'schedule', title: 'Schedule & Gantt', ar: 'الجدول الزمني والمهام', icon: 'table', section: 'Management' },
    { id: 'team', title: 'Team & Risk Management', ar: 'الفريق وسجل المخاطر الهندسية', icon: 'users', section: 'Management' },
    { id: 'twin', title: '3D Digital Twin', ar: 'المجسم ثلاثي الأبعاد للمبنى', icon: 'building', section: 'Showcase' },
    { id: 'media', title: 'Project Video', ar: 'فيديو المشروع', icon: 'film', section: 'Showcase' }
  ];

  // Project video: put an unlisted YouTube id in youtubeId to use YouTube instead,
  // or replace media/hotel-video.mp4 (keep each file under 25 MB on Cloudflare)
  const SUPERVISOR = 'Yasmin Elsayed Kotb';
  // Public address shown in the Contact links. Leave empty to hide the email link.
  const CONTACT_EMAIL = '';
  const UNIVERSITY_LINE = 'Misr University for Science and Technology (MUST), Electrical Power & Machines Engineering Department';

  // Visitors get a read-only site. Open the site with ?edit=1 to get the editing tools back.
  const EDIT_ENABLED = new URLSearchParams(location.search).has('edit');
  window.SGB_EDIT_ENABLED = EDIT_ENABLED;
  const editOnly = html => (EDIT_ENABLED ? html : '');

  // Executive Overview cover ("masterpiece priority"): the stored/cloud
  // images.hero is a pale CAD isometric floating in a grey void, so this
  // slot always displays the rich tower-at-dusk cover instead — whatever
  // the cloud record holds. The stored image is left untouched, and edit
  // mode can still replace the slot: an image uploaded during this edit
  // session (tracked below) is shown for the rest of the session.
  const EXECUTIVE_COVER_SRC = 'media/tower-dusk.webp';
  const EXECUTIVE_COVER_ALT = 'The 17-storey Smart Green Building hotel tower at dusk in Cairo, its windows lit against a deep blue evening sky';
  let sessionHeroUploadSrc = '';      // hero image uploaded this edit session
  let heroUploadBaselineSrc = null;   // stored hero src before a pending upload
  let heroUploadChosen = false;       // a file was picked for that upload

  const PROJECT_VIDEO = {
    title: 'Concept Walkthrough', ar: 'فيديو عرض المشروع',
    youtubeId: '',
    file: 'media/hotel-video.mp4?v=5',
    poster: 'media/hotel-poster.jpg'
  };

  class Application {
    constructor() {
      this.store = window.SGBStore;
      this.charts = new window.ChartsEngine(this.store);
      this.plans = new window.PlansManager(this.store);
      this.edit = new window.EditEngine(this.store);

      window.SGBCharts = this.charts;
      window.SGBPlans = this.plans;
      // In the public view every editing entry point becomes a no-op.
      window.SGBEdit = EDIT_ENABLED ? this.edit : new Proxy(this.edit, {
        get: (target, prop) => (typeof target[prop] === 'function' ? () => {} : target[prop])
      });
      if (!EDIT_ENABLED) {
        ['openAddPlanModal', 'openEditPlanModal', 'deletePlan', 'savePlanFromModal', 'saveCurrentPlanNotes', 'replaceCurrentPlanImage'].forEach(fn => {
          if (typeof this.plans[fn] === 'function') this.plans[fn] = () => {};
        });
      } else {
        // Watch hero-slot uploads so syncImageSlots() can tell an image
        // uploaded in this edit session apart from the stored/cloud one
        // (which the tower-dusk cover overrides). The upload itself is
        // unchanged: EditEngine still stores it and re-renders.
        const uploadImageSlot = this.edit.handleImageSlotUpload.bind(this.edit);
        this.edit.handleImageSlotUpload = (key) => {
          if (key === 'hero') {
            const hero = (this.store.get('images') || {}).hero;
            heroUploadBaselineSrc = hero && hero.src ? hero.src : '';
            heroUploadChosen = false;
            const fileInput = document.getElementById('fImg');
            if (fileInput) {
              fileInput.addEventListener('change', () => {
                if (heroUploadBaselineSrc !== null && fileInput.files && fileInput.files[0]) {
                  heroUploadChosen = true;
                }
              }, { once: true });
            }
          } else {
            heroUploadBaselineSrc = null;
            heroUploadChosen = false;
          }
          uploadImageSlot(key);
        };
      }

      this.currentPage = 'home';
      this.scheduleFilter = { member: '', phase: '', status: '', from: '', to: '' };
      this.teamFilter = '';

      this.init();
    }

    init() {
      this.initTheme();
      this.setLang(document.documentElement.getAttribute('data-lang') || 'en', true);
      this.initRouter();
      this.initUI();
      this.renderSidebar();
      this.renderActivePage();
      this.updateTopDeadlineIndicator();

      this.store.subscribe((state, ctx) => {
        if (ctx.type === 'save') {
          // An edit-mode hero upload lands as a save (EditEngine sets
          // images.hero, then re-renders). Remember it so the slot shows
          // the uploaded image for the rest of this session; the stored
          // value alone never overrides the tower-dusk cover.
          if (EDIT_ENABLED && heroUploadBaselineSrc !== null) {
            const hero = ((state && state.images) || {}).hero;
            if (hero && hero.src && (heroUploadChosen || hero.src !== heroUploadBaselineSrc)) {
              sessionHeroUploadSrc = hero.src;
              heroUploadBaselineSrc = null;
              heroUploadChosen = false;
            }
          }
          return;
        }
        // Cloud import / reset: any pending-upload baseline is stale.
        heroUploadBaselineSrc = null;
        heroUploadChosen = false;
        // Cloud state can replace plans/tasks after first paint; keep the
        // sidebar badges (plans/schedule counts) in sync with it.
        this.renderSidebar();
        this.updateActiveNav();
        this.renderActivePage();
        this.updateTopDeadlineIndicator();
      });

      this.tickCountdown();
      setInterval(() => this.tickCountdown(), 30000);

      window.addEventListener('resize', () => {
        clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => {
          this.drawActivePageCharts();
        }, 150);
      });
    }

    initTheme() {
      const savedTheme = localStorage.getItem('sgb_app_theme') || 'dark';
      if (savedTheme === 'light') {
        document.body.classList.add('light');
      }

      const themeBtn = document.getElementById('bTheme');
      if (themeBtn) {
        themeBtn.addEventListener('click', () => {
          const isLight = document.body.classList.toggle('light');
          localStorage.setItem('sgb_app_theme', isLight ? 'light' : 'dark');
          this.showToast(isLight ? 'Light theme activated' : 'Dark theme activated');
          this.drawActivePageCharts();
        });
      }
    }

    setLang(lang, silent = false) {
      lang = lang === 'ar' ? 'ar' : 'en';
      document.documentElement.setAttribute('data-lang', lang);
      document.documentElement.setAttribute('lang', lang);
      document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      try { localStorage.setItem('sgb_lang', lang); } catch (e) { /* ignore */ }
      document.querySelectorAll('[data-lang-btn]').forEach(b => b.classList.toggle('on', b.dataset.langBtn === lang));
      if (!silent) this.drawActivePageCharts();
    }

    scrollMainToTop() {
      const main = document.getElementById('main');
      if (!main) return;
      // #main has scroll-behavior:smooth, which turns a plain
      // scrollTop = 0 into a slow animated scroll that later renders
      // (cloud state, charts) interrupt mid-page. Jump instantly, and
      // repeat next frame once the new section has laid out.
      const jump = () => {
        main.style.scrollBehavior = 'auto';
        main.scrollTop = 0;
        window.scrollTo(0, 0);
        main.style.scrollBehavior = '';
      };
      jump();
      requestAnimationFrame(jump);
    }

    initRouter() {
      const handleRoute = () => {
        const hash = window.location.hash.replace('#', '').trim();
        const found = PAGES.find(p => p.id === hash);
        this.currentPage = found ? found.id : 'home';
        this.updateActiveNav();
        this.renderActivePage();
        this.scrollMainToTop();
        const side = document.getElementById('side');
        if (side) side.classList.remove('open');
      };

      window.addEventListener('hashchange', handleRoute);
      if (window.location.hash) {
        handleRoute();
      }
    }

    navigateTo(pageId) {
      if (window.location.hash === '#' + pageId) {
        // Same hash: no hashchange fires, so just go to the top.
        this.scrollMainToTop();
        return;
      }
      window.location.hash = pageId;
    }

    initUI() {
      const toggleBtn = document.getElementById('menu-toggle');
      const side = document.getElementById('side');
      if (toggleBtn && side) {
        toggleBtn.addEventListener('click', () => side.classList.toggle('open'));
        document.addEventListener('click', (e) => {
          if (!side.contains(e.target) && !toggleBtn.contains(e.target) && side.classList.contains('open')) {
            side.classList.remove('open');
          }
        });
      }

      const expBtn = document.getElementById('bExport');
      if (expBtn) {
        expBtn.addEventListener('click', () => {
          this.store.exportJson();
          this.showToast('Project JSON exported');
        });
      }

      const impBtn = document.getElementById('bImport');
      const impInput = document.getElementById('fImport');
      if (impBtn && impInput) {
        impBtn.addEventListener('click', () => impInput.click());
        impInput.addEventListener('change', (e) => {
          const file = e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            const res = this.store.importJson(reader.result);
            if (res.success) {
              this.showToast('Project data imported successfully');
            } else {
              alert(`Import failed: ${res.message}`);
            }
          };
          reader.readAsText(file);
          impInput.value = '';
        });
      }

      const resetBtn = document.getElementById('bReset');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          if (confirm('Discard all local edits in this browser and revert to default graduation project state?')) {
            this.store.resetToBaseline();
            this.showToast('Restored baseline state');
          }
        });
      }

      const saveFileBtn = document.getElementById('bSaveFile');
      if (saveFileBtn) {
        saveFileBtn.addEventListener('click', async () => {
          const res = await this.store.connectToFileOnDisk();
          if (res.success) {
            this.showToast(`Connected: Saving directly to ${res.fileName}`);
          } else if (!res.cancelled) {
            alert(res.message);
          }
        });
      }

      const printBtn = document.getElementById('bPrint');
      if (printBtn) {
        printBtn.addEventListener('click', () => {
          document.body.classList.add('print-one');
          window.print();
          document.body.classList.remove('print-one');
        });
      }

      const printAllBtn = document.getElementById('bPrintAll');
      if (printAllBtn) {
        printAllBtn.addEventListener('click', () => {
          window.print();
        });
      }

      const tip = document.getElementById('tip');
      document.addEventListener('mousemove', (e) => {
        const target = e.target.closest('[data-tip]');
        if (!target || !tip) {
          if (tip) tip.style.display = 'none';
          return;
        }
        tip.textContent = target.dataset.tip;
        tip.style.display = 'block';
        const w = tip.offsetWidth;
        const h = tip.offsetHeight;
        tip.style.left = `${Math.min(window.innerWidth - w - 12, e.clientX + 14)}px`;
        tip.style.top = `${Math.min(window.innerHeight - h - 12, e.clientY + 14)}px`;
      });
    }

    renderSidebar() {
      const navContainer = document.getElementById('side-nav-scroll');
      if (!navContainer) return;

      const grouped = {};
      PAGES.forEach(p => {
        if (!grouped[p.section]) grouped[p.section] = [];
        grouped[p.section].push(p);
      });

      let html = '';
      Object.entries(grouped).forEach(([section, items]) => {
        html += `<div class="nav-section-label">${section}</div>`;
        items.forEach(p => {
          const isActive = p.id === this.currentPage;
          let badge = '';
          if (p.id === 'plans') {
            const count = (this.store.get('plans') || []).length;
            badge = `<span class="nav-badge">${count}</span>`;
          } else if (p.id === 'schedule') {
            const count = (this.store.get('tasks') || []).length;
            badge = `<span class="nav-badge">${count}</span>`;
          }

          html += `
            <a href="#${p.id}" class="nav-item ${isActive ? 'active' : ''}" data-nav-id="${p.id}">
              <div class="nav-left">
                <span class="nav-icon">${svgIcon(p.icon)}</span>
                <div class="nav-title-wrap">
                  <span class="nav-title">${p.title}</span>
                  <span class="nav-ar ar" lang="ar">${p.ar}</span>
                </div>
              </div>
              ${badge}
            </a>
          `;
        });
      });

      navContainer.innerHTML = html;
    }

    updateActiveNav() {
      document.querySelectorAll('#side-nav-scroll .nav-item').forEach(el => {
        el.classList.toggle('active', el.dataset.navId === this.currentPage);
      });

      const p = PAGES.find(x => x.id === this.currentPage) || PAGES[0];
      const bc = document.getElementById('top-breadcrumbs');
      if (bc) {
        bc.innerHTML = `<span class="bc-prefix">Smart Green Building &nbsp;/&nbsp; </span><b>${p.title}</b> <span class="ar" lang="ar" style="font-size:11px; color:var(--muted);">(${p.ar})</span>`;
      }
    }

    showToast(message, type = 'green') {
      const container = document.getElementById('toast-container');
      if (!container) return;
      const t = document.createElement('div');
      t.className = `toast ${type}`;
      t.innerHTML = `<span>${esc(message)}</span>`;
      container.appendChild(t);
      setTimeout(() => {
        t.style.opacity = '0';
        t.style.transform = 'translateY(10px)';
        t.style.transition = 'all 0.3s ease';
        setTimeout(() => {
          if (t.parentNode === container) container.removeChild(t);
        }, 300);
      }, 3000);
    }

    showToastWithUndo(message, onUndo) {
      const container = document.getElementById('toast-container');
      if (!container) return;
      const t = document.createElement('div');
      t.className = 'toast amber';
      t.innerHTML = `
        <span>${esc(message)}</span>
        <button class="btn sm" style="margin-left:12px; background:rgba(0,0,0,0.5); border:1px solid rgba(255,255,255,0.3); color:#FFF; cursor:pointer;">↩ Undo (تراجع)</button>
      `;
      const undoBtn = t.querySelector('button');
      let undone = false;
      undoBtn.onclick = () => {
        undone = true;
        if (t.parentNode === container) container.removeChild(t);
        if (typeof onUndo === 'function') onUndo();
      };
      container.appendChild(t);
      setTimeout(() => {
        if (undone) return;
        t.style.opacity = '0';
        t.style.transform = 'translateY(10px)';
        t.style.transition = 'all 0.3s ease';
        setTimeout(() => {
          if (t.parentNode === container) container.removeChild(t);
        }, 300);
      }, 5000);
    }

    openDeadlineModal() {
      const modal = document.getElementById('deadline-edit-modal');
      const input = document.getElementById('modal-deadline-date-input');
      if (!modal || !input) return;

      const current = this.store.get('meta.submission') || '2026-12-17';
      input.value = current;
      this.updateDeadlineModalPreview(current);

      input.oninput = () => {
        this.updateDeadlineModalPreview(input.value);
      };

      modal.classList.add('active');
    }

    updateDeadlineModalPreview(dateStr) {
      const preview = document.getElementById('modal-deadline-preview');
      if (!preview) return;
      if (!dateStr) {
        preview.innerHTML = '<span style="color:var(--amber);">يرجى اختيار تاريخ صالح</span>';
        return;
      }
      const target = new Date(dateStr + 'T00:00:00');
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      const diffDays = Math.round((target - now) / window.SGB_UTILS.DAY_MS);
      const formatted = window.SGB_UTILS.formatDate(dateStr);

      if (diffDays > 0) {
        preview.innerHTML = `الموعد المختار: <b style="color:var(--sky);">${formatted}</b> &nbsp;·&nbsp; متبقي: <b style="color:var(--green);">${diffDays} يوم</b> على المناقشة النهائية`;
      } else if (diffDays === 0) {
        preview.innerHTML = `الموعد المختار: <b style="color:var(--amber);">${formatted}</b> &nbsp;·&nbsp; <b>اليوم هو موعد التسليم والمناقشة!</b>`;
      } else {
        preview.innerHTML = `الموعد المختار: <b style="color:var(--amber);">${formatted}</b> &nbsp;·&nbsp; <span style="color:var(--amber);">هذا الموعد مرّ بالفعل (منذ ${Math.abs(diffDays)} يوم)</span>`;
      }
    }

    setDeadlinePreset(dateStr) {
      const input = document.getElementById('modal-deadline-date-input');
      if (input) {
        input.value = dateStr;
        this.updateDeadlineModalPreview(dateStr);
      }
    }

    saveDeadlineFromModal() {
      const input = document.getElementById('modal-deadline-date-input');
      if (!input || !input.value) {
        alert('يرجى اختيار تاريخ صالح.');
        return;
      }
      const newDate = input.value;
      this.store.set('meta.submission', newDate);
      document.getElementById('deadline-edit-modal').classList.remove('active');
      this.updateTopDeadlineIndicator();
      this.renderActivePage();
      this.tickCountdown();
      this.showToast(`تم تحديث موعد التسليم بنجاح إلى: ${window.SGB_UTILS.formatDate(newDate)}`);
    }

    updateTopDeadlineIndicator() {
      const sub = this.store.get('meta.submission');
      const passed = this.store.getDaysToSubmission() < 0;
      ['top-deadline-text', 'top-deadline-chip-text'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = window.SGB_UTILS.formatDate(sub) + (passed ? ' ✓' : '');
      });
      const chip = document.getElementById('top-deadline-chip');
      if (chip) {
        const word = chip.querySelector('.chip-word');
        if (word) word.textContent = passed ? ' Defense held:' : ' Defense:';
        chip.title = passed ? 'Final submission & defense date has passed' : 'Final submission & defense date';
      }
    }

    handleDeadlineChange(newDate) {
      if (!newDate) return;
      this.store.set('meta.submission', newDate);
      this.tickCountdown();
      this.updateTopDeadlineIndicator();
      this.drawActivePageCharts();
      this.showToast(`Submission deadline updated to ${window.SGB_UTILS.formatDate(newDate)}`);
    }

    promptUpdateLastUpdated() {
      const current = this.store.get('meta.lastUpdated') || new Date().toISOString().split('T')[0];
      const newD = prompt('Set Project Last Updated Date (YYYY-MM-DD):', current);
      if (newD && /^\d{4}-\d{2}-\d{2}$/.test(newD.trim())) {
        this.store.set('meta.lastUpdated', newD.trim());
        this.renderActivePage();
        this.showToast(`Updated project date to ${newD.trim()}`);
      }
    }

    // =========================================================================
    // INTERACTIVE EQUIPMENT SIZING SIMULATOR (PROJECT A)
    // =========================================================================
    recalcSimSizing() {
      const dfInput = document.getElementById('sim-df-range');
      const expInput = document.getElementById('sim-exp-range');
      const genInput = document.getElementById('sim-gen-range');
      if (!dfInput || !expInput || !genInput) return;

      const df = Number(dfInput.value);
      const exp = Number(expInput.value);
      const genRatio = Number(genInput.value) / 100;

      const dfVal = document.getElementById('sim-df-val');
      const expVal = document.getElementById('sim-exp-val');
      const genVal = document.getElementById('sim-gen-val');
      if (dfVal) dfVal.textContent = df.toFixed(2);
      if (expVal) expVal.textContent = `+${exp}%`;
      if (genVal) genVal.textContent = `${Math.round(genRatio * 100)}%`;

      // Load sheet E-CALC-001 is the design roll-up:
      //   connected 1,408.7 kVA -> demand 917.2 kVA after floor demand factors
      //   -> MD 833.9 kVA (diversity divisor 1.10) -> design MD 1,000.6 kVA (+20%)
      //   emergency 408.5 kVA -> 612.7 kVA at +50% -> 630 kVA generator
      const SHEET_MD = 833.9, SHEET_DIV = 1.10, SHEET_EMERGENCY = 408.5;
      const sheetDemand = SHEET_MD * SHEET_DIV;      // 917.3 kVA, sheet states 917.2
      const md = Math.round(sheetDemand / df * 10) / 10;
      const designMd = Math.floor(md * (1 + exp / 100) * 10) / 10;
      const trafoLoadPct = ((md / 2 / 800) * 100).toFixed(1);
      const designTrafoPct = ((designMd / 2 / 800) * 100).toFixed(1);
      const genReq = Math.round(SHEET_EMERGENCY * (1 + genRatio));
      const genRating = [400, 500, 630, 800, 1000, 1250].find(v => v >= genReq) || genReq;

      const mdOut = document.getElementById('sim-md-out');
      const desmdOut = document.getElementById('sim-desmd-out');
      const trafoOut = document.getElementById('sim-trafo-out');
      const genOut = document.getElementById('sim-gen-out');

      if (mdOut) mdOut.textContent = `${md.toFixed(1)} kVA`;
      if (desmdOut) desmdOut.innerHTML = `Design MD: <b>${designMd.toFixed(1)} kVA</b>`;
      if (trafoOut) trafoOut.textContent = `${trafoLoadPct}%`;
      if (genOut) genOut.textContent = `${genRating} kVA`;
      const trafoNote = document.getElementById('sim-trafo-note');
      if (trafoNote) trafoNote.innerHTML = `${designTrafoPct}% each at the design MD. No N-1 redundancy: with one unit out, the remaining 800 kVA would carry ${md.toFixed(1)} kVA.`;
      const genNote = document.getElementById('sim-gen-note');
      if (genNote) genNote.textContent = `408.5 kVA emergency load + ${Math.round(genRatio * 100)}% margin = ${genReq} kVA required, ${genRating} kVA standard set selected`;

      this._simulatedValues = { md, designMd, expansion: exp, gen: genRating };
    }

    applySimulatedKpis() {
      if (!this._simulatedValues) this.recalcSimSizing();
      const vals = this._simulatedValues || { md: 833.9, designMd: 1000.6, expansion: 20, gen: 630 };
      const currentKpis = this.store.get('loadKpis') || {};
      currentKpis.md = vals.md;
      currentKpis.designMd = vals.designMd;
      currentKpis.expansion = vals.expansion;
      currentKpis.gen = vals.gen;

      this.store.set('loadKpis', currentKpis);
      this.renderActivePage();
      this.showToast(`Applied: MD ${vals.md} kVA, Design MD ${vals.designMd} kVA, Gen ${vals.gen} kVA`);
    }

    // =========================================================================
    // OFFICIAL GRADUATION DEFENSE EXECUTIVE REPORT
    // =========================================================================
    openReportModal() {
      const modal = document.getElementById('report-modal');
      const content = document.getElementById('report-modal-content');
      if (!modal || !content) return;

      const meta = this.store.get('meta') || {};
      const team = this.store.get('team') || [];
      const kpis = this.store.get('loadKpis') || {};
      const tasks = this.store.get('tasks') || [];
      const pct = this.store.getWeightedPct(tasks);
      const reportedCount = tasks.filter(t => t.pct !== null && t.pct !== '' && t.pct !== undefined && !isNaN(t.pct)).length;

      content.innerHTML = `
        <div style="border-bottom: 2px solid var(--green); padding-bottom: 16px; margin-bottom: 20px; display:flex; justify-content:space-between; align-items:flex-start;">
          <div>
            <div style="font-size:12px; font-weight:800; text-transform:uppercase; color:var(--sky); letter-spacing:0.08em;">
              ${esc(meta.university)} · ${esc(meta.department)}
            </div>
            <h2 style="font-size:20px; font-weight:900; margin:6px 0 4px; color:var(--text-pure); line-height:1.3;">
              ${esc(meta.title)}
            </h2>
            <div class="ar" lang="ar" style="font-size:15px; color:var(--muted); font-weight:600;">
              ${esc(meta.titleAr)}
            </div>
          </div>
          <div style="text-align:right; font-size:12px; color:var(--muted); flex:none; margin-left:16px;">
            <div>Supervisor: <b>${esc(SUPERVISOR)}</b></div>
            <div>Facility: <b>${esc(meta.building)}</b></div>
            <div>Submission Target: <b style="color:var(--text-pure);">${window.SGB_UTILS.formatDate(meta.submission)}</b></div>
            <div>Report As Of: <b>${window.SGB_UTILS.formatDate(meta.lastUpdated)}</b></div>
          </div>
        </div>

        <!-- Executive Summary -->
        <div style="margin-bottom: 20px;">
          <h4 style="font-size:14px; font-weight:800; color:var(--text-pure); margin-bottom:6px; display:flex; align-items:center; gap:6px;">
            <span>1. Executive Summary & Academic Objectives</span>
            <span class="ar" lang="ar" style="font-size:12px; color:var(--muted); font-weight:600;">(الملخص التنفيذي وأهداف المشروع)</span>
          </h4>
          <p style="margin-bottom:8px; line-height:1.6;">${esc(this.store.get('narrative.summary'))}</p>
          <div style="background:var(--card2); padding:10px 14px; border-radius:8px; font-size:12px; white-space:pre-line; border-left:3px solid var(--green);">
            ${esc(this.store.get('narrative.objectives'))}
          </div>
        </div>

        <!-- Core Engineering Specifications -->
        <div style="margin-bottom: 20px;">
          <h4 style="font-size:14px; font-weight:800; color:var(--text-pure); margin-bottom:8px;">
            2. High-Impact Electrical & Clean Energy Specifications (مواصفات التصميم الهندسي)
          </h4>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:12px;">
            <div style="background:var(--card2); padding:12px; border-radius:8px; border:1px solid var(--line);">
              <div class="small muted">Maximum Demand (MD)</div>
              <div style="font-size:18px; font-weight:800; color:var(--green);">${kpis.md} kVA</div>
              <div class="small muted">Design MD (+20%): ${kpis.designMd} kVA</div>
            </div>
            <div style="background:var(--card2); padding:12px; border-radius:8px; border:1px solid var(--line);">
              <div class="small muted">Main Transformers</div>
              <div style="font-size:18px; font-weight:800; color:var(--sky);">${kpis.trafo} kVA</div>
              <div class="small muted">2× 800 kVA Dry-Cast, 11/0.4 kV</div>
            </div>
            <div style="background:var(--card2); padding:12px; border-radius:8px; border:1px solid var(--line);">
              <div class="small muted">Emergency Standby Gen</div>
              <div style="font-size:18px; font-weight:800; color:var(--amber);">${kpis.gen} kVA</div>
              <div class="small muted">Life safety & fire pumps compliance</div>
            </div>
            <div style="background:var(--card2); padding:12px; border-radius:8px; border:1px solid var(--line);">
              <div class="small muted">Rooftop Solar PV Array</div>
              <div style="font-size:18px; font-weight:800; color:var(--amber);">145 kWp</div>
              <div class="small muted">Hotel rooftop canopy installation</div>
            </div>
            <div style="background:var(--card2); padding:12px; border-radius:8px; border:1px solid var(--line);">
              <div class="small muted">Green Hydrogen Skid</div>
              <div style="font-size:18px; font-weight:800; color:var(--green);">50 kW / 30 kW</div>
              <div class="small muted">50 kW PEM Electrolyzer · 30 kW Fuel Cell</div>
            </div>
            <div style="background:var(--card2); padding:12px; border-radius:8px; border:1px solid var(--line);">
              <div class="small muted">Project Defense Status</div>
              <div style="font-size:18px; font-weight:800; color:var(--text-pure);">${pct != null ? pct + '% of reported tasks' : 'No progress reported'}</div>
              <div class="small muted">${reportedCount} of ${tasks.length} tasks carry a progress figure · ${(() => { const d = this.store.getDaysToSubmission(); return d > 0 ? d + ' days to Final Defense' : d === 0 ? 'Final Defense is today' : 'Final Defense held on ' + window.SGB_UTILS.formatDate(this.store.get('meta.submission')); })()}</div>
            </div>
          </div>
        </div>

        <!-- Engineering Team & Deliverables -->
        <div style="margin-bottom: 20px;">
          <h4 style="font-size:14px; font-weight:800; color:var(--text-pure); margin-bottom:8px;">
            3. Engineering Team & Responsibilities (فريق العمل الهندسي)
          </h4>
          <table style="width:100%; font-size:12px; border-collapse:collapse;">
            <thead>
              <tr style="border-bottom:1px solid var(--line-strong); background:var(--card2);">
                <th style="padding:6px 10px;">ID</th>
                <th style="padding:6px 10px;">Member Name</th>
                <th style="padding:6px 10px;">Specialization / Role</th>
                <th style="padding:6px 10px;">Tasks Assigned</th>
                <th style="padding:6px 10px;">Signature</th>
              </tr>
            </thead>
            <tbody>
              ${team.map(m => {
                const assigned = tasks.filter(t => t.owner === m.id);
                return `
                  <tr style="border-bottom:1px solid var(--line);">
                    <td style="padding:6px 10px;"><b>${m.id}</b></td>
                    <td style="padding:6px 10px; font-weight:700;">${esc(m.name || 'Engineer')}</td>
                    <td style="padding:6px 10px;" class="small muted">${esc(m.role || 'Engineering Lead')}</td>
                    <td style="padding:6px 10px;">${assigned.length} tasks</td>
                    <td style="padding:6px 10px; border-bottom:1px dashed var(--line); min-width:90px;"></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        <!-- Academic Approval Signatures -->
        <div style="margin-top: 24px; padding-top: 18px; border-top: 2px solid var(--line); display:flex; justify-content:space-between; align-items:flex-end;">
          <div>
            <div class="small muted">Graduation Project Committee / Academic Supervisor:</div>
            <div style="font-weight:700; margin-top:4px;">${esc(SUPERVISOR)}</div>
            <div style="margin-top:35px; border-top:1px dashed var(--line-strong); width:220px; text-align:center;" class="small muted">
              Signature & Date
            </div>
          </div>
          <div>
            <div class="small muted">Head of Electrical Power Department:</div>
            <div style="margin-top:35px; border-top:1px dashed var(--line-strong); width:220px; text-align:center;" class="small muted">
              Department Seal & Approval
            </div>
          </div>
        </div>
      `;

      modal.classList.add('active');
    }

    renderHeroHologram() {
      return `
        <div class="hero-building-hologram" style="position:relative; width:100%; height:100%; min-height:290px; display:flex; flex-direction:column; align-items:center; justify-content:center; overflow:hidden; border-radius:var(--r); background:radial-gradient(circle at 50% 30%, rgba(16, 185, 129, 0.15) 0%, rgba(11, 14, 20, 0.98) 80%); border:1px solid rgba(16, 185, 129, 0.35); box-shadow:0 8px 30px rgba(0,0,0,0.5); cursor:pointer;" onclick="window.SGBEdit.handleImageSlotUpload('hero')" title="Click or drop image to upload custom render">
          <svg viewBox="0 0 460 300" width="100%" height="100%" style="display:block;">
            <defs>
              <linearGradient id="pvGlow" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.9"/>
                <stop offset="50%" stop-color="#10B981" stop-opacity="0.95"/>
                <stop offset="100%" stop-color="#38BDF8" stop-opacity="0.9"/>
              </linearGradient>
              <linearGradient id="hotelFacade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="rgba(56, 189, 248, 0.22)"/>
                <stop offset="100%" stop-color="rgba(16, 185, 129, 0.12)"/>
              </linearGradient>
            </defs>

            <!-- Background Ambient Grid -->
            <line x1="20" y1="260" x2="440" y2="260" stroke="rgba(255,255,255,0.15)" stroke-width="2"/>
            <line x1="60" y1="280" x2="400" y2="280" stroke="rgba(16,185,129,0.2)" stroke-dasharray="4,4"/>

            <!-- Rooftop Solar PV Canopy (Level 17/Roof Deck) -->
            <polygon points="135,46 325,46 345,56 115,56" fill="url(#pvGlow)" stroke="#F59E0B" stroke-width="1.5"/>
            <line x1="150" y1="46" x2="135" y2="56" stroke="#FFFFFF" stroke-width="1"/>
            <line x1="190" y1="46" x2="178" y2="56" stroke="#FFFFFF" stroke-width="1"/>
            <line x1="230" y1="46" x2="222" y2="56" stroke="#FFFFFF" stroke-width="1"/>
            <line x1="270" y1="46" x2="266" y2="56" stroke="#FFFFFF" stroke-width="1"/>
            <line x1="310" y1="46" x2="310" y2="56" stroke="#FFFFFF" stroke-width="1"/>
            <text x="230" y="38" text-anchor="middle" font-size="10" font-weight="800" fill="#FBBF24">☀ ROOFTOP SOLAR PV CANOPY (145 kWp)</text>

            <!-- Main Building 17-Storey Structure -->
            <rect x="130" y="56" width="200" height="194" fill="url(#hotelFacade)" stroke="rgba(56, 189, 248, 0.5)" stroke-width="1.5" rx="4"/>

            <!-- Typical Guest Floors 6-17 (Window Arrays) -->
            ${Array.from({length: 12}).map((_, i) => {
              const y = 62 + i * 11;
              return `
                <line x1="130" y1="${y}" x2="330" y2="${y}" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
                <rect x="145" y="${y+2}" width="16" height="6" rx="1" fill="rgba(56, 189, 248, 0.45)"/>
                <rect x="175" y="${y+2}" width="16" height="6" rx="1" fill="rgba(56, 189, 248, 0.45)"/>
                <rect x="205" y="${y+2}" width="16" height="6" rx="1" fill="rgba(56, 189, 248, 0.45)"/>
                <rect x="235" y="${y+2}" width="16" height="6" rx="1" fill="rgba(56, 189, 248, 0.45)"/>
                <rect x="265" y="${y+2}" width="16" height="6" rx="1" fill="rgba(56, 189, 248, 0.45)"/>
                <rect x="295" y="${y+2}" width="16" height="6" rx="1" fill="rgba(56, 189, 248, 0.45)"/>
              `;
            }).join('')}

            <!-- Floors 2-5 (Amenities / Ballrooms) -->
            <rect x="136" y="196" width="188" height="24" fill="rgba(16, 185, 129, 0.18)" stroke="rgba(16, 185, 129, 0.4)" rx="2"/>
            <text x="230" y="212" text-anchor="middle" font-size="9" font-weight="700" fill="#34D399">BALLROOMS & INDOOR POOL</text>

            <!-- Ground Floor (Grand Lobby) -->
            <rect x="130" y="222" width="200" height="28" fill="rgba(56, 189, 248, 0.25)" stroke="#38BDF8" stroke-width="1.5"/>
            <text x="230" y="239" text-anchor="middle" font-size="10.5" font-weight="800" fill="#FFFFFF">GRAND LOBBY & RECEPTION</text>

            <!-- Basement Level -1 (Substation & Green H2 Skid) -->
            <rect x="110" y="250" width="240" height="26" fill="rgba(16, 185, 129, 0.2)" stroke="#10B981" stroke-width="1.5" rx="3"/>
            <text x="230" y="267" text-anchor="middle" font-size="10" font-weight="800" fill="#34D399">⚡ 2×800 kVA SUBSTATION · 50 kW GREEN H₂ SKID</text>

            <!-- Side Callout Tags -->
            <line x1="85" y1="100" x2="130" y2="100" stroke="var(--sky)" stroke-width="1"/>
            <text x="80" y="98" text-anchor="end" font-size="9" fill="var(--sky)" font-weight="700">Floors 6–17 (Guest)</text>
            <text x="80" y="110" text-anchor="end" font-size="8" fill="var(--muted)">GRMS Smart Sockets</text>

            <line x1="330" y1="140" x2="380" y2="140" stroke="var(--green)" stroke-width="1"/>
            <text x="385" y="138" font-size="9" fill="var(--green)" font-weight="700">Dual Busway Riser</text>
            <text x="385" y="150" font-size="8" fill="var(--muted)">17-Storey Vertical Core</text>

            <line x1="350" y1="262" x2="395" y2="262" stroke="var(--amber)" stroke-width="1"/>
            <text x="400" y="260" font-size="9" fill="var(--amber)" font-weight="700">630 kVA Generator</text>
            <text x="400" y="272" font-size="8" fill="var(--muted)">Life-Safety ATS Bus</text>
          </svg>

          <div style="position:absolute; bottom:8px; left:12px; right:12px; display:flex; justify-content:space-between; align-items:center; background:rgba(15, 23, 42, 0.9); backdrop-filter:blur(8px); padding:6px 12px; border-radius:8px; border:1px solid var(--line);">
            <span class="small" style="color:var(--text-pure); font-weight:700;">🏢 17-Storey Luxury Hotel · MUST 2026/2027</span>
            ${editOnly('<span class="small" style="font-size:11px; color:var(--sky); cursor:pointer;">📷 Click to replace with your CAD / 3D Render</span>')}
          </div>
        </div>
      `;
    }

    updateTaskField(taskId, field, value) {
      const tasks = this.store.get('tasks') || [];
      const idx = tasks.findIndex(t => t.id === taskId);
      if (idx === -1) return;

      if (field === 'pct') {
        value = value === '' || value == null ? null : Math.max(0, Math.min(100, Number(value)));
      } else if (typeof value === 'string') {
        value = value.trim();
      }

      tasks[idx][field] = value;
      this.store.set('tasks', tasks);
      this.drawActivePageCharts();
      this.showToast(`Task ${taskId} updated`);
    }

    createPageHeader(pageId) {
      const p = PAGES.find(x => x.id === pageId) || PAGES[0];
      const cloudAt = this.store.cloudUpdatedAt;
      const lastUp = window.SGB_UTILS.formatDate(cloudAt ? String(cloudAt).slice(0, 10) : this.store.get('meta.lastUpdated'));
      const backBtn = pageId === 'home' ? '' : `
        <button class="noprint" onclick="window.history.length > 1 ? window.history.back() : window.SGBApp.navigateTo('home')">← Back</button>
      `;

      return `
        <div class="ph">
          <h1>
            <span class="main-t">${svgIcon(p.icon, 22)} ${p.title}</span>
            <span class="ar" lang="ar">${p.ar}</span>
          </h1>
          ${backBtn}
          ${editOnly(`<span class="stamp" style="cursor:pointer;" title="Click to change last updated date" onclick="window.SGBApp.promptUpdateLastUpdated()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/></svg>
            Content updated: <b style="text-decoration:underline dashed rgba(255,255,255,0.4);">${lastUp}</b> <small style="opacity:0.7;">✎</small>
          </span>`)}
        </div>
      `;
    }

    tickCountdown() {
      const el = document.getElementById('countdown');
      if (!el) return;
      const subStr = this.store.get('meta.submission');
      const subDate = new Date(subStr + 'T00:00:00');
      const now = new Date();
      // The defense day itself counts as day zero; after it, show a
      // completed state instead of a frozen 0 / negative countdown.
      if (now.getTime() >= subDate.getTime() + window.SGB_UTILS.DAY_MS) {
        el.innerHTML = `
          <div class="count-done"><b>✓</b><span>Defense held <span class="ar" lang="ar">· تمت المناقشة</span></span></div>
          <div><b>${window.SGB_UTILS.formatDate(subStr)}</b><span>Final submission <span class="ar" lang="ar">· التسليم النهائي</span></span></div>
        `;
        return;
      }
      const diff = Math.max(0, subDate.getTime() + window.SGB_UTILS.DAY_MS - now.getTime());

      const d = Math.floor(diff / window.SGB_UTILS.DAY_MS);
      const h = Math.floor((diff % window.SGB_UTILS.DAY_MS) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);

      el.innerHTML = `
        <div><b>${d}</b><span>Days <span class="ar" lang="ar">· يوم</span></span></div>
        <div><b>${h}</b><span>Hours <span class="ar" lang="ar">· ساعة</span></span></div>
        <div><b>${m}</b><span>Mins <span class="ar" lang="ar">· دقيقة</span></span></div>
      `;
    }

    // =========================================================================
    // CORE 6 PAGE RENDERERS
    // =========================================================================

    renderActivePage() {
      const container = document.getElementById('main');
      if (!container) return;

      const rendererMap = {
        home: () => this.renderHome(),
        projA: () => this.renderProjectA(),
        projB: () => this.renderProjectB(),
        plans: () => this.renderPlansPage(),
        schedule: () => this.renderSchedule(),
        team: () => this.renderTeamAndGovernance(),
        twin: () => this.renderTwin(),
        media: () => this.renderMedia()
      };

      const renderFn = rendererMap[this.currentPage] || rendererMap.home;
      // Home gets the fullscreen-hero shell (luxury.css); set synchronously
      // so first paint is already full-bleed. luxury.js owns lux-hero-on.
      document.body.classList.toggle('lux-home', this.currentPage === 'home');
      if (this.currentPage !== 'home') document.body.classList.remove('lux-hero-on');
      const hero = this.currentPage === 'home' ? this.heroMarkup() : '';
      container.innerHTML = `
        ${hero}
        <section class="page active" id="pg-${this.currentPage}">
          ${renderFn()}
          ${this.renderFooter()}
        </section>
      `;

      this.postRender();
    }

    // Landing hero: poster backdrop + cinematic video card. No twin iframe
    // here (it was a ~40s black rectangle); the live twin loads only on its
    // own page / at /twin/. luxury.js wires pause-offscreen + fullscreen chrome.
    heroMarkup() {
      return `
        <section id="twinHero" aria-label="Smart Green Building — the tower at dusk">
          <img class="twin-poster" src="media/tower-dusk.webp" alt="" aria-hidden="true" decoding="async" fetchpriority="high">
          <aside class="lux-twin-card" aria-label="3D digital twin preview">
            <video autoplay muted loop playsinline preload="metadata" poster="media/tower-dusk.webp" aria-hidden="true" tabindex="-1">
              <source src="media/tower-dusk.mp4" type="video/mp4">
            </video>
            <div class="lux-twin-card-bar">
              <div class="lux-twin-card-copy">
                <b>3D digital twin</b>
                <span>17 storeys · live EMS simulation</span>
              </div>
              <a class="lux-twin-card-cta" href="/twin/">Open the 3D twin <span aria-hidden="true">→</span></a>
            </div>
          </aside>
          <div class="hero-copy">
            <p class="hero-eyebrow">Graduation project · Digital twin</p>
            <h1>Smart Green Building</h1>
            <p>17-storey hotel with rooftop PV, a green hydrogen plant and an IoT energy management system.</p>
            <a class="hero-cta" href="#twin">Explore the digital twin</a>
          </div>
        </section>`;
    }

    initHero() {
      // Hero video + chrome behaviour live in luxury.js (enhanceHero).
    }

    contactLinks() {
      const mail = CONTACT_EMAIL
        ? `<a class="btn sm primary" href="mailto:${esc(CONTACT_EMAIL)}?subject=${encodeURIComponent('Smart Green Building graduation project')}">✉ Contact us</a>`
        : '';
      return mail;
    }

    renderFooter() {
      return `
        <footer class="site-foot">
          <div>
            <b>Smart Green Building</b> · Graduation Project 2026/2027 · Content updated ${window.SGB_UTILS.formatDate(this.store.cloudUpdatedAt ? String(this.store.cloudUpdatedAt).slice(0, 10) : this.store.get('meta.lastUpdated'))}<br>
            ${esc(UNIVERSITY_LINE)} · Supervisor: <b>${esc(SUPERVISOR)}</b>
            ${CONTACT_EMAIL ? `<br>Contact: <a href="mailto:${esc(CONTACT_EMAIL)}">${esc(CONTACT_EMAIL)}</a>` : ''}
          </div>
          <div class="noprint" style="display:flex; gap:8px; flex-wrap:wrap;">${this.contactLinks()}</div>
        </footer>
      `;
    }

    // Public view: strip every inline editing hook that the renderers emit.
    lockForPublic(root) {
      if (EDIT_ENABLED || !root) return;
      const editHook = /SGBEdit|openDeadlineModal|promptUpdateLastUpdated|openEditPlanModal|openEditTeamModal/;
      root.querySelectorAll('[onclick]').forEach(el => {
        if (el.tagName !== 'BUTTON' && editHook.test(el.getAttribute('onclick'))) {
          el.removeAttribute('onclick');
          el.removeAttribute('title');
          el.style.cursor = 'default';
        }
      });
      root.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));
      root.querySelectorAll('[onchange*="updateTaskField"], [onblur*="updateTaskField"]').forEach(el => {
        el.disabled = true;
        el.removeAttribute('onchange');
        el.removeAttribute('onblur');
      });
      document.querySelectorAll('[data-readonly-public]').forEach(el => { el.readOnly = true; });
    }

    postRender() {
      this.syncImageSlots();
      this.drawActivePageCharts();
      if (this.currentPage === 'home') { this.tickCountdown(); this.initHero(); }
      if (this.edit.isEditMode) {
        document.querySelectorAll('[data-bind]').forEach(el => el.contentEditable = 'true');
      }
      this.lockForPublic(document.getElementById('main'));
    }

    drawActivePageCharts() {
      if (this.currentPage === 'projA') {
        this.charts.drawLoadByFloor('floor-loads-container');
      } else if (this.currentPage === 'projB') {
        this.charts.drawEnergyFlow('energy-flow-container');
        this.charts.drawEmsChart('ems-chart-container');
      } else if (this.currentPage === 'plans') {
        this.plans.renderPlansGrid();
      } else if (this.currentPage === 'schedule') {
        this.charts.drawGantt('gantt-chart-container', this.getFilteredTasks());
      } else if (this.currentPage === 'team') {
        this.charts.drawRiskHeatmap('risk-heatmap-container');
        this.charts.drawTeamWorkload('team-workload-container', this.teamFilter);
      }
    }

    // =========================================================================
    // 1. EXECUTIVE OVERVIEW (HOME & NARRATIVE UNIFIED)
    // =========================================================================
    // =========================================================================
    // SHOWCASE: 3D DIGITAL TWIN (React Three Fiber build in /twin/) + VIDEO
    // =========================================================================
    renderTwin() {
      return `
        ${this.createPageHeader('twin')}
        <div class="card twin-frame" style="padding:0; overflow:hidden; position:relative; height:calc(100vh - 200px); min-height:520px;">
          <img class="twin-poster" src="media/tower-dusk.webp" alt="" aria-hidden="true" decoding="async">
          <div class="twin-loading" aria-hidden="true"><span class="twin-spinner"></span>Loading the 3D digital twin…</div>
          <iframe data-src="twin/index.html?v=4" title="3D Digital Twin" loading="lazy" allow="fullscreen" onload="this.closest('.twin-frame').classList.add('loaded')" style="position:absolute; inset:0; width:100%; height:100%; border:0; display:block;"></iframe>
        </div>
        <div class="small muted noprint" style="margin-top:10px; display:flex; gap:14px; flex-wrap:wrap; align-items:center;">
          <a href="twin/index.html?v=4" target="_blank" rel="noopener"><button class="primary">⛶ Open full screen</button></a>
          <span>Click any floor for its loads, DBs and designer. Move the time slider to run the EMS (PV → H₂ → fuel cell).</span>
          <span class="ar" lang="ar">اضغط على أي دور لعرض الأحمال واللوحات، وحرّك الوقت لتشغيل محاكاة إدارة الطاقة</span>
        </div>
      `;
    }

    // Turns a pasted link (YouTube, Google Drive, or a direct .mp4) into something playable.
    parseVideoLink(raw) {
      const url = String(raw || '').trim();
      if (!url) return null;
      let m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/);
      if (m) return { type: 'youtube', id: m[1] };
      m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?(?:.*&)?id=|uc\?(?:.*&)?id=)([A-Za-z0-9_-]{20,})/);
      if (m) return { type: 'drive', id: m[1] };
      if (/drive\.google\.com\/drive\/(u\/\d+\/)?folders\//.test(url)) return null; // a Drive folder cannot be embedded
      if (/^https?:\/\//i.test(url) || /^media\//i.test(url)) return { type: 'file', src: url };
      return null;
    }

    getAllVideos() {
      const base = {
        id: 'main', title: PROJECT_VIDEO.title, ar: PROJECT_VIDEO.ar, builtIn: true,
        link: PROJECT_VIDEO.youtubeId ? 'https://youtu.be/' + PROJECT_VIDEO.youtubeId : PROJECT_VIDEO.file,
        poster: PROJECT_VIDEO.poster
      };
      const extra = (this.store.get('videos') || []).filter(v => v && v.link);
      return [base, ...extra];
    }

    renderVideoPlayer(v) {
      const p = this.parseVideoLink(v.link);
      const fill = 'position:absolute; inset:0; width:100%; height:100%; border:0;';
      if (!p) return `<div style="${fill} display:flex; align-items:center; justify-content:center; color:#fff;">الرابط ده مش شغال</div>`;
      if (p.type === 'youtube') {
        return `<iframe src="https://www.youtube-nocookie.com/embed/${esc(p.id)}?rel=0" title="${esc(v.title)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen style="${fill} background:#000 url('https://i.ytimg.com/vi/${esc(p.id)}/hqdefault.jpg') center/cover no-repeat;"></iframe>`;
      }
      if (p.type === 'drive') {
        return `<iframe src="https://drive.google.com/file/d/${esc(p.id)}/preview" title="${esc(v.title)}" loading="lazy" allow="autoplay; fullscreen" allowfullscreen style="${fill} background:#0b1420;"></iframe>`;
      }
      return `<video controls preload="none" playsinline width="1024" height="576" ${v.poster ? 'poster="' + esc(v.poster) + '"' : ''} style="${fill} background:#000;"><source src="${esc(p.src)}">Your browser cannot play this video.</video>`;
    }

    renderMedia() {
      const all = this.getAllVideos();
      if (!all.some(v => v.id === this.activeVideoId)) this.activeVideoId = all[0].id;
      const v = all.find(x => x.id === this.activeVideoId);
      const list = all.map(x => `
        <div class="card" style="margin:0; padding:10px 12px; cursor:pointer; display:flex; align-items:center; gap:10px; ${x.id === v.id ? 'outline:2px solid var(--accent, #22c55e);' : ''}"
             onclick="window.SGBApp.selectVideo('${esc(x.id)}')">
          <span style="font-size:20px;">🎬</span>
          <div style="flex:1; min-width:0;">
            <div style="font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(x.title)}</div>
            ${x.ar ? `<div class="small muted ar" lang="ar">${esc(x.ar)}</div>` : ''}
          </div>
          ${x.builtIn ? '' : `<button class="noprint" title="حذف الفيديو" style="padding:4px 9px;" onclick="event.stopPropagation(); window.SGBApp.removeVideo('${esc(x.id)}')">✕</button>`}
        </div>`).join('');
      return `
        ${this.createPageHeader('media')}
        <div style="display:flex; gap:16px; flex-wrap:wrap; align-items:flex-start;">
          <div style="flex:0 1 1024px; min-width:0;">
            <div class="card" style="padding:0; overflow:hidden; position:relative; width:100%; aspect-ratio:16/9; background:#000; max-width:1024px; margin-inline:auto;">
              ${this.renderVideoPlayer(v)}
            </div>
            <div class="card" style="margin-top:14px;">
              <b>${esc(v.title)}</b> ${v.ar ? `<span class="ar" lang="ar">· ${esc(v.ar)}</span>` : ''}
              <div class="small muted" style="margin-top:6px;">Smart Green Building: integrated electrical design with PV, IoT-based EMS and green hydrogen.</div>
            </div>
          </div>
          <div style="flex:1 1 260px; display:${!EDIT_ENABLED && all.length < 2 ? 'none' : 'flex'}; flex-direction:column; gap:10px;">
            <button class="primary noprint" onclick="window.SGBApp.addVideo()">➕ إضافة فيديو · Add video</button>
            ${editOnly('<div class="small muted noprint">الصق لينك فيديو من يوتيوب أو جوجل درايف (لينك الملف نفسه مش الفولدر، وخليه Anyone with the link)</div>')}
            ${list}
          </div>
        </div>
      `;
    }

    selectVideo(id) {
      this.activeVideoId = id;
      this.renderActivePage();
    }

    addVideo() {
      const link = (window.prompt('الصق لينك الفيديو (YouTube أو Google Drive أو رابط mp4):\nPaste the video link:') || '').trim();
      if (!link) return;
      if (!this.parseVideoLink(link)) {
        this.showToast('اللينك ده مش شغال. استخدم لينك فيديو يوتيوب أو لينك ملف الفيديو على درايف (مش الفولدر)', 'red');
        return;
      }
      const title = (window.prompt('اسم الفيديو:\nVideo title:', 'Project Video') || '').trim() || 'Project Video';
      const videos = (this.store.get('videos') || []).slice();
      const id = 'v' + Date.now().toString(36);
      videos.push({ id, title, link });
      this.store.set('videos', videos);
      this.activeVideoId = id;
      this.renderActivePage();
      this.showToast('تمت إضافة الفيديو');
    }

    removeVideo(id) {
      const videos = this.store.get('videos') || [];
      const v = videos.find(x => x.id === id);
      if (!v || !window.confirm(`حذف الفيديو "${v.title}"؟\nDelete this video?`)) return;
      this.store.set('videos', videos.filter(x => x.id !== id));
      this.renderActivePage();
      this.showToast('تم حذف الفيديو');
    }

    renderHome() {
      const k = this.store.get('loadKpis') || {};
      const tasks = this.store.get('tasks') || [];
      const tc = this.getTaskCounts(tasks);
      const days = this.store.getDaysToSubmission();
      const subDate = window.SGB_UTILS.formatDate(this.store.get('meta.submission'));

      return `
        ${this.createPageHeader('home')}

        <!-- Hero Strip -->
        <div class="hero">
          <div class="card title-card">
            <div class="small muted hero-meta">
              <span class="pill s-Done" style="font-size:11px;">MUST 2026/2027</span>
              <span class="meta-item" data-bind="meta.university">${esc(this.store.get('meta.university'))}</span><span class="meta-sep">·</span>
              <span class="meta-item" data-bind="meta.department">${esc(this.store.get('meta.department'))}</span><span class="meta-sep">·</span>
              <span class="meta-item">Supervisor: <b>${esc(SUPERVISOR)}</b></span>
            </div>
            <h2 data-bind="meta.title">${esc(this.store.get('meta.title'))}</h2>
            <div class="ar muted" lang="ar" style="font-size: 15px; margin-top: 4px;" data-bind="meta.titleAr">
              ${esc(this.store.get('meta.titleAr'))}
            </div>

            <!-- Interactive Deadline & Countdown Target Editor -->
            ${EDIT_ENABLED ? '' : `
            <div class="submission-deadline-box" style="margin-top: 18px;">
              <div class="small" style="color:var(--sky); font-weight:800; font-size:13px;">
                🎯 Final submission & defense <span class="ar" lang="ar">· موعد المناقشة والتسليم النهائي</span>
              </div>
              <div class="small muted" style="margin-top:4px;"><b style="color:var(--text-pure); font-size:14px;">${subDate}</b>${days < 0 ? ' <span style="color:var(--green); font-weight:700;">✓ held · تمت المناقشة</span>' : ''}</div>
            </div>`}
            <div class="submission-deadline-box edit-only" style="margin-top: 18px; cursor:pointer;" onclick="window.SGBApp.openDeadlineModal()" title="انقر لتعديل موعد المناقشة والتسليم النهائي">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                <div>
                  <div class="small" style="color:var(--sky); font-weight:800; display:flex; align-items:center; gap:6px; font-size:13px;">
                    <span>🎯 Final Submission & Defense Target · موعد المناقشة والتسليم النهائي</span>
                  </div>
                  <div class="small muted" style="margin-top:4px;">
                    الموعد المحدد حالياً: <b style="color:var(--text-pure); font-size:14px; text-decoration:underline dashed rgba(56, 189, 248, 0.6);">${window.SGB_UTILS.formatDate(this.store.get('meta.submission'))}</b> &nbsp;<span style="color:var(--sky); font-size:12px;">(${this.store.get('meta.submission')})</span>
                  </div>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <button class="btn primary" type="button" onclick="event.stopPropagation(); window.SGBApp.openDeadlineModal();" style="display:flex; align-items:center; gap:6px; font-weight:800; padding:8px 16px; box-shadow:0 0 16px rgba(16, 185, 129, 0.35);">
                    <span>📅 تعديل الـ Deadline الآن</span>
                  </button>
                </div>
              </div>
            </div>

            <div class="count" id="countdown" style="cursor:pointer;" onclick="window.SGBApp.openDeadlineModal()" title="انقر لتعديل موعد التسليم"></div>

            <div class="small muted" style="margin-top: 14px;">
              Facility: <b data-bind="meta.building">${esc(this.store.get('meta.building'))}</b> · Engineering Team of 6 (M01–M06)
            </div>
            ${CONTACT_EMAIL ? `<div class="noprint" style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap;">${this.contactLinks()}</div>` : ''}
          </div>

          <div class="imgslot exec-cover" data-img="hero" onclick="window.SGBEdit.handleImageSlotUpload('hero')"${EDIT_ENABLED ? ' title="Click to upload a replacement image"' : ''}>
            <img class="exec-cover-img" src="${EXECUTIVE_COVER_SRC}" alt="${EXECUTIVE_COVER_ALT}" width="1920" height="1080" decoding="async">
            <span class="exec-cover-chip" aria-hidden="true">The tower at dusk · Cairo <span lang="ar">البرج عند الغروب</span></span>
            ${editOnly('<span class="img-change-tag">📷 Click to change</span>')}
          </div>
        </div>

        <!-- High-Impact Engineering KPI Tiles -->
        <div class="grid g4" style="margin-bottom: var(--gap);">
          <div class="card kpi" onclick="window.SGBApp.navigateTo('projA')">
            <span class="go">↗</span>
            <div class="lab">Maximum Demand (MD) <span class="ar" lang="ar">الحمل الأقصى</span></div>
            <div class="val" style="color:var(--green);">${k.md} <small style="font-size:14px; font-weight:600;">kVA</small></div>
            <div class="sub">Design MD (+20%): <b>${k.designMd} kVA</b></div>
          </div>

          <div class="card kpi" onclick="window.SGBApp.navigateTo('projA')">
            <span class="go">↗</span>
            <div class="lab">Main Transformers <span class="ar" lang="ar">المحولات</span></div>
            <div class="val" style="color:var(--sky);">${k.trafo} <small style="font-size:14px; font-weight:600;">kVA</small></div>
            <div class="sub">11/0.4 kV Dry Cast Resin · ≈63% Loading</div>
          </div>

          <div class="card kpi" onclick="window.SGBApp.navigateTo('projB')">
            <span class="go">↗</span>
            <div class="lab">Green Hydrogen Skid <span class="ar" lang="ar">الهيدروجين الأخضر</span></div>
            <div class="val" style="color:var(--amber);">50 <small style="font-size:14px; font-weight:600;">kW</small> / 30 <small style="font-size:14px; font-weight:600;">kW</small></div>
            <div class="sub">50 kW PEM Electrolyzer · 30 kW Fuel Cell</div>
          </div>

          <div class="card kpi" onclick="window.SGBApp.navigateTo('schedule')">
            <span class="go">↗</span>
            <div class="lab">Project Schedule <span class="ar" lang="ar">حالة الإنجاز</span></div>
            <div class="val" style="color:var(--text-pure);">${tc.done}<small style="font-size:14px; font-weight:600;"> of ${tc.total} tasks closed</small></div>
            <div class="sub">${tc.inProgress} in progress · ${tc.behind} behind · defense ${subDate} (${days > 0 ? days + ' days to go' : days === 0 ? 'today' : 'held ✓'})</div>
          </div>
        </div>

        <!-- Executive Narrative Cards -->
        <div class="grid g2" style="margin-bottom: var(--gap);">
          <div class="card">
            <div class="card-header">
              <h3>Executive Summary <span class="ar" lang="ar">الملخص التنفيذي</span></h3>
            </div>
            <div data-bind="narrative.summary" style="line-height:1.6; font-size:13px; color:var(--text);">${esc(this.store.get('narrative.summary'))}</div>
            ${(() => {
              const e = this.store.get('emsSample') || [];
              const s = k => e.reduce((a, r) => a + (+r[k] || 0), 0);
              const pv = s('pv'), ld = s('load'), gr = s('grid');
              if (!e.length || !ld) return '';
              return `<div class="small" style="margin-top:10px; padding-top:8px; border-top:1px solid var(--line); color:var(--muted);">Modelled annual outcome: ≈${Math.round(pv * 365 / 1000)} MWh PV, ≈${Math.round((ld - gr) * 365 / 1000)} MWh grid import avoided, ${Math.round((ld - gr) / ld * 100)}% renewable <span class="small">(one simulated typical day × 365, not metered)</span>.</div>`;
            })()}
          </div>

          <div class="card">
            <div class="card-header">
              <h3>Project Objectives <span class="ar" lang="ar">أهداف المشروع</span></h3>
            </div>
            <div data-bind="narrative.objectives" style="line-height:1.6; font-size:13px; white-space:pre-line; color:var(--text);">${esc(this.store.get('narrative.objectives'))}</div>
          </div>
        </div>

        <div class="grid g2" style="margin-bottom: var(--gap);">
          <div class="card">
            <div class="card-header">
              <h3>Scope A · Conventional Electrical Design <span class="ar" lang="ar">نطاق مشروع أ</span></h3>
              <button class="btn sm" onclick="window.SGBApp.navigateTo('projA')">View Electrical →</button>
            </div>
            <div data-bind="narrative.scopeA" style="line-height:1.6; font-size:13px;">${esc(this.store.get('narrative.scopeA'))}</div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3>Scope B · Renewable PV, Hydrogen & IoT EMS <span class="ar" lang="ar">نطاق مشروع ب</span></h3>
              <button class="btn sm" onclick="window.SGBApp.navigateTo('projB')">View Hydrogen →</button>
            </div>
            <div data-bind="narrative.scopeB" style="line-height:1.6; font-size:13px;">${esc(this.store.get('narrative.scopeB'))}</div>
          </div>
        </div>

        <!-- Quick Access to Main Engineering Hubs -->
        <div class="grid g4">
          ${PAGES.filter(p => p.id !== 'home').map(p => `
            <a class="card tile" href="#${p.id}">
              <span class="ic">${svgIcon(p.icon, 18)}</span>
              <b>${p.title}</b>
              <small class="ar" lang="ar" style="text-align:left;">${p.ar}</small>
            </a>
          `).join('')}
        </div>
      `;
    }

    // =========================================================================
    // 2. PROJECT A · ELECTRICAL DESIGN & LOADS
    // =========================================================================
    renderProjectA() {
      const k = this.store.get('loadKpis') || {};
      const deliverables = this.store.get('deliverables') || [];
      const tasks = this.store.get('tasks') || [];

      return `
        ${this.createPageHeader('projA')}

        <!-- Load KPIs -->
        <div class="grid g4" style="margin-bottom: var(--gap);">
          <div class="card kpi">
            <div class="lab">Maximum Demand (MD) <span class="ar" lang="ar">الحمل الأقصى</span></div>
            <div class="val" style="color:var(--green);"><span data-bind="loadKpis.md">${k.md}</span> kVA</div>
            <div class="sub">Hotel Load estimation dated ${window.SGB_UTILS.formatDate(this.store.get('meta.loadEstimateDate'))}</div>
          </div>
          <div class="card kpi">
            <div class="lab">Design MD (+${k.expansion}% expansion) <span class="ar" lang="ar">الحمل التصميمي</span></div>
            <div class="val" style="color:var(--green);"><span data-bind="loadKpis.designMd">${k.designMd}</span> kVA</div>
            <div class="sub">Future capacity safety margin</div>
          </div>
          <div class="card kpi">
            <div class="lab">Transformers Configuration <span class="ar" lang="ar">المحولات</span></div>
            <div class="val" style="color:var(--green);"><span data-bind="loadKpis.trafo">${k.trafo}</span> kVA</div>
            <div class="sub">2× 800 kVA 11/0.4 kV · ≈63% Loading each</div>
          </div>
          <div class="card kpi">
            <div class="lab">Emergency Standby Generator <span class="ar" lang="ar">المولد</span></div>
            <div class="val" style="color:var(--green);">≈<span data-bind="loadKpis.gen">${k.gen}</span> kVA</div>
            <div class="sub">Life-safety, fire pump & essential loads</div>
          </div>
        </div>

        <!-- Interactive Transformer & Generator Sizing Simulator -->
        <div class="card" style="margin-bottom: var(--gap); border: 1px solid rgba(16, 185, 129, 0.35); background: linear-gradient(135deg, rgba(16, 185, 129, 0.05) 0%, rgba(56, 189, 248, 0.03) 100%), var(--card);">
          <div class="card-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <h3 style="color:var(--text-pure);">⚡ Interactive Equipment Sizing Simulator <span class="ar" lang="ar">محاكي قدرة المحولات والمولد</span></h3>
              <div class="small muted">Move the diversity divisor and the expansion margin and see the transformer and generator that come out; every starting value is the load sheet's</div>
            </div>
            <button class="btn sm primary" onclick="window.SGBApp.applySimulatedKpis()">💾 Apply as Project KPIs (تطبيق كقيم للمشروع)</button>
          </div>

          <div class="grid g3" style="margin-top: 10px; gap: 16px;">
            <div style="background:var(--card2); padding:14px; border-radius:10px; border:1px solid var(--line);">
              <label class="small muted" style="display:flex; justify-content:space-between; font-weight:700;">
                <span>Diversity divisor on the sheet demand (معامل التباين):</span>
                <b id="sim-df-val" style="color:var(--green); font-size:14px;">1.10</b>
              </label>
              <input type="range" id="sim-df-range" min="1.00" max="1.30" step="0.05" value="1.10" style="width:100%; margin-top:8px; cursor:pointer;" oninput="window.SGBApp.recalcSimSizing()">
              <div class="small muted" style="font-size:11px; margin-top:4px;">Sheet demand 917.2 kVA after floor demand factors → MD 833.9 kVA at ÷1.10 (E-CALC-001)</div>
            </div>

            <div style="background:var(--card2); padding:14px; border-radius:10px; border:1px solid var(--line);">
              <label class="small muted" style="display:flex; justify-content:space-between; font-weight:700;">
                <span>Future Expansion Margin (هامش التوسع):</span>
                <b id="sim-exp-val" style="color:var(--sky); font-size:14px;">+20%</b>
              </label>
              <input type="range" id="sim-exp-range" min="10" max="35" step="5" value="20" style="width:100%; margin-top:8px; cursor:pointer;" oninput="window.SGBApp.recalcSimSizing()">
              <div class="small muted" style="font-size:11px; margin-top:4px;">Safety margin for hotel additions</div>
            </div>

            <div style="background:var(--card2); padding:14px; border-radius:10px; border:1px solid var(--line);">
              <label class="small muted" style="display:flex; justify-content:space-between; font-weight:700;">
                <span>Standby margin over the emergency load (أحمال الطوارئ):</span>
                <b id="sim-gen-val" style="color:var(--amber); font-size:14px;">50%</b>
              </label>
              <input type="range" id="sim-gen-range" min="30" max="70" step="5" value="50" style="width:100%; margin-top:8px; cursor:pointer;" oninput="window.SGBApp.recalcSimSizing()">
              <div class="small muted" style="font-size:11px; margin-top:4px;">Emergency load 408.5 kVA → 612.7 kVA at +50% → 630 kVA standard set (E-CALC-001)</div>
            </div>
          </div>

          <div class="grid g4" style="margin-top: 14px;">
            <div class="card" style="background:rgba(16, 185, 129, 0.08); border-color:rgba(16, 185, 129, 0.3);">
              <div class="small muted">Simulated Maximum Demand</div>
              <div style="font-size:22px; font-weight:900; color:var(--green);" id="sim-md-out">833.9 kVA</div>
              <div class="small muted" id="sim-desmd-out">Design MD: <b>1,000.6 kVA</b></div>
            </div>

            <div class="card">
              <div class="small muted">Loading per 800 kVA unit at MD</div>
              <div style="font-size:22px; font-weight:900; color:var(--text-pure);" id="sim-trafo-out">52.1%</div>
              <div class="small muted" id="sim-trafo-note">62.5% each at the design MD. No N-1 redundancy: with one unit out, the remaining 800 kVA would carry 833.9 kVA.</div>
            </div>

            <div class="card">
              <div class="small muted">Selected Standby Generator</div>
              <div style="font-size:22px; font-weight:900; color:var(--text-pure);" id="sim-gen-out">630 kVA</div>
              <div class="small muted" id="sim-gen-note">408.5 kVA emergency load + 50% margin = 613 kVA required, 630 kVA standard set selected</div>
            </div>

            <div class="card" style="background:rgba(245, 158, 11, 0.07); border-color:rgba(245, 158, 11, 0.3);">
              <div class="small muted">Egyptian Code (ECP 203)</div>
              <div style="font-size:16px; font-weight:800; color:var(--amber); margin-top:4px;">Not yet checked clause by clause</div>
              <div class="small muted">No ECP 203 compliance check is documented yet, so none is claimed. What the sheet does show: design MD 1,000.6 kVA over 2 × 800 kVA = 62.5% per transformer at design load.</div>
            </div>
          </div>
        </div>

        <!-- Floor Load Distribution (Chart + Inline Inputs) -->
        <div class="grid g3" style="margin-bottom: var(--gap);">
          <div class="card span2">
            <div class="card-header">
              <h3>Lighting &amp; small power by floor, then the other loads <span class="ar" lang="ar">إنارة وأحمال صغيرة لكل دور</span></h3>
              <span class="small muted" id="floor-loads-total">Σ 392.7 kVA connected · 235.6 kVA at the 0.6 factor</span>
            </div>
            <div id="floor-loads-container"></div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3>Load Assumptions (MEP Benchmark) <span class="ar" lang="ar">افتراضات الأحمال</span></h3>
            </div>
            <ul class="clean small">
              ${(this.store.get('loadAssumptions') || []).map(a => `<li>${esc(a)}</li>`).join('')}
            </ul>
            <div class="small muted" style="margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--line);">
              Every figure on this page is the load sheet's (E-CALC-001): lighting &amp; small power 392.7 kVA + other loads 1,016 kVA = <b>1,408.7 kVA connected</b>, 917.2 kVA demand, <b>833.9 kVA MD</b>, 1,000.6 kVA design MD.
            </div>
          </div>
        </div>

        <!-- Deliverables and Building Levels -->
        <div class="grid g3">
          <div class="card span2">
            <div class="card-header">
              <h3>Project A Deliverables & Engineering Studies <span class="ar" lang="ar">متابعة الدراسات والتسليمات</span></h3>
              <div style="display:flex; gap:8px;">
                <button class="btn sm" onclick="window.SGBEdit.addDeliverable()">+ Add Deliverable</button>
                <button class="btn sm primary" onclick="window.SGBApp.navigateTo('plans')">Open CAD Blueprints 📐</button>
              </div>
            </div>
            <div class="tablewrap">
              <table class="tbl-deliverables">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Deliverable</th>
                    <th>Task Ref</th>
                    <th>Target Date</th>
                    <th>Lead</th>
                    <th>Status</th>
                    ${editOnly('<th class="noprint">Delete</th>')}
                  </tr>
                </thead>
                <tbody>
                  ${deliverables.map((d, dIdx) => {
                    const t = tasks.find(x => x.id === d.task);
                    const st = t ? this.store.getTaskStatus(t) : d.status;
                    const date = t && t.bFinish ? window.SGB_UTILS.formatDate(t.bFinish) : '—';
                    const owner = t && t.owner ? t.owner : '—';
                    return `
                      <tr>
                        <td><b>${esc(d.category)}</b></td>
                        <td>
                          <b>${esc(d.name)}</b>
                          ${d.note ? `<div class="small muted">${esc(d.note)}</div>` : ''}
                        </td>
                        <td>${d.task || '—'}</td>
                        <td>${date}</td>
                        <td>${owner}</td>
                        <td><span class="pill s-${st.replace(/\s+/g, '-')}">${st}</span></td>
                        ${editOnly(`<td class="noprint">
                          <button class="btn sm danger" onclick="window.SGBEdit.deleteDeliverable(${dIdx})" title="Delete deliverable">🗑️</button>
                        </td>`)}
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3>17-Storey Building Level Uses <span class="ar" lang="ar">توزيع الأدوار والمرافق</span></h3>
            </div>
            <table class="small">
              <tbody>
                ${(this.store.get('building') || []).map(b => `
                  <tr>
                    <td style="white-space:nowrap;"><b>${esc(b.level)}</b></td>
                    <td>${esc(b.use)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Building automation -->
        <div class="card" style="margin-top: var(--gap);">
          <div class="card-header">
            <h3>Building automation (KNX) <span class="ar" lang="ar">أنظمة التحكم الذكي في المبنى</span></h3>
          </div>
          <div class="knx-grid">
            <ul class="clean small" style="line-height:1.7;">
              <li><b>Field layer:</b> KNX TP bus, with an IP gateway linking it to the IoT EMS head end.</li>
              <li><b>Lighting control:</b> DALI for dimming, daylight and occupancy scenes, and emergency lighting monitoring.</li>
              <li><b>Guest rooms:</b> room controllers for presence, temperature setpoint, key-card and window contacts.</li>
              <li><b>Public areas:</b> central scenes and schedules for the lobby, restaurant, pool deck and corridors.</li>
              <li><b>Integration:</b> guest room management linked to the front-of-house system; the ESP32 prototype monitors energy, current, temperature and hydrogen leakage.</li>
            </ul>
            <div style="overflow-x:auto;">
              <table class="small knx-spec">
                <tbody>
                  <tr><td>Topology</td><td>KNX TP field bus with an IP gateway to the IoT EMS head end; line and area layout fixed in the ETS project.</td></tr>
                  <tr><td>Devices</td><td>Switch actuators, dimming actuators, DALI gateways, binary inputs and room controllers, sized from the lighting and HVAC schedules and listed in the ETS device list.</td></tr>
                  <tr><td>Room controller</td><td>Presence, temperature setpoint, key-card contact and window contact per guest room.</td></tr>
                  <tr><td>Group addresses</td><td>Main / middle / sub group-address scheme, exported as the ETS group-address list.</td></tr>
                  <tr><td>Scenes</td><td>Lobby, restaurant, pool deck, corridors, night and cleaning modes, as central scenes on the IP gateway.</td></tr>
                  <tr><td>Emergency lighting</td><td>DALI monitoring and central battery interface</td></tr>
                  <tr><td>Integration</td><td>GRMS linked to front-of-house; ESP32 prototype reports energy, current, temperature and hydrogen leakage</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }

    // =========================================================================
    // 3. PROJECT B · GREEN HYDROGEN & IOT EMS
    // =========================================================================
    renderProjectB() {
      const e = this.store.get('emsSample') || [];
      const sum = k => e.reduce((a, r) => a + (+r[k] || 0), 0);
      const params = this.store.get('emsParams') || {};
      const pv = sum('pv'), ld = sum('load'), gr = sum('grid'), fc = sum('fc'), ez = sum('elz');
      const h2p = ez / params.eElz;
      const h2u = fc / params.eFc;
      // The chart plots the sample, so the start of the day is the sample's own first LOH value.
      // (emsParams.loh0 = 65% is the model's initial state, not where this sample begins.)
      const lohStart = e.length ? e[0].loh : (params.loh0 != null ? params.loh0 : 0);
      const lohEnd = e.length ? e[e.length - 1].loh : 0;
      const lohDelta = ((lohEnd - lohStart) / 100 * (params.tankKg || 0)).toFixed(1);
      const sgn = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1);

      return `
        ${this.createPageHeader('projB')}

        <!-- Energy Flow Diagram & Priority Logic -->
        <div class="grid g2" style="margin-bottom: var(--gap);">
          <div class="card">
            <div class="card-header">
              <h3>Microgrid Power Flow Architecture <span class="ar" lang="ar">مسار تدفق الطاقة</span></h3>
            </div>
            <div id="energy-flow-container"></div>
          </div>

          <div class="card">
            <div class="card-header">
              <h3>EMS Priority Control Logic <span class="ar" lang="ar">أولويات نظام التحكم</span></h3>
            </div>
            <ol class="prio">
              ${(this.store.get('emsPriority') || []).map(p => `<li>${esc(p)}</li>`).join('')}
            </ol>
            <div class="small muted" style="margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--line);">
              <b>Hardware Safety Interlock:</b> MQ-8 hydrogen leak detector trips at 10% LEL, triggering an automatic solenoid isolation valve and starting ATEX exhaust ventilation.
            </div>
          </div>
        </div>

        <!-- 24-Hour Dispatch Simulation Profile & Daily Operational Totals -->
        <div class="card" style="margin-bottom: var(--gap);">
          <div class="card-header">
            <h3>24-Hour EMS Dispatch Simulation Profile <span class="ar" lang="ar">محاكاة التشغيل اليومي</span></h3>
            <span class="pill s-Done">HOMER / Simulink Optimized</span>
          </div>
          <div class="legend" style="margin: 0 0 8px;">
            <span><i style="background:var(--amber)"></i>PV Solar</span>
            <span><i style="background:var(--text)"></i>Hotel Load</span>
            <span><i style="background:var(--blue)"></i>Transformer / Grid</span>
            <span><i style="background:var(--violet)"></i>Fuel Cell</span>
            <span><i style="background:var(--green)"></i>Electrolyzer</span>
            <span><i class="dash" style="background:var(--sky);"></i>LOH % · right axis</span>
          </div>
          <div id="ems-chart-container" style="height: 310px;"></div>

          <div class="grid g5" style="margin-top: 16px;">
            <div class="card" style="background:var(--card2);"><div class="small muted">Total Solar PV</div><div style="font-size:22px; font-weight:800;">${pv.toFixed(0)} kWh</div><div class="small muted">Peak 110 kW</div></div>
            <div class="card" style="background:var(--card2);"><div class="small muted">Hotel Load Served</div><div style="font-size:22px; font-weight:800;">${ld.toFixed(0)} kWh</div><div class="small muted">Peak 92 kW</div></div>
            <div class="card" style="background:var(--card2);"><div class="small muted">Renewable Fraction</div><div style="font-size:22px; font-weight:800; color:var(--green);">${Math.round((ld - gr) / ld * 100)}%</div><div class="small muted">Solar + Fuel Cell</div></div>
            <div class="card" style="background:var(--card2);"><div class="small muted">H₂ made / dispatched today</div><div style="font-size:22px; font-weight:800;">${h2p.toFixed(1)} / ${h2u.toFixed(1)} kg</div><div class="small muted">One-day drawdown: the store gives up ${Math.abs(+lohDelta).toFixed(1)} kg (${lohStart}% → ${lohEnd}%). Production is ${h2p.toFixed(1)} kg/day, so the day cannot repeat</div></div>
            <div class="card" style="background:var(--card2);"><div class="small muted">Grid Import Offset</div><div style="font-size:22px; font-weight:800;">${gr.toFixed(0)} kWh</div><div class="small muted">Peak Tariffs Shaved</div></div>
          </div>

          <div class="small muted" style="margin-top:10px;">
            <b>Hydrogen balance for the simulated day.</b> Made ${h2p.toFixed(1)} kg (${ez.toFixed(0)} kWh into the electrolyzer ÷ ${params.eElz} kWh/kg) and the fuel-cell hours add up to ${h2u.toFixed(1)} kg (${fc.toFixed(0)} kWh out ÷ ${params.eFc} kWh/kg). The tank only holds ${params.tankKg} kg: it starts the sample at ${lohStart}% and ends at ${lohEnd}%, which is ${Math.abs(+lohDelta).toFixed(1)} kg released. So this is a <b>one-day drawdown, not a repeatable daily cycle</b>: the sample's fuel-cell hours draw more than the tank releases, and daily throughput in steady state is set by production, ${h2p.toFixed(1)} kg/day. The sample needs re-running before any daily-cycle figure is quoted from it. Round trip: ${params.eElz} kWh/kg in, ${params.eFc} kWh/kg out = ${Math.round(params.eFc / params.eElz * 100)}%.
          </div>
        </div>

        <!-- Annual outcome at the Egypt PV yield band (not metered) -->
        ${(() => {
          // The dispatch sample is one modelled day. Its PV total implies a yield well above the
          // 1,600-1,800 kWh/kWp band quoted for Egypt, so the annual cards are built from that band
          // and the model's own yield is quoted only as the reason it is not used.
          const pvY = pv * 365;
          const PV_KWP = 145, YIELD_LO = 1600, YIELD_HI = 1800;
          const pvLo = PV_KWP * YIELD_LO, pvHi = PV_KWP * YIELD_HI;      // kWh/yr
          const TARIFF = 2.79, COST_LO = 30000, COST_HI = 45000;
          const renewPct = ld ? Math.round((ld - gr) / ld * 100) : 0;
          const mwh = v => (v / 1000).toLocaleString('en-US', { maximumFractionDigits: 0 });
          const kwh = v => Math.round(v).toLocaleString('en-US');
          const yieldModel = PV_KWP ? pvY / PV_KWP : 0;
          const avoidedY = (ld - gr) * 365;
          const pbLo = (PV_KWP * COST_LO) / (pvHi * TARIFF);
          const pbHi = (PV_KWP * COST_HI) / (pvLo * TARIFF);
          const co2Lo = pvLo * 0.559 / 1000, co2Hi = pvHi * 0.563 / 1000;
          return `
        <div class="card" style="margin-bottom: var(--gap);">
          <div class="card-header">
            <h3>Annual outcome at the Egypt PV yield band (not metered) <span class="ar" lang="ar">النتيجة السنوية التقديرية</span></h3>
            <span class="pill">Calculated</span>
          </div>
          <div class="grid g5">
            <div class="card" style="background:var(--card2);"><div class="small muted">Annual PV generation</div><div style="font-size:22px; font-weight:800;">${mwh(pvLo)}–${mwh(pvHi)} MWh/yr</div><div class="small muted">145 kWp × 1,600–1,800 kWh/kWp/yr</div></div>
            <div class="card" style="background:var(--card2);"><div class="small muted">Grid import avoided by the array</div><div style="font-size:22px; font-weight:800;">${mwh(pvLo)}–${mwh(pvHi)} MWh/yr</div><div class="small muted">Every hour of the sample exports nothing, so the array's whole output displaces import</div></div>
            <div class="card" style="background:var(--card2);"><div class="small muted">Renewable fraction, sample day</div><div style="font-size:22px; font-weight:800; color:var(--green);">${renewPct}%</div><div class="small muted">PV + fuel cell on the modelled day (${kwh(ld)} kWh load, ${kwh(gr)} kWh from the grid)</div></div>
            <div class="card" style="background:var(--card2);"><div class="small muted">CO₂ avoided · PV only</div><div style="font-size:22px; font-weight:800; color:var(--green);">${Math.round(co2Lo)}–${Math.round(co2Hi)} t/yr</div><div class="small muted">${mwh(pvLo)}–${mwh(pvHi)} MWh/yr × 0.559–0.563 kg CO₂e/kWh (Ember grid intensity for Egypt, 2025)</div><div class="small" style="font-size:10px; opacity:0.7; margin-top:6px;">Conditional estimate, not a measured reduction: it assumes every avoided kWh displaces grid power.</div></div>
            <div class="card" style="background:var(--card2);"><div class="small muted">Simple payback · PV only</div><div style="font-size:22px; font-weight:800; color:var(--green);">${pbLo.toFixed(1)}–${pbHi.toFixed(1)} yrs</div><div class="small muted">145 kWp × 30,000–45,000 EGP/kWp ÷ (${mwh(pvLo)}–${mwh(pvHi)} MWh/yr × 2.79 EGP/kWh). Hydrogen output is not credited and hydrogen capex is not included.</div><div class="small" style="font-size:10px; opacity:0.75; margin-top:6px;">The sample day alone implies ${Math.round(yieldModel).toLocaleString('en-US')} kWh/kWp/yr (${kwh(pvY)} kWh ÷ 145 kWp), above the Egyptian band, which is why the annual cards use the band and not the day × 365.</div><div class="small" style="font-size:10px; opacity:0.65; margin-top:6px;">Cost: Egypt 2026 rooftop envelope (mimah.net, attaqa.net May 2026, Growatt turnkey table). Tariff: commercial schedule, April 2026. Excludes tariff escalation.</div></div>
          </div>
        </div>`;
        })()}

        <!-- IoT Bench Prototype Specifications -->
        <div class="card">
          <div class="card-header">
            <h3>IoT Hardware Prototype & Instrumentation (ESP32) <span class="ar" lang="ar">النموذج العملي لإنترنت الأشياء</span></h3>
          </div>
          <div class="grid g3">
            <div>
              <b style="color:var(--sky);">Microcontroller & Telemetry:</b>
              <div class="small muted" style="margin-top:4px;">ESP32 Dual-Core 240MHz with Wi-Fi/BLE, MQTT client streaming telemetry to cloud dashboard at 1s intervals.</div>
            </div>
            <div>
              <b style="color:var(--amber);">Sensors & Measurement:</b>
              <div class="small muted" style="margin-top:4px;">PZEM-004T energy monitor, ACS712 current sensors, DS18B20 thermal probes, and calibrated MQ-8 hydrogen gas detectors.</div>
            </div>
            <div>
              <b style="color:var(--green);">Actuation & Safety Controls:</b>
              <div class="small muted" style="margin-top:4px;">Optocoupled 30A solid-state relays controlling electrolyzer power supply, fuel cell DC converter, and normally-closed solenoid valve.</div>
            </div>
          </div>
        </div>
      `;
    }

    // =========================================================================
    // 4. PLANS, DRAWINGS & CAD HUB (DEDICATED SECTION)
    // =========================================================================
    renderPlansPage() {
      const counts = this.plans.getCounts();
      // Chips come from the data, so a discipline or floor with no sheets never shows "0".
      const allPlans = this.store.get('plans') || [];
      const floorOrder = ['Basement', 'Ground', '1st', '2nd', '3rd (pool)', '4th', '5th', 'Typical 6–17', 'Technical', 'Roof'];
      const presentFloors = [...new Set(allPlans.map(p => p.floor).filter(Boolean))]
        .sort((a, b) => (floorOrder.indexOf(a) + 1 || 99) - (floorOrder.indexOf(b) + 1 || 99));
      const floors = ['all', ...presentFloors];
      const categories = ['all', ...new Set(allPlans.map(p => p.category).filter(Boolean))];

      return `
        ${this.createPageHeader('plans')}

        <div class="plans-hero-strip">
          <div class="plans-hero-info">
            <div class="plans-hero-title">
              <span>📐 Lighting Layouts &amp; Load Study</span>
              <span class="ar" lang="ar" style="font-size:14px; font-weight:500;">(البلانات واللوحات الهندسية)</span>
            </div>
            <div class="plans-hero-desc">
              Seven DIALux lighting layouts plus the load estimation summary with the transformer and generator selection. Filter, zoom and inspect each sheet.
            </div>
          </div>
          <div style="display:flex; gap:8px;">
            <button class="btn primary" onclick="window.SGBPlans.openAddPlanModal()">+ Add / Upload Blueprint</button>
          </div>
        </div>

        <!-- Concept video -->
        <div class="concept-video-card">
          <div class="concept-video-wrap">
            <video class="concept-video" id="concept-video" src="media/hotel-video.mp4?v=5" poster="media/hotel-poster.jpg"
                   playsinline preload="none" controls width="1024" height="576"
                   onplay="var b=document.getElementById('concept-sound-btn'); if(b) b.style.display='none';"
                   aria-label="Short concept video: hotel plans folding into a 3D paper model"></video>
            <button type="button" class="concept-sound-btn" id="concept-sound-btn"
                    onclick="var v=document.getElementById('concept-video'); v.preload='auto'; v.muted=false; v.volume=1; v.play();">
              ▶ Play video <span class="ar" lang="ar">· شغّل الفيديو</span>
            </button>
          </div>
          <div class="concept-video-info">
            <div class="concept-video-title">🎬 Concept Walkthrough <span class="ar" lang="ar">· فيديو تعريفي بالفكرة</span></div>
            <div class="concept-video-desc">From architectural plans to a 3D model, in 30 seconds.</div>
            <div class="concept-video-note">A 30-second massing walkthrough. The live 3D twin is on the Digital Twin page.
              <span class="ar" lang="ar">جولة 30 ثانية على الماسينج. الموديل الحي على صفحة الـ3D Twin.</span></div>
          </div>
        </div>

        <!-- Controls Toolbar -->
        <div class="plans-controls-bar">
          <div class="plans-filter-row">
            <span class="plans-filter-label">Floor:</span>
            <div class="filter-tags-group">
              ${floors.map(f => {
                const count = f === 'all' ? counts.floorCounts.all : (counts.floorCounts[f] || 0);
                const isActive = this.plans.activeFloor === f;
                return `
                  <button class="tag-btn ${isActive ? 'active' : ''}" data-val="${f}" onclick="window.SGBPlans.activeFloor = '${f}'; window.SGBPlans.renderPlansGrid();">
                    ${f === 'all' ? 'All Floors' : f} <span class="tag-count">${count}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="plans-filter-row">
            <span class="plans-filter-label">Discipline:</span>
            <div class="filter-tags-group">
              ${categories.map(c => {
                const count = c === 'all' ? counts.categoryCounts.all : (counts.categoryCounts[c] || 0);
                const isActive = this.plans.activeCategory === c;
                return `
                  <button class="tag-btn ${isActive ? 'active' : ''}" data-val="${c}" onclick="window.SGBPlans.activeCategory = '${c}'; window.SGBPlans.renderPlansGrid();">
                    ${c === 'all' ? 'All Systems' : c} <span class="tag-count">${count}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="plans-search-group">
            <div class="search-input-wrap">
              <span class="search-icon">🔍</span>
              <input type="text" id="plans-search-input" placeholder="Search by title, drawing no., notes, author..." oninput="window.SGBPlans.searchQuery = this.value; window.SGBPlans.renderPlansGrid();">
            </div>
            <button class="btn sm" onclick="window.SGBPlans.resetFilters()">Reset Filters</button>
          </div>
        </div>

        <!-- Plans Cards Grid -->
        <div class="plans-grid" id="plans-grid-container"></div>

        <!-- What is published vs. still coming -->
        <div class="card" style="margin-top: var(--gap);">
          <div class="card-header">
            <h3>Drawing package status <span class="ar" lang="ar">حالة اللوحات</span></h3>
          </div>
          <div class="small" style="line-height:1.7;">
            <p style="margin:0 0 6px;"><b>Published so far:</b> 7 lighting layouts (basement, typical even, typical odd, 3rd/pool, technical, roof, façade) and 1 load-estimation and equipment-selection sheet.</p>
            <p style="margin:0;"><b>In preparation:</b> MDB and MCC single-line diagrams · panel schedules · cable schedule · riser diagram · earthing and lightning-protection layout · ELV / light-current layouts.</p>
          </div>
        </div>
      `;
    }

    // =========================================================================
    // 5. SCHEDULE, GANTT & VARIANCE TRACKING
    // =========================================================================
    getFilteredTasks() {
      const f = this.scheduleFilter;
      return (this.store.get('tasks') || []).filter(t => {
        const matchMem = !f.member || (f.member === 'Unassigned' ? !t.owner : t.owner === f.member);
        const matchPhase = !f.phase || t.phase === f.phase;
        const matchStatus = !f.status || this.store.getTaskStatus(t) === f.status;
        const matchFrom = !f.from || (t.bFinish && t.bFinish >= f.from);
        const matchTo = !f.to || (t.bFinish && t.bFinish <= f.to);
        return matchMem && matchPhase && matchStatus && matchFrom && matchTo;
      });
    }

    getTaskCounts(tasks = this.store.get('tasks') || []) {
      const c = { total: tasks.length, done: 0, inProgress: 0, behind: 0, noUpdate: 0 };
      tasks.forEach(t => {
        const st = this.store.getTaskStatus(t);
        if (st === 'Done') { c.done++; return; }
        if (t.reported === 'Behind' || st === 'Late' || st === 'At risk') { c.behind++; return; }
        if (Number(t.pct) > 0 || t.reported === 'In progress') { c.inProgress++; return; }
        c.noUpdate++;
      });
      return c;
    }

    renderMilestones(tasks) {
      const fmt = window.SGB_UTILS.formatDate;
      const cls = { 'Done': 'done', 'Late': 'late', 'At risk': 'risk', 'On track': 'track' };
      const items = tasks
        .map(t => ({ t, date: t.uFinish || t.bFinish, st: this.store.getTaskStatus(t) }))
        .filter(x => x.date)
        .sort((a, b) => a.date.localeCompare(b.date));
      const sub = this.store.get('meta.submission');
      return `
        <div class="milestones">
          ${items.map(x => `
            <div class="milestone ${cls[x.st] || ''}">
              <div class="d">${fmt(x.date)}</div>
              <div>${esc(x.t.name)}</div>
              <div class="small muted">${x.t.id} · ${x.st}</div>
            </div>`).join('')}
          <div class="milestone track" style="border-left-color:var(--red);">
            <div class="d">${fmt(sub)}</div>
            <div><b>Submission and defense</b></div>
            <div class="small muted">${this.store.getDaysToSubmission() < 0 ? 'Final milestone · held ✓' : 'Final milestone'}</div>
          </div>
        </div>
      `;
    }

    renderSchedule() {
      const tasks = this.store.get('tasks') || [];
      const tc = this.getTaskCounts(tasks);
      const phases = [...new Set(tasks.map(t => t.phase))];
      const members = (this.store.get('team') || []).map(m => m.id).concat(['Unassigned']);
      const filtered = this.getFilteredTasks();

      return `
        ${this.createPageHeader('schedule')}

        <!-- Filters strip -->
        <div class="filters noprint">
          <label>
            Member
            <select onchange="window.SGBApp.scheduleFilter.member = this.value; window.SGBApp.renderActivePage();">
              <option value="">All Members</option>
              ${members.map(m => `<option value="${m}" ${this.scheduleFilter.member === m ? 'selected' : ''}>${m}</option>`).join('')}
            </select>
          </label>
          <label>
            Phase
            <select onchange="window.SGBApp.scheduleFilter.phase = this.value; window.SGBApp.renderActivePage();">
              <option value="">All Phases</option>
              ${phases.map(p => `<option value="${p}" ${this.scheduleFilter.phase === p ? 'selected' : ''}>${p}</option>`).join('')}
            </select>
          </label>
          <label>
            Status
            <select onchange="window.SGBApp.scheduleFilter.status = this.value; window.SGBApp.renderActivePage();">
              <option value="">All Statuses</option>
              ${['Done', 'On track', 'At risk', 'Late', 'No update'].map(s => `<option value="${s}" ${this.scheduleFilter.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </label>
          <button onclick="window.SGBApp.scheduleFilter = {member:'', phase:'', status:'', from:'', to:''}; window.SGBApp.renderActivePage();">Clear Filters</button>
          <button class="primary" onclick="window.SGBEdit.openAddTaskModal()">+ Add Task</button>
          <button class="btn" onclick="window.SGBEdit.quickAddTask()">⚡ Quick Row</button>
        </div>

        <!-- Honest status line + dated milestones -->
        <div class="card" style="margin-bottom: var(--gap);">
          <div class="card-header">
            <h3>Dated milestones <span class="ar" lang="ar">المعالم الرئيسية</span></h3>
          </div>
          ${this.renderMilestones(tasks)}
        </div>

        <!-- Schedule KPIs -->
        <div class="grid g5" style="margin-bottom: var(--gap);">
          <div class="card"><div class="small muted">Tasks Shown</div><div style="font-size:26px; font-weight:700;">${filtered.length}</div></div>
          <div class="card"><div class="small muted">Done</div><div style="font-size:26px; font-weight:700; color:var(--green);">${tc.done}</div></div>
          <div class="card"><div class="small muted">In Progress</div><div style="font-size:26px; font-weight:700; color:var(--sky);">${tc.inProgress}</div></div>
          <div class="card"><div class="small muted">${this.store.getDaysToSubmission() < 0 ? 'Finished behind plan (at risk / late vs baseline)' : 'Behind (at risk, late, reported behind)'}</div><div style="font-size:26px; font-weight:700; color:var(--amber);">${tc.behind}</div></div>
          <div class="card"><div class="small muted">No update</div><div style="font-size:26px; font-weight:700; color:var(--muted);">${tc.noUpdate}</div></div>
        </div>

        <!-- Gantt Chart Card -->
        <div class="card" style="margin-bottom: var(--gap);">
          <div class="card-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <h3>Gantt Schedule · Baseline vs. Actual Progress <span class="ar" lang="ar">الخطة الأصلية مقابل التحديث</span></h3>
            <button class="btn sm" onclick="window.SGBApp.openDeadlineModal()" style="color:var(--red); border-color:rgba(239, 68, 68, 0.4); background:rgba(239, 68, 68, 0.1); font-weight:700; cursor:pointer;" title="انقر لتعديل موعد التسليم والمناقشة النهائي">
              🎯 Submission Deadline: ${window.SGB_UTILS.formatDate(this.store.get('meta.submission'))} ✎ تعديل
            </button>
            ${EDIT_ENABLED ? '' : `<span class="small" style="color:var(--red); font-weight:700;">🎯 Submission: ${window.SGB_UTILS.formatDate(this.store.get('meta.submission'))}</span>`}
          </div>
          <div id="gantt-chart-container" style="overflow-x:auto;"></div>
          <div class="legend">
            <span><i style="background:#6B7280"></i>Baseline Dates</span>
            <span><i style="background:var(--sky)"></i>Update · On Track</span>
            <span><i style="background:var(--amber)"></i>At Risk</span>
            <span><i style="background:var(--red)"></i>Late</span>
            <span><i style="background:var(--green)"></i>Done</span>
            <span><i style="background:var(--sky); width:2px;"></i>Today</span>
            <span><i style="background:var(--red); width:2px;"></i>Submission Target (${window.SGB_UTILS.formatDate(this.store.get('meta.submission'))})</span>
          </div>
        </div>

        <!-- Variance & Tasks Table -->
        <div class="card" style="margin-bottom: var(--gap);">
          <div class="card-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <h3>Task Variance Table <span class="ar" lang="ar">جدول متابعة وتحديث المهام</span></h3>
              <div class="small muted">Variance = Update Finish − Baseline Finish (Days)${EDIT_ENABLED ? ' · Direct inline editing & instant deletes · اضغط لتعديل أي حقل مباشرة أو حذف أي مهمة' : ''}</div>
            </div>
            <div style="display:flex; gap:8px;">
              <button class="btn sm primary" onclick="window.SGBEdit.openAddTaskModal()">+ Add New Task (إضافة مهمة)</button>
              <button class="btn sm" onclick="window.SGBEdit.quickAddTask()">⚡ Quick Row (صف سريع)</button>
            </div>
          </div>
          <div class="tablewrap">
            <table class="tbl-schedule">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Task Name</th>
                  <th>Phase</th>
                  <th>Owner</th>
                  <th>Baseline / Target (البداية والتسليم الأصلي)</th>
                  <th>Update / Deadline (البداية والديدلاين المحدث)</th>
                  <th>% Done</th>
                  <th>Variance</th>
                  <th>Status</th>
                  <th>Reported</th>
                  ${editOnly('<th class="noprint">Actions</th>')}
                </tr>
              </thead>
              <tbody>
                ${filtered.map(t => {
                  const v = this.store.getVariance(t);
                  const st = this.store.getTaskStatus(t);
                  return `
                    <tr>
                      <td><span class="pill" style="font-weight:800; font-size:12px;">${t.id}</span></td>
                      <td>
                        <div class="inline-edit-txt" contenteditable="true" onblur="window.SGBApp.updateTaskField('${t.id}', 'name', this.innerText)" title="Click to edit task name"><b>${esc(t.name)}</b></div>
                        <div class="inline-edit-txt ar small muted" lang="ar" style="text-align:left; display:block;" contenteditable="true" onblur="window.SGBApp.updateTaskField('${t.id}', 'nameAr', this.innerText)" title="انقر لتعديل الاسم بالعربي">${esc(t.nameAr || '')}</div>
                        ${t.note ? `<div class="small muted" style="font-style:italic;">${esc(t.note)}</div>` : ''}
                      </td>
                      <td>
                        <select class="table-inline-select" onchange="window.SGBApp.updateTaskField('${t.id}', 'phase', this.value)">
                          ${['A · Calculations', 'A · Lighting', 'A · Concept', 'A · Power', 'A · Light current', 'A · SLD & Distribution', 'A · BOQ & Quantities', 'B · PV & EMS'].map(p => `
                            <option value="${p}" ${t.phase === p ? 'selected' : ''}>${p}</option>
                          `).join('')}
                        </select>
                      </td>
                      <td>
                        <select class="table-inline-select" style="max-width:90px;" onchange="window.SGBApp.updateTaskField('${t.id}', 'owner', this.value === 'Unassigned' ? '' : this.value)">
                          ${['Unassigned', 'M01', 'M02', 'M03', 'M04', 'M05', 'M06'].map(m => `
                            <option value="${m}" ${(t.owner || 'Unassigned') === m ? 'selected' : ''}>${m}</option>
                          `).join('')}
                        </select>
                      </td>
                      <td>
                        <div class="table-date-pair">
                          <input type="date" value="${t.bStart || ''}" class="table-date-input" title="Baseline Start" onchange="window.SGBApp.updateTaskField('${t.id}', 'bStart', this.value)">
                          <span style="color:var(--muted);">→</span>
                          <input type="date" value="${t.bFinish || ''}" class="table-date-input" title="Baseline Finish" onchange="window.SGBApp.updateTaskField('${t.id}', 'bFinish', this.value)">
                        </div>
                      </td>
                      <td>
                        <div class="table-date-pair">
                          <input type="date" value="${t.uStart || ''}" class="table-date-input sky" title="Update Start" onchange="window.SGBApp.updateTaskField('${t.id}', 'uStart', this.value)">
                          <span style="color:var(--sky);">→</span>
                          <input type="date" value="${t.uFinish || ''}" class="table-date-input sky" title="Update Finish" onchange="window.SGBApp.updateTaskField('${t.id}', 'uFinish', this.value)">
                        </div>
                      </td>
                      <td>
                        <div style="display:flex; align-items:center; gap:2px;">
                          <input type="number" min="0" max="100" value="${t.pct != null ? t.pct : ''}" placeholder="—" class="table-pct-input" onchange="window.SGBApp.updateTaskField('${t.id}', 'pct', this.value)">
                          <span style="font-size:11px; font-weight:700;">%</span>
                        </div>
                      </td>
                      <td><b>${v == null ? '—' : (v > 0 ? '+' + v : v) + ' d'}</b></td>
                      <td><span class="pill s-${st.replace(/\s+/g, '-')}">${st}</span></td>
                      <td>
                        <select class="table-inline-select" style="max-width:95px;" onchange="window.SGBApp.updateTaskField('${t.id}', 'reported', this.value)">
                          <option value="" ${!t.reported ? 'selected' : ''}>—</option>
                          <option value="Done" ${t.reported === 'Done' ? 'selected' : ''}>Done</option>
                          <option value="In progress" ${t.reported === 'In progress' ? 'selected' : ''}>In prog</option>
                          <option value="Behind" ${t.reported === 'Behind' ? 'selected' : ''}>Behind</option>
                        </select>
                      </td>
                      ${editOnly(`<td class="noprint">
                        <div style="display:flex; gap:6px;">
                          <button class="btn sm" onclick="window.SGBEdit.openEditTaskModal('${t.id}')" title="Full Task Edit Modal">✎ Edit</button>
                          <button class="btn sm danger" onclick="window.SGBEdit.deleteTask('${t.id}')" title="Delete Task ${t.id}">🗑️</button>
                        </div>
                      </td>`)}
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 16px; background:var(--card2); border-top:1px solid var(--line);">
            <div style="display:flex; gap:8px;">
              <button class="btn sm primary" onclick="window.SGBEdit.openAddTaskModal()">+ Add New Task (إضافة مهمة جديدة)</button>
              <button class="btn sm" onclick="window.SGBEdit.quickAddTask()">⚡ Quick Row (صف سريع)</button>
            </div>
            <span class="small muted">Showing ${filtered.length} of ${tasks.length} tasks${EDIT_ENABLED ? ' · Direct inline editing and deletes auto-saved' : ''}</span>
          </div>
        </div>

        <!-- Schedule Review Checklist -->
        <div class="card">
          <div class="card-header">
            <h3>Identified Outstanding Engineering Deliverables <span class="ar" lang="ar">مهام قيد الاستكمال</span></h3>
          </div>
          <ul class="clean" style="color:var(--amber);">
            ${(this.store.get('missingTasks') || []).map(m => `<li>${esc(m)}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    // =========================================================================
    // 6. TEAM, RISKS & GOVERNANCE (UNIFIED MODULE)
    // =========================================================================
    renderTeamAndGovernance() {
      const team = this.store.get('team') || [];
      const tasks = this.store.get('tasks') || [];
      const flags = this.store.getSameDayWorkloadWarnings();
      const raci = this.store.get('raci') || [];
      const risks = this.store.get('risks') || [];

      return `
        ${this.createPageHeader('team')}

        <!-- Academic supervisor -->
        <div class="card supervisor-card">
          <div class="av">${esc(SUPERVISOR.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join(''))}</div>
          <div>
            <div class="small muted" style="text-transform:uppercase; letter-spacing:.06em; font-weight:800; color:var(--green);">Academic Supervisor <span class="ar" lang="ar">· المشرفة الأكاديمية</span></div>
            <div style="font-size:18px; font-weight:800; color:var(--text-pure); margin-top:2px;">${esc(SUPERVISOR)}</div>
            <div class="small muted">${esc(UNIVERSITY_LINE)}</div>
            <div class="small" style="margin-top:4px;">Supervises the graduation project and reviews the electrical design, the PV and green hydrogen system and the IoT EMS.</div>
          </div>
        </div>

        ${!EDIT_ENABLED ? '' : flags.map(f => `
          <div class="flag">
            ⚠ <b>Workload Concurrency Alert:</b> Member <b>${f.owner}</b> has <b>${f.count} deliverables due the same day</b> (${window.SGB_UTILS.formatDate(f.date)}):
            ${f.tasks.map(t => esc(t.name)).join(', ')}. <span class="ar" lang="ar">يرجى توزيع المهام لتجنب ضغط التسليم</span>
          </div>
        `).join('')}

        <!-- Team Members Grid -->
        <div class="grid g3" style="margin-bottom: var(--gap);">
          ${team.map(m => {
            const assigned = tasks.filter(t => t.owner === m.id);
            const done = assigned.filter(t => this.store.getTaskStatus(t) === 'Done').length;
            const pct = this.store.getWeightedPct(assigned);

            return `
              <div class="card member" onclick="window.SGBEdit.openEditTeamModal('${m.id}')">
                ${m.photo
                  ? `<div class="imgslot has"><img src="${m.photo}" alt="${esc(m.name || m.id)}" loading="lazy"></div>`
                  : (EDIT_ENABLED
                    ? `<div class="imgslot"><span class="hint">Upload Photo (${m.id})</span></div>`
                    : `<div class="av">${esc((m.name || m.id).split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join(''))}</div>`)}
                <div style="margin-top:6px;">
                  <div style="font-size:16px; font-weight:800; color:var(--text-pure); line-height:1.2;">${esc(m.name || 'Member')}</div>
                  <div class="small muted" style="margin-top:2px;"><b>${m.id}</b> · ${esc(m.role || 'Engineering Lead')}</div>
                </div>
                <div class="small"><b>${assigned.length}</b> Tasks Assigned · <b>${done}</b> Done</div>
                <div class="bar"><i style="width: ${pct || 0}%;"></i></div>
                ${editOnly('<button class="btn sm" style="margin-top:4px;">Edit Profile</button>')}
              </div>
            `;
          }).join('')}
        </div>

        <!-- RACI Matrix -->
        <div class="card" style="margin-bottom: var(--gap);">
          <div class="card-header">
            <h3>RACI Responsibility Matrix <span class="small muted">R: Responsible · A: Accountable · C: Consulted · I: Informed</span></h3>
          </div>
          <div class="tablewrap">
            <table class="tbl-raci">
              <thead>
                <tr>
                  <th>Engineering Activity</th>
                  <th>R (Responsible)</th>
                  <th>A (Accountable)</th>
                  <th>C (Consulted)</th>
                  <th>I (Informed)</th>
                </tr>
              </thead>
              <tbody>
                ${raci.map(r => `
                  <tr>
                    <td><b>${esc(r.activity)}</b></td>
                    <td><b style="color:var(--green);">${esc(r.R)}</b></td>
                    <td><b style="color:var(--sky);">${esc(r.A)}</b></td>
                    <td>${esc(r.C)}</td>
                    <td>${esc(r.I)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <!-- 5x5 Risk Heatmap & Risk Register -->
        <div class="grid g3" style="margin-bottom: var(--gap);">
          <div class="card">
            <div class="card-header">
              <h3>5×5 Risk Matrix Heatmap <span class="ar" lang="ar">مصفوفة المخاطر</span></h3>
            </div>
            <div class="heat" id="risk-heatmap-container"></div>
          </div>

          <div class="card span2">
            <div class="card-header">
              <h3>Engineering Risk Register & Mitigation <span class="ar" lang="ar">سجل المخاطر</span></h3>
              <button class="btn sm primary" onclick="window.SGBEdit.openAddRiskModal()">+ Add Risk</button>
            </div>
            <div class="tablewrap">
              <table class="tbl-risk">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Risk Description</th>
                    <th>Category</th>
                    <th>L</th>
                    <th>I</th>
                    <th>Score</th>
                    <th>Mitigation Strategy</th>
                    <th>Owner</th>
                    ${editOnly('<th class="noprint">Actions</th>')}
                  </tr>
                </thead>
                <tbody>
                  ${risks.map(r => {
                    const score = r.L * r.I;
                    const pillCol = score >= 15 ? 'var(--red)' : score >= 8 ? 'var(--amber)' : 'var(--green)';
                    return `
                      <tr>
                        <td><b>${r.id}</b></td>
                        <td>${esc(r.title)}</td>
                        <td><span class="small">${esc(r.category)}</span></td>
                        <td><b>${r.L}</b></td>
                        <td><b>${r.I}</b></td>
                        <td><b style="color:${pillCol};">${score}</b></td>
                        <td class="small">${esc(r.mitigation)}</td>
                        <td><b>${r.owner || '—'}</b></td>
                        ${editOnly(`<td class="noprint">
                          <div style="display:flex; gap:4px;">
                            <button class="btn sm" onclick="window.SGBEdit.openEditRiskModal('${r.id}')" title="Edit Risk">✎</button>
                            <button class="btn sm danger" onclick="window.SGBEdit.deleteRisk('${r.id}')" title="Delete Risk ${r.id}">🗑️</button>
                          </div>
                        </td>`)}
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }

    syncImageSlots() {
      const images = this.store.get('images') || {};
      document.querySelectorAll('[data-img]').forEach(el => {
        const k = el.dataset.img;
        const im = images[k];
        if (k === 'hero') {
          // Masterpiece priority: tower-dusk cover, full-bleed, regardless
          // of the stored/cloud images.hero (pale CAD model in a grey
          // void). Only an image uploaded in this edit session replaces
          // it, and only until reload — the stored value is not deleted.
          const uploaded = EDIT_ENABLED && sessionHeroUploadSrc ? sessionHeroUploadSrc : '';
          const dims = uploaded
            ? (im && im.w && im.h ? ` width="${im.w}" height="${im.h}"` : '')
            : ' width="1920" height="1080"';
          const alt = uploaded
            ? esc((im && im.caption) || 'Uploaded building render')
            : EXECUTIVE_COVER_ALT;
          el.classList.add('has', 'exec-cover');
          el.classList.toggle('exec-cover-uploaded', !!uploaded);
          el.innerHTML = `<img class="exec-cover-img" src="${esc(uploaded || EXECUTIVE_COVER_SRC)}" alt="${alt}"${dims} decoding="async">`
            + (uploaded ? '' : '<span class="exec-cover-chip" aria-hidden="true">The tower at dusk · Cairo <span lang="ar">البرج عند الغروب</span></span>')
            + editOnly('<span class="img-change-tag">📷 Click to change</span>');
        } else if (im && im.src) {
          el.classList.add('has');
          const dims = im.w && im.h ? ` width="${im.w}" height="${im.h}"` : '';
          el.innerHTML = `<img src="${esc(im.src)}" alt="${esc(im.caption || k)}"${dims} decoding="async">${editOnly('<span class="img-change-tag" style="position:absolute; bottom:8px; right:8px; background:rgba(0,0,0,0.7); color:#FFF; font-size:10px; padding:3px 8px; border-radius:4px;">📷 Click to change</span>')}`;
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    window.SGBApp = new Application();
  });
})(window);
