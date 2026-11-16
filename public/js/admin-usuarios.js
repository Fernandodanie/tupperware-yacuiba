document.addEventListener('DOMContentLoaded', () => {
  const userListEl = document.getElementById('userList')
  const ordersListEl = document.getElementById('ordersList')
  const selectedUserTitle = document.getElementById('selectedUserTitle')
  const selectedUserTotal = document.getElementById('selectedUserTotal')
  const searchInput = document.getElementById('searchInput')
  const refreshBtn = document.getElementById('refreshBtn')
  const usersCount = document.getElementById('usersCount')
  const token = localStorage.getItem('token')
  const rol = localStorage.getItem('rol')

  if (!token || rol !== 'ADMIN') {
    window.location.href = '/login.html'
    return
  }

  let currentUsers = []
  let selectedUserId = null

  function renderUsers(users) {
    currentUsers = users
    const term = String(searchInput.value || '').trim().toLowerCase()
    const visible = users.filter(user => {
      const nombre = String(user.nombre || '').toLowerCase()
      const telefono = String(user.telefono || '').toLowerCase()
      return nombre.includes(term) || telefono.includes(term)
    })

    usersCount.textContent = `${visible.length} cliente${visible.length === 1 ? '' : 's'}`

    if (!visible.length) {
      userListEl.innerHTML = `<div class="empty-state">No se encontraron clientes.</div>`
      return
    }

    userListEl.innerHTML = visible.map(user => `
      <article class="user-row${Number(user.id) === Number(selectedUserId) ? ' active' : ''}" data-user-id="${user.id}">
        <div class="row-head">
          <div>
            <div class="user-name">${escapeHtml(user.nombre || '-')}</div>
            <div class="user-telefono">${escapeHtml(user.telefono || '-')}</div>
          </div>
          <span class="user-role-chip">${escapeHtml(user.rol || 'CLIENTE')}</span>
        </div>
        <div class="user-date">Registrado: ${formatDate(user.creadoEn)}</div>
      </article>
    `).join('')

    userListEl.querySelectorAll('[data-user-id]').forEach(node => {
      node.addEventListener('click', async () => {
        selectedUserId = Number(node.dataset.userId)
        await loadOrders(selectedUserId)
        renderUsers(currentUsers)
      })
    })
  }

  async function loadOrders(userId) {
    const rows = await window.api.get(`/api/usuarios/admin/${userId}/pedidos`)
    const user = rows.usuario
    const pedidos = rows.pedidos || []

    selectedUserTitle.textContent = `${user.nombre}`
    selectedUserTotal.textContent = `${pedidos.length}`

    if (!pedidos.length) {
      ordersListEl.innerHTML = `<div class="empty-state">No hay pedidos para este cliente.</div>`
      return
    }

    ordersListEl.innerHTML = pedidos.map(p => `
      <div class="pedido-card">
        <div class="pedido-head">
          <span class="pedido-id">Pedido #${p.id}</span>
          <span class="status-chip">${escapeHtml(p.estado || '-')}</span>
        </div>
        <div class="pedido-meta">
          <div>Total: ${formatMoney(p.total)}</div>
          <div>Fecha: ${formatDate(p.creadoEn)}</div>
        </div>
      </div>
    `).join('')
  }

  async function loadUsers() {
    const data = await window.api.get('/api/usuarios/admin')
    const usuarios = Array.isArray(data.usuarios) ? data.usuarios : []
    renderUsers(usuarios)

    if (usuarios.length && !selectedUserId) {
      selectedUserId = Number(usuarios[0].id)
      await loadOrders(selectedUserId)
      renderUsers(usuarios)
    }
  }

  function formatDate(value) {
    if (!value) return 'Sin fecha'
    const d = new Date(value)
    if (Number.isNaN(d.getTime())) return value
    return d.toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })
  }

  function formatMoney(value) {
    const num = Number(value || 0)
    return new Intl.NumberFormat('es-BO', {
      style: 'currency',
      currency: 'BOB'
    }).format(num)
  }

  function escapeHtml(value) {
    return String(value).replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;')
  }

  searchInput.addEventListener('input', () => {
    renderUsers(currentUsers)
  })

  refreshBtn.addEventListener('click', async () => {
    await loadUsers()
  })

  loadUsers().catch(err => {
    userListEl.innerHTML = `<div class="empty-state">${escapeHtml(err.message || 'No se pudo cargar') }</div>`
  })
})
