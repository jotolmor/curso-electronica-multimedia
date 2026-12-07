// PM2. Un solo proceso: los límites de peticiones de la API viven en memoria. La configuración sale de .env, en la raíz.
const path = require('node:path');

module.exports = {
  apps: [{
    name: 'curso-api',
    cwd: path.resolve(__dirname, '..'),
    script: 'apps/api/src/server.js',
    instances: 1,
    exec_mode: 'fork',
    env: { NODE_ENV: 'production' },
    max_memory_restart: '400M',
    exp_backoff_restart_delay: 200,
    time: true,
  }],
};
