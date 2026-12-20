// Pure room rules shared by the offline pair and the HTTP service.
function makeGame(engine, models, results, token, now=Date.now, random=Math.random) {
 const rooms=new Map(), TTL=1800000, GRACE=30000, ROUND=35000;
 function fail(message){throw new Error(message)}
 function member(name){
  if(typeof name!=='string'||!/^[\p{L}\p{N} _-]{1,16}$/u.test(name.trim()))fail('Use 1–16 letters, numbers, spaces, underscores or hyphens.')
  return {id:token(8),key:token(32),name:name.trim(),points:0,seen:now(),tries:[],hit:null,gain:0,quit:false}
 }
 const here=p=>!p.quit&&now()-p.seen<GRACE
 function reset(r){
  r.people=r.people.filter(here)
  for(const p of r.people)Object.assign(p,{points:0,hit:null,tries:[],gain:0})
  Object.assign(r,{phase:'lobby',round:0,artist:null,d:[],answer:null,bot:null,history:[],deck:[],botScore:0,reason:'',turn:0})
 }
 function next(r){
  const person=r.order.slice(r.turn).find(id=>r.people.some(p=>p.id===id&&here(p)))
  if(!person||r.people.filter(here).length<2){r.phase='final';return}
  r.turn=r.order.indexOf(person)+1
  for(const p of r.people)Object.assign(p,{tries:[],hit:null,gain:0})
  const card=r.deck.splice(Math.floor(random()*r.deck.length),1)[0]
  Object.assign(r,{phase:'ready',artist:person,answer:card,d:[],round:r.round+1,history:[],bot:null,deadline:now()+30000,lastSeq:-1,reason:'',sample:0})
 }
 function sample(r,elapsed){
  if(!r.d.length||engine.box(r.d)[2]<1)return
  const v=engine.score(models,engine.features(r.d))[results.winner],i=engine.top(v)
  r.history.push([elapsed,i,Math.round(v[i]*1000)/1000])
  if(r.bot===null&&i===r.answer)r.bot=elapsed
 }
 function finish(r,reason){
  if(!['draw','ready'].includes(r.phase))return
  const skipped=r.phase==='ready'||reason==='Artist left'
  if(!skipped)sample(r,Math.min(ROUND,now()-r.start))
  r.phase='reveal';r.reason=reason
  if(skipped)return
  const guesses=r.people.filter(p=>p.hit!==null)
  if(r.bot!==null)r.botScore++
  for(const p of r.people){
   p.gain=p.id===r.artist?guesses.length?60:0:p.hit===null?0:60+(r.bot===null||p.hit<r.bot?40:0)
   p.points+=p.gain
  }
 }
 function advance(r){
  const live=r.people.filter(here)
  if(live.length&&!live.some(p=>p.id===r.host))r.host=live[0].id
  if(!['ready','draw'].includes(r.phase))return
  if(!live.some(p=>p.id===r.artist))return finish(r,'Artist left')
  if(r.phase==='ready'){if(now()>=r.deadline)finish(r,'Prompt expired');return}
  const elapsed=now()-r.start
  if(elapsed>=ROUND)return finish(r,'Time is up')
  if(elapsed>=r.sample){sample(r,elapsed);r.sample=elapsed+2000}
  if(live.length<2)return finish(r,'No guessers left')
  if(live.every(p=>p.id===r.artist||p.hit!==null||p.tries.length>=2))finish(r,'Guesses locked')
 }
 function view(r,p,issue=false){
  const shown=r.phase==='reveal'||r.phase==='final'
  return {code:r.code,host:r.host,me:p.id,...(issue?{key:p.key}:{}),artist:r.artist,phase:r.phase,
    round:r.round,total:r.order?.length||0,token:r.match,seq:r.lastSeq,
    left:Math.max(0,(r.deadline||0)-now()),bot:r.bot,botScore:r.botScore,
    guess:p.tries,answer:shown||r.artist===p.id?r.answer:null,d:r.d,history:shown?r.history:[],reason:r.reason,
    players:r.people.filter(q=>!q.quit||r.phase!=='lobby').map(q=>({id:q.id,name:q.name,points:q.points,gain:q.gain,here:here(q),hit:q.hit,used:q.tries.length}))}
 }
 function handle(b){
  if(!b||typeof b.action!=='string')fail('Invalid request.')
  const op=b.action
  if(op==='create'){
   if(rooms.size>=300)fail('Server is busy. Try again later.')
   let code=token(6);while(rooms.has(code))code=token(6)
   const p=member(b.name),r={code,host:p.id,people:[p],touch:now(),match:token(8)}
   reset(r);rooms.set(code,r);return view(r,p,true)
  }
  const r=rooms.get(b.code)
  if(!r||now()-r.touch>TTL)fail('Room expired or code not found.')
  if(op==='join'){
   advance(r)
   if(r.phase!=='lobby')fail('This match has started. Join after the rematch reset.')
   r.people=r.people.filter(here)
   if(r.people.length>=6)fail('This room is full.')
   const p=member(b.name)
   if(r.people.some(q=>q.name.toLowerCase()===p.name.toLowerCase()))fail('Choose a different nickname.')
   if(!r.people.length)r.host=p.id
   r.people.push(p);r.touch=now();return view(r,p,true)
  }
  const p=r.people.find(q=>q.key===b.key&&!q.quit)
  if(!p)fail('Session ended. Join again.')
  r.touch=p.seen=now()
  advance(r)
  if(op==='state')return view(r,p)
  if(op==='leave'){p.quit=true;advance(r);return {left:true}}
  if(b.token!==r.match||b.round!==r.round)fail('Round changed. Refreshing.')
  if(['start','next','rematch'].includes(op)&&p.id!==r.host)fail('Only the host can do that.')
  if(op==='start'&&r.phase==='lobby'){
   if(r.people.filter(here).length<2)fail('Invite at least one more player.')
   reset(r);r.order=r.people.map(q=>q.id);r.deck=results.cats.map((_,i)=>i);r.match=token(8);next(r)
  }else if(op==='ready'&&r.phase==='ready'&&p.id===r.artist){
   r.phase='draw';r.start=now();r.deadline=r.start+ROUND;r.sample=2000
  }else if(op==='ink'&&r.phase==='draw'&&p.id===r.artist){
   const d=b.d
   if(!Number.isSafeInteger(b.seq)||b.seq<=r.lastSeq)return view(r,p)
   if(!Array.isArray(d)||d.length>80||!d.every(s=>Array.isArray(s)&&s.length&&s.every(pt=>Array.isArray(pt)&&pt.length===2&&pt.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=(i?340:480))))||d.flat().length>5000)fail('Drawing too large or invalid.')
   r.d=d;r.lastSeq=b.seq
  }else if(op==='guess'&&r.phase==='draw'&&p.id!==r.artist){
   if(!r.d.length||engine.box(r.d)[2]<1)fail('Wait for the first stroke.')
   if(p.hit!==null||p.tries.length>=2)fail('Guesses already locked.')
   if(!Number.isInteger(b.value)||b.value<0||b.value>=8||p.tries.includes(b.value))fail('Try a different guess.')
   p.tries.push(b.value);if(b.value===r.answer)p.hit=now()-r.start
   advance(r)
  }else if(op==='next'&&r.phase==='reveal'){next(r)}
  else if(op==='rematch'&&['final','reveal'].includes(r.phase)){
   if(r.phase==='reveal'&&r.people.filter(here).length>=2)fail('Finish the match first.')
   reset(r);r.order=[];r.match=token(8)
  }else fail('That action is unavailable right now.')
  return view(r,p)
 }
 return {handle,sweep:()=>{for(const [k,r] of rooms)if(now()-r.touch>TTL)rooms.delete(k)}}
}
if(typeof module!=='undefined')module.exports=makeGame;
