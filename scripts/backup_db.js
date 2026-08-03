const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', 'prisma', 'dev.db');
if (!fs.existsSync(src)) { console.error('Source missing', src); process.exit(1); }
const ts = new Date().toISOString().replace(/[:T]/g, '_').split('.')[0];
const dest = path.join(__dirname, '..', 'backups', 'db', `dev.db.${ts}.bak`);
fs.copyFileSync(src, dest);
console.log('Created:', dest);
