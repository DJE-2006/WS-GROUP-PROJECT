import { api, el, toast, pill, formatDate, openFormModal, statCard, emptyRow, showError } from './api.js';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

export function requestsPanel({ fetchRows, initialRows = [], showOffice = false, initialStatus = 'pending', onLoaded }) {
  let rows = initialRows;

  const search = el('input', {
    type: 'search', placeholder: 'Search student, number or requirement', 'aria-label': 'Search requests',
    oninput: () => draw(),
  });
  const status = el('select', { 'aria-label': 'Filter by status', onchange: () => draw(), value: initialStatus },
    STATUS_OPTIONS.map((o) => el('option', { value: o.value }, o.label)));
  const count = el('span', { class: 'count muted' });
  const tbody = el('tbody');

  const headers = ['Student', 'Requirement', showOffice ? 'Office' : null, 'Submitted', 'Status', 'Actions']
    .filter(Boolean).map((h) => el('th', { scope: 'col' }, h));

  const card = el('div', { class: 'card' },
    el('div', { class: 'card-head' }, el('h2', {}, 'Clearance requests'), count),
    el('div', { class: 'toolbar' }, search, status),
    el('div', { class: 'table-wrap' }, el('table', {}, el('thead', {}, el('tr', {}, headers)), tbody)));

  async function refresh() {
    try {
      rows = await fetchRows();
      if (onLoaded) onLoaded(rows);
      draw();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function draw() {
    const q = search.value.trim().toLowerCase();
    const s = status.value;
    const shown = rows.filter((r) => {
      if (s && r.status !== s) return false;
      if (!q) return true;
      return [r.student_name, r.student_no, r.requirement_title, r.office_name]
        .some((v) => v && String(v).toLowerCase().includes(q));
    });
    count.textContent = `${shown.length} of ${rows.length}`;
    const cols = headers.length;
    if (!shown.length) {
      tbody.replaceChildren(emptyRow(cols, rows.length ? 'No requests match your filters.' : 'No clearance requests yet.'));
      return;
    }
    tbody.replaceChildren(...shown.map((r) => row(r, showOffice, refresh)));
  }

  draw();
  return card;
}

function row(r, showOffice, refresh) {
  const statusCell = el('td', {}, pill(r.status),
    r.reviewed_by_name ? el('div', { class: 'small muted' }, `by ${r.reviewed_by_name} · `, el('span', { class: 'mono' }, formatDate(r.reviewed_at))) : null,
    r.remarks ? el('div', { class: 'remarks' }, r.remarks) : null);

  const actions = el('div', { class: 'req-actions' });
  if (r.status === 'pending') {
    actions.append(
      el('button', { type: 'button', class: 'btn btn-sm btn-green', onclick: (e) => approve(e.currentTarget, r, refresh) }, 'Approve'),
      el('button', { type: 'button', class: 'btn btn-sm btn-red', onclick: () => reject(r, refresh, 'Reject request') }, 'Reject'));
  } else if (r.status === 'approved') {
    actions.append(el('button', { type: 'button', class: 'btn btn-sm btn-outline', onclick: () => reject(r, refresh, 'Revoke approval') }, 'Revoke'));
  } else {
    actions.append(el('span', { class: 'small muted' }, 'Waiting for resubmission'));
  }

  return el('tr', {},
    el('td', {}, el('div', { class: 'req-title' }, r.student_name), el('div', { class: 'mono muted' }, r.student_no || '—')),
    el('td', {}, r.requirement_title),
    showOffice ? el('td', {}, r.office_name) : null,
    el('td', { class: 'mono' }, formatDate(r.submitted_at)),
    statusCell,
    el('td', {}, actions));
}

async function approve(button, r, refresh) {
  button.disabled = true;
  try {
    const res = await api('clearances.php', { method: 'PUT', query: { id: r.id }, body: { status: 'approved', remarks: '' } });
    toast(res.message || 'Request approved.', 'success');
    await refresh();
  } catch (err) {
    toast(err.message, 'error');
    button.disabled = false;
  }
}

function reject(r, refresh, title) {
  openFormModal({
    title,
    submitLabel: title.startsWith('Revoke') ? 'Revoke' : 'Reject',
    danger: true,
    fields: [{
      name: 'remarks', label: `Remarks for ${r.student_name}`, type: 'textarea', required: true, maxlength: 500,
      help: 'Tell the student what to fix. Required, up to 500 characters.',
    }],
    onSubmit: async ({ remarks }) => {
      const res = await api('clearances.php', { method: 'PUT', query: { id: r.id }, body: { status: 'rejected', remarks } });
      toast(res.message || 'Request rejected.', 'success');
      await refresh();
    },
  });
}

export async function render(app, user) {
  app.replaceChildren(el('div', { class: 'loading' }, 'Loading requests…'));
  let rows;
  let officeName = 'your office';
  try {
    const [clr, off] = await Promise.all([api('clearances.php'), api('offices.php')]);
    rows = clr.clearances;
    const mine = off.offices.find((o) => Number(o.id) === Number(user.office_id));
    if (mine) officeName = mine.name;
  } catch (err) {
    if (err.status === 403) {
      app.replaceChildren(el('div', { class: 'card' }, el('h2', {}, 'No office assigned'),
        el('p', { class: 'muted' }, 'Your staff account is not linked to an office yet. Ask an administrator to assign one.')));
      return;
    }
    showError(app, err);
    return;
  }

  const stats = el('div', { class: 'stats' });
  const drawStats = (list) => {
    const n = (s) => list.filter((r) => r.status === s).length;
    stats.replaceChildren(statCard(n('pending'), 'Pending review'), statCard(n('approved'), 'Approved'), statCard(n('rejected'), 'Rejected'));
  };
  drawStats(rows);

  app.replaceChildren(
    el('div', { class: 'page-head' }, el('div', {},
      el('h1', {}, officeName),
      el('p', { class: 'muted' }, 'Review student submissions for your office'))),
    stats,
    requestsPanel({ fetchRows: async () => (await api('clearances.php')).clearances, initialRows: rows, onLoaded: drawStats }));
}
