import { api, el, toast, pill, openFormModal, confirmDialog, emptyRow } from './api.js';

function panelCard(title, count, toolbarItems, headers, tbody) {
  return el('div', { class: 'card' },
    el('div', { class: 'card-head' }, el('h2', {}, title), count),
    el('div', { class: 'toolbar' }, toolbarItems),
    el('div', { class: 'table-wrap' }, el('table', {},
      el('thead', {}, el('tr', {}, headers.map((h) => el('th', { scope: 'col' }, h)))),
      tbody)));
}

function actionBtn(label, onclick, danger = false) {
  return el('button', { type: 'button', class: 'btn btn-sm btn-outline' + (danger ? ' btn-red' : ''), onclick }, label);
}

async function confirmDelete({ title, message, path, id, reload }) {
  const ok = await confirmDialog({ title, message, confirmLabel: 'Delete', danger: true });
  if (!ok) return;
  try {
    const res = await api(path, { method: 'DELETE', query: { id } });
    toast(res.message || 'Deleted.', 'success');
    await reload();
  } catch (err) {
    toast(err.message, 'error');
  }
}

export async function officesPanel() {
  let offices = [];
  const count = el('span', { class: 'small muted' });
  const tbody = el('tbody');
  const cols = 5;

  const fields = [
    { name: 'name', label: 'Office name', required: true, minlength: 2, maxlength: 100, placeholder: 'e.g. Library' },
    { name: 'description', label: 'Description', type: 'textarea', maxlength: 255 },
  ];

  async function load() {
    offices = (await api('offices.php')).offices;
    draw();
  }

  function draw() {
    count.textContent = `${offices.length} office${offices.length === 1 ? '' : 's'}`;
    if (!offices.length) {
      tbody.replaceChildren(emptyRow(cols, 'No offices yet. Add the first one.'));
      return;
    }
    tbody.replaceChildren(...offices.map((o) => el('tr', {},
      el('td', {}, el('div', { class: 'req-title' }, o.name)),
      el('td', { class: 'small muted' }, o.description || '—'),
      el('td', {}, String(o.requirement_count)),
      el('td', {}, String(o.staff_count)),
      el('td', {}, el('div', { class: 'req-actions' },
        actionBtn('Edit', () => openForm(o)),
        actionBtn('Delete', () => confirmDelete({
          title: 'Delete office?',
          message: `"${o.name}" will be removed. Offices with requirements or staff cannot be deleted.`,
          path: 'offices.php', id: o.id, reload: load,
        }), true))))));
  }

  function openForm(o) {
    openFormModal({
      title: o ? 'Edit office' : 'Add office',
      fields,
      values: o || {},
      submitLabel: o ? 'Save changes' : 'Add office',
      onSubmit: async (data) => {
        const res = o
          ? await api('offices.php', { method: 'PUT', query: { id: o.id }, body: data })
          : await api('offices.php', { method: 'POST', body: data });
        toast(res.message, 'success');
        await load();
      },
    });
  }

  await load();
  const add = el('button', { type: 'button', class: 'btn', onclick: () => openForm(null) }, 'Add office');
  return panelCard('Offices', count, [add], ['Name', 'Description', 'Requirements', 'Staff', 'Actions'], tbody);
}

export async function requirementsPanel() {
  const offices = (await api('offices.php')).offices;
  let rows = [];
  const count = el('span', { class: 'small muted' });
  const tbody = el('tbody');
  const cols = 4;

  const officeOptions = offices.map((o) => ({ value: o.id, label: o.name }));
  const filter = el('select', { 'aria-label': 'Filter by office', onchange: () => draw() },
    el('option', { value: '' }, 'All offices'),
    offices.map((o) => el('option', { value: String(o.id) }, o.name)));

  const fields = [
    { name: 'office_id', label: 'Office', type: 'select', required: true, placeholder: 'Select office', options: officeOptions },
    { name: 'title', label: 'Title', required: true, minlength: 3, maxlength: 150, placeholder: 'e.g. Return borrowed books' },
    { name: 'description', label: 'Description', type: 'textarea', maxlength: 500 },
    { name: 'is_active', label: 'Active (visible to students)', type: 'checkbox' },
  ];

  async function load() {
    rows = (await api('requirements.php')).requirements;
    draw();
  }

  function draw() {
    const f = filter.value;
    const shown = f ? rows.filter((r) => String(r.office_id) === f) : rows;
    count.textContent = `${shown.length} of ${rows.length}`;
    if (!shown.length) {
      tbody.replaceChildren(emptyRow(cols, rows.length ? 'No requirements for this office.' : 'No requirements yet.'));
      return;
    }
    tbody.replaceChildren(...shown.map((r) => el('tr', {},
      el('td', {},
        el('div', { class: 'req-title' }, r.title),
        r.description ? el('div', { class: 'small muted' }, r.description) : null),
      el('td', {}, r.office_name),
      el('td', {}, r.is_active ? pill('approved') : el('span', { class: 'pill pill-none' }, 'Inactive')),
      el('td', {}, el('div', { class: 'req-actions' },
        actionBtn('Edit', () => openForm(r)),
        actionBtn(r.is_active ? 'Deactivate' : 'Activate', () => toggle(r)),
        actionBtn('Delete', () => confirmDelete({
          title: 'Delete requirement?',
          message: `"${r.title}" will be removed. If students already submitted it, deactivate it instead.`,
          path: 'requirements.php', id: r.id, reload: load,
        }), true))))));
    tbody.querySelectorAll('.pill-approved').forEach((p) => { p.textContent = 'Active'; });
  }

  async function toggle(r) {
    try {
      const res = await api('requirements.php', {
        method: 'PUT', query: { id: r.id },
        body: { office_id: r.office_id, title: r.title, description: r.description || '', is_active: !r.is_active },
      });
      toast(res.message, 'success');
      await load();
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  function openForm(r) {
    if (!offices.length) {
      toast('Add an office first.', 'error');
      return;
    }
    openFormModal({
      title: r ? 'Edit requirement' : 'Add requirement',
      fields,
      values: r || { is_active: true, office_id: filter.value },
      submitLabel: r ? 'Save changes' : 'Add requirement',
      onSubmit: async (data) => {
        const body = { ...data, office_id: Number(data.office_id) };
        const res = r
          ? await api('requirements.php', { method: 'PUT', query: { id: r.id }, body })
          : await api('requirements.php', { method: 'POST', body });
        toast(res.message, 'success');
        await load();
      },
    });
  }

  await load();
  const add = el('button', { type: 'button', class: 'btn', onclick: () => openForm(null) }, 'Add requirement');
  return panelCard('Requirements', count, [filter, add], ['Requirement', 'Office', 'Status', 'Actions'], tbody);
}

const ROLE_LABEL = { student: 'Student', staff: 'Staff', admin: 'Admin' };

export async function usersPanel(me) {
  const offices = (await api('offices.php')).offices;
  let users = [];
  const count = el('span', { class: 'small muted' });
  const tbody = el('tbody');
  const cols = 4;

  const search = el('input', {
    type: 'search', placeholder: 'Search name, email or student no.', 'aria-label': 'Search users',
    oninput: () => draw(),
  });
  const roleFilter = el('select', { 'aria-label': 'Filter by role', onchange: () => draw() },
    el('option', { value: '' }, 'All roles'),
    Object.entries(ROLE_LABEL).map(([v, l]) => el('option', { value: v }, l)));

  function fieldsFor(editing) {
    return [
      { name: 'full_name', label: 'Full name', required: true, minlength: 2, maxlength: 100 },
      { name: 'email', label: 'Email', type: 'email', required: true, maxlength: 150 },
      { name: 'role', label: 'Role', type: 'select', required: true,
        options: Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label })) },
      { name: 'student_no', label: 'Student number', required: true, pattern: '\\d{4}-\\d{5}',
        placeholder: '2024-00001', help: 'Format: YYYY-NNNNN', showIf: (v) => v.role === 'student' },
      { name: 'office_id', label: 'Office', type: 'select', required: true, placeholder: 'Select office',
        options: offices.map((o) => ({ value: o.id, label: o.name })), showIf: (v) => v.role === 'staff' },
      { name: 'password', label: editing ? 'New password' : 'Password', type: 'password', required: !editing,
        minlength: 8, autocomplete: 'new-password',
        help: editing ? 'Leave blank to keep current password.' : 'At least 8 characters.' },
    ];
  }

  async function load() {
    users = (await api('users.php')).users;
    draw();
  }

  function draw() {
    const q = search.value.trim().toLowerCase();
    const role = roleFilter.value;
    const shown = users.filter((u) => {
      if (role && u.role !== role) return false;
      if (!q) return true;
      return [u.full_name, u.email, u.student_no].some((v) => v && String(v).toLowerCase().includes(q));
    });
    count.textContent = `${shown.length} of ${users.length}`;
    if (!shown.length) {
      tbody.replaceChildren(emptyRow(cols, users.length ? 'No users match your filters.' : 'No users yet.'));
      return;
    }
    tbody.replaceChildren(...shown.map((u) => {
      const isMe = Number(u.id) === Number(me.id);
      let detail = '—';
      if (u.role === 'student' && u.student_no) detail = u.student_no;
      if (u.role === 'staff' && u.office_name) detail = u.office_name;
      return el('tr', {},
        el('td', {},
          el('div', { class: 'req-title' }, u.full_name, isMe ? ' (you)' : ''),
          el('div', { class: 'small muted' }, u.email)),
        el('td', {}, el('span', { class: 'pill pill-role pill-role-' + u.role }, ROLE_LABEL[u.role] || u.role)),
        el('td', { class: 'small' }, detail),
        el('td', {}, el('div', { class: 'req-actions' },
          actionBtn('Edit', () => openForm(u)),
          isMe ? null : actionBtn('Delete', () => confirmDelete({
            title: 'Delete account?',
            message: `${u.full_name}'s account will be removed. Accounts with clearance records cannot be deleted.`,
            path: 'users.php', id: u.id, reload: load,
          }), true))));
    }));
  }

  function openForm(u) {
    openFormModal({
      title: u ? 'Edit user' : 'Add user',
      fields: fieldsFor(Boolean(u)),
      values: u ? { ...u, password: '' } : { role: 'student' },
      submitLabel: u ? 'Save changes' : 'Create account',
      onSubmit: async (data) => {
        const body = { ...data };
        if (body.office_id !== undefined) body.office_id = Number(body.office_id);
        if (u && !body.password) delete body.password;
        const res = u
          ? await api('users.php', { method: 'PUT', query: { id: u.id }, body })
          : await api('users.php', { method: 'POST', body });
        toast(res.message, 'success');
        await load();
      },
    });
  }

  await load();
  const add = el('button', { type: 'button', class: 'btn', onclick: () => openForm(null) }, 'Add user');
  return panelCard('Users', count, [search, roleFilter, add], ['User', 'Role', 'Student no. / Office', 'Actions'], tbody);
}
