const http = require('http');
const token = process.argv[2];
if (!token) { console.error('Usage: node list_products_admin.js <adminToken>'); process.exit(1) }
const opts = { hostname: 'localhost', port: 3000, path: '/api/productos/admin', method: 'GET', headers: { Authorization: `Bearer ${token}` } };
const req = http.request(opts, res => { let buf=''; res.on('data', c=>buf+=c); res.on('end', ()=>{ console.log('status', res.statusCode); try{console.log(JSON.parse(buf))}catch(e){console.log(buf)} }); }); req.on('error', e=>console.error(e)); req.end();
