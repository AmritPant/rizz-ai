const CATEGORIES = [
  'Normal College/Office Days',
  'Home Casual',
  'Sports & Gym',
  'Formals',
  'Special Travel & Occasions',
];

const STYLE_CATALOG = [
  { name: 'Minimalist', emoji: '⚪', gradient: 'linear-gradient(135deg,#4b5563,#1f2937)' },
  { name: 'Old Money', emoji: '🎾', gradient: 'linear-gradient(135deg,#5c6b3f,#2f3a22)' },
  { name: 'Streetwear', emoji: '🧢', gradient: 'linear-gradient(135deg,#e11d48,#7c2d12)' },
  { name: 'Techwear', emoji: '⚙️', gradient: 'linear-gradient(135deg,#374151,#0f172a)' },
  { name: 'Y2K', emoji: '💿', gradient: 'linear-gradient(135deg,#ec4899,#8b5cf6)' },
  { name: 'Business Casual', emoji: '💼', gradient: 'linear-gradient(135deg,#2563eb,#1e3a8a)' },
  { name: 'Athleisure', emoji: '🏃', gradient: 'linear-gradient(135deg,#059669,#134e4a)' },
  { name: 'Bohemian', emoji: '🌾', gradient: 'linear-gradient(135deg,#b45309,#78350f)' },
  { name: 'Dark Academia', emoji: '📚', gradient: 'linear-gradient(135deg,#78350f,#1c1917)' },
  { name: 'Classic Preppy', emoji: '⛵', gradient: 'linear-gradient(135deg,#0ea5e9,#1e40af)' },
];

const app = document.getElementById('app');
const today = () => new Date().toISOString().slice(0, 10);

const state = {
  data: null,
  view: 'loading',
  onboarding: { step: 0, styles: [], moodboard: [], items: [] },
  modal: null, // { type: 'item'|'hunt'|'moodboard', ... }
};

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  if (res.status === 204) return null;
  return res.json();
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

async function init() {
  state.data = await api('/api/wardrobe');
  state.view = state.data.onboardingComplete ? 'dashboard' : 'onboarding';
  render();
}

function render() {
  if (state.view === 'onboarding') renderOnboarding();
  else renderDashboard();
  if (state.modal) renderModal();
}

/* ================= Onboarding ================= */

function renderOnboarding() {
  const steps = ['welcome', 'styles', 'moodboard', 'items'];
  const step = steps[state.onboarding.step];
  const dots = steps.map((_, i) =>
    `<div class="wizard-dot ${i === state.onboarding.step ? 'active' : ''}"></div>`
  ).join('');

  let body = '';
  if (step === 'welcome') body = welcomeStep();
  else if (step === 'styles') body = stylesStep();
  else if (step === 'moodboard') body = moodboardStep();
  else if (step === 'items') body = itemsStep();

  app.innerHTML = `<div class="wizard"><div class="wizard-steps">${dots}</div>${body}</div>`;
  attachOnboardingHandlers(step);
}

function welcomeStep() {
  return `
    <h1>Welcome to Rizz AI</h1>
    <p>Let's set up your style profile and closet so your daily outfit picks actually fit you.
    Takes about two minutes.</p>
    <div class="wizard-actions">
      <button class="btn-primary" data-next>Get started</button>
    </div>`;
}

function stylesStep() {
  const cards = STYLE_CATALOG.map((s) => `
    <div class="style-card ${state.onboarding.styles.includes(s.name) ? 'selected' : ''}"
         style="background:${s.gradient}" data-style="${s.name}">
      <div class="emoji">${s.emoji}</div>
      <div class="name">${s.name}</div>
    </div>`).join('');
  return `
    <h2>Pick your styles</h2>
    <p>Choose as many as fit — this shapes both daily picks and Hunt suggestions.</p>
    <div class="style-grid">${cards}</div>
    <div class="wizard-actions">
      <button class="btn-ghost" data-back>Back</button>
      <button class="btn-primary" data-next>Continue</button>
    </div>`;
}

function moodboardStep() {
  const tiles = state.onboarding.moodboard.map((url, i) => `
    <div class="moodboard-tile">
      <img src="${escapeHtml(url)}" onerror="this.parentElement.style.display='none'" />
      <button class="remove" data-remove-mood="${i}">×</button>
    </div>`).join('');
  return `
    <h2>Build a moodboard <span style="color:var(--text-dim); font-weight:400;">(optional)</span></h2>
    <p>Paste image links from Pinterest, Instagram, anywhere — a visual reference for your style.</p>
    <div class="moodboard-input">
      <input type="url" placeholder="https://... image link" id="mood-url" />
      <button class="btn-ghost" data-add-mood>Add</button>
    </div>
    <div class="moodboard-grid">${tiles}</div>
    <div class="wizard-actions">
      <button class="btn-ghost" data-back>Back</button>
      <button class="btn-primary" data-next>Continue</button>
    </div>`;
}

function itemsStep() {
  const rows = state.onboarding.items.map((it, i) => `
    <div class="item-list-row">
      <span>${escapeHtml(it.name)} · <span style="color:var(--text-dim)">${escapeHtml(it.category)}</span></span>
      <button class="btn-ghost btn-small" data-remove-item="${i}">Remove</button>
    </div>`).join('');
  return `
    <h2>Add your clothes</h2>
    <p>Add what you've got now — you can always add more later.</p>
    ${itemFormMarkup()}
    <div class="item-list">${rows}</div>
    <div class="wizard-actions">
      <button class="btn-ghost" data-back>Back</button>
      <button class="btn-primary" data-finish>Finish setup</button>
    </div>`;
}

function itemFormMarkup(item = {}) {
  const categoryOptions = CATEGORIES.map((c) =>
    `<option value="${c}" ${item.category === c ? 'selected' : ''}>${c}</option>`).join('');
  const statusOptions = ['Active', 'Wishlist', 'Retired'].map((s) =>
    `<option value="${s}" ${item.status === s ? 'selected' : ''}>${s}</option>`).join('');
  return `
    <form class="item-form" id="item-form">
      <div class="item-form-grid">
        <div class="field"><label>Name</label><input name="name" required value="${escapeHtml(item.name || '')}" /></div>
        <div class="field"><label>Category</label><select name="category">${categoryOptions}</select></div>
        <div class="field"><label>Purchase date</label><input type="date" name="purchaseDate" value="${escapeHtml(item.purchaseDate || '')}" /></div>
        <div class="field"><label>Last worn</label><input type="date" name="lastWorn" value="${escapeHtml(item.lastWorn || '')}" /></div>
        <div class="field"><label>Last cleaned</label><input type="date" name="lastCleaned" value="${escapeHtml(item.lastCleaned || '')}" /></div>
        <div class="field"><label>Clean method</label><input name="cleanMethod" value="${escapeHtml(item.cleanMethod || '')}" placeholder="wash / dry clean" /></div>
        <div class="field"><label>Wears since clean</label><input type="number" min="0" name="wearsSinceClean" value="${item.wearsSinceClean ?? 0}" /></div>
        <div class="field"><label>Status</label><select name="status">${statusOptions}</select></div>
      </div>
      <button type="submit" class="btn-ghost">${item.id ? 'Save changes' : 'Add item'}</button>
    </form>`;
}

function readItemForm(form) {
  const fd = new FormData(form);
  return {
    name: fd.get('name').trim(),
    category: fd.get('category'),
    purchaseDate: fd.get('purchaseDate') || '',
    lastWorn: fd.get('lastWorn') || '',
    lastCleaned: fd.get('lastCleaned') || '',
    cleanMethod: fd.get('cleanMethod') || '',
    wearsSinceClean: Number(fd.get('wearsSinceClean')) || 0,
    status: fd.get('status'),
  };
}

function attachOnboardingHandlers(step) {
  app.querySelector('[data-next]')?.addEventListener('click', () => {
    state.onboarding.step++;
    render();
  });
  app.querySelector('[data-back]')?.addEventListener('click', () => {
    state.onboarding.step--;
    render();
  });

  if (step === 'styles') {
    app.querySelectorAll('.style-card').forEach((card) => {
      card.addEventListener('click', () => {
        const s = card.dataset.style;
        const idx = state.onboarding.styles.indexOf(s);
        if (idx === -1) state.onboarding.styles.push(s);
        else state.onboarding.styles.splice(idx, 1);
        render();
      });
    });
  }

  if (step === 'moodboard') {
    app.querySelector('[data-add-mood]')?.addEventListener('click', () => {
      const input = app.querySelector('#mood-url');
      if (input.value.trim()) {
        state.onboarding.moodboard.push(input.value.trim());
        render();
      }
    });
    app.querySelectorAll('[data-remove-mood]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.onboarding.moodboard.splice(Number(btn.dataset.removeMood), 1);
        render();
      });
    });
  }

  if (step === 'items') {
    app.querySelector('#item-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const item = readItemForm(e.target);
      if (!item.name) return;
      state.onboarding.items.push(item);
      render();
    });
    app.querySelectorAll('[data-remove-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.onboarding.items.splice(Number(btn.dataset.removeItem), 1);
        render();
      });
    });
    app.querySelector('[data-finish]')?.addEventListener('click', async () => {
      state.data = await api('/api/onboarding', {
        method: 'POST',
        body: JSON.stringify(state.onboarding),
      });
      state.view = 'dashboard';
      render();
    });
  }
}

/* ================= Dashboard ================= */

function renderDashboard() {
  const { profile, items } = state.data;
  const chips = profile.styles.map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join('') || '<span class="chip">No styles set</span>';
  const mood = profile.moodboard.slice(0, 5).map((u) => `<img src="${escapeHtml(u)}" onerror="this.style.display='none'" />`).join('');

  const sections = CATEGORIES.map((cat) => {
    const catItems = items.filter((i) => i.category === cat);
    const cards = catItems.length
      ? `<div class="items-grid">${catItems.map(itemCardMarkup).join('')}</div>`
      : `<div class="empty-state">Nothing here yet.</div>`;
    return `
      <div class="category-section">
        <div class="category-header">
          <h2>${cat}</h2>
          <button class="btn-ghost btn-small" data-hunt="${escapeHtml(cat)}">Hunt for more</button>
        </div>
        ${cards}
      </div>`;
  }).join('');

  app.innerHTML = `
    <div class="dash-header">
      <div>
        <div style="color:var(--accent); font-weight:600; font-size:0.8rem; letter-spacing:0.04em; text-transform:uppercase; margin-bottom:4px;">Rizz AI</div>
        <h1>Your wardrobe</h1>
        <div class="chip-row">${chips}</div>
      </div>
      <div>
        <div class="mini-moodboard" data-edit-moodboard title="Edit moodboard" style="cursor:pointer">${mood}</div>
      </div>
    </div>
    <div style="margin-bottom:24px;">
      <button class="btn-primary" data-add-item>+ Add item</button>
    </div>
    ${sections}`;

  attachDashboardHandlers();
}

function itemCardMarkup(item) {
  return `
    <div class="card item-card">
      <span class="status-badge status-${item.status}">${item.status}</span>
      <div class="item-name">${escapeHtml(item.name)}</div>
      <div class="meta">Last worn: ${escapeHtml(item.lastWorn || '—')} · Last cleaned: ${escapeHtml(item.lastCleaned || '—')}</div>
      <div class="meta">Wears since clean: ${item.wearsSinceClean ?? 0}${item.cleanMethod ? ' · ' + escapeHtml(item.cleanMethod) : ''}</div>
      <div class="item-actions">
        <button class="btn-ghost btn-small" data-worn="${item.id}">Mark worn today</button>
        <button class="btn-ghost btn-small" data-cleaned="${item.id}">Mark cleaned</button>
        <button class="btn-ghost btn-small" data-edit="${item.id}">Edit</button>
        <button class="btn-danger btn-small" data-delete="${item.id}">Delete</button>
      </div>
    </div>`;
}

function attachDashboardHandlers() {
  app.querySelector('[data-add-item]').addEventListener('click', () => {
    state.modal = { type: 'item' };
    render();
  });
  app.querySelector('[data-edit-moodboard]').addEventListener('click', () => {
    state.modal = { type: 'moodboard' };
    render();
  });
  app.querySelectorAll('[data-hunt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.modal = { type: 'hunt', category: btn.dataset.hunt, result: null, loading: false, error: null };
      render();
    });
  });
  app.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = state.data.items.find((i) => i.id === btn.dataset.edit);
      state.modal = { type: 'item', item };
      render();
    });
  });
  app.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Delete this item?')) return;
      await api(`/api/items/${btn.dataset.delete}`, { method: 'DELETE' });
      state.data.items = state.data.items.filter((i) => i.id !== btn.dataset.delete);
      render();
    });
  });
  app.querySelectorAll('[data-worn]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const item = state.data.items.find((i) => i.id === btn.dataset.worn);
      const updated = await api(`/api/items/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ lastWorn: today(), wearsSinceClean: (item.wearsSinceClean || 0) + 1 }),
      });
      Object.assign(item, updated);
      render();
    });
  });
  app.querySelectorAll('[data-cleaned]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const item = state.data.items.find((i) => i.id === btn.dataset.cleaned);
      const updated = await api(`/api/items/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ lastCleaned: today(), wearsSinceClean: 0 }),
      });
      Object.assign(item, updated);
      render();
    });
  });
}

/* ================= Modal ================= */

function renderModal() {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `<div class="card modal">${modalBody()}</div>`;
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal();
  });
  app.appendChild(backdrop);
  attachModalHandlers();
}

function closeModal() {
  state.modal = null;
  render();
}

function modalBody() {
  const m = state.modal;
  if (m.type === 'item') {
    return `
      <div class="modal-header">
        <h2>${m.item ? 'Edit item' : 'Add item'}</h2>
        <button class="btn-ghost btn-small" data-close>Close</button>
      </div>
      ${itemFormMarkup(m.item || {})}`;
  }
  if (m.type === 'moodboard') {
    const tiles = state.data.profile.moodboard.map((url, i) => `
      <div class="moodboard-tile">
        <img src="${escapeHtml(url)}" onerror="this.parentElement.style.display='none'" />
        <button class="remove" data-remove-mood="${i}">×</button>
      </div>`).join('');
    return `
      <div class="modal-header">
        <h2>Moodboard</h2>
        <button class="btn-ghost btn-small" data-close>Close</button>
      </div>
      <div class="moodboard-input">
        <input type="url" placeholder="https://... image link" id="mood-url" />
        <button class="btn-ghost" data-add-mood>Add</button>
      </div>
      <div class="moodboard-grid">${tiles}</div>`;
  }
  if (m.type === 'hunt') {
    let resultsBlock = '';
    if (m.loading) {
      resultsBlock = `<div class="loading"><div class="spinner"></div> Searching the web for ${escapeHtml(m.category)} ideas — this can take up to a minute…</div>`;
    } else if (m.error) {
      resultsBlock = `<div class="error-box">${escapeHtml(m.error)}</div>`;
    } else if (m.result) {
      resultsBlock = `<div class="hunt-results">${m.result.suggestions.map((s) => `
        <div class="hunt-card">
          <div class="name">${escapeHtml(s.name)}</div>
          <p style="margin:4px 0;">${escapeHtml(s.description)}</p>
          ${s.whyItFits ? `<p style="margin:4px 0; color:var(--text-dim);">${escapeHtml(s.whyItFits)}</p>` : ''}
          <div class="price">${escapeHtml(s.estimatedPrice || '')}</div>
          ${/^https?:\/\//i.test(s.link) ? `<a href="${escapeHtml(s.link)}" target="_blank" rel="noopener">View item →</a>` : ''}
        </div>`).join('')}</div>`;
    }
    return `
      <div class="modal-header">
        <h2>Hunt: ${escapeHtml(m.category)}</h2>
        <button class="btn-ghost btn-small" data-close>Close</button>
      </div>
      <p>Claude will search the web for items matching your style in this category.</p>
      <div class="field">
        <label>Anything specific? (optional)</label>
        <textarea id="hunt-notes" rows="2" ${m.loading ? 'disabled' : ''}></textarea>
      </div>
      <button class="btn-primary" data-run-hunt ${m.loading ? 'disabled' : ''}>Search</button>
      ${resultsBlock}`;
  }
  return '';
}

function attachModalHandlers() {
  const m = state.modal;
  app.querySelector('[data-close]')?.addEventListener('click', closeModal);

  if (m.type === 'item') {
    app.querySelector('#item-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = readItemForm(e.target);
      if (!payload.name) return;
      if (m.item) {
        const updated = await api(`/api/items/${m.item.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        Object.assign(m.item, updated);
      } else {
        const created = await api('/api/items', { method: 'POST', body: JSON.stringify(payload) });
        state.data.items.push(created);
      }
      closeModal();
    });
  }

  if (m.type === 'moodboard') {
    app.querySelector('[data-add-mood]')?.addEventListener('click', async () => {
      const input = app.querySelector('#mood-url');
      if (!input.value.trim()) return;
      state.data.profile.moodboard = await api('/api/moodboard', {
        method: 'POST',
        body: JSON.stringify({ url: input.value.trim() }),
      });
      render();
    });
    app.querySelectorAll('[data-remove-mood]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        state.data.profile.moodboard = await api(`/api/moodboard/${btn.dataset.removeMood}`, { method: 'DELETE' });
        render();
      });
    });
  }

  if (m.type === 'hunt') {
    app.querySelector('[data-run-hunt]')?.addEventListener('click', async () => {
      const notes = app.querySelector('#hunt-notes').value.trim();
      state.modal = { ...m, loading: true, error: null, result: null };
      render();
      try {
        const result = await api('/api/hunt', {
          method: 'POST',
          body: JSON.stringify({ category: m.category, notes }),
        });
        state.modal = { ...state.modal, loading: false, result };
      } catch (err) {
        state.modal = { ...state.modal, loading: false, error: err.message };
      }
      render();
    });
  }
}

init();
