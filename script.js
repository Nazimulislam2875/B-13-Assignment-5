/* GitHub Issues Tracker — script.js */

const API = 'https://phi-lab-server.vercel.app/api/v1/lab';
const CREDS = { username: 'admin', password: 'admin123' };

let allIssues = [];


function extractData(json) {
  if (json && Array.isArray(json.data)) return json.data;
  if (json && json.data) return [json.data];
  if (Array.isArray(json)) return json;
  return [];
}


function getState(issue) {
  const s = (issue.status || issue.state || '').toLowerCase().trim();
  return s === 'closed' ? 'closed' : 'open';
}


function formatDate(d) {
  if (!d) return 'N/A';
  return new Date(d).toLocaleDateString('en-US', {
    month: 'numeric', day: 'numeric', year: 'numeric'
  });
}


function buildLabels(issue) {
  let labels = [];
  if (Array.isArray(issue.labels)) {
    labels = issue.labels.map(l => typeof l === 'string' ? l : l.name).filter(Boolean);
  } else if (issue.label) {
    labels = typeof issue.label === 'string' ? [issue.label] : issue.label;
  }
  if (!labels.length) return '';

  return labels.map(l => {
    const lw = l.toLowerCase();
    let cls = 'lbl-default';
    if (lw.includes('bug')) { cls = 'lbl-bug'; }
    else if (lw.includes('help')) { cls = 'lbl-help'; }
    else if (lw.includes('enhanc')) { cls = 'lbl-enhance'; }
    else if (lw.includes('doc')) { cls = 'lbl-doc'; }
    else if (lw.includes('good')) { cls = 'lbl-good'; }
    return `<span class="lbl ${cls}">${l}</span>`;
  }).join('');
}


function handleLogin() {
  const u = document.getElementById('inp-username')?.value.trim();
  const p = document.getElementById('inp-password')?.value.trim();
  const err = document.getElementById('login-error');

  if (!u || !p) {
    err.classList.remove('hidden');
    err.textContent = '⚠️ Please enter username and password.';
    setTimeout(() => err.classList.add('hidden'), 3000);
    return;
  }

  if (u === CREDS.username && p === CREDS.password) {

    sessionStorage.setItem('auth', '1');
    window.location.href = 'dashboard.html';
  } else {
    err.classList.remove('hidden');
    err.textContent = '❌ Invalid username or password. Please try again.';
    setTimeout(() => err.classList.add('hidden'), 3000);
  }
}

function handleLogout() {
  sessionStorage.removeItem('auth');
  window.location.href = 'index.html';
}


document.addEventListener('DOMContentLoaded', () => {


  const pw = document.getElementById('inp-password');
  if (pw) pw.addEventListener('keydown', e => { if (e.key === 'Enter') handleLogin(); });


  const grid = document.getElementById('cards-grid');
  if (grid) {

    if (!sessionStorage.getItem('auth')) {
      window.location.href = 'index.html';
      return;
    }
    loadIssues();
  }


  document.getElementById('modal-overlay')?.addEventListener('click', e => {
    if (e.target.id === 'modal-overlay') closeModal();
  });
});


async function loadIssues() {
  showLoading(true);
  showGrid(false);
  showEmpty(false);

  try {
    const res = await fetch(`${API}/issues`);
    const json = await res.json();
    allIssues = extractData(json);
    updateStats();
    renderCards(allIssues);
  } catch (err) {
    console.error('Failed to load issues:', err);
    showEmpty(true);
  } finally {
    showLoading(false);
  }
}


async function loadSingleIssue(id) {
  try {
    const res = await fetch(`${API}/issue/${id}`);
    const json = await res.json();

    if (json.data) return Array.isArray(json.data) ? json.data[0] : json.data;
    return json;
  } catch (err) {
    console.error('Failed to load issue:', err);
    return null;
  }
}


function renderCards(issues) {
  const grid = document.getElementById('cards-grid');
  showEmpty(false);

  if (!issues || issues.length === 0) {
    showGrid(false);
    showEmpty(true);
    return;
  }

  grid.innerHTML = '';
  showGrid(true);

  issues.forEach(issue => {
    const isOpen = getState(issue) === 'open';
    const priority = (issue.priority || 'low').toLowerCase();
    const author = issue.author || issue.user?.login || 'unknown';
    const date = formatDate(issue.createdAt || issue.created_at);
    const iconSrc = isOpen ? 'assets/Open-Status.png' : 'assets/Closed-Status.png';

    const card = document.createElement('div');

    card.className = `issue-card ${isOpen ? 'open' : 'closed'}`;
    card.onclick = () => openModal(issue.id || issue.number);

    card.innerHTML = `
      <!-- Card Top: status icon + priority -->
      <div class="flex items-center justify-between mb-3">
        <img src="${iconSrc}" class="w-5 h-5" alt="${isOpen ? 'Open' : 'Closed'}" />
        <span class="p-badge p-${priority}">${priority.toUpperCase()}</span>
      </div>

      <!-- Title -->
      <p class="card-title">${issue.title || 'No Title'}</p>

      <!-- Description -->
      <p class="card-desc">${issue.description || issue.body || ''}</p>

      <!-- Labels -->
      <div class="flex flex-wrap gap-1 mb-3">${buildLabels(issue)}</div>

      <!-- Footer: author + date -->
      <div class="border-t border-gray-100 pt-2 mt-auto text-xs text-gray-400 flex flex-col gap-0.5">
        <span>#${issue.id || ''} by ${author}</span>
        <span>${date}</span>
      </div>
    `;

    grid.appendChild(card);
  });
}

function switchTab(tab) {

  ['all', 'open', 'closed'].forEach(t => {
    document.getElementById(`tab-${t}`)?.classList.remove('active');
  });

  document.getElementById(`tab-${tab}`)?.classList.add('active');

  showLoading(true);
  showGrid(false);
  showEmpty(false);

  setTimeout(() => {
    let filtered = allIssues;

    if (tab === 'open') {
      filtered = allIssues.filter(i => getState(i) === 'open');
    } else if (tab === 'closed') {
      filtered = allIssues.filter(i => getState(i) === 'closed');
    }


    showLoading(false);

    const countEl = document.getElementById('issue-count');
    if (countEl) countEl.textContent = `${filtered.length} Issues`;
    renderCards(filtered);
  }, 300);
}


function updateStats(displayCount = null) {
  const openCount = allIssues.filter(i => getState(i) === 'open').length;
  const closedCount = allIssues.filter(i => getState(i) === 'closed').length;


  const showCount = displayCount !== null ? displayCount : allIssues.length;

  const countEl = document.getElementById('issue-count');
  if (countEl) countEl.textContent = `${showCount} Issues`;

  const openEl = document.getElementById('open-count');
  if (openEl) openEl.textContent = openCount;

  const closedEl = document.getElementById('closed-count');
  if (closedEl) closedEl.textContent = closedCount;
}


async function handleSearch() {
  const q = document.getElementById('search-input')?.value.trim();


  if (!q) {
    const countEl = document.getElementById('issue-count');
    if (countEl) countEl.textContent = `${allIssues.length} Issues`;
    renderCards(allIssues);
    return;
  }

  showLoading(true);
  showGrid(false);
  showEmpty(false);

  try {
    const res = await fetch(`${API}/issues/search?q=${encodeURIComponent(q)}`);
    const json = await res.json();
    const results = json.data || (Array.isArray(json) ? json : []);
    showLoading(false);
    const countEl = document.getElementById('issue-count');
    if (countEl) countEl.textContent = `${results.length} Issues`;
    renderCards(results);
  } catch (err) {
    console.error('Search failed:', err);
    showLoading(false);
    showEmpty(true);
  }
}


async function openModal(id) {
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('hidden');
  overlay.classList.add('flex');
  document.body.style.overflow = 'hidden';


  document.getElementById('modal-title').textContent = 'Loading...';
  document.getElementById('modal-status-pill').innerHTML = '';
  document.getElementById('modal-meta').textContent = '';
  document.getElementById('modal-labels').innerHTML = '';
  document.getElementById('modal-desc').textContent = '';
  document.getElementById('modal-assignee').textContent = '—';
  document.getElementById('modal-priority').innerHTML = '';


  const issue = await loadSingleIssue(id);
  if (!issue) {
    document.getElementById('modal-title').textContent = 'Failed to load issue.';
    return;
  }

  const isOpen = getState(issue) === 'open';
  const priority = (issue.priority || 'low').toLowerCase();
  const author = issue.author || issue.user?.login || 'Unknown';
  const date = formatDate(issue.createdAt || issue.created_at);
  const assignee = typeof issue.assignee === 'string'
    ? issue.assignee
    : (issue.assignee?.login || author);


  document.getElementById('modal-title').textContent = issue.title || 'No Title';

  document.getElementById('modal-status-pill').innerHTML = isOpen
    ? `<span class="pill-open">Opened</span>`
    : `<span class="pill-closed">Closed</span>`;

  document.getElementById('modal-meta').textContent =
    `• Opened by ${author} • ${date}`;

  document.getElementById('modal-labels').innerHTML = buildLabels(issue);
  document.getElementById('modal-desc').textContent = issue.description || issue.body || 'No description provided.';
  document.getElementById('modal-assignee').textContent = assignee || '—';


  const pClass = { high: 'mp-high', medium: 'mp-medium', low: 'mp-low' };
  document.getElementById('modal-priority').innerHTML =
    `<span class="${pClass[priority] || 'mp-low'}">${priority.toUpperCase()}</span>`;
}

function closeModal() {
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.add('hidden');
  overlay.classList.remove('flex');
  document.body.style.overflow = '';
}


function showLoading(show) {
  const el = document.getElementById('loading');
  if (el) el.style.display = show ? 'flex' : 'none';
}


function showGrid(show) {
  const el = document.getElementById('cards-grid');
  if (!el) return;
  if (show) { el.classList.remove('hidden'); el.style.display = 'grid'; }
  else { el.classList.add('hidden'); el.style.display = 'none'; }
}


function showEmpty(show) {
  const el = document.getElementById('empty-state');
  if (!el) return;
  if (show) { el.classList.remove('hidden'); el.style.display = 'flex'; }
  else { el.classList.add('hidden'); el.style.display = 'none'; }
}
