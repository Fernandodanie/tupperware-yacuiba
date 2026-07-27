function getToken() {
  return localStorage.getItem('token')
}

async function apiFetch(url, options = {}) {
  const token = getToken()
  const headers = { 'Content-Type': 'application/json', ...options.headers }
  if (token) headers['Authorization'] = 'Bearer ' + token
  if (options.body instanceof FormData) delete headers['Content-Type']

  const res = await fetch(url, { ...options, headers })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Error desconocido' }))
    throw new Error(err.error || 'Error en la petición')
  }
  return res.json()
}

const api = {
  get: (url) => apiFetch(url),
  post: (url, body) => apiFetch(url, { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body) }),
  put: (url, body) => apiFetch(url, { method: 'PUT', body: JSON.stringify(body) }),
  patch: (url, body) => apiFetch(url, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: (url) => apiFetch(url, { method: 'DELETE' })
}

// Auth helpers (client-side register/login/logout)
api.auth = {
  async registro({ nombre, telefono, password }) {
    const res = await api.post('/api/auth/registro', { nombre, telefono, password })
    // store token and basic user info
    if (res && res.token && res.usuario) {
      localStorage.setItem('token', res.token)
      localStorage.setItem('rol', res.usuario.rol)
      localStorage.setItem('nombre', res.usuario.nombre)
    }
    return res
  },
  async login({ telefono, password }) {
    const res = await api.post('/api/auth/login', { telefono, password })
    if (res && res.token && res.usuario) {
      localStorage.setItem('token', res.token)
      localStorage.setItem('rol', res.usuario.rol)
      localStorage.setItem('nombre', res.usuario.nombre)
    }
    return res
  },
  async logout() {
    try {
      await api.post('/api/auth/logout', {})
    } catch (e) {
      // ignore server errors on logout
    }
    localStorage.removeItem('token')
    localStorage.removeItem('rol')
    localStorage.removeItem('nombre')
  }
}

// Perfil helpers (client-side profile management)
api.perfil = {
  async obtenerPerfil() {
    return await api.get('/api/usuarios/me')
  },
  async actualizarPerfil({ nombre, telefono }) {
    const data = {}
    if (nombre !== undefined) data.nombre = nombre
    if (telefono !== undefined) data.telefono = telefono
    return await api.put('/api/usuarios/me', data)
  }
}

// Direcciones helpers (client-side address management)
api.direcciones = {
  async listar() {
    return await api.get('/api/direcciones')
  },
  async crear({ alias, calle, referencia, zona }) {
    return await api.post('/api/direcciones', { alias, calle, referencia, zona })
  },
  async actualizar(id, { alias, calle, referencia, zona }) {
    return await api.put(`/api/direcciones/${id}`, { alias, calle, referencia, zona })
  },
  async eliminar(id) {
    return await api.delete(`/api/direcciones/${id}`)
  }
}

api.pedidos = {
  async mios() {
    return await api.get('/api/pedidos/mios')
  }
}

window.api = api
