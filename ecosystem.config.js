// PM2 process file — pm2 start ecosystem.config.js
module.exports = {
  apps: [
    {
      name: 'zikriyonai',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3000',
      cwd: __dirname,
      instances: 1, // keep 1: SQLite + in-memory rate limits are per process
      exec_mode: 'fork',
      max_memory_restart: '512M',
      env: { NODE_ENV: 'production', PORT: 3000 },
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      time: true,
    },
  ],
};
