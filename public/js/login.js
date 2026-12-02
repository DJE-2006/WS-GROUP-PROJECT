import { api, toast, clearFieldErrors, showFieldErrors, showFormAlert } from './api.js';

const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const tabs = {
  login: { tab: document.getElementById('tab-login'), form: loginForm },
  register: { tab: document.getElementById('tab-register'), form: registerForm },
};

api('me.php').then(() => { window.location.href = 'dashboard.html'; }).catch(() => {});

function showTab(name) {
  Object.entries(tabs).forEach(([key, { tab, form }]) => {
    const active = key === name;
    tab.setAttribute('aria-selected', String(active));
    form.classList.toggle('hidden', !active);
    clearFieldErrors(form);
  });
  const first = tabs[name].form.querySelector('input');
  if (first) first.focus();
}

tabs.login.tab.addEventListener('click', () => showTab('login'));
tabs.register.tab.addEventListener('click', () => showTab('register'));

function clientErrors(form) {
  const errs = {};
  form.querySelectorAll('input').forEach((input) => {
    if (!input.checkValidity()) errs[input.name] = input.validationMessage;
  });
  return errs;
}

async function handleSubmit(form, buildRequest, onSuccess) {
  clearFieldErrors(form);
  const errs = clientErrors(form);
  const extra = buildRequest.check ? buildRequest.check() : {};
  Object.assign(errs, extra);
  if (Object.keys(errs).length) {
    showFieldErrors(form, errs);
    return;
  }

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const data = await api(buildRequest.path, { method: 'POST', body: buildRequest.body() });
    onSuccess(data);
  } catch (err) {
    showFieldErrors(form, err.fields);
    showFormAlert(form, err.message);
  } finally {
    button.disabled = false;
  }
}

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  handleSubmit(loginForm, {
    path: 'login.php',
    body: () => ({
      email: loginForm.elements.email.value.trim(),
      password: loginForm.elements.password.value,
    }),
  }, () => { window.location.href = 'dashboard.html'; });
});

loginForm.querySelectorAll('.demo-login').forEach((btn) => {
  btn.addEventListener('click', () => {
    loginForm.elements.email.value = btn.dataset.email;
    loginForm.elements.password.value = btn.dataset.password;
    loginForm.requestSubmit();
  });
});

registerForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = registerForm.elements;
  handleSubmit(registerForm, {
    path: 'register.php',
    check: () => {
      const errs = {};
      const pw = f.password.value;
      if (pw && !(/[A-Za-z]/.test(pw) && /\d/.test(pw))) errs.password = 'Use at least one letter and one number.';
      if (f.confirm.value !== pw) errs.confirm = 'Passwords do not match.';
      return errs;
    },
    body: () => ({
      full_name: f.full_name.value.trim(),
      email: f.email.value.trim(),
      student_no: f.student_no.value.trim(),
      password: f.password.value,
    }),
  }, (data) => {
    const email = f.email.value.trim();
    registerForm.reset();
    showTab('login');
    loginForm.elements.email.value = email;
    loginForm.elements.password.focus();
    toast(data.message || 'Account created. You can now log in.', 'success');
  });
});
