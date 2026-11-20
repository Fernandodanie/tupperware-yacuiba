// El ML nunca se expone al navegador: proxy protegido por JWT administrador.
const express = require('express')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const router = express.Router()
router.use(verifyToken, requireRole('ADMIN'))
const URL_ML = process.env.ML_SERVICE_URL || 'http://ml-service:8000'
async function llamar(path, payload, token=false, method='POST') {
  const headers = { 'Content-Type':'application/json' }
  if (token) headers['X-Internal-Token'] = process.env.ML_INTERNAL_TOKEN || ''
  const result = await fetch(URL_ML+path, {
    method, headers, ...(method==='GET' ? {} : {body:JSON.stringify(payload)}),
    signal: AbortSignal.timeout(10000)
  })
  if (!result.ok) throw new Error('Servicio de predicciones no disponible')
  return result.json()
}
router.get('/', async (req,res) => {
  const horizonte=Number(req.query.horizonte ?? 6)
  const agrupar_por=req.query.agrupar_por || 'total'
  if (!Number.isInteger(horizonte)||horizonte<1||horizonte>12 || !['total','categoria'].includes(agrupar_por)) {
    return res.status(400).json({error:'Parámetros de predicción inválidos'})
  }
  try {return res.json(await llamar('/predict',{horizonte_meses:horizonte,agrupar_por}))}
  catch {return res.status(503).json({error:'Predicciones temporalmente no disponibles. El resto del sitio funciona normalmente.'})}
})
router.get('/historial', async (req,res) => {
  const agrupar_por=req.query.agrupar_por || 'total'
  if (!['total','categoria'].includes(agrupar_por) || Array.isArray(req.query.agrupar_por)) {
    return res.status(400).json({error:'Parámetro de historial inválido'})
  }
  try {
    const q=new URLSearchParams({agrupar_por}).toString()
    return res.json(await llamar('/history?'+q,null,false,'GET'))
  } catch {return res.status(503).json({error:'Historial temporalmente no disponible. El resto del sitio funciona normalmente.'})}
})
router.get('/productos', async (req,res) => {
  const temporada=String(req.query.temporada || 'verano')
  if(!['verano','invierno','navidad','regreso_a_clases','dia_de_la_madre','todo_el_anio'].includes(temporada)){
    return res.status(400).json({error:'Temporada inválida'})
  }
  try {return res.json(await llamar('/products?'+new URLSearchParams({temporada}),null,false,'GET'))}
  catch {return res.status(503).json({error:'Análisis de unidades no disponible'})}
})
router.get('/monitoreo', async (_req,res)=>{
  try{return res.json(await llamar('/monitor',null,false,'GET'))}
  catch{return res.status(503).json({error:'Monitoreo no disponible'})}
})
router.post('/reentrenar', async (_req,res) => {
  try {return res.json(await llamar('/train',{},true))}
  catch {return res.status(503).json({error:'No se pudo reentrenar el modelo'})}
})
module.exports=router
