const http = require('http');
const phone = process.argv[2];
const password = process.argv[3];
if (!phone || !password) { console.error('Usage: node test_login.js <telefono> <password>'); process.exit(1) }
const data = JSON.stringify({ telefono: phone, password });
const opts = { hostname: 'localhost', port: 3000, path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } };
const req = http.request(opts, res => {
  let buf = '';
  res.on('data', c => buf += c);
  res.on('end', () => {
    console.log('status', res.statusCode);
    try { console.log(JSON.parse(buf)) } catch(e) { console.log(buf) }
  })
});
req.on('error', e => { console.error('err', e.message) });
req.write(data); req.end();
