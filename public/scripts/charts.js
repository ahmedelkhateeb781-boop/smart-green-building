/**
 * Smart Green Building — Graduation Project Web Application
 * Visualization Engine: SVG Gantt, EMS Dispatch Profile, Energy Flow & 5x5 Heatmap
 */

(function (window) {
  'use strict';

  const DAY = 86400000;
  const esc = str => String(str == null ? '' : str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  class ChartsEngine {
    constructor(store) {
      this.store = store;
    }

    // =========================================================================
    // 1. RESPONSIVE SVG GANTT CHART (BASELINE VS UPDATE)
    // =========================================================================
    drawGantt(containerId, taskList) {
      const container = document.getElementById(containerId);
      if (!container) return;

      const tasks = taskList || this.store.get('tasks');
      if (!tasks || !tasks.length) {
        container.innerHTML = '<div class="muted" style="padding:20px;">No tasks match the filter.</div>';
        return;
      }

      const W = Math.max(780, container.clientWidth || 1100);
      const L = 270;
      const rowH = 26;
      const R = 40; // right gutter so the last tick label fits to the right of its line
      const top = 46; // axis band has two rows: dates, then the submission label

      const dates = [];
      this.store.get('tasks').forEach(t => {
        ['bStart', 'bFinish', 'uStart', 'uFinish'].forEach(k => {
          if (t[k]) dates.push(this.store.constructor.parseDate ? this.store.constructor.parseDate(t[k]) : new Date(t[k] + 'T00:00:00'));
        });
      });

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const submissionDate = new Date(this.store.get('meta.submission') + 'T00:00:00');

      dates.push(today, submissionDate);
      const validDates = dates.filter(d => d && !isNaN(d.getTime()));

      const minDate = new Date(Math.min(...validDates) - 7 * DAY);
      const maxDate = new Date(Math.max(...validDates) + 7 * DAY);

      const x = d => L + ((d - minDate) / (maxDate - minDate)) * (W - L - R);
      const H = top + tasks.length * rowH + 16;

      // Fixed pixel width (min 780) inside the overflow-x container, so on
      // phones the Gantt scrolls sideways instead of shrinking to illegible.
      let svg = `<svg width="${W}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gantt chart" style="display:block; min-width:780px;">`;

      // Vertical Weekly Calendar Grid lines
      const ticks = [];
      for (let d = new Date(minDate); d <= maxDate; d = new Date(d.valueOf() + 7 * DAY)) ticks.push(d);
      // On narrow charts label every 2nd/3rd week (counted back from the last tick, so the last one always shows)
      const tickGap = ticks.length > 1 ? x(ticks[1]) - x(ticks[0]) : 999;
      const labelStep = Math.max(1, Math.ceil(42 / tickGap));
      ticks.forEach((d, i) => {
        const xx = x(d);
        const dayStr = String(d.getDate()).padStart(2, '0');
        const monthStr = String(d.getMonth() + 1).padStart(2, '0');
        const anchor = xx > W - 36 ? 'end' : 'start';
        const dx = anchor === 'end' ? -3 : 3;
        const showLabel = (ticks.length - 1 - i) % labelStep === 0;
        svg += `
          <line x1="${xx}" y1="${top - 8}" x2="${xx}" y2="${H}" stroke="var(--line-strong)" stroke-width="1" stroke-dasharray="3,3"/>
          ${showLabel ? `<text x="${xx + dx}" y="16" text-anchor="${anchor}" fill="var(--muted)" font-size="11" font-weight="600">${dayStr}/${monthStr}</text>` : ''}
        `;
      });

      // Render Task Rows
      tasks.forEach((t, i) => {
        const y = top + i * rowH;
        const st = this.store.getTaskStatus(t);
        const col = {
          'Done': 'var(--green)',
          'On track': 'var(--sky)',
          'At risk': 'var(--amber)',
          'Late': 'var(--red)',
          'No update': 'var(--muted-dark)'
        }[st] || 'var(--grey)';

        const bStartD = t.bStart ? new Date(t.bStart + 'T00:00:00') : null;
        const bFinishD = t.bFinish ? new Date(t.bFinish + 'T00:00:00') : null;
        const uStartD = t.uStart ? new Date(t.uStart + 'T00:00:00') : null;
        const uFinishD = t.uFinish ? new Date(t.uFinish + 'T00:00:00') : null;

        const tip = `${t.id} · ${t.name}\nOwner: ${t.owner || 'Unassigned'}\nBaseline: ${t.bStart || '—'} → ${t.bFinish || '—'}\nUpdate: ${t.uStart || '—'} → ${t.uFinish || '—'}\nStatus: ${st}${t.reported && t.reported !== st ? ' (Reported: ' + t.reported + ')' : ''}${t.note ? '\nNote: ' + t.note : ''}`;

        svg += `
          <g data-tip="${esc(tip)}" class="gantt-row">
            <rect x="0" y="${y}" width="${W}" height="${rowH}" fill="transparent" class="row-bg"/>
            <text class="lbl" x="8" y="${y + 17}" font-weight="600" font-size="12" fill="var(--text-pure)">${esc(t.id)} &nbsp;${esc(t.name.length > 30 ? t.name.slice(0, 29) + '…' : t.name)}</text>
        `;

        // Baseline Bar (Frozen Grey)
        if (bStartD && bFinishD) {
          const x1 = x(bStartD);
          const x2 = x(bFinishD);
          svg += `<rect x="${x1}" y="${y + 4}" width="${Math.max(4, x2 - x1)}" height="7" rx="3" fill="#6B7280" opacity="0.85"/>`;
        } else if (bFinishD) {
          const xx = x(bFinishD);
          svg += `<path d="M${xx} ${y + 3} l6 6 l-6 6 l-6 -6z" fill="#6B7280"/>`;
        }

        // Update Bar (Status Colored)
        if (uStartD && uFinishD) {
          const x1 = x(uStartD);
          const x2 = x(uFinishD);
          svg += `<rect x="${x1}" y="${y + 13}" width="${Math.max(4, x2 - x1)}" height="9" rx="3" fill="${col}"/>`;
        } else if (uFinishD) {
          const xx = x(uFinishD);
          svg += `<path d="M${xx} ${y + 11} l6 6 l-6 6 l-6 -6z" fill="${col}"/>`;
        }

        if (!bFinishD && !uFinishD) {
          svg += `<text x="${L + 8}" y="${y + 17}" font-style="italic" fill="var(--muted)">${st === 'Done' ? '✓ done · ' : ''}no dates in schedule</text>`;
        }

        svg += `</g>`;
      });

      // Today Marker (Sky Blue)
      const tx = x(today);
      svg += `
        <line x1="${tx}" y1="${top - 8}" x2="${tx}" y2="${H}" stroke="var(--sky)" stroke-width="2"/>
        <text x="${tx + 4}" y="${H - 4}" fill="var(--sky)" font-weight="700" font-size="10">TODAY</text>
      `;

      // Submission Marker (Red)
      const sx = x(submissionDate);
      const subLabel = `SUBMISSION (${window.SGB_UTILS.formatDate(this.store.get('meta.submission'))})`;
      const subAnchor = sx > W - 150 ? 'end' : 'start';
      svg += `
        <line x1="${sx}" y1="${top - 8}" x2="${sx}" y2="${H}" stroke="var(--red)" stroke-width="2"/>
        <text x="${subAnchor === 'end' ? sx - 6 : sx + 6}" y="34" text-anchor="${subAnchor}" fill="var(--red)" font-weight="700" font-size="10">${subLabel}</text>
      `;

      svg += `</svg>`;
      container.innerHTML = svg;
    }

    // =========================================================================
    // 2. 24-HOUR EMS PROFILE MULTI-SERIES LINE CHART
    // =========================================================================
    drawEmsChart(containerId, sampleData, options = {}) {
      const container = document.getElementById(containerId);
      if (!container) return;

      const rows = sampleData || this.store.get('emsSample');
      const series = options.series || [
        { k: 'pv', n: 'PV', c: 'var(--amber)' },
        { k: 'load', n: 'Load', c: 'var(--text)' },
        { k: 'grid', n: 'Grid', c: 'var(--blue)' },
        { k: 'fc', n: 'Fuel Cell', c: 'var(--violet)' },
        { k: 'elz', n: 'Electrolyzer', c: 'var(--green)' },
        { k: 'loh', n: 'LOH', c: 'var(--sky)', right: true, w: 2.6, dash: true }
      ];

      const W = Math.max(600, container.clientWidth || 980);
      const H = options.h || 310;
      const L = 48;
      const R = 54;
      const T = 30;
      const B = 30;
      const n = rows.length;

      const mxVal = Math.max(...rows.flatMap(r => series.filter(s => !s.right).map(s => +r[s.k] || 0))) * 1.15 || 100;

      const x = i => L + i * (W - L - R) / (n - 1);
      const y = v => T + (H - T - B) * (1 - v / mxVal);
      const yr = v => T + (H - T - B) * (1 - v / 100);

      let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="100%" style="display:block;">`;

      // Horizontal Grid Lines & Y-Axis Labels
      for (let g = 0; g <= 4; g++) {
        const v = mxVal * g / 4;
        const gy = y(v);
        svg += `
          <line x1="${L}" x2="${W - R}" y1="${gy}" y2="${gy}" stroke="var(--line-strong)" stroke-dasharray="3 3"/>
          <text x="${L - 8}" y="${gy + 4}" text-anchor="end" fill="var(--muted)" font-size="12" font-weight="600">${v.toFixed(0)}</text>
        `;
        if (series.some(s => s.right)) {
          svg += `<text x="${W - R + 8}" y="${yr(g * 25) + 4}" fill="var(--sky)" font-size="12" font-weight="600">${g * 25}%</text>`;
        }
      }

      // X-Axis Hour Labels (Every 2 Hours)
      rows.forEach((r, i) => {
        if (i % 2 === 0) {
          svg += `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" fill="var(--muted)" font-size="12" font-weight="600">${String(r.hour).padStart(2, '0')}:00</text>`;
        }
      });

      svg += `<text x="${L - 4}" y="12" fill="var(--muted)">kW</text>`;
      if (series.some(s => s.right)) {
        svg += `<text x="${W - R + 4}" y="12" fill="var(--sky)">LOH %</text>`;
      }

      // Render Each Series Line / Area
      series.forEach(se => {
        const f = se.right ? yr : y;
        const pts = rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${f(+r[se.k] || 0).toFixed(1)}`).join(' ');

        if (se.area) {
          svg += `<path d="${pts} L${x(n - 1)} ${f(0)} L${x(0)} ${f(0)}z" fill="${se.c}" opacity="0.14"/>`;
        }
        svg += `<path d="${pts}" fill="none" stroke="${se.c}" stroke-width="${se.w || 2.2}" ${se.dash ? 'stroke-dasharray="5 4"' : ''}/>`;
      });

      // Hover Hitboxes for Tooltips
      const colW = (W - L - R) / (n - 1);
      rows.forEach((r, i) => {
        const tipText = `${String(r.hour).padStart(2, '0')}:00 (EMS Simulation Profile)\n` +
          series.map(se => `• ${se.n}: ${r[se.k]}${se.right ? ' %' : ' kW'}`).join('\n');
        svg += `
          <rect x="${x(i) - colW / 2}" y="${T}" width="${colW}" height="${H - T - B}" fill="transparent" data-tip="${esc(tipText)}"/>
        `;
      });

      svg += `</svg>`;
      container.innerHTML = svg;
    }

    // =========================================================================
    // 3. INTERACTIVE ANIMATED ENERGY FLOW DIAGRAM
    // =========================================================================
    drawEnergyFlow(containerId) {
      const container = document.getElementById(containerId);
      if (!container) return;

      const node = (x, y, t, ar, c) => `
        <g>
          <rect x="${x}" y="${y}" width="130" height="54" rx="12" fill="var(--card2)" stroke="${c}" stroke-width="2"/>
          <text class="lbl" x="${x + 65}" y="${y + 24}" text-anchor="middle" font-weight="700" font-size="12.5" fill="#FFFFFF">${t}</text>
          <text x="${x + 65}" y="${y + 42}" text-anchor="middle" font-family="Cairo, Tahoma" direction="rtl" font-size="11" fill="var(--muted)">${ar}</text>
        </g>
      `;

      const arr = (d, c, tip) => `
        <path d="${d}" stroke="${c}" stroke-width="3" fill="none" class="flow-anim" marker-end="url(#flowArrow)" data-tip="${esc(tip)}"/>
      `;

      container.innerHTML = `
        <svg viewBox="0 0 620 330" width="100%" style="display:block;">
          <defs>
            <marker id="flowArrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8z" fill="var(--muted)"/>
            </marker>
          </defs>
          ${arr('M145 57 H235', 'var(--amber)', 'PV feeds the AC bus first')}
          ${arr('M310 84 V125', 'var(--text)', 'Bus supplies the building load')}
          ${arr('M385 57 H470', 'var(--green)', 'PV surplus → electrolyzer to make H₂')}
          ${arr('M535 84 V200', 'var(--green)', 'H₂ produced sent to pressurized storage tank')}
          ${arr('M470 245 H385', 'var(--violet)', 'Stored H₂ flows to fuel cell')}
          ${arr('M310 218 V180', 'var(--violet)', 'Fuel cell generates electricity when PV falls short')}
          ${arr('M145 245 C200 245 240 140 280 100', 'var(--blue)', 'Transformer covers the remainder (always connected base supply)')}
          
          ${node(15, 30, 'PV Array', 'الطاقة الشمسية', 'var(--amber)')}
          ${node(245, 30, 'AC Bus / EMS', 'لوحة التوزيع والتحكم', 'var(--text)')}
          ${node(470, 30, 'Electrolyzer', 'المحلل الكهربي (50kW)', 'var(--green)')}
          ${node(470, 205, 'H₂ Storage', 'خزان الهيدروجين (20kg)', 'var(--green)')}
          ${node(245, 125, 'Building Load', 'أحمال الفندق', 'var(--text)')}
          ${node(245, 218, 'Fuel Cell', 'خلية الوقود (30kW)', 'var(--violet)')}
          ${node(15, 218, 'Grid / Trafo', 'المحول / الشبكة (2x800kVA)', 'var(--blue)')}
          <text x="80" y="292" text-anchor="middle" font-size="11" fill="var(--muted)" data-tip="Unstorable PV surplus is exported (net metering) or curtailed">⇄ base supply · export surplus</text>
        </svg>
      `;
    }

    // =========================================================================
    // 4. FLOOR LOAD DISTRIBUTION BARS (WITH DIRECT INLINE EDITING)
    // =========================================================================
    drawLoadByFloor(containerId) {
      const container = document.getElementById(containerId);
      if (!container) return;

      const loads = this.store.get('loads') || [];
      const other = this.store.get('otherLoads') || [];
      const sheet = this.store.get('loadSheet') || {};
      const hasData = loads.some(r => r.kva != null && r.kva !== '');
      const n1 = v => (+v || 0).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

      let html = '';
      if (!hasData) {
        html += `
          <div class="banner blue" style="margin-bottom:12px;">
            No per-floor values loaded yet. Fill the kVA fields below from the summary sheet of the project's <b>LOAD ESTIMATION.xlsx</b>.
          </div>
        `;
      } else {
        const mx = Math.max(...loads.map(r => +r.kva || 0)) || 1;
        const W = Math.max(400, container.clientWidth || 640);
        const rh = 30;
        const Lx = 150;

        let svg = `<svg width="100%" viewBox="0 0 ${W} ${loads.length * rh + 10}">`;
        loads.forEach((r, i) => {
          const v = +r.kva || 0;
          const w = (W - Lx - 80) * v / mx;
          svg += `
            <g data-tip="${esc(r.floor + ': ' + v + ' kVA lighting & small power')}">
              <text class="lbl" x="4" y="${i * rh + 20}" fill="var(--text-pure)" font-weight="600" font-size="12">${esc(r.floor)}</text>
              <rect x="${Lx}" y="${i * rh + 6}" width="${Math.max(2, w)}" height="20" rx="5" fill="var(--green)"/>
              <text class="lbl" x="${Lx + w + 8}" y="${i * rh + 20}" fill="var(--green)" font-weight="800" font-size="12">${v} kVA</text>
            </g>
          `;
        });
        svg += `</svg>`;
        html += svg;

        const lspTotal = loads.reduce((a, r) => a + (+r.kva || 0), 0);
        const otherKva = other.reduce((a, r) => a + (+r.kva || 0), 0);
        const otherDemand = other.reduce((a, r) => a + (+r.demand || 0), 0);
        const lspDf = sheet.lspDf || 0.6;
        const lspDemand = lspTotal * lspDf;
        const connected = lspTotal + otherKva;
        const demand = lspDemand + otherDemand;
        const div = sheet.diversity || 1.1;
        const md = sheet.md || this.store.get('loadKpis.md');
        const designMd = sheet.designMd || this.store.get('loadKpis.designMd');

        const totEl = document.getElementById('floor-loads-total');
        if (totEl) totEl.innerHTML = `Σ ${n1(lspTotal)} kVA connected · ${n1(lspDemand)} kVA at the ${lspDf} factor`;

        html += `
          <div style="margin-top:16px; overflow-x:auto;">
            <table style="width:100%;">
              <thead>
                <tr><th>Floor</th><th>Area m²</th><th>VA/m² (lighting + small power)</th><th>Connected kVA</th></tr>
              </thead>
              <tbody>
                ${loads.map(r => `<tr><td>${esc(r.floor)}</td><td>${r.area != null ? esc(r.area) : ''}</td><td>${r.vaLight != null ? esc(r.vaLight) + ' + ' + esc(r.vaSp) : ''}</td><td>${(+r.kva || 0).toFixed(2)}</td></tr>`).join('')}
                <tr style="font-weight:800;"><td>Σ lighting &amp; small power</td><td></td><td>× ${lspDf} diversity</td><td>${lspTotal.toFixed(2)}</td></tr>
              </tbody>
            </table>
          </div>

          <div class="small muted" style="margin-top:18px; margin-bottom:6px;">Other loads: everything that is not lighting or small power (HVAC, kitchen, laundry, water heaters, lifts, pumps, facade, UPS).</div>
          <div style="overflow-x:auto;">
            <table style="width:100%;">
              <thead>
                <tr><th>Other load</th><th>Connected kVA</th><th>DF</th><th>Demand kVA</th></tr>
              </thead>
              <tbody>
                ${other.map(r => `<tr><td>${esc(r.type)}</td><td>${r.kva}</td><td>${r.df}</td><td>${r.demand}</td></tr>`).join('')}
                <tr style="font-weight:800;"><td>Σ other loads</td><td>${n1(otherKva)}</td><td>own</td><td>${n1(otherDemand)}</td></tr>
              </tbody>
            </table>
          </div>

          <div class="small muted" style="margin-top:10px;">
            <b>The roll-up, from load sheet E-CALC-001.</b> Lighting &amp; small power ${n1(lspTotal)} kVA × ${lspDf} = ${n1(lspDemand)} kVA demand; other loads ${n1(otherKva)} kVA connected → ${n1(otherDemand)} kVA demand. Total connected ${n1(connected)} kVA; total demand ${n1(demand)} kVA; MD = ${n1(demand)} ÷ ${div} = <b>${md} kVA</b>; design MD × 1.20 = <b>${designMd} kVA</b>. HVAC, kitchen, laundry, the water heaters and the PV roof plant are in the second table, so nothing is counted twice.
          </div>
        `;
      }

      // Inline Inputs for Floor kVA
      if (window.SGB_EDIT_ENABLED) html += `
        <div style="margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--line);">
          <div class="small muted" style="margin-bottom: 8px; font-weight: 600;">Edit floor loads directly (kVA):</div>
          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 8px;">
            ${loads.map((r, i) => `
              <label class="small" style="display:flex; flex-direction:column; gap:2px;">
                <span style="color:var(--muted);">${esc(r.floor)}</span>
                <input type="number" step="any" min="0" value="${r.kva ?? ''}" placeholder="kVA" style="padding:4px 8px; font-size:12px; background:var(--bg); border:1px solid var(--line); border-radius:6px; color:var(--text);" onchange="window.SGBStore.set('loads.${i}.kva', this.value === '' ? null : +this.value); window.SGBCharts.drawLoadByFloor('${containerId}');">
              </label>
            `).join('')}
          </div>
        </div>
      `;

      container.innerHTML = html;
    }

    // =========================================================================
    // 5. 5×5 RISK MATRIX HEATMAP
    // =========================================================================
    drawRiskHeatmap(containerId) {
      const container = document.getElementById(containerId);
      if (!container) return;

      const risks = this.store.get('risks') || [];
      const getColor = score => {
        if (score >= 15) return 'rgba(239, 68, 68, 0.55)';
        if (score >= 8) return 'rgba(245, 158, 11, 0.45)';
        return 'rgba(34, 197, 94, 0.35)';
      };

      let h = '';
      for (let L = 5; L >= 1; L--) {
        h += `<div class="ax">${L}</div>`;
        for (let I = 1; I <= 5; I++) {
          const score = L * I;
          const matchingRisks = risks.filter(r => +r.L === L && +r.I === I);
          h += `
            <div class="cell" style="background:${getColor(score)}" data-tip="Likelihood ${L} × Impact ${I} = ${score} (${matchingRisks.length} risks)">
              ${matchingRisks.map(r => `
                <span class="chip" data-tip="${esc(r.id + ': ' + r.title + '\nScore: ' + score + (r.draft ? ' (Draft)' : ''))}">${r.id}</span>
              `).join('')}
            </div>
          `;
        }
      }

      h += `<div></div>` + [1, 2, 3, 4, 5].map(i => `<div class="ax">${i}</div>`).join('');
      container.innerHTML = h + `<div class="small muted" style="grid-column: 1 / -1; margin-top: 6px; text-align: center;">↑ Likelihood (1–5) &nbsp;·&nbsp; → Impact (1–5)</div>`;
    }

    // =========================================================================
    // 6. TEAM WORKLOAD BARS (WITH SAME-DAY WARNINGS)
    // =========================================================================
    drawTeamWorkload(containerId, selectedMember = '') {
      const container = document.getElementById(containerId);
      if (!container) return;

      const team = this.store.get('team') || [];
      const tasks = this.store.get('tasks') || [];

      const rows = team.map(m => m.id).filter(id => !selectedMember || id === selectedMember);
      if (!selectedMember) rows.push('Unassigned');

      const counts = rows.map(r => {
        const tList = tasks.filter(t => (r === 'Unassigned' ? !t.owner : t.owner === r));
        return [r, tList];
      });

      const maxCount = Math.max(1, ...counts.map(c => c[1].length));
      const W = Math.max(480, container.clientWidth || 900);
      const L = 110;
      const rh = 32;

      let svg = `<svg width="100%" viewBox="0 0 ${W} ${rows.length * rh + 20}">`;
      counts.forEach(([r, tList], i) => {
        const y = i * rh + 6;
        const w = (W - L - 60) * tList.length / maxCount;
        const isOver = tList.length >= 4;
        const color = r === 'Unassigned' ? 'var(--grey)' : isOver ? 'var(--red)' : 'var(--blue)';

        const tip = `${r}: ${tList.length} task(s)\n` + tList.map(t => `• ${t.id} - ${t.name} (${t.bFinish || 'no date'})`).join('\n');

        svg += `
          <g data-tip="${esc(tip)}">
            <text class="lbl" x="6" y="${y + 18}" font-weight="700" fill="var(--text-pure)">${r}</text>
            <rect x="${L}" y="${y}" width="${Math.max(3, w)}" height="22" rx="6" fill="${color}"/>
            <text x="${L + w + 8}" y="${y + 16}" class="lbl" font-weight="800" fill="var(--text-pure)">${tList.length}</text>
          </g>
        `;
      });
      svg += `</svg>`;

      container.innerHTML = `
        ${svg}
        <div class="legend" style="margin-top: 8px;">
          <span><i style="background:var(--blue)"></i>Assigned</span>
          <span><i style="background:var(--red)"></i>4+ Tasks (High Workload)</span>
          <span><i style="background:var(--grey)"></i>Unassigned</span>
        </div>
      `;
    }
  }

  window.ChartsEngine = ChartsEngine;
})(window);
