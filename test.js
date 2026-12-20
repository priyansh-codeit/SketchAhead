const assert=require('node:assert/strict'),fs=require('fs'), E=require('./engine'),M=require('./models'),R=require('./results'),sketches=require('./examples'),splits=require('./splits');
assert.equal(new Set(Object.values(splits).flat()).size,1600);
assert.equal(R.winner,'boost');
for(const item of sketches){
  assert(splits[item.split].includes(item.id));
  for(const f of [.25,.5,.75,1]){
    const x=E.features(E.prefix(item.d,f));assert.equal(x.length,58);
    const s=E.score(M,x);assert.equal(s.members.length,31);assert.equal(s.stages.length,45)
    for(const k of ['tree','bag','boost'])assert(Math.abs(s[k].reduce((a,b)=>a+b,0)-1)<1e-9)
  }
}
const d=sketches[11].d;
assert.equal(E.top(E.score(M,E.features(d)).boost),1);
assert.equal(E.top(E.score(M,E.features(d.slice(1))).boost),5);
const script=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0]
const dom={},node=id=>dom[id]??(dom[id]={id,value:id==='split'?'test':'',style:{},setAttribute(){},removeAttribute(){}})
const document={body:{classList:{toggle(){}}},getElementById:node,addEventListener(){},querySelectorAll(){return []}}
new Function('document','window','location','matchMedia','cancelAnimationFrame','setInterval',script)(document,{scrollTo(){},addEventListener(){}},{protocol:'file:',hash:'',href:'file:///index.html'},()=>({matches:true}),()=>{},()=>{})
assert.equal(dom.guess.textContent,'Cat');dom.remove.onclick();assert.equal(dom.guess.textContent,'Sun');dom.back.onclick();assert.equal(dom.guess.textContent,'Cat')
for(const key of ['tree','bag','boost']){dom.methods.onclick({target:{dataset:{key}}});dom.next.onclick();assert(dom.lesson.innerHTML.length>100)}
dom.split.value='train';dom.split.onchange();assert(dom.origin.textContent.includes('TRAINING'));dom.play.onclick();assert.equal(dom.pct.textContent,'25% ink')
console.log('Engine and UI state tests passed')
const server=require('child_process').spawn(process.execPath,['server.js'],{env:{...process.env,PORT:3129},stdio:'inherit'})
async function check(){
 const url='http://127.0.0.1:3129';
 try{
  for(let i=0;i<30;i++){try{await fetch(url+'/health');break}catch{await new Promise(r=>setTimeout(r,100))}}
  const post=drawing=>fetch(url+'/predict',{method:'POST',body:JSON.stringify({drawing})})
  assert.equal((await (await post(d)).json()).label,'cat');
  assert.equal((await (await post(d.slice(1))).json()).label,'sun');
  assert.equal((await post([])).status,422);
  assert.equal((await fetch(url+'/results')).status,200)
  assert.equal((await fetch(url+'/')).status,200)
  if(fs.existsSync('SketchAhead_Report.pdf'))assert.equal((await fetch(url+'/report.pdf')).status,200)
  await require('./http-room')(url)
  console.log('API tests passed')
 } finally {server.kill()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
