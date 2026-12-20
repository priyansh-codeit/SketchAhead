const http=require('http'),fs=require('fs'),E=require('./engine');
const models=require('./models.json'),results=require('./results.json');
const home=fs.readFileSync(__dirname+'/index.html');
const {randomInt}=require('node:crypto')
const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const game=require('./game')(E,models,results,n=>Array.from({length:n},()=>alphabet[randomInt(alphabet.length)]).join(''))
setInterval(game.sweep,60000).unref()
http.createServer((req,res)=>{
 function send(code,body,mime='application/json'){
  res.writeHead(code,{'Content-Type':mime,'X-Content-Type-Options':'nosniff'});
  res.end(mime==='application/json'?JSON.stringify(body):body)
 }
 const path=req.url.split('?')[0]
 if(req.method==='GET'){
  if(path==='/')return send(200,home,'text/html; charset=utf-8')
  if(path==='/demo.mp4'){res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':fs.statSync(__dirname+'/SketchAhead_Demo.mp4').size});return fs.createReadStream(__dirname+'/SketchAhead_Demo.mp4').pipe(res)}
  if(path==='/health')return send(200,{ok:true,winner:results.winner})
  if(path==='/results')return send(200,results)
  if(path==='/report.pdf')return send(200,fs.readFileSync(__dirname+'/SketchAhead_Report.pdf'),'application/pdf')
 }
 if(req.method!=='POST'||!['/predict','/room'].includes(path))return send(404,{error:'Unknown route'})
 let body='';req.setEncoding('utf8')
 req.on('data',s=>{if(body.length<=250000)body+=s})
 req.on('end',()=>{
  if(body.length>250000)return send(413,{error:'Sketch too large'})
  if(path==='/room'){
   res.setHeader('Cache-Control','no-store')
   try{const snapshot=game.handle(JSON.parse(body));return send(200,snapshot)}
   catch(e){return send(400,{error:e instanceof SyntaxError?'Bad JSON':e.message})}
  }
  try{
   const d=JSON.parse(body).drawing
   if(!Array.isArray(d)||!d.length||d.length>100||!d.every(s=>Array.isArray(s)&&s.length&&s.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&Math.abs(v)<=10000)))||d.flat().length>8000||E.box(d)[2]<.001)throw Error()
   const a=E.score(models,E.features(d)),scores=a[results.winner]
   send(200,{winner:results.winner,label:results.cats[E.top(scores)],scores,analysis:a})
  }catch{send(422,{error:'Expected drawing with 1–100 strokes and up to 8000 finite [x,y] points.'})}
 })
}).listen(process.env.PORT||3000,'0.0.0.0')
