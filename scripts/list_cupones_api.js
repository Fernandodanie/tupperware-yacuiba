const http = require('http');
const token = process.argv[2];
if (!token) { console.error('Usage: node list_cupones_api.js <token>'); process.exit(1) }

const opts = { hostname: 'localhost', port: 3000, path: '/api/cupones', method: 'GET', headers: { Authorization: `Bearer ${token}` } };
const req = http.request(opts, res => {
  let buf = '';
  res.on('data', c => buf += c);
  res.on('end', () => { console.log('status', res.statusCode); console.log(buf); });
});
req.on('error', e => console.error(e)); req.end();
