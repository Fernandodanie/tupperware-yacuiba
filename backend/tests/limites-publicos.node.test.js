const {test}=require('node:test')
const assert=require('node:assert/strict')
const {crearLimitador,buckets}=require('../src/middlewares/limites-publicos')
function invocar(lim,ip){let estado=200;let siguiente=false;let cabecera={};lim({ip},{set:(k,v)=>cabecera[k]=v,status:n=>{estado=n;return {json:()=>{}}}},()=>siguiente=true);return {estado,siguiente,cabecera}}
test('registro limita 5/hora por IP; otra IP sigue funcionando',()=>{
 buckets.clear();let t=1;const l=crearLimitador('registro',()=>t)
 for(let i=0;i<5;i++)assert.equal(invocar(l,'IP1').siguiente,true)
 assert.equal(invocar(l,'IP1').estado,429)
 assert.equal(invocar(l,'IP2').siguiente,true)
 t+=3600001;assert.equal(invocar(l,'IP1').siguiente,true)
})
test('subidas limitadas a 20/15min por IP y devuelven Retry-After',()=>{
 buckets.clear();const l=crearLimitador('subida',()=>100)
 for(let i=0;i<20;i++)assert.equal(invocar(l,'IP3').siguiente,true)
 let r=invocar(l,'IP3');assert.equal(r.estado,429);assert.ok(+r.cabecera['Retry-After']>0)
})
