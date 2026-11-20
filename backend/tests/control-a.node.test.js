/** Pruebas HTTP y de archivos sin ejecutar consultas a Prisma ni acceder a datos reales. */
const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs/promises')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const express = require('express')
const supertest = require('supertest')
const sharp = require('sharp')
process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'CLAVE_PARA_TEST_ADMIN_LARGA_SEPARADA_2026'
process.env.CLIENTE_JWT_SECRET = 'CLAVE_PARA_TEST_CLIENTES_LARGA_DISTINTA_2026'
process.env.UPLOADS_DIR = path.join(os.tmpdir(), `tupperware-control-a-${process.pid}`)
// El almacén usado para HTTP se inyecta antes de cargar app; NO se conecta a Prisma.
const db = require.resolve('../src/config/database')
const falsoDB = { logAuditoria: { create: async () => ({ id: 1 }) } }
require.cache[db] = { id: db, filename: db, loaded: true, exports: falsoDB }
const { users } = require('../src/modules/auth/test-store')
const { crearOActualizarAdmin, COSTO_BCRYPT } = require('../src/modules/auth/admin-bootstrap')
const { guardarImagen, eliminarImagenLocal } = require('../src/services/imagen-archivo')
const { uploadBanner } = require('../src/config/multer')
const { ejecutar: seedImagenes } = require('../scripts/cargar-imagenes-seed')
const app = require('../src/app')
const P = async (obj) => { try { return await obj } catch (error) { throw error } }

test('Login HTTP de admin y cliente, token firmado, guardia protegida y credenciales incorrectas', async () => {
  users.clear()
  users.set(20, { id: 20, nombre: 'Administrador simulado', telefono: '90000020', password: await bcrypt.hash('AdminValido2026!', 12), rol: 'ADMIN' })
  users.set(21, { id: 21, nombre: 'Cliente simulado', telefono: '90000021', password: await bcrypt.hash('ClienteValido2026!', 10), rol: 'CLIENTE' })
  const fail = await supertest(app).post('/api/auth/admin/login').send({ telefono: '90000020', password: 'Incorrecta' })
  assert.equal(fail.status, 401)
  const admin = await supertest(app).post('/api/auth/admin/login').send({ telefono: '90000020', password: 'AdminValido2026!' })
  assert.equal(admin.status, 200)
  assert.equal(admin.body.usuario.rol, 'ADMIN')
  assert.equal((await supertest(app).get('/api/auth/sesion').set('Authorization', `Bearer ${admin.body.token}`)).status, 200)
  const client = await supertest(app).post('/api/auth/cliente/login').send({ telefono: '90000021', password: 'ClienteValido2026!' })
  assert.equal(client.status, 200)
  assert.equal((await supertest(app).get('/api/auth/sesion').set('Authorization', `Bearer ${client.body.token}`)).status, 403)
  assert.equal((await supertest(app).get('/api/auth/sesion')).status, 401)
  const forjado = jwt.sign({ id: 21, rol: 'ADMIN', tipo: 'admin' }, process.env.CLIENTE_JWT_SECRET, { algorithm: 'HS256' })
  assert.equal((await supertest(app).get('/api/auth/sesion').set('Authorization', `Bearer ${forjado}`)).status, 401)
  const invalid = await supertest(app).get('/api/auth/sesion').set('Authorization', `Bearer ${admin.body.token}123`)
  assert.equal(invalid.status, 401)
})

test('Creación y restauración manual: idempotente en número de cuentas; costo bcrypt y no altera clientes', async () => {
  const cuentas = new Map()
  const prisma = { usuario: {
    findUnique: async ({ where }) => cuentas.get(where.telefono) || null,
    create: async ({ data }) => { cuentas.set(data.telefono, { id: cuentas.size + 1, ...data }); return data },
    update: async ({ where, data }) => { const a = [...cuentas.values()].find(c => c.id === where.id); Object.assign(a, data); return a }
  } }
  await assert.rejects(crearOActualizarAdmin({ prisma, telefono:'90000001', clave:'CAMBIAR_PASSWORD_ADMIN_INICIAL' }))
  await assert.rejects(crearOActualizarAdmin({ prisma, telefono:'90000001', clave:'corta' }))
  assert.equal(await crearOActualizarAdmin({ prisma, telefono:'90000001', clave:'ClaveSeguraNueva2026!' }), 'creado')
  const hash1 = cuentas.get('90000001').password
  assert.equal(bcrypt.getRounds(hash1), COSTO_BCRYPT)
  assert.equal(await crearOActualizarAdmin({ prisma, telefono:'90000001', clave:'ClaveSeguraRotada2026!' }), 'actualizado')
  assert.equal(cuentas.size,1)
  assert.equal(await bcrypt.compare('ClaveSeguraRotada2026!', cuentas.get('90000001').password),true)
  assert.equal(await bcrypt.compare('ClaveSeguraNueva2026!', cuentas.get('90000001').password),false)
  cuentas.set('90000002',{id:20,telefono:'90000002',rol:'CLIENTE',password:'hash-sin-cambiar'})
  await assert.rejects(crearOActualizarAdmin({ prisma, telefono:'90000002', clave:'ClaveSeguraNueva2026!' }),/cliente/)
  assert.equal(cuentas.get('90000002').password,'hash-sin-cambiar')
})

test('Sharp valida contenido JPEG/PNG/WebP y tamaños y crea banners con miniatura', async () => {
  const jpg = await sharp({create: {width:2300,height:1600,channels:3,background:'#e8501a'}}).jpeg().toBuffer()
  const file = {buffer:jpg,mimetype:'image/jpeg',size:jpg.length,originalname:'../../imagen-original.jpg'}
  const foto = await guardarImagen(file,'banner')
  assert.match(foto.filename,/^[0-9a-f-]{36}\.webp$/)
  assert.ok(foto.url.startsWith('/uploads/banner/'))
  const dir = path.join(process.env.UPLOADS_DIR,'banner')
  const meta = await sharp(path.join(dir,foto.filename)).metadata()
  const thumb = await sharp(path.join(dir,'thumbs',foto.filename)).metadata()
  const tam = (await fs.stat(path.join(dir,foto.filename))).size
  const mini = (await fs.stat(path.join(dir,'thumbs',foto.filename))).size
  assert.equal(meta.format,'webp');assert.equal(meta.space,'srgb')
  assert.ok(meta.width<=1920 && meta.height<=1080 && Math.abs(meta.width/meta.height-16/9)<0.02)
  assert.ok(tam<=250*1024 && mini<=40*1024 && thumb.width<=400 && thumb.height<=225)
  assert.equal(await eliminarImagenLocal(foto.url),true)
  await assert.rejects(fs.stat(path.join(dir, foto.filename)))
  await assert.rejects(fs.stat(path.join(dir, 'thumbs', foto.filename)))
})

test('Subidas inválidas: falso JPEG, MIME cambiado, archivo corrupto y límite de píxeles', async () => {
  await assert.rejects(guardarImagen({ buffer:Buffer.from('fake data for jpg'),mimetype:'image/jpeg',size:17 },'fotos'),/JPEG/)
  const valid = await sharp({create:{width:30,height:30,channels:3,background:'#ff0000'}}).png().toBuffer()
  await assert.rejects(guardarImagen({buffer:valid,mimetype:'image/jpeg',size:valid.length},'fotos'),/coincidir/)
  const alto = await sharp({ create:{width:6000,height:6000,channels:3,background:'#dddddd'} }).png().toBuffer()
  await assert.rejects(guardarImagen({buffer:alto,mimetype:'image/png',size:alto.length},'fotos'))
})

test('Multer muestra mensaje de error y no guarda un archivo falso', async () => {
  const miniApp = express()
  miniApp.post('/subir', uploadBanner, (req,res)=>res.json({url:req.file?.url}))
  const r = await supertest(miniApp).post('/subir').attach('banner',Buffer.from('No es una imagen'),'falsa.jpg')
  assert.equal(r.status,400);assert.ok(r.body.error)
})

test('Seed propio se ejecuta dos veces sin duplicar y queda prohibido en producción', async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(),'seed-tw-'))
  const semilla = path.join(temp,'semillas');await fs.mkdir(path.join(semilla,'banner'),{recursive:true});await fs.mkdir(path.join(semilla,'productos'),{recursive:true});await fs.mkdir(path.join(semilla,'banner','thumbs'),{recursive:true})
  await fs.writeFile(path.join(semilla,'banner','banner-propio-01-1.webp'),Buffer.from('test archivo binario'))
  await fs.writeFile(path.join(semilla,'banner','thumbs','banner-propio-01-1.webp'),Buffer.from('miniatura simulada'))
  await fs.writeFile(path.join(semilla,'productos','placeholder-producto.webp'),Buffer.from('placeholder'))
  const registros=[]
  const prisma={usuario:{findUnique:async()=>({id:1,rol:'ADMIN'})},banner:{
    findFirst:async({where})=> where?registros.find(x=>x.imagenUrl===where.imagenUrl)||null:registros.at(-1)||null,
    create:async({data})=>{registros.push(data);return data}
  }}
  const a=await seedImagenes({prisma,telefono:'90000001',carpetaSemillas:semilla})
  const b=await seedImagenes({prisma,telefono:'90000001',carpetaSemillas:semilla})
  assert.deepEqual(a,{archivosNuevos:2,registrosNuevos:1})
  assert.deepEqual(b,{archivosNuevos:0,registrosNuevos:0})
  assert.equal(registros.length,1)
  process.env.NODE_ENV='production'
  try {await assert.rejects(seedImagenes({prisma,telefono:'90000001',carpetaSemillas:semilla}),/prohibido/)}
  finally {process.env.NODE_ENV='test';await fs.rm(temp,{recursive:true,force:true})}
})

test('Las seis páginas admin consultan /api/auth/sesion y los atributos existentes siguen presentes', async () => {
  const base = path.resolve(__dirname,'../../frontend/admin')
  const paginas=(await fs.readdir(base)).filter(n=>n.endsWith('.html'))
  assert.equal(paginas.length,7)
  for (const f of paginas) {
    const src=await fs.readFile(path.join(base,f),'utf8')
    if(f==='predicciones.html'){
      const js=await fs.readFile(path.join(base,'../js/predicciones.js'),'utf8')
      assert.ok(js.includes('admin_token'));continue
    }
    assert.ok(src.includes('/api/auth/sesion'),f)
    assert.ok(src.includes('localStorage.getItem(\'admin_token\')'),f)
  }
})

test.after(async ()=>fs.rm(process.env.UPLOADS_DIR,{recursive:true,force:true}))

test('ICC no-sRGB, CMYK, transparencia y orientación EXIF se normalizan en WebP', async () => {
  const icc = path.resolve(__dirname,'../../tests/fixtures/p3-prueba-generado.icc')
  const inputP3 = await sharp({create:{width:800,height:450,channels:3,background:'#e8501a'}})
    .withIccProfile(icc).png().toBuffer()
  assert.ok((await sharp(inputP3).metadata()).icc)
  const conP3 = await guardarImagen({buffer:inputP3,mimetype:'image/png',size:inputP3.length},'banner')
  const carpeta = path.join(process.env.UPLOADS_DIR,'banner')
  const p3meta = await sharp(path.join(carpeta,conP3.filename)).metadata()
  assert.equal(p3meta.space,'srgb')
  assert.ok(!p3meta.icc || !p3meta.icc.length)
  const cmyk = await sharp({create:{width:450,height:300,channels:3,background:'#c94215'}})
    .toColourspace('cmyk').jpeg().toBuffer()
  const c = await guardarImagen({buffer:cmyk,mimetype:'image/jpeg',size:cmyk.length},'fotos')
  assert.equal((await sharp(path.join(process.env.UPLOADS_DIR,'productos',c.filename)).metadata()).space,'srgb')
  const alpha = await sharp({create:{width:600,height:450,channels:4,background:{r:250,g:10,b:20,alpha:0.45}}}).png().toBuffer()
  const a = await guardarImagen({buffer:alpha,mimetype:'image/png',size:alpha.length},'fotos')
  assert.equal((await sharp(path.join(process.env.UPLOADS_DIR,'productos',a.filename)).metadata()).channels,3)
  const exif = await sharp({create:{width:500,height:700,channels:3,background:'#e8501a'}})
    .withMetadata({orientation:6}).jpeg().toBuffer()
  const e = await guardarImagen({buffer:exif,mimetype:'image/jpeg',size:exif.length},'fotos')
  const eMeta = await sharp(path.join(process.env.UPLOADS_DIR,'productos',e.filename)).metadata()
  assert.ok(eMeta.width > eMeta.height, 'la rotación EXIF debe cambiar la orientación')
  for (const f of [conP3,c,a,e]) await eliminarImagenLocal(f.url)
})

test('CLI crear-admin acepta variable segura, no la imprime y devuelve error sin revelar la débil', async () => {
  const { spawnSync } = require('node:child_process')
  const temporal = await fs.mkdtemp(path.join(os.tmpdir(),'crear-admin-cli-'))
  const precarga = path.join(temporal,'fake-db.cjs')
  const rutaDB = path.resolve(__dirname,'../src/config/database.js')
  await fs.writeFile(precarga, `const p=${JSON.stringify(rutaDB)};\nrequire.cache[p]={id:p,filename:p,loaded:true,exports:{usuario:{findUnique:async()=>null,create:async()=>({id:42})},$disconnect:async()=>{}}};\n`)
  const cli = path.resolve(__dirname,'../scripts/crear-admin.js')
  const env = { ...process.env, ADMIN_PHONE:'90000123', ADMIN_PASSWORD:'SecretoDePrueba2026!', NODE_ENV:'test' }
  const ok = spawnSync(process.execPath,['--require',precarga,cli], {encoding:'utf8',env,timeout:15000})
  assert.equal(ok.status,0,ok.stderr)
  assert.match(ok.stdout,/administrativa creado/)
  assert.ok(!(ok.stdout + ok.stderr).includes(env.ADMIN_PASSWORD))
  const mal = spawnSync(process.execPath,['--require',precarga,cli],{encoding:'utf8',env:{...env,ADMIN_PASSWORD:'DEBIL_CORTA'},timeout:15000})
  assert.equal(mal.status,1)
  assert.ok(!(mal.stdout+mal.stderr).includes('DEBIL_CORTA'))
  await fs.rm(temporal,{recursive:true,force:true})
})
