/**
 * Smart Green Building — Graduation Project Web Application
 * Dedicated Plans, Drawings & Visuals Manager (البلانات واللوحات الهندسية)
 * Full-screen Interactive Pan & Zoom Lightbox, Blueprint Engine & Categorization
 */

(function (window) {
  'use strict';

  class PlansManager {
    constructor(store) {
      this.store = store;
      this.activeFloor = 'all';
      this.activeCategory = 'all';
      this.activeStatus = 'all';
      this.searchQuery = '';
      
      // Lightbox Pan & Zoom State
      this.currentPlan = null;
      this.zoom = 1;
      this.minZoom = 0.2;
      this.maxZoom = 6.0;
      this.panX = 0;
      this.panY = 0;
      this.isPanning = false;
      this.startX = 0;
      this.startY = 0;
      
      this.initEvents();
    }

    initEvents() {
      // Lightbox keyboard controls
      window.addEventListener('keydown', (e) => {
        const lb = document.getElementById('lightbox-modal');
        if (!lb || !lb.classList.contains('active')) return;

        if (e.key === 'Escape') {
          this.closeLightbox();
        } else if (e.key === '+' || e.key === '=') {
          this.adjustZoom(0.25);
        } else if (e.key === '-' || e.key === '_') {
          this.adjustZoom(-0.25);
        } else if (e.key === '0') {
          this.resetZoom();
        }
      });
    }

    // Filter and search plans list
    getFilteredPlans() {
      const plans = this.store.get('plans') || [];
      return plans.filter(p => {
        const matchFloor = this.activeFloor === 'all' || p.floor === this.activeFloor;
        const matchCategory = this.activeCategory === 'all' || p.category === this.activeCategory;
        const matchStatus = this.activeStatus === 'all' || p.status === this.activeStatus;
        
        let matchSearch = true;
        if (this.searchQuery) {
          const q = this.searchQuery.toLowerCase();
          matchSearch = (
            (p.title && p.title.toLowerCase().includes(q)) ||
            (p.titleAr && p.titleAr.toLowerCase().includes(q)) ||
            (p.drawingNo && p.drawingNo.toLowerCase().includes(q)) ||
            (p.notes && p.notes.toLowerCase().includes(q)) ||
            (p.author && p.author.toLowerCase().includes(q)) ||
            (p.category && p.category.toLowerCase().includes(q))
          );
        }

        return matchFloor && matchCategory && matchStatus && matchSearch;
      });
    }

    // Counts by category and floor for UI badges
    getCounts() {
      const plans = this.store.get('plans') || [];
      const floorCounts = { all: plans.length };
      const categoryCounts = { all: plans.length };

      plans.forEach(p => {
        floorCounts[p.floor] = (floorCounts[p.floor] || 0) + 1;
        categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;
      });

      return { floorCounts, categoryCounts };
    }

    // Render the plans grid view HTML
    renderPlansGrid() {
      const filtered = this.getFilteredPlans();
      const container = document.getElementById('plans-grid-container');
      if (!container) return;

      if (!filtered.length) {
        container.innerHTML = `
          <div class="full card" style="text-align: center; padding: 40px 20px;">
            <div style="font-size: 38px; margin-bottom: 10px;">📐</div>
            <h3 style="justify-content: center;">No plans match the selected filters</h3>
            <p class="muted" style="margin-top: 6px;">Try clearing search keywords or selecting "All" floors/categories.</p>
            <button class="btn sm primary" style="margin-top: 14px;" onclick="window.SGBPlans.resetFilters()">Clear Filters</button>
          </div>
        `;
        return;
      }

      container.innerHTML = filtered.map(p => this.createPlanCardHtml(p)).join('');
    }

    createPlanCardHtml(plan) {
      const hasImage = plan.src && plan.src.length > 10;
      const previewContent = hasImage
        ? `<img src="${plan.src}" alt="${plan.title}" loading="lazy" decoding="async"${plan.w && plan.h ? ` width="${plan.w}" height="${plan.h}"` : ''}>`
        : this.getVectorBlueprintPreview(plan.svgType, plan.title);

      const statusClass = {
        'Approved': 's-Done',
        'In Review': 's-At-risk',
        'Draft': 's-In-progress',
        'As-Built': 's-On-track'
      }[plan.status] || 's-No-update';

      return `
        <div class="plan-card" data-plan-id="${plan.id}">
          <div class="plan-preview-box" onclick="window.SGBPlans.openLightbox('${plan.id}')">
            <div class="plan-blueprint-watermark"></div>
            ${previewContent}
            <div class="plan-badges-strip">
              <span class="plan-floor-tag">${plan.floor}</span>
              <span class="plan-system-tag">${plan.category}</span>
            </div>
            <div class="plan-preview-overlay">
              <button class="plan-overlay-btn">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
                Inspect & Zoom
              </button>
            </div>
          </div>
          <div class="plan-info-body">
            <div class="plan-title-en">${plan.title}</div>
            <div class="plan-title-ar ar" lang="ar">${plan.titleAr || ''}</div>
            <div class="plan-meta-row">
              <span><b>${plan.drawingNo || 'DWG'}</b> · ${plan.rev || 'Rev 01'}</span>
              <span class="pill ${statusClass}">${plan.status}</span>
            </div>
            <div class="plan-notes-box">${plan.notes || 'No engineering notes provided yet.'}</div>
            <div class="plan-actions-footer">
              <span class="small muted">By: ${plan.author || 'Team'}</span>
              <div style="display: flex; gap: 6px;">
                <button class="btn sm" onclick="window.SGBPlans.openEditPlanModal('${plan.id}')" title="Edit details">✎ Edit</button>
                <button class="btn sm primary" onclick="window.SGBPlans.openLightbox('${plan.id}')" title="View in Lightbox">⛶ Fullscreen</button>
                ${window.SGB_EDIT_ENABLED ? `<button class="btn sm danger" onclick="event.stopPropagation(); window.SGBPlans.deletePlan('${plan.id}')" title="Delete this sheet">🗑 Delete</button>` : ''}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // =========================================================================
    // FULLSCREEN INTERACTIVE LIGHTBOX & PAN-ZOOM VIEWER
    // =========================================================================

    openLightbox(planId) {
      const plans = this.store.get('plans') || [];
      const plan = plans.find(p => p.id === planId);
      if (!plan) return;

      this.currentPlan = plan;
      const lb = document.getElementById('lightbox-modal');
      const titleEl = document.getElementById('lb-title');
      const subEl = document.getElementById('lb-sub');
      const canvasEl = document.getElementById('lb-canvas-container');
      const notesEl = document.getElementById('lb-drawer-notes');
      const metaTable = document.getElementById('lb-drawer-meta');

      if (!lb || !canvasEl) return;

      // Populate header
      if (titleEl) titleEl.textContent = plan.title;
      if (subEl) subEl.textContent = `${plan.drawingNo} · ${plan.floor} · ${plan.category} (${plan.status})`;

      // Populate side drawer
      if (notesEl) notesEl.value = plan.notes || '';
      if (metaTable) {
        metaTable.innerHTML = `
          <tr><td>Drawing No.</td><td><b>${plan.drawingNo || '—'}</b></td></tr>
          <tr><td>Revision</td><td>${plan.rev || 'Rev 01'}</td></tr>
          <tr><td>Floor / Level</td><td>${plan.floor}</td></tr>
          <tr><td>Discipline</td><td>${plan.category}</td></tr>
          <tr><td>Status</td><td><span class="pill s-${(plan.status || '').replace(/\s+/g, '-')}">${plan.status}</span></td></tr>
          <tr><td>Author / Group</td><td>${plan.author || '—'}</td></tr>
          <tr><td>Date Issued</td><td>${plan.date || '—'}</td></tr>
          <tr><td>Arabic Title</td><td class="ar" lang="ar">${plan.titleAr || '—'}</td></tr>
        `;
      }

      // Populate image canvas
      const hasImage = plan.src && plan.src.length > 10;
      if (hasImage) {
        canvasEl.innerHTML = `<img src="${plan.src}" alt="${plan.title}" id="lb-active-img" style="max-width:100%; max-height:100%;">`;
      } else {
        canvasEl.innerHTML = `
          <div style="width: 900px; height: 600px; max-width: 90vw; max-height: 85vh; background: #0B0E14; border: 1px solid #2C3142; border-radius: 8px; overflow: hidden; display: flex; align-items: center; justify-content: center;">
            ${this.getVectorBlueprintPreview(plan.svgType, plan.title, true)}
          </div>
        `;
      }

      // Reset transformations
      this.resetZoom();
      this.attachPanZoomEvents();

      lb.classList.add('active');
    }

    closeLightbox() {
      const lb = document.getElementById('lightbox-modal');
      if (lb) lb.classList.remove('active');
      this.currentPlan = null;
    }

    attachPanZoomEvents() {
      const viewport = document.getElementById('lb-viewport');
      if (!viewport) return;

      // Clean old listeners
      viewport.onmousedown = (e) => {
        if (e.button !== 0) return; // Left click only
        this.isPanning = true;
        this.startX = e.clientX - this.panX;
        this.startY = e.clientY - this.panY;
        viewport.classList.add('dragging');
      };

      window.onmousemove = (e) => {
        if (!this.isPanning) return;
        this.panX = e.clientX - this.startX;
        this.panY = e.clientY - this.startY;
        this.applyTransform();
      };

      window.onmouseup = () => {
        if (this.isPanning) {
          this.isPanning = false;
          viewport.classList.remove('dragging');
        }
      };

      // Mouse wheel zoom
      viewport.onwheel = (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.2 : -0.2;
        this.adjustZoom(delta);
      };
    }

    adjustZoom(delta) {
      const newZoom = Math.min(this.maxZoom, Math.max(this.minZoom, this.zoom + delta));
      if (newZoom !== this.zoom) {
        this.zoom = newZoom;
        this.applyTransform();
      }
    }

    resetZoom() {
      this.zoom = 1;
      this.panX = 0;
      this.panY = 0;
      this.applyTransform();
    }

    applyTransform() {
      const canvas = document.getElementById('lb-canvas-container');
      const zoomText = document.getElementById('lb-zoom-val');
      if (canvas) {
        canvas.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
      }
      if (zoomText) {
        zoomText.textContent = `${Math.round(this.zoom * 100)}%`;
      }
    }

    toggleSideDrawer() {
      const drawer = document.getElementById('lb-drawer');
      if (drawer) {
        drawer.classList.toggle('collapsed');
      }
    }

    saveCurrentPlanNotes() {
      if (!this.currentPlan) return;
      const notesEl = document.getElementById('lb-drawer-notes');
      if (!notesEl) return;

      const plans = this.store.get('plans') || [];
      const idx = plans.findIndex(p => p.id === this.currentPlan.id);
      if (idx !== -1) {
        plans[idx].notes = notesEl.value;
        this.store.set('plans', plans);
        this.renderPlansGrid();
        window.SGBApp.showToast('Notes saved successfully');
      }
    }

    replaceCurrentPlanImage() {
      const input = document.getElementById('f-plan-img-upload');
      if (input) {
        input.onchange = (e) => {
          const file = e.target.files[0];
          if (!file) return;
          window.SGB_UTILS.readImageCompressed(file, (dataUrl) => {
            if (this.currentPlan) {
              const plans = this.store.get('plans') || [];
              const idx = plans.findIndex(p => p.id === this.currentPlan.id);
              if (idx !== -1) {
                plans[idx].src = dataUrl;
                this.store.set('plans', plans);
                this.openLightbox(this.currentPlan.id);
                this.renderPlansGrid();
                window.SGBApp.showToast('Plan image updated');
              }
            }
          }, 2400, 0.85);
          input.value = '';
        };
        input.click();
      }
    }

    downloadCurrentPlan() {
      if (!this.currentPlan) return;
      if (this.currentPlan.src && this.currentPlan.src.startsWith('data:')) {
        const a = document.createElement('a');
        a.href = this.currentPlan.src;
        a.download = `${this.currentPlan.drawingNo || 'Drawing'}-${this.currentPlan.title.slice(0, 25)}.png`;
        a.click();
      } else {
        window.SGBApp.showToast('Default vector diagram. Upload an image to enable PNG download.', 'amber');
      }
    }

    // Modal to add or edit a plan
    openAddPlanModal() {
      const modal = document.getElementById('plan-edit-modal');
      const title = document.getElementById('plan-modal-title');
      const form = document.getElementById('plan-modal-form');
      if (!modal || !form) return;

      form.reset();
      document.getElementById('plan-field-id').value = '';
      if (title) title.textContent = 'Add Electrical Plan / Drawing';
      const delBtn = document.getElementById('plan-modal-btn-delete');
      if (delBtn) { delBtn.style.display = 'none'; delBtn.onclick = null; }
      modal.classList.add('active');
    }

    openEditPlanModal(planId) {
      const plans = this.store.get('plans') || [];
      const plan = plans.find(p => p.id === planId);
      if (!plan) return;

      const modal = document.getElementById('plan-edit-modal');
      const title = document.getElementById('plan-modal-title');
      if (!modal) return;

      if (title) title.textContent = `Edit Plan: ${plan.drawingNo}`;
      document.getElementById('plan-field-id').value = plan.id;
      document.getElementById('plan-field-title').value = plan.title || '';
      document.getElementById('plan-field-titleAr').value = plan.titleAr || '';
      document.getElementById('plan-field-drawingNo').value = plan.drawingNo || '';
      document.getElementById('plan-field-rev').value = plan.rev || '';
      document.getElementById('plan-field-floor').value = plan.floor || 'Ground';
      document.getElementById('plan-field-category').value = plan.category || 'Lighting';
      document.getElementById('plan-field-status').value = plan.status || 'Draft';
      document.getElementById('plan-field-author').value = plan.author || '';
      document.getElementById('plan-field-notes').value = plan.notes || '';

      const del = document.getElementById('plan-modal-btn-delete');
      if (del && window.SGB_EDIT_ENABLED) {
        del.style.display = 'inline-flex';
        // deletePlan() asks for confirmation itself
        del.onclick = () => {
          const before = (this.store.get('plans') || []).length;
          window.SGBPlans.deletePlan(plan.id);
          if ((this.store.get('plans') || []).length < before) modal.classList.remove('active');
        };
      }

      modal.classList.add('active');
    }

    savePlanFromModal() {
      const id = document.getElementById('plan-field-id').value;
      const title = document.getElementById('plan-field-title').value.trim();
      const titleAr = document.getElementById('plan-field-titleAr').value.trim();
      const drawingNo = document.getElementById('plan-field-drawingNo').value.trim();
      const rev = document.getElementById('plan-field-rev').value.trim();
      const floor = document.getElementById('plan-field-floor').value;
      const category = document.getElementById('plan-field-category').value;
      const status = document.getElementById('plan-field-status').value;
      const author = document.getElementById('plan-field-author').value.trim();
      const notes = document.getElementById('plan-field-notes').value.trim();
      const fileInput = document.getElementById('plan-field-file');

      if (!title) {
        alert('Please enter a drawing title');
        return;
      }

      const plans = this.store.get('plans') || [];

      const saveRecord = (imgDataUrl = null) => {
        if (id) {
          // Edit existing
          const idx = plans.findIndex(p => p.id === id);
          if (idx !== -1) {
            plans[idx].title = title;
            plans[idx].titleAr = titleAr;
            plans[idx].drawingNo = drawingNo;
            plans[idx].rev = rev;
            plans[idx].floor = floor;
            plans[idx].category = category;
            plans[idx].status = status;
            plans[idx].author = author;
            plans[idx].notes = notes;
            if (imgDataUrl) plans[idx].src = imgDataUrl;
          }
        } else {
          // Add new
          const newId = 'PL' + String(plans.length + 1).padStart(2, '0');
          plans.push({
            id: newId,
            title,
            titleAr,
            drawingNo: drawingNo || `E-DWG-${plans.length + 1}`,
            rev: rev || 'Rev 01',
            floor,
            category,
            status,
            author: author || 'Team Member',
            date: new Date().toISOString().slice(0, 10),
            notes,
            src: imgDataUrl || '',
            svgType: 'custom'
          });
        }

        this.store.set('plans', plans);
        this.renderPlansGrid();
        document.getElementById('plan-edit-modal').classList.remove('active');
        window.SGBApp.showToast(id ? 'Plan updated' : 'New plan added');
      };

      if (fileInput && fileInput.files && fileInput.files[0]) {
        window.SGB_UTILS.readImageCompressed(fileInput.files[0], saveRecord, 2400, 0.85);
      } else {
        saveRecord();
      }
    }

    deletePlan(planId) {
      if (!confirm('Are you sure you want to delete this drawing from the project?')) return;
      let plans = this.store.get('plans') || [];
      plans = plans.filter(p => p.id !== planId);
      this.store.set('plans', plans);
      this.closeLightbox();
      if (window.SGBApp && window.SGBApp.currentPage === 'plans' && window.SGBApp.renderActivePage) window.SGBApp.renderActivePage();
      else this.renderPlansGrid();
      window.SGBApp.showToast('Drawing removed');
    }

    resetFilters() {
      this.activeFloor = 'all';
      this.activeCategory = 'all';
      this.activeStatus = 'all';
      this.searchQuery = '';

      const searchInput = document.getElementById('plans-search-input');
      if (searchInput) searchInput.value = '';

      // Update UI active buttons
      document.querySelectorAll('.plans-controls-bar .tag-btn').forEach(btn => {
        if (btn.dataset.val === 'all') {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });

      this.renderPlansGrid();
    }

    // =========================================================================
    // DYNAMIC VECTOR BLUEPRINTS ENGINE (FOR HIGH-ACCURACY CAD/SLD ILLUSTRATION)
    // =========================================================================

    getVectorBlueprintPreview(type, title, isLarge = false) {
      const W = isLarge ? 880 : 360;
      const H = isLarge ? 560 : 220;

      switch (type) {
        case 'mcc_sld':
          return `
            <svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
              <rect width="${W}" height="${H}" fill="#080B11"/>
              <!-- Grid lines -->
              <defs>
                <pattern id="gridPattern" width="20" height="20" patternUnits="userSpaceOnUse">
                  <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#161B26" stroke-width="0.8"/>
                </pattern>
              </defs>
              <rect width="${W}" height="${H}" fill="url(#gridPattern)"/>
              <!-- Title Block -->
              <rect x="15" y="15" width="240" height="36" fill="#111622" stroke="#2C3142" rx="4"/>
              <text x="25" y="32" fill="#38BDF8" font-size="11" font-weight="700">MDB & MCC SINGLE LINE DIAGRAM</text>
              <text x="25" y="44" fill="#9AA1B2" font-size="9">380V/220V · 3-PHASE 4-WIRE · 50 Hz</text>
              <!-- Incomer 1 & 2 -->
              <circle cx="${W * 0.28}" cy="70" r="14" fill="none" stroke="#22C55E" stroke-width="2"/>
              <circle cx="${W * 0.28}" cy="85" r="14" fill="none" stroke="#22C55E" stroke-width="2"/>
              <text x="${W * 0.28}" y="60" fill="#22C55E" font-size="10" text-anchor="middle">TR-01 (800 kVA)</text>
              
              <circle cx="${W * 0.72}" cy="70" r="14" fill="none" stroke="#38BDF8" stroke-width="2"/>
              <circle cx="${W * 0.72}" cy="85" r="14" fill="none" stroke="#38BDF8" stroke-width="2"/>
              <text x="${W * 0.72}" y="60" fill="#38BDF8" font-size="10" text-anchor="middle">TR-02 (800 kVA)</text>

              <!-- Main Busbar -->
              <line x1="${W * 0.12}" y1="125" x2="${W * 0.88}" y2="125" stroke="#E6E6E6" stroke-width="5"/>
              <text x="${W * 0.5}" y="118" fill="#F59E0B" font-size="10" font-weight="700" text-anchor="middle">MAIN BUSBAR 2000A (BUS TIE COUPLER N.O.)</text>

              <!-- Feeders -->
              ${[0.18, 0.28, 0.38, 0.48, 0.58, 0.68, 0.78, 0.84].map((fx, i) => `
                <line x1="${W * fx}" y1="125" x2="${W * fx}" y2="165" stroke="#9AA1B2" stroke-width="2"/>
                <rect x="${W * fx - 7}" y="140" width="14" height="14" fill="#1A1D27" stroke="#22C55E" stroke-width="1.5" rx="2"/>
                <text x="${W * fx}" y="180" fill="#9AA1B2" font-size="8.5" text-anchor="middle">F-${i+1}</text>
              `).join('')}
            </svg>
          `;

        case 'dialux_lobby':
          return `
            <svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
              <rect width="${W}" height="${H}" fill="#0A0E17"/>
              <!-- Lux Contour Heatmap simulation -->
              <defs>
                <radialGradient id="luxWarm" cx="50%" cy="40%" r="55%">
                  <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.8"/>
                  <stop offset="40%" stop-color="#22C55E" stop-opacity="0.5"/>
                  <stop offset="70%" stop-color="#38BDF8" stop-opacity="0.25"/>
                  <stop offset="100%" stop-color="#0F1117" stop-opacity="0"/>
                </radialGradient>
              </defs>
              <ellipse cx="${W * 0.5}" cy="${H * 0.45}" rx="${W * 0.4}" ry="${H * 0.35}" fill="url(#luxWarm)"/>
              <!-- Architectural Room Outline -->
              <polygon points="${W*0.15},${H*0.8} ${W*0.85},${H*0.8} ${W*0.75},${H*0.2} ${W*0.25},${H*0.2}" fill="none" stroke="#60A5FA" stroke-width="1.5" stroke-dasharray="4 3"/>
              <!-- Luminaire Points -->
              ${[0.3, 0.4, 0.5, 0.6, 0.7].map(x => `
                <circle cx="${W * x}" cy="${H * 0.35}" r="5" fill="#FFF" stroke="#F59E0B" stroke-width="2"/>
                <circle cx="${W * x}" cy="${H * 0.6}" r="5" fill="#FFF" stroke="#F59E0B" stroke-width="2"/>
              `).join('')}
              <text x="20" y="28" fill="#F59E0B" font-size="11" font-weight="700">DIALUX EVO FALSE COLOR RENDERING</text>
              <text x="20" y="42" fill="#9AA1B2" font-size="9">E_av = 312 Lux · U0 = 0.54 · Ra > 80</text>
            </svg>
          `;

        case 'lighting_typical':
          return `
            <svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
              <rect width="${W}" height="${H}" fill="#06090E"/>
              <!-- Hotel Corridor & Rooms Layout -->
              <rect x="${W * 0.1}" y="${H * 0.15}" width="${W * 0.8}" height="${H * 0.7}" fill="#0D111A" stroke="#2C3142" stroke-width="1.5"/>
              <!-- Central Corridor -->
              <rect x="${W * 0.1}" y="${H * 0.42}" width="${W * 0.8}" height="${H * 0.16}" fill="#141926" stroke="#38BDF8" stroke-width="1"/>
              <text x="${W * 0.5}" y="${H * 0.52}" fill="#38BDF8" font-size="9" text-anchor="middle" letter-spacing="1">HOTEL MAIN CORRIDOR</text>
              <!-- Room Divisions: 5 rooms on the north side, 4 on the south, 9 in total
                   (117 rooms = 9 per floor on the guest floors, load sheet EWH line) -->
              ${[0.26, 0.42, 0.58, 0.74].map(x => `
                <line x1="${W * x}" y1="${H * 0.15}" x2="${W * x}" y2="${H * 0.42}" stroke="#2C3142" stroke-width="1"/>
                <circle cx="${W * (x - 0.08)}" cy="${H * 0.28}" r="4" fill="#22C55E"/>
              `).join('')}
              ${[0.32, 0.5, 0.68].map(x => `
                <line x1="${W * x}" y1="${H * 0.58}" x2="${W * x}" y2="${H * 0.85}" stroke="#2C3142" stroke-width="1"/>
                <circle cx="${W * (x - 0.09)}" cy="${H * 0.72}" r="4" fill="#22C55E"/>
              `).join('')}
              <text x="20" y="25" fill="#22C55E" font-size="11" font-weight="700">AUTOCAD LIGHTING LAYOUT (TYPICAL 6-17)</text>
              <text x="${W * 0.9}" y="${H * 0.94}" fill="#9AA1B2" font-size="9" text-anchor="end">9 guest rooms on the floor (5 north / 4 south)</text>
            </svg>
          `;

        case 'pv_h2_roof':
          return `
            <svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
              <rect width="${W}" height="${H}" fill="#070A10"/>
              <rect x="${W * 0.08}" y="${H * 0.15}" width="${W * 0.84}" height="${H * 0.7}" fill="#0F1420" stroke="#34D399" stroke-width="1.5" rx="6"/>
              <!-- PV Panels Grid -->
              <g fill="#1E3A8A" stroke="#60A5FA" stroke-width="1">
                ${[0.12, 0.2, 0.28, 0.36, 0.44].map(px => `
                  <rect x="${W * px}" y="${H * 0.22}" width="${W * 0.06}" height="${H * 0.22}"/>
                  <rect x="${W * px}" y="${H * 0.52}" width="${W * 0.06}" height="${H * 0.22}"/>
                `).join('')}
              </g>
              <!-- H2 Skid Area -->
              <rect x="${W * 0.6}" y="${H * 0.22}" width="${W * 0.28}" height="${H * 0.52}" fill="#0A1813" stroke="#22C55E" stroke-width="1.5" stroke-dasharray="4 3"/>
              <circle cx="${W * 0.68}" cy="${H * 0.48}" r="${H * 0.14}" fill="#064E3B" stroke="#34D399" stroke-width="2"/>
              <text x="${W * 0.68}" y="${H * 0.46}" fill="#FFF" font-size="10" font-weight="700" text-anchor="middle">H₂ TANK</text>
              <text x="${W * 0.68}" y="${H * 0.55}" fill="#A7F3D0" font-size="8" text-anchor="middle">20 kg · 30 bar</text>

              <rect x="${W * 0.77}" y="${H * 0.32}" width="${W * 0.09}" height="${H * 0.15}" fill="#1F2937" stroke="#38BDF8" rx="3"/>
              <text x="${W * 0.815}" y="${H * 0.41}" fill="#38BDF8" font-size="7.5" font-weight="600" text-anchor="middle">ELZ 50kW</text>
              <text x="20" y="25" fill="#34D399" font-size="11" font-weight="700">ROOFTOP SOLAR PV & H₂ FACILITY LAYOUT</text>
            </svg>
          `;

        case 'riser_diagram':
          return `
            <svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
              <rect width="${W}" height="${H}" fill="#080B12"/>
              <!-- Vertical Riser Busbar -->
              <line x1="${W * 0.38}" y1="20" x2="${W * 0.38}" y2="${H - 20}" stroke="#EF4444" stroke-width="4"/>
              <line x1="${W * 0.52}" y1="20" x2="${W * 0.52}" y2="${H - 20}" stroke="#3B82F6" stroke-width="4"/>
              <!-- Floors horizontal ticks -->
              ${[0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((fy, i) => `
                <line x1="${W * 0.2}" y1="${H * fy}" x2="${W * 0.8}" y2="${H * fy}" stroke="#2C3142" stroke-width="1"/>
                <text x="${W * 0.12}" y="${H * fy + 4}" fill="#9AA1B2" font-size="8.5">L-${16 - i * 3}</text>
                <circle cx="${W * 0.38}" cy="${H * fy}" r="4" fill="#EF4444"/>
                <circle cx="${W * 0.52}" cy="${H * fy}" r="4" fill="#3B82F6"/>
              `).join('')}
              <text x="${W * 0.38}" y="14" fill="#EF4444" font-size="8.5" text-anchor="middle">EMERGENCY (800A)</text>
              <text x="${W * 0.52}" y="14" fill="#3B82F6" font-size="8.5" text-anchor="middle">NORMAL (1250A)</text>
              <text x="20" y="${H - 12}" fill="#F59E0B" font-size="10" font-weight="700">16-STOREY HOTEL RISER SCHEMATIC</text>
            </svg>
          `;

        default:
          return `
            <svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
              <rect width="${W}" height="${H}" fill="#0B0E14"/>
              <defs>
                <pattern id="diagGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1A202C" stroke-width="1"/>
                </pattern>
              </defs>
              <rect width="${W}" height="${H}" fill="url(#diagGrid)"/>
              <circle cx="${W * 0.5}" cy="${H * 0.48}" r="38" fill="none" stroke="#22C55E" stroke-width="2"/>
              <text x="${W * 0.5}" y="${H * 0.52}" fill="#22C55E" font-size="24" text-anchor="middle">⚡</text>
              <text x="${W * 0.5}" y="${H * 0.75}" fill="#E6E6E6" font-size="12" font-weight="700" text-anchor="middle">${title.slice(0, 35)}</text>
              <text x="${W * 0.5}" y="${H * 0.85}" fill="#9AA1B2" font-size="10" text-anchor="middle">CAD / Vector Blueprint Available</text>
            </svg>
          `;
      }
    }
  }

  window.PlansManager = PlansManager;
})(window);
