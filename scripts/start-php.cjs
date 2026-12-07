const { spawn } = require('child_process');
const path = require('path');
const root = path.join(__dirname, '..');
const proc = spawn('php', ['-S', '127.0.0.1:8000', '-t', root], {
  cwd: root, stdio: 'inherit', windowsHide: true
});
proc.on('close', (code) => process.exit(code));
