require('dotenv').config({ path: '.env.test' })
const request = require('supertest')
const app = require('../src/app')

// Cleanup test store before running
if (global.testDirecciones) {
	global.testDirecciones.clear()
}

describe('Direcciones API', () => {
	let token
	let userId

	beforeAll(async () => {
		// Register a test user
		const regRes = await request(app)
			.post('/api/auth/registro')
			.send({
				nombre: 'Test Dirección User',
				telefono: '5559999999',
				password: 'TestPass123'
			})

		token = regRes.body.token
		userId = regRes.body.usuario.id
	})

	describe('GET /api/direcciones', () => {
		test('Sin token retorna 401', async () => {
			const res = await request(app).get('/api/direcciones')
			expect(res.status).toBe(401)
		})

		test('Con token válido retorna lista vacía inicialmente', async () => {
			const res = await request(app)
				.get('/api/direcciones')
				.set('Authorization', `Bearer ${token}`)

			expect(res.status).toBe(200)
			expect(Array.isArray(res.body)).toBe(true)
			expect(res.body.length).toBe(0)
		})
	})

	describe('POST /api/direcciones', () => {
		test('Crea dirección exitosamente', async () => {
			const res = await request(app)
				.post('/api/direcciones')
				.set('Authorization', `Bearer ${token}`)
				.send({
					alias: 'Casa',
					calle: 'Calle Principal 123',
					referencia: 'Cerca del parque',
					zona: 'Centro'
				})

			expect(res.status).toBe(201)
			expect(res.body.id).toBeDefined()
			expect(res.body.alias).toBe('Casa')
			expect(res.body.calle).toBe('Calle Principal 123')
			expect(res.body.usuarioId).toBe(userId)
		})

		test('Sin token retorna 401', async () => {
			const res = await request(app)
				.post('/api/direcciones')
				.send({
					alias: 'Casa',
					calle: 'Calle Principal 123',
					referencia: 'Cerca del parque',
					zona: 'Centro'
				})

			expect(res.status).toBe(401)
		})

		test('Con datos faltantes retorna 400', async () => {
			const res = await request(app)
				.post('/api/direcciones')
				.set('Authorization', `Bearer ${token}`)
				.send({
					alias: 'Casa'
					// Missing other fields
				})

			expect(res.status).toBe(400)
			expect(res.body.error).toBeDefined()
		})

		test('Crea segunda dirección', async () => {
			const res = await request(app)
				.post('/api/direcciones')
				.set('Authorization', `Bearer ${token}`)
				.send({
					alias: 'Trabajo',
					calle: 'Avenida Industrial 456',
					referencia: 'Edificio azul',
					zona: 'Zona industrial'
				})

			expect(res.status).toBe(201)
			expect(res.body.alias).toBe('Trabajo')
		})

		test('Crea tercera dirección', async () => {
			const res = await request(app)
				.post('/api/direcciones')
				.set('Authorization', `Bearer ${token}`)
				.send({
					alias: 'Gym',
					calle: 'Calle Deportiva 789',
					referencia: 'Frente a la plaza',
					zona: 'Este'
				})

			expect(res.status).toBe(201)
			expect(res.body.alias).toBe('Gym')
		})

		test('Rechaza cuarta dirección (límite de 3)', async () => {
			const res = await request(app)
				.post('/api/direcciones')
				.set('Authorization', `Bearer ${token}`)
				.send({
					alias: 'Otra',
					calle: 'Calle Extra 999',
					referencia: 'En algún lugar',
					zona: 'Otra zona'
				})

			expect(res.status).toBe(400)
			expect(res.body.error).toContain('Máximo 3')
		})
	})

	describe('GET /api/direcciones (after creation)', () => {
		test('Retorna 3 direcciones creadas', async () => {
			const res = await request(app)
				.get('/api/direcciones')
				.set('Authorization', `Bearer ${token}`)

			expect(res.status).toBe(200)
			expect(res.body.length).toBe(3)
			expect(res.body[0].alias).toBeDefined()
		})
	})

	describe('PUT /api/direcciones/:id', () => {
		let directionId

		beforeAll(async () => {
			const listRes = await request(app)
				.get('/api/direcciones')
				.set('Authorization', `Bearer ${token}`)
			directionId = listRes.body[0].id
		})

		test('Sin token retorna 401', async () => {
			const res = await request(app)
				.put(`/api/direcciones/${directionId}`)
				.send({
					alias: 'Casa actualizada',
					calle: 'Nueva calle',
					referencia: 'Nueva referencia',
					zona: 'Nueva zona'
				})

			expect(res.status).toBe(401)
		})

		test('Actualiza dirección exitosamente', async () => {
			const res = await request(app)
				.put(`/api/direcciones/${directionId}`)
				.set('Authorization', `Bearer ${token}`)
				.send({
					alias: 'Casa Actualizada',
					calle: 'Nueva Calle 999',
					referencia: 'Nueva referencia',
					zona: 'Nueva zona'
				})

			expect(res.status).toBe(200)
			expect(res.body.alias).toBe('Casa Actualizada')
			expect(res.body.calle).toBe('Nueva Calle 999')
		})

		test('Con datos inválidos retorna 400', async () => {
			const res = await request(app)
				.put(`/api/direcciones/${directionId}`)
				.set('Authorization', `Bearer ${token}`)
				.send({
					alias: '',
					calle: 'Calle',
					referencia: 'Ref',
					zona: 'Zona'
				})

			expect(res.status).toBe(400)
		})

		test('Dirección inexistente retorna 404', async () => {
			const res = await request(app)
				.put('/api/direcciones/99999')
				.set('Authorization', `Bearer ${token}`)
				.send({
					alias: 'Casa',
					calle: 'Calle',
					referencia: 'Ref',
					zona: 'Zona'
				})

			expect(res.status).toBe(404)
		})
	})

	describe('DELETE /api/direcciones/:id', () => {
		let directionId

		beforeAll(async () => {
			const listRes = await request(app)
				.get('/api/direcciones')
				.set('Authorization', `Bearer ${token}`)
			// Get the last one (not Casa which we updated)
			directionId = listRes.body.find(d => d.alias === 'Trabajo').id
		})

		test('Sin token retorna 401', async () => {
			const res = await request(app).delete(`/api/direcciones/${directionId}`)
			expect(res.status).toBe(401)
		})

		test('Elimina dirección exitosamente', async () => {
			const res = await request(app)
				.delete(`/api/direcciones/${directionId}`)
				.set('Authorization', `Bearer ${token}`)

			expect(res.status).toBe(200)
			expect(res.body.ok).toBe(true)
		})

		test('Verifica que dirección fue eliminada', async () => {
			const listRes = await request(app)
				.get('/api/direcciones')
				.set('Authorization', `Bearer ${token}`)

			expect(listRes.status).toBe(200)
			expect(listRes.body.length).toBe(2)
			expect(listRes.body.find(d => d.id === directionId)).toBeUndefined()
		})

		test('Dirección inexistente retorna 404', async () => {
			const res = await request(app)
				.delete('/api/direcciones/99999')
				.set('Authorization', `Bearer ${token}`)

			expect(res.status).toBe(404)
		})
	})

	describe('Seguridad', () => {
		let otherToken
		let otherDirId

		beforeAll(async () => {
			// Create another user
			const regRes = await request(app)
				.post('/api/auth/registro')
				.send({
					nombre: 'Other User',
					telefono: '5558888888',
					password: 'OtherPass123'
				})

			otherToken = regRes.body.token

			// Create a direction for first user
			const dirRes = await request(app)
				.post('/api/direcciones')
				.set('Authorization', `Bearer ${token}`)
				.send({
					alias: 'Secret Casa',
					calle: 'Secret Street 123',
					referencia: 'Secret ref',
					zona: 'Secret zone'
				})

			otherDirId = dirRes.body.id
		})

		test('Usuario no puede editar dirección de otro', async () => {
			const res = await request(app)
				.put(`/api/direcciones/${otherDirId}`)
				.set('Authorization', `Bearer ${otherToken}`)
				.send({
					alias: 'Hacked Casa',
					calle: 'Hacked Street',
					referencia: 'Hacked ref',
					zona: 'Hacked zone'
				})

			expect(res.status).toBe(404)
		})

		test('Usuario no puede eliminar dirección de otro', async () => {
			const res = await request(app)
				.delete(`/api/direcciones/${otherDirId}`)
				.set('Authorization', `Bearer ${otherToken}`)

			expect(res.status).toBe(404)
		})

		test('Usuario solo ve sus propias direcciones', async () => {
			const listRes = await request(app)
				.get('/api/direcciones')
				.set('Authorization', `Bearer ${otherToken}`)

			expect(listRes.status).toBe(200)
			expect(listRes.body.length).toBe(0)
		})
	})
})
