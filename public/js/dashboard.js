import { api, toast, showError } from './api.js';

const app = document.getElementById('app');
const VIEWS = { student: './student.js', staff: './staff.js', admin: './admin.js' };

document.getElementById('logout-btn').addEventListener('click', async () => {
  try {
    await api('logout.php', { method: 'POST' });
  } catch {
  }
  window.location.href = 'index.html';
});

async function start() {
  let user;
  try {
    ({ user } = await api('me.php'));
  } catch (err) {
    if (err.status !== 401) showError(app, err);
    return;
  }

  document.getElementById('user-name').textContent = user.full_name;
  document.getElementById('role-badge').textContent = user.role;
  document.title = 'ClearTrack — ' + user.role.charAt(0).toUpperCase() + user.role.slice(1);

  const path = VIEWS[user.role];
  if (!path) {
    showError(app, new Error('Unknown account role.'));
    return;
  }
  try {
    const view = await import(path);
    await view.render(app, user);
  } catch (err) {
    showError(app, err);
    toast(err.message || 'Something went wrong.', 'error');
  }
}

start();
