const API_BASE = '../api/';

export class ApiError extends Error {
  constructor(message, status, fields) {
    super(message);
    this.status = status;
    this.fields = fields || null;
  }
}

export async function api(path, { method = 'GET', body, query } = {}) {
  let url = API_BASE + path;
  if (query) {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params.append(k, v);
    });
    const qs = params.toString();
    if (qs) url += '?' + qs;
  }

  const options = { method, credentials: 'same-origin', headers: { Accept: 'application/json' } };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url, options);
  } catch {
    throw new ApiError('Cannot reach the server. Check that Apache and MySQL are running.', 0);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok || !data || data.ok === false) {
    const status = res.status;
    const onLogin = path === 'login.php' || document.body.dataset.page === 'login';
    if (status === 401 && !onLogin) {
      window.location.href = 'index.html';
    }
    throw new ApiError((data && data.error) || 'Something went wrong. Please try again.', status, data && data.fields);
  }
  return data;
}

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  let value;
  Object.entries(attrs || {}).forEach(([key, val]) => {
    if (val === undefined || val === null || val === false) return;
    if (key === 'class') node.className = val;
    else if (key === 'dataset') Object.assign(node.dataset, val);
    else if (key === 'value') value = val;
    else if (key.startsWith('on') && typeof val === 'function') node.addEventListener(key.slice(2), val);
    else if (val === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(val));
  });
  children.flat().forEach((child) => {
    if (child === undefined || child === null || child === false) return;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  });
  if (value !== undefined) node.value = value;
  return node;
}

export function toast(message, type = 'info') {
  const box = document.getElementById('toasts');
  if (!box) return;
  let cls = 'toast';
  if (type === 'error') cls += ' toast-error';
  if (type === 'success') cls += ' toast-success';
  const t = el('div', { class: cls, role: 'status' }, message);
  box.append(t);
  setTimeout(() => t.remove(), 4000);
}

const STATUS_LABEL = { approved: 'Approved', pending: 'Pending', rejected: 'Rejected' };

export function pill(status) {
  if (!status) return el('span', { class: 'pill pill-none' }, 'Not submitted');
  return el('span', { class: 'pill pill-' + status }, STATUS_LABEL[status] || status);
}

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString();
}

export function clearFieldErrors(form) {
  form.querySelectorAll('.field.invalid').forEach((f) => f.classList.remove('invalid'));
  form.querySelectorAll('.field-error, .form-alert').forEach((e) => e.remove());
}

export function showFieldErrors(form, fields) {
  if (!fields) return;
  Object.entries(fields).forEach(([name, msg]) => {
    const input = form.querySelector(`[name="${CSS.escape(name)}"]`);
    const field = input && input.closest('.field');
    if (!field) return;
    field.classList.add('invalid');
    field.append(el('div', { class: 'field-error' }, msg));
  });
}

export function showFormAlert(form, message) {
  form.prepend(el('div', { class: 'form-alert', role: 'alert' }, message));
}

function buildInput(f, values) {
  const id = 'f-' + f.name;
  const current = values[f.name] ?? f.value ?? '';
  const common = { id, name: f.name, required: f.required, disabled: f.disabled };
  if (f.type === 'textarea') {
    return el('textarea', { ...common, maxlength: f.maxlength, value: current });
  }
  if (f.type === 'select') {
    const opts = (f.options || []).map((o) => el('option', { value: String(o.value) }, o.label));
    if (f.placeholder) opts.unshift(el('option', { value: '' }, f.placeholder));
    return el('select', { ...common, value: current === null ? '' : String(current) }, opts);
  }
  if (f.type === 'checkbox') {
    const box = el('input', { ...common, type: 'checkbox' });
    box.checked = Boolean(current);
    return box;
  }
  return el('input', {
    ...common, type: f.type || 'text', placeholder: f.placeholder, maxlength: f.maxlength,
    minlength: f.minlength, pattern: f.pattern, autocomplete: f.autocomplete || 'off', value: current,
  });
}

function readValues(form, fields) {
  const out = {};
  fields.forEach((f) => {
    const input = form.elements[f.name];
    if (!input) return;
    out[f.name] = f.type === 'checkbox' ? input.checked : input.value.trim();
  });
  return out;
}

export function openFormModal({ title, fields, values = {}, submitLabel = 'Save', danger = false, onSubmit }) {
  const dialog = document.getElementById('modal');
  dialog.replaceChildren();

  const rows = fields.map((f) => {
    const input = buildInput(f, values);
    const wrap = f.type === 'checkbox'
      ? el('div', { class: 'field field-check' }, input, el('label', { for: input.id }, f.label))
      : el('div', { class: 'field' }, el('label', { for: input.id }, f.label), input,
        f.help ? el('div', { class: 'small muted' }, f.help) : null);
    return { f, wrap, input };
  });

  const cancel = el('button', { type: 'button', class: 'btn btn-outline', onclick: () => dialog.close() }, 'Cancel');
  const submit = el('button', { type: 'submit', class: 'btn' + (danger ? ' btn-red' : '') }, submitLabel);
  const form = el('form', { class: 'modal-body', novalidate: true },
    el('h2', {}, title), rows.map((r) => r.wrap), el('div', { class: 'modal-actions' }, cancel, submit));

  const refresh = () => {
    const current = readValues(form, fields);
    rows.forEach(({ f, wrap, input }) => {
      if (!f.showIf) return;
      const visible = f.showIf(current);
      wrap.classList.toggle('hidden', !visible);
      input.disabled = !visible;
    });
  };
  form.addEventListener('change', refresh);
  refresh();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFieldErrors(form);
    if (!form.checkValidity()) {
      const errs = {};
      rows.forEach(({ f, input }) => {
        if (!input.disabled && !input.checkValidity()) errs[f.name] = input.validationMessage;
      });
      showFieldErrors(form, errs);
      return;
    }
    const data = {};
    const all = readValues(form, fields);
    rows.forEach(({ f, input }) => { if (!input.disabled) data[f.name] = all[f.name]; });

    submit.disabled = true;
    try {
      await onSubmit(data);
      dialog.close();
    } catch (err) {
      if (err instanceof ApiError && err.fields) showFieldErrors(form, err.fields);
      showFormAlert(form, err.message || 'Something went wrong.');
    } finally {
      submit.disabled = false;
    }
  });

  dialog.append(form);
  dialog.showModal();
  const first = form.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled])');
  if (first) first.focus();
}

export function confirmDialog({ title, message, confirmLabel = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    const dialog = document.getElementById('modal');
    dialog.replaceChildren();
    let result = false;
    const done = (v) => { result = v; dialog.close(); };
    dialog.append(el('div', { class: 'modal-body' },
      el('h2', {}, title),
      el('p', { class: 'muted' }, message),
      el('div', { class: 'modal-actions' },
        el('button', { type: 'button', class: 'btn btn-outline', onclick: () => done(false) }, 'Cancel'),
        el('button', { type: 'button', class: 'btn' + (danger ? ' btn-red' : ''), onclick: () => done(true) }, confirmLabel))));
    dialog.addEventListener('close', () => resolve(result), { once: true });
    dialog.showModal();
  });
}

export function statCard(value, label) {
  return el('div', { class: 'stat' }, el('div', { class: 'stat-value' }, String(value)), el('div', { class: 'stat-label' }, label));
}

export function emptyRow(colspan, text) {
  return el('tr', {}, el('td', { class: 'empty', colspan }, text));
}

export function showError(container, err) {
  container.replaceChildren(el('div', { class: 'card' },
    el('h2', {}, 'Unable to load'), el('p', { class: 'muted' }, err.message || 'Something went wrong.')));
}
