/**
 * Smart Green Building — Graduation Project Web Application
 * Live Editing Engine & Data Binding Controller
 * Enforces Frozen Baselines, Live DAX Recalculations, & Modals
 */

(function (window) {
  'use strict';

  class EditEngine {
    constructor(store) {
      this.store = store;
      this.isEditMode = false;
      this.initEvents();
    }

    initEvents() {
      // Toggle edit mode
      const editBtn = document.getElementById('bEdit');
      if (editBtn) {
        editBtn.addEventListener('click', () => this.toggleEditMode());
      }

      // Delegate inline contenteditable blur
      document.addEventListener('blur', (e) => {
        const el = e.target.closest('[data-bind]');
        if (!el || !this.isEditMode) return;

        const path = el.dataset.bind;
        let val = el.innerText.trim();

        const currentVal = this.store.get(path);
        if (typeof currentVal === 'number' && val !== '' && !isNaN(val)) {
          val = Number(val);
        }

        if (val !== currentVal) {
          this.store.set(path, val);
          el.classList.toggle('empty', val === '');
          window.SGBApp.showToast(`Updated ${path.split('.').pop()}`);
          
          // Trigger view re-renders if KPI or meta changed
          if (/^(kpiOverride|loadKpis|meta\.submission)/.test(path)) {
            window.SGBApp.renderActivePage();
          }
        }
      }, true);
    }

    toggleEditMode(forceState = null) {
      this.isEditMode = forceState !== null ? forceState : !this.isEditMode;
      document.body.classList.toggle('edit', this.isEditMode);

      const editBtn = document.getElementById('bEdit');
      if (editBtn) {
        editBtn.classList.toggle('active-edit', this.isEditMode);
        editBtn.innerHTML = this.isEditMode
          ? '<span>✔ Done Editing</span>'
          : '<span>✎ Edit Mode</span>';
      }

      // Update contenteditable attribute on all bound elements
      document.querySelectorAll('[data-bind]').forEach(el => {
        el.contentEditable = this.isEditMode ? 'true' : 'false';
      });

      window.SGBApp.renderActivePage();
      window.SGBApp.showToast(this.isEditMode ? 'Edit Mode ON: Click any highlighted field' : 'Edit Mode OFF');
    }

    // =========================================================================
    // TASK MODAL & INLINE MANAGEMENT
    // =========================================================================
    openAddTaskModal() {
      const modal = document.getElementById('task-edit-modal');
      const form = document.getElementById('task-modal-form');
      const title = document.getElementById('task-modal-title');
      const deleteBtn = document.getElementById('task-modal-btn-delete');
      if (!modal || !form) return;

      form.reset();
      document.getElementById('task-modal-id-hidden').value = '';
      if (title) title.textContent = 'Add Project Task · إضافة مهمة جديدة';
      if (deleteBtn) deleteBtn.style.display = 'none';

      // Pre-select next task ID
      const tasks = this.store.get('tasks') || [];
      const nextNum = tasks.length + 1;
      const idInput = document.getElementById('task-field-id');
      idInput.value = 'T' + String(nextNum).padStart(2, '0');
      idInput.disabled = false;
      document.getElementById('task-field-bStart').disabled = false;
      document.getElementById('task-field-bFinish').disabled = false;

      modal.classList.add('active');
    }

    openEditTaskModal(taskId) {
      const tasks = this.store.get('tasks') || [];
      const task = tasks.find(t => t.id === taskId);
      if (!task) return;

      const modal = document.getElementById('task-edit-modal');
      const title = document.getElementById('task-modal-title');
      const deleteBtn = document.getElementById('task-modal-btn-delete');
      if (!modal) return;

      if (title) title.textContent = `Edit Task: ${task.id} - ${task.name}`;

      document.getElementById('task-modal-id-hidden').value = task.id;
      const idInput = document.getElementById('task-field-id');
      idInput.value = task.id;
      idInput.disabled = false; // Fully unlocked
      document.getElementById('task-field-name').value = task.name || '';
      document.getElementById('task-field-nameAr').value = task.nameAr || '';
      document.getElementById('task-field-phase').value = task.phase || 'A · Concept';
      document.getElementById('task-field-owner').value = task.owner || '';
      
      // All dates fully editable - no freezing
      const bStartInput = document.getElementById('task-field-bStart');
      const bFinishInput = document.getElementById('task-field-bFinish');
      bStartInput.value = task.bStart || '';
      bFinishInput.value = task.bFinish || '';
      bStartInput.disabled = false;
      bFinishInput.disabled = false;

      // Progress updates
      document.getElementById('task-field-uStart').value = task.uStart || '';
      document.getElementById('task-field-uFinish').value = task.uFinish || '';
      document.getElementById('task-field-pct').value = task.pct != null ? task.pct : '';
      document.getElementById('task-field-reported').value = task.reported || '';
      document.getElementById('task-field-note').value = task.note || '';

      // Configure delete button inside modal
      if (deleteBtn) {
        deleteBtn.style.display = 'inline-flex';
        deleteBtn.onclick = () => {
          if (!confirm(`Delete task ${task.id} from the project?`)) return;
          modal.classList.remove('active');
          this.deleteTask(task.id);
        };
      }

      modal.classList.add('active');
    }

    saveTaskFromModal() {
      const hiddenId = document.getElementById('task-modal-id-hidden').value;
      const id = document.getElementById('task-field-id').value.trim();
      const name = document.getElementById('task-field-name').value.trim();
      const nameAr = document.getElementById('task-field-nameAr').value.trim();
      const phase = document.getElementById('task-field-phase').value;
      const owner = document.getElementById('task-field-owner').value;
      const bStart = document.getElementById('task-field-bStart').value;
      const bFinish = document.getElementById('task-field-bFinish').value;
      const uStart = document.getElementById('task-field-uStart').value;
      const uFinish = document.getElementById('task-field-uFinish').value;
      const pctVal = document.getElementById('task-field-pct').value;
      const reported = document.getElementById('task-field-reported').value;
      const note = document.getElementById('task-field-note').value.trim();

      if (!name) {
        alert('Please enter a task name.');
        return;
      }

      let tasks = this.store.get('tasks') || [];
      const pct = pctVal === '' ? null : Math.max(0, Math.min(100, Number(pctVal)));

      if (hiddenId) {
        // Update existing task
        const idx = tasks.findIndex(t => t.id === hiddenId);
        if (idx !== -1) {
          tasks[idx].id = id || hiddenId;
          tasks[idx].name = name;
          tasks[idx].nameAr = nameAr;
          tasks[idx].phase = phase;
          tasks[idx].owner = owner;
          tasks[idx].bStart = bStart;
          tasks[idx].bFinish = bFinish;
          tasks[idx].uStart = uStart;
          tasks[idx].uFinish = uFinish;
          tasks[idx].pct = pct;
          tasks[idx].reported = reported;
          tasks[idx].note = note;
        }
      } else {
        // Add new task
        tasks.push({
          id: id || 'T' + String(tasks.length + 1).padStart(2, '0'),
          name,
          nameAr,
          phase,
          owner,
          bStart,
          bFinish,
          uStart,
          uFinish,
          pct,
          reported,
          note
        });
      }

      this.store.set('tasks', tasks);
      document.getElementById('task-edit-modal').classList.remove('active');
      window.SGBApp.renderActivePage();
      window.SGBApp.showToast(hiddenId ? `Task ${id || hiddenId} updated` : 'New task added');
    }

    quickAddTask() {
      const tasks = this.store.get('tasks') || [];
      const nextNum = tasks.length + 1;
      const newId = 'T' + String(nextNum).padStart(2, '0');
      const today = new Date().toISOString().split('T')[0];

      const newTask = {
        id: newId,
        name: `New Engineering Task ${nextNum}`,
        nameAr: `مهمة هندسية جديدة ${nextNum}`,
        phase: 'A · Calculations',
        owner: 'M01',
        bStart: today,
        bFinish: today,
        uStart: today,
        uFinish: today,
        pct: 0,
        reported: 'In progress',
        note: ''
      };

      tasks.push(newTask);
      this.store.set('tasks', tasks);
      window.SGBApp.renderActivePage();
      window.SGBApp.showToast(`Task ${newId} created - click to edit`);
    }

    deleteTask(taskId) {
      let tasks = this.store.get('tasks') || [];
      const target = tasks.find(t => t.id === taskId);
      if (!target) return;

      const deletedIndex = tasks.findIndex(t => t.id === taskId);
      tasks = tasks.filter(t => t.id !== taskId);
      this.store.set('tasks', tasks);
      window.SGBApp.renderActivePage();

      if (window.SGBApp.showToastWithUndo) {
        window.SGBApp.showToastWithUndo(`Task ${taskId} removed`, () => {
          let current = this.store.get('tasks') || [];
          current.splice(deletedIndex, 0, target);
          this.store.set('tasks', current);
          window.SGBApp.renderActivePage();
          window.SGBApp.showToast(`Restored task ${taskId}`);
        });
      } else {
        window.SGBApp.showToast(`Task ${taskId} removed`);
      }
    }

    // =========================================================================
    // TEAM MEMBER EDIT MODAL
    // =========================================================================
    openEditTeamModal(memberId) {
      const team = this.store.get('team') || [];
      const member = team.find(m => m.id === memberId);
      if (!member) return;

      const modal = document.getElementById('team-edit-modal');
      const title = document.getElementById('team-modal-title');
      if (!modal) return;

      if (title) title.textContent = `Edit Team Member ${member.id}`;
      document.getElementById('team-field-id').value = member.id;
      document.getElementById('team-field-name').value = member.name || '';
      document.getElementById('team-field-role').value = member.role || '';

      modal.classList.add('active');
    }

    saveTeamFromModal() {
      const id = document.getElementById('team-field-id').value;
      const name = document.getElementById('team-field-name').value.trim();
      const role = document.getElementById('team-field-role').value.trim();
      const photoInput = document.getElementById('team-field-photo');

      const team = this.store.get('team') || [];
      const idx = team.findIndex(m => m.id === id);
      if (idx === -1) return;

      const finishSave = (photoDataUrl = null) => {
        team[idx].name = name;
        team[idx].role = role;
        if (photoDataUrl) team[idx].photo = photoDataUrl;
        this.store.set('team', team);
        document.getElementById('team-edit-modal').classList.remove('active');
        window.SGBApp.renderActivePage();
        window.SGBApp.showToast(`Member ${id} updated`);
      };

      if (photoInput && photoInput.files && photoInput.files[0]) {
        window.SGB_UTILS.readImageCompressed(photoInput.files[0], finishSave, 800, 0.85);
      } else {
        finishSave();
      }
    }

    // =========================================================================
    // RISK REGISTER MANAGEMENT
    // =========================================================================
    openAddRiskModal() {
      const modal = document.getElementById('risk-edit-modal');
      const form = document.getElementById('risk-modal-form');
      const title = document.getElementById('risk-modal-title');
      const delBtn = document.getElementById('risk-modal-btn-delete');
      if (!modal || !form) return;

      form.reset();
      document.getElementById('risk-modal-id-hidden').value = '';
      if (title) title.textContent = 'Add Project Risk · إضافة خطر جديد';
      if (delBtn) delBtn.style.display = 'none';

      const risks = this.store.get('risks') || [];
      document.getElementById('risk-field-id').value = 'R' + String(risks.length + 1).padStart(2, '0');
      modal.classList.add('active');
    }

    openEditRiskModal(riskId) {
      const risks = this.store.get('risks') || [];
      const risk = risks.find(r => r.id === riskId);
      if (!risk) return;

      const modal = document.getElementById('risk-edit-modal');
      const title = document.getElementById('risk-modal-title');
      const delBtn = document.getElementById('risk-modal-btn-delete');
      if (!modal) return;

      if (title) title.textContent = `Edit Risk: ${risk.id}`;
      document.getElementById('risk-modal-id-hidden').value = risk.id;
      document.getElementById('risk-field-id').value = risk.id;
      document.getElementById('risk-field-title').value = risk.title || '';
      document.getElementById('risk-field-cat').value = risk.category || 'Schedule';
      document.getElementById('risk-field-L').value = risk.L || 3;
      document.getElementById('risk-field-I').value = risk.I || 3;
      document.getElementById('risk-field-mitigation').value = risk.mitigation || '';
      document.getElementById('risk-field-owner').value = risk.owner || '';

      if (delBtn) {
        delBtn.style.display = 'inline-flex';
        delBtn.onclick = () => {
          if (!confirm(`Delete risk ${risk.id} from the register?`)) return;
          modal.classList.remove('active');
          this.deleteRisk(risk.id);
        };
      }

      modal.classList.add('active');
    }

    deleteRisk(riskId) {
      let risks = this.store.get('risks') || [];
      risks = risks.filter(r => r.id !== riskId);
      this.store.set('risks', risks);
      window.SGBApp.renderActivePage();
      window.SGBApp.showToast(`Risk ${riskId} deleted`);
    }

    addDecision() {
      const decisions = this.store.get('decisions') || [];
      const nextNum = decisions.length + 1;
      decisions.push({
        id: `D${String(nextNum).padStart(2, '0')}`,
        q: 'New Supervisor Consultation Question',
        qAr: 'استشارة هندسية جديدة مع المشرف',
        options: 'Options under technical evaluation',
        status: 'Open',
        answer: 'Pending advisor review directive'
      });
      this.store.set('decisions', decisions);
      window.SGBApp.renderActivePage();
      window.SGBApp.showToast('New decision row added');
    }

    deleteDecision(index) {
      const decisions = this.store.get('decisions') || [];
      if (index >= 0 && index < decisions.length) {
        decisions.splice(index, 1);
        this.store.set('decisions', decisions);
        window.SGBApp.renderActivePage();
        window.SGBApp.showToast('Decision removed');
      }
    }

    addDeliverable() {
      const deliverables = this.store.get('deliverables') || [];
      deliverables.push({
        category: 'Electrical Design',
        name: 'New Engineering Deliverable',
        task: 'T01',
        status: 'In progress',
        note: 'Click to edit deliverable details'
      });
      this.store.set('deliverables', deliverables);
      window.SGBApp.renderActivePage();
      window.SGBApp.showToast('New deliverable added');
    }

    deleteDeliverable(index) {
      const deliverables = this.store.get('deliverables') || [];
      if (index >= 0 && index < deliverables.length) {
        deliverables.splice(index, 1);
        this.store.set('deliverables', deliverables);
        window.SGBApp.renderActivePage();
        window.SGBApp.showToast('Deliverable removed');
      }
    }

    saveRiskFromModal() {
      const hiddenId = document.getElementById('risk-modal-id-hidden').value;
      const id = document.getElementById('risk-field-id').value.trim();
      const title = document.getElementById('risk-field-title').value.trim();
      const category = document.getElementById('risk-field-cat').value;
      const L = Math.max(1, Math.min(5, Number(document.getElementById('risk-field-L').value)));
      const I = Math.max(1, Math.min(5, Number(document.getElementById('risk-field-I').value)));
      const mitigation = document.getElementById('risk-field-mitigation').value.trim();
      const owner = document.getElementById('risk-field-owner').value.trim();

      if (!title) {
        alert('Please enter a risk description.');
        return;
      }

      const risks = this.store.get('risks') || [];
      if (hiddenId) {
        const idx = risks.findIndex(r => r.id === hiddenId);
        if (idx !== -1) {
          risks[idx].title = title;
          risks[idx].category = category;
          risks[idx].L = L;
          risks[idx].I = I;
          risks[idx].mitigation = mitigation;
          risks[idx].owner = owner;
          risks[idx].draft = false;
        }
      } else {
        risks.push({
          id: id || 'R' + String(risks.length + 1).padStart(2, '0'),
          title,
          category,
          L,
          I,
          mitigation,
          owner,
          draft: false
        });
      }

      this.store.set('risks', risks);
      document.getElementById('risk-edit-modal').classList.remove('active');
      window.SGBApp.renderActivePage();
      window.SGBApp.showToast(hiddenId ? `Risk ${hiddenId} updated` : 'New risk added');
    }

    // =========================================================================
    // GENERAL IMAGE HANDLING (HERO, LOGO, GENERAL GALLERY)
    // =========================================================================
    handleImageSlotUpload(key) {
      const fileInput = document.getElementById('fImg');
      if (!fileInput) return;

      fileInput.onchange = (e) => {
        const file = e.target.files[0];
        if (!file || !file.type.startsWith('image/')) return;

        window.SGB_UTILS.readImageCompressed(file, (dataUrl) => {
          const images = this.store.get('images') || {};
          images[key] = images[key] || { caption: key };
          images[key].src = dataUrl;
          this.store.set('images', images);
          window.SGBApp.renderActivePage();
          window.SGBApp.showToast(`Image ${key} updated`);
        });
        fileInput.value = '';
      };
      fileInput.click();
    }
  }

  window.EditEngine = EditEngine;
})(window);
