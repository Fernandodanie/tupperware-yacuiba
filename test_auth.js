(async () => {
  const API = 'http://localhost:3000'
  function log(title, obj) { console.log('\n=== ' + title + ' ==='); console.log(typeof obj === 'object' ? JSON.stringify(obj, null, 2) : obj) }

  try {
    const uniq = Date.now().toString().slice(-6)
    const telefono = '999' + uniq
    const nombre = 'Prueba ' + uniq
    const password = 'Passw0rd' + uniq

    // Registro
    const r1 = await fetch(`${API}/api/auth/registro`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre, telefono, password })
    })
    const b1 = await r1.json()
    log('Registro status', r1.status)
    log('Registro body', b1)

    // Login
    const r2 = await fetch(`${API}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ telefono, password })
    })
    const b2 = await r2.json()
    log('Login status', r2.status)
    log('Login body', b2)

    // Decode JWT payload if token exists
    if (b2 && b2.token) {
      const payloadPart = b2.token.split('.')[1]
      const pad = payloadPart.length % 4 === 0 ? '' : '='.repeat(4 - (payloadPart.length % 4))
      const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/') + pad
      const decoded = Buffer.from(base64, 'base64').toString('utf8')
      log('JWT payload', JSON.parse(decoded))
    }

  } catch (err) {
    console.error('ERROR', err)
    process.exit(1)
  }
})();
