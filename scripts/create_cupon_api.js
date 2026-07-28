const http = require('http');
const token = process.argv[2];
if (!token) { console.error('Usage: node create_cupon_api.js <adminToken>'); process.exit(1) }
const data = JSON.stringify({ codigo: 'MANUAL50', descripcion: 'Generado manual', porcentajeDescuento: 20, activo: true });
const opts = { hostname: 'localhost', port: 3000, path: '/api/cupones', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data), Authorization: `Bearer ${token}` } };
const req = http.request(opts, res => { let buf=''; res.on('data', c=>buf+=c); res.on('end', ()=>{ console.log('status', res.statusCode); try { console.log(JSON.parse(buf)) } catch(e){ console.log(buf) } }); }); req.on('error', e=>console.error(e)); req.write(data); req.end();
