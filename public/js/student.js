import { api, el, toast, pill, formatDate, confirmDialog, statCard, showError } from './api.js';

export async function render(app, user) {
  app.replaceChildren(el('div', { class: 'loading' }, 'Loading your checklist…'));
  let data;
  try {
    data = await api('clearances.php');
  } catch (err) {
    showError(app, err);
    return;
  }

  const { requirements, summary } = data;
  const percent = summary.total ? Math.round((summary.approved / summary.total) * 100) : 0;
  const reload = () => render(app, user);

  const byOffice = groupByOffice(requirements);

  const head = el('div', { class: 'page-head' },
    el('div', {},
      el('h1', {}, 'My clearance'),
      el('p', { class: 'muted' }, user.full_name, user.student_no ? ' · ' : '',
        user.student_no ? el('span', { class: 'mono' }, user.student_no) : null)));

  const banner = summary.cleared
    ? el('div', { class: 'banner banner-green', role: 'status' }, 'You are fully cleared. All requirements are approved.')
    : null;

  const progress = el('div', { class: 'card' },
    el('div', { class: 'card-head' },
      el('h2', {}, 'Overall progress'),
      el('span', { class: 'percent' }, `${percent}%`)),
    el('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': percent },
      el('div', { class: 'progress-bar', style: `width: ${percent}%` })),
    el('p', { class: 'small muted' }, `${summary.approved} of ${summary.total} requirements approved`),
    byOffice.size ? el('div', { class: 'offices' }, [...byOffice].map(([office, items]) => officeLine(office, items))) : null);

  const stats = el('div', { class: 'stats' },
    statCard(summary.approved, 'Approved'),
    statCard(summary.pending, 'Pending review'),
    statCard(summary.rejected, 'Rejected'),
    statCard(summary.not_submitted, 'Not submitted'));

  app.replaceChildren(head, banner || '', el('div', { class: 'summary' }, progress, stats), checklist(byOffice, reload));
}

function groupByOffice(requirements) {
  const byOffice = new Map();
  requirements.forEach((r) => {
    if (!byOffice.has(r.office_name)) byOffice.set(r.office_name, []);
    byOffice.get(r.office_name).push(r);
  });
  return byOffice;
}

function approvedCount(items) {
  return `${items.filter((r) => r.status === 'approved').length} of ${items.length}`;
}

function officeLine(office, items) {
  return el('div', { class: 'office-line' },
    el('span', {}, office),
    el('div', { class: 'segments', 'aria-hidden': 'true' },
      items.map((r) => el('span', { class: 'seg' + (r.status ? ' seg-' + r.status : ''), title: r.title }))),
    el('span', { class: 'count' }, approvedCount(items)));
}

function checklist(byOffice, reload) {
  const card = el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', {}, 'Requirements')));
  if (!byOffice.size) {
    card.append(el('p', { class: 'empty' }, 'No requirements have been set up yet. Check back later.'));
    return card;
  }

  byOffice.forEach((items, office) => {
    card.append(el('div', { class: 'office-group' },
      el('h3', {}, office, el('span', { class: 'count' }, approvedCount(items) + ' approved')),
      el('div', { class: 'req-list' }, items.map((r) => requirementRow(r, reload)))));
  });
  return card;
}

function requirementRow(r, reload) {
  const info = el('div', {},
    el('div', { class: 'req-title' }, r.title),
    r.description ? el('div', { class: 'small muted' }, r.description) : null,
    r.submitted_at ? el('div', { class: 'small muted' }, 'Submitted ', el('span', { class: 'mono' }, formatDate(r.submitted_at))) : null,
    r.reviewed_at ? el('div', { class: 'small muted' }, 'Reviewed ', el('span', { class: 'mono' }, formatDate(r.reviewed_at))) : null,
    r.status === 'rejected' && r.remarks ? el('div', { class: 'remarks' }, 'Remarks: ' + r.remarks) : null);

  const actions = el('div', { class: 'req-actions' }, pill(r.status));

  if (!r.status || r.status === 'rejected') {
    const label = r.status === 'rejected' ? 'Resubmit' : 'Submit';
    actions.append(el('button', {
      type: 'button', class: 'btn btn-sm',
      onclick: (e) => submit(e.currentTarget, r, reload),
    }, label));
  }
  if (r.status === 'pending') {
    actions.append(el('button', {
      type: 'button', class: 'btn btn-sm btn-outline',
      onclick: () => cancel(r, reload),
    }, 'Cancel'));
  }
  return el('div', { class: 'req' }, info, actions);
}

async function submit(button, r, reload) {
  button.disabled = true;
  try {
    const res = await api('clearances.php', { method: 'POST', body: { requirement_id: r.requirement_id } });
    toast(res.message, 'success');
    reload();
  } catch (err) {
    toast(err.message, 'error');
    button.disabled = false;
  }
}

async function cancel(r, reload) {
  const ok = await confirmDialog({
    title: 'Cancel submission?',
    message: `Your submission for "${r.title}" will be withdrawn. You can submit it again later.`,
    confirmLabel: 'Cancel submission',
    danger: true,
  });
  if (!ok) return;
  try {
    const res = await api('clearances.php', { method: 'DELETE', query: { id: r.clearance_id } });
    toast(res.message, 'success');
    reload();
  } catch (err) {
    toast(err.message, 'error');
  }
}
