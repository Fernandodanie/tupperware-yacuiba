require('dotenv').config();
const jwt = require('jsonwebtoken');
const http = require('http');
const prisma = require('./src/config/database');

async function getReport(path) {
  const token = jwt.sign({ id: 10, nombre: 'Admin Manual', rol: 'ADMIN' }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '7d' });
  return new Promise((resolve, reject) => {
    const req = http.request('http://localhost:3000' + path, {
      method: 'GET',
      headers: { Authorization: 'Bearer ' + token }
    }, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch (err) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

(async () => {
  const pedidos = await prisma.pedido.findMany({
    where: { estado: 'ENTREGADO' },
    orderBy: { creadoEn: 'asc' },
    include: { items: true }
  });

  const total = pedidos.reduce((sum, p) => sum + Number(p.total || 0), 0);
  console.log('PEDIDOS_ENTREGADOS', pedidos.length, 'TOTAL', total);
  console.log(JSON.stringify(pedidos.map(p => ({ id: p.id, total: p.total, mes: new Date(p.creadoEn).toISOString().slice(0,7) })), null, 2));

  const all = await getReport('/api/admin/reportes/ventas');
  const feb = await getReport('/api/admin/reportes/ventas?desde=2026-02-01&hasta=2026-02-28');
  console.log('REPORT_ALL', JSON.stringify(all, null, 2));
  console.log('REPORT_FEB', JSON.stringify(feb, null, 2));

  await prisma.$disconnect();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
