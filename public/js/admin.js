import { api, el, statCard, emptyRow, showError } from './api.js';
import { requestsPanel } from './staff.js';
import { officesPanel, requirementsPanel, usersPanel } from './admin-manage.js';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'requests', label: 'Requests' },
  { id: 'offices', label: 'Offices' },
  { id: 'requirements', label: 'Requirements' },
  { id: 'users', label: 'Users' },
];

export async function render(app, user) {
  const content = el('div', { class: 'tab-content' });
  const buttons = TABS.map((t) => el('button', {
    type: 'button', class: 'tab', role: 'tab', id: `tab-${t.id}`,
    'aria-selected': 'false', 'aria-controls': 'admin-panel',
    onclick: () => select(t.id),
  }, t.label));

  const tabBar = el('div', { class: 'tabs admin-tabs', role: 'tablist', 'aria-label': 'Admin sections' }, buttons);
  tabBar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = buttons.indexOf(document.activeElement);
    if (i < 0) return;
    const next = buttons[(i + (e.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length];
    next.focus();
    next.click();
  });

  content.id = 'admin-panel';
  content.setAttribute('role', 'tabpanel');

  app.replaceChildren(
    el('div', { class: 'page-head' }, el('div', {},
      el('h1', {}, 'Administration'),
      el('p', { class: 'muted' }, 'Monitor clearance progress and manage offices, requirements and accounts'))),
    tabBar,
    content);

  async function select(id) {
    buttons.forEach((b) => b.setAttribute('aria-selected', String(b.id === `tab-${id}`)));
    content.setAttribute('aria-labelledby', `tab-${id}`);
    content.replaceChildren(el('div', { class: 'loading' }, 'Loading…'));
    try {
      content.replaceChildren(await panelFor(id, user));
    } catch (err) {
      showError(content, err);
    }
  }

  select('overview');
}

async function panelFor(id, user) {
  switch (id) {
    case 'overview': return overview();
    case 'requests': {
      const rows = (await api('clearances.php')).clearances;
      return requestsPanel({
        showOffice: true, initialRows: rows,
        fetchRows: async () => (await api('clearances.php')).clearances,
      });
    }
    case 'offices': return officesPanel();
    case 'requirements': return requirementsPanel();
    case 'users': return usersPanel(user);
    default: return el('div');
  }
}

async function overview() {
  const { stats, progress } = await api('clearances.php');

  const statsRow = el('div', { class: 'stats' },
    statCard(stats.students, 'Students'),
    statCard(stats.cleared_students, 'Fully cleared'),
    statCard(stats.pending, 'Pending review'),
    statCard(stats.approved, 'Approved'),
    statCard(stats.rejected, 'Rejected'),
    statCard(stats.requirements, 'Active requirements'));

  const search = el('input', {
    type: 'search', placeholder: 'Search student name or number', 'aria-label': 'Search students',
    oninput: () => draw(),
  });
  const filter = el('select', { 'aria-label': 'Filter by clearance', onchange: () => draw() },
    el('option', { value: '' }, 'All students'),
    el('option', { value: 'cleared' }, 'Fully cleared'),
    el('option', { value: 'progress' }, 'In progress'));
  const count = el('span', { class: 'count muted' });
  const tbody = el('tbody');
  const cols = 4;

  function draw() {
    const q = search.value.trim().toLowerCase();
    const f = filter.value;
    const shown = progress.filter((p) => {
      if (f === 'cleared' && !p.cleared) return false;
      if (f === 'progress' && p.cleared) return false;
      if (!q) return true;
      return [p.full_name, p.student_no].some((v) => v && String(v).toLowerCase().includes(q));
    });
    count.textContent = `${shown.length} of ${progress.length}`;
    if (!shown.length) {
      tbody.replaceChildren(emptyRow(cols, progress.length ? 'No students match your filters.' : 'No students registered yet.'));
      return;
    }
    tbody.replaceChildren(...shown.map(progressRow));
  }
  draw();

  const table = el('div', { class: 'card' },
    el('div', { class: 'card-head' }, el('h2', {}, 'Student progress'), count),
    el('div', { class: 'toolbar' }, search, filter),
    el('div', { class: 'table-wrap' }, el('table', {},
      el('thead', {}, el('tr', {}, ['Student', 'Progress', 'Breakdown', 'Clearance'].map((h) => el('th', { scope: 'col' }, h)))),
      tbody)));

  return el('div', {}, statsRow, table);
}

function progressRow(p) {
  const total = Number(p.total) || 0;
  const approved = Number(p.approved) || 0;
  const percent = total ? Math.round((approved / total) * 100) : 0;
  const status = p.cleared
    ? el('span', { class: 'pill pill-approved' }, 'Cleared')
    : el('span', { class: 'pill pill-pending' }, 'In progress');

  return el('tr', {},
    el('td', {}, el('div', { class: 'req-title' }, p.full_name), el('div', { class: 'mono muted' }, p.student_no || '—')),
    el('td', {},
      el('div', { class: 'progress progress-sm', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': percent,
        'aria-label': `${p.full_name} progress` },
      el('div', { class: 'progress-bar', style: `width: ${percent}%` })),
      el('div', { class: 'count muted' }, `${approved} of ${total} · ${percent}%`)),
    el('td', { class: 'small muted' }, `${p.pending} pending · ${p.rejected} rejected`),
    el('td', {}, status));
}
