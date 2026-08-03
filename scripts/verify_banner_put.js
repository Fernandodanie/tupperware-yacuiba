require('dotenv').config()
const prisma = require('../src/config/database')
const http = require('http')
const { URL } = require('url')

function doFetch(url, opts = {}) {
  const parsed = new URL(url)
  const lib = parsed.protocol === 'https:' ? require('https') : require('http')
  const body = opts.body || null
  const headers = opts.headers || {}
  const method = opts.method || 'GET'

  return new Promise((resolve, reject) => {
    const req = lib.request({
      hostname: parsed.hostname,
      port: parsed.port,
      path: parsed.pathname + parsed.search,
      method,
      headers
    }, res => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => {
        resolve({ status: res.statusCode, headers: res.headers, body: data })
      })
    })
    req.on('error', reject)
    if (body) req.write(body)
    req.end()
  })
}

async function main() {
  const serverUrl = 'http://localhost:3000'
  const loginPassword = process.env.ADMIN_PASSWORD || process.argv[2]
  if (!loginPassword) throw new Error('ADMIN_PASSWORD env var or first arg required')
  const loginBody = JSON.stringify({ telefono: '0000000000', password: loginPassword })
  const loginRes = await doFetch(`${serverUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(loginBody) },
    body: loginBody
  })

  console.log('LOGIN', loginRes.status, loginRes.body)
  if (loginRes.status !== 200) {
    process.exit(1)
  }
  const token = JSON.parse(loginRes.body).token
  console.log('TOKEN', token.slice(0, 20) + '...')

  const bannersRes = await doFetch(`${serverUrl}/api/banner/todos`, {
    method: 'GET',
    headers: { Authorization: 'Bearer ' + token }
  })
  console.log('GET /api/banner/todos', bannersRes.status, bannersRes.body)
  if (bannersRes.status !== 200) process.exit(1)

  const banners = JSON.parse(bannersRes.body).banners || []
  if (!banners.length) {
    console.log('No banners found to test.')
    process.exit(0)
  }

  const banner = banners[0]
  console.log('Selected banner', banner.id, banner.activo, banner.imagenUrl)

  const newActivo = !banner.activo
  const boundary = '----WebKitFormBoundary' + Math.random().toString(36).slice(2)
  const form = []
  form.push(`--${boundary}`)
  form.push('Content-Disposition: form-data; name="activo"')
  form.push('')
  form.push(String(newActivo))
  form.push(`--${boundary}--`)
  const formBody = form.join('\r\n')

  const putRes = await doFetch(`${serverUrl}/api/banner/${banner.id}`, {
    method: 'PUT',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'multipart/form-data; boundary=' + boundary,
      'Content-Length': Buffer.byteLength(formBody)
    },
    body: formBody
  })
  console.log('PUT /api/banner/' + banner.id, putRes.status, putRes.body)

  const verifyRes = await doFetch(`${serverUrl}/api/banner/todos`, {
    method: 'GET',
    headers: { Authorization: 'Bearer ' + token }
  })
  console.log('VERIFY GET /api/banner/todos', verifyRes.status, verifyRes.body)

  const bannerDb = await prisma.banner.findUnique({ where: { id: banner.id } })
  console.log('DB banner', { id: bannerDb.id, activo: bannerDb.activo, imagenUrl: bannerDb.imagenUrl })
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
