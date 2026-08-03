const http = require('http');
const password = process.env.ADMIN_PASSWORD || process.argv[2]
if (!password) {
  console.error('Provide ADMIN_PASSWORD env var or pass password as first arg');
  process.exit(2);
}
const data = JSON.stringify({ telefono: '0000000000', password });
const opts = { hostname: 'localhost', port: 3000, path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } };
const req = http.request(opts, res => {
  let buf = '';
  res.on('data', c => buf += c);
  res.on('end', () => {
    console.log('status', res.statusCode);
    try { console.log(JSON.parse(buf)) } catch (e) { console.log(buf) }
  });
});
req.on('error', e => console.error('err', e.message));
req.write(data); req.end();
