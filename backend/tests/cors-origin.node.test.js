const { test } = require('node:test')
const assert = require('node:assert/strict')
const { controlarOrigen } = require('../src/middlewares/cors-origin')
function pedir(origen,host='localhost:8080',proto='http'){
 const res={statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v},status(s){this.statusCode=s;return this},json(o){this.error=o.error;return this},sendStatus(s){this.statusCode=s;return this}}
 const req={protocol:proto,method:'POST',get(k){return {origin:origen,host}[k]}}
 let next=false;controlarOrigen(req,res,()=>next=true)
 return {...res,next}
}
test('CORS sin origen admite CLI y mismo origen con puerto publicado',()=>{
 assert.equal(pedir(null).next,true)
 assert.equal(pedir('http://localhost:8080').next,true)
 assert.equal(pedir('http://localhost:8080').headers['Access-Control-Allow-Origin'],undefined)
})
test('CORS impide otro origen por defecto',()=>{
 assert.equal(pedir('https://atacante.example').statusCode,403)
 assert.equal(pedir('https://atacante.example').next,false)
})
test('CORS respeta origen HTTPS tras Caddy y su hostname',()=>{
 assert.equal(pedir('https://ejemplo.com','ejemplo.com','https').next,true)
 assert.equal(pedir('http://ejemplo.com','ejemplo.com','https').statusCode,403)
})
