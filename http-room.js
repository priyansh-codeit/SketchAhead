// Exercise separate identities through the real room HTTP endpoint.
const assert=require('node:assert/strict'),data=require('./examples')
module.exports=async function smoke(url){
 const request=async (a,action,fields={})=>{
  const {code,key,token,round}=a
  const res=await fetch(url+'/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,code,key,token,round,...fields})})
  const v=await res.json()
  if(!res.ok)throw Error(v.error)
  return {...v,key:v.key||key}
 }
 let one=await request({},'create',{name:'Artist'})
 let two=await request({code:one.code},'join',{name:'Guesser'})
 one=await request(one,'start');two=await request(two,'state')
 assert.equal(two.answer,null)
 assert.equal(one.me,one.artist)
 one=await request(one,'ready')
 const d=data.find(v=>v.label===one.answer).d
 one=await request(one,'ink',{d,seq:1})
 two=await request(two,'state')
 assert.deepEqual(two.d,d);assert.equal(two.answer,null)
 two=await request(two,'guess',{value:one.answer})
 assert.equal(two.phase,'reveal')
 assert.equal(two.players[0].points,60)
 one=await request(one,'next')
 two=await request(two,'state')
 assert.equal(two.artist,two.me);assert.equal(one.answer,null)
 two=await request(two,'ready')
 await request(two,'ink',{d,seq:2})
 one=await request(one,'guess',{value:two.answer})
 one=await request(one,'next');assert.equal(one.phase,'final')
 one=await request(one,'rematch');assert.equal(one.phase,'lobby')
 await request(one,'leave');await request(two,'leave')
 console.log('Two-player HTTP game and rematch passed')
}
