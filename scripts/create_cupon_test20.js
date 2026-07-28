const http = require('http');
const token = process.argv[2];
if (!token) { console.error('Usage: node create_cupon_test20.js <adminToken>'); process.exit(1) }
const payload = {
  codigo: 'TEST20',
  descripcion: 'Cupón de prueba 20% TEST20',
  porcentajeDescuento: 20,
  activo: true,
  fechaVencimiento: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString(),
  usosMaximos: null
};
const data = JSON.stringify(payload);
const opts = { hostname: 'localhost', port: 3000, path: '/api/cupones', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data), Authorization: `Bearer ${token}` } };
const req = http.request(opts, res => { let buf=''; res.on('data', c=>buf+=c); res.on('end', ()=>{ console.log('status', res.statusCode); try { console.log(JSON.parse(buf)) } catch(e){ console.log(buf) } }); }); req.on('error', e=>console.error(e)); req.write(data); req.end();
