const http = require('http');
const opts = { hostname: 'localhost', port: 3000, path: '/api/productos', method: 'GET' };
const req = http.request(opts, res => { let buf=''; res.on('data', c=>buf+=c); res.on('end', ()=>{ console.log('status', res.statusCode); try{console.log(JSON.parse(buf))}catch(e){console.log(buf)} }); }); req.on('error', e=>console.error(e)); req.end();
