const http = require('http');
require('dotenv').config();

function postJson(path, body, token) {
  const data = JSON.stringify(body);
  const opts = { hostname: 'localhost', port: 3000, path, method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } };
  if (token) opts.headers.Authorization = `Bearer ${token}`;
  return new Promise((resolve, reject) => {
    const req = http.request(opts, res => { let buf=''; res.on('data', c=>buf+=c); res.on('end', ()=>{ try { resolve({ status: res.statusCode, body: JSON.parse(buf) }) } catch(e){ reject(e) } }); }); req.on('error', reject); req.write(data); req.end();
  })
}

(async function(){
  try {
    // register client
    const telefono = '777' + (Date.now()%1000000);
    const reg = await postJson('/api/auth/registro', { nombre: 'ClientManual', telefono, password: 'Pass1234' });
    if (reg.status !== 200 && reg.status !== 201) { console.error('Registro cliente falló', reg); process.exit(1) }
    const clientToken = reg.body.token;

    // create order with coupon TEST20
    const productoId = parseInt(process.argv[2] || '1', 10);
    const precio = parseFloat(process.argv[3] || '100');
    const order = await postJson('/api/pedidos', { items: [{ productoId, cantidad: 1, precioUnitario: precio }], cuponCodigo: 'TEST20' }, clientToken);
    console.log('order response status', order.status);
    console.log('order body', JSON.stringify(order.body, null, 2));

    // list cupones as admin to check usosActuales (admin token optional)
    const adminToken = process.argv[4];
    if (adminToken) {
      const opts = { hostname: 'localhost', port: 3000, path: '/api/cupones', method: 'GET', headers: { Authorization: `Bearer ${adminToken}` } };
      const adminRes = await new Promise((resolve, reject) => {
        const req = http.request(opts, res => { let buf=''; res.on('data', c=>buf+=c); res.on('end', ()=>resolve({status: res.statusCode, body: JSON.parse(buf)})); }); req.on('error', reject); req.end();
      });
      console.log('admin cupones status', adminRes.status);
      console.log('admin cupones body', JSON.stringify(adminRes.body, null, 2));
    }
  } catch (e) { console.error(e); process.exit(1) }
})();
