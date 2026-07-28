require('dotenv').config();
const http = require('http');
const jwt = require('jsonwebtoken');

function postJson(path, body) {
  const data = JSON.stringify(body);
  const opts = {
    hostname: 'localhost', port: 3000, path, method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
  };
  return new Promise((resolve, reject) => {
    const req = http.request(opts, res => {
      let buf = '';
      res.on('data', c => buf += c);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(buf) }) } catch (e) { reject(e) }
      })
    });
    req.on('error', reject);
    req.write(data); req.end();
  })
}

async function main() {
  const telefono = '900900' + (Date.now() % 1000000);
  const res = await postJson('/api/auth/registro', { nombre: 'AdminTemp', telefono, password: 'AdminTemp123' });
  if (res.status !== 200 && res.status !== 201) { console.error('Registro falló', res); process.exit(1) }
  const payload = jwt.verify(res.body.token, process.env.JWT_SECRET);
  const adminToken = jwt.sign({ id: payload.id, nombre: payload.nombre, rol: 'ADMIN' }, process.env.JWT_SECRET, { expiresIn: '7d' });
  console.log(adminToken);
}

main().catch(e => { console.error(e); process.exit(1) });
