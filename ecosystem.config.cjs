module.exports = {
  apps: [
    // PHP built-in server (docroot = project root, since public/js/api.js calls ../api/)
    {
      name: 'cleartrack-8000',
      cwd: './',
      script: 'scripts/start-php.cjs',
      interpreter: 'C:/Program Files/nodejs/node.exe',
      autorestart: true
    }
  ]
}
