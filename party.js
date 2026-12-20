const storage={get(k,def=''){try{return localStorage.getItem('sketch.'+k)||def}catch{return def}},set(k,v){try{localStorage.setItem('sketch.'+k,v)}catch{}}}
const safe=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
let beepOn=false,audio=null,timerToast
function ding(f=570){
 if(!beepOn)return
 try{audio??=new AudioContext();audio.resume();const osc=audio.createOscillator(),g=audio.createGain()
 osc.frequency.value=f;osc.connect(g).connect(audio.destination);g.gain.setValueAtTime(.055,audio.currentTime)
 g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.2);osc.start();osc.stop(audio.currentTime+.21)}catch{}
}
$('sound').onclick=()=>{beepOn=!beepOn;$('sound').setAttribute('aria-pressed',beepOn);$('sound').textContent=beepOn?'Sound on':'Sound off';ding()}
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(timerToast);timerToast=setTimeout(()=>$('toast').hidden=true,3500)}
async function share(txt){try{await navigator.clipboard.writeText(txt);toast('Copied to clipboard')}catch{prompt('Copy this text',txt)}}
$('guide').onclick=$('guide2').onclick=()=>$('help').showModal()
$('dismiss').onclick=()=>$('help').close()
const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const localRoom=makeGame(E,M,R,n=>Array.from({length:n},()=>alphabet[Math.floor(Math.random()*alphabet.length)]).join(''))
let session=null,duo=null,state=null,viewKey='',pending=false,serial=0,polling=false,serverTime=0,notice=0,rev=0
let lines=[],stroke=null,dirty=false,seq=0,stamp=0,visiblePrompt=false,showingDemo=false
const hosted=online
const nickname=()=>safe(storage.get('nick','Player 1'))
const dock=$('dock'),front=$('front'),area=$('gamearea')
function lobby(joinCode=''){
 front.hidden=true;dock.hidden=false
 dock.innerHTML=`<button id="closejoin" class="link">← Back</button><h2>Play with friends</h2><p>${hosted?'Create a room or enter a friend’s code.':'This file runs offline. Play together on this screen, or open the hosted game to use separate devices.'}</p>
 <form id="joinform"><label>Your nickname<input autocomplete="off" maxlength="16" required id="nick" value="${nickname()}"></label>
 ${hosted?`<label>Room code <span class="tiny">· leave blank to host</span><input id="code" maxlength="6" autocomplete="off" placeholder="ABC123" value="${safe(joinCode)}"></label>
 <button type="submit" id="enter" class="btn dark wide">${joinCode?'Join room':'Create room'} →</button>`:''}
 <button type="button" class="btn wide" id="localduo">Local duo · one screen</button></form><p class="tiny">No account needed. Use a nickname, not your real name.</p>`
 $('closejoin').onclick=()=>{front.hidden=false;dock.hidden=true}
 if(hosted)$('code').oninput=()=>{$('enter').textContent=$('code').value.trim()?'Join room →':'Create room →'}
 $('joinform').onsubmit=e=>{e.preventDefault();connect(!hosted)}
 $('localduo').onclick=()=>connect(true)
}
$('open').onclick=()=>session?location.hash='match':lobby()
async function request(data,local){
 if(local)return localRoom.handle(data)
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),8000)
 try{
  const res=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:ctrl.signal})
  if(res.status===404)throw Error('This host needs the Node server. Local duo is available.')
  const obj=await res.json()
  if(!res.ok)throw Error(obj.error||'Room unavailable.')
  return obj
 }finally{clearTimeout(timeout)}
}
function remember(){try{if(duo||!session)sessionStorage.removeItem('sa-room');else sessionStorage.setItem('sa-room',JSON.stringify(session))}catch{}}
async function connect(local){
 if(pending)return
 pending=true
 const name=$('nick').value.trim(),code=local?'':$('code').value.trim().toUpperCase()
 try{
  const first=await request({action:code?'join':'create',code,name},local)
  session={code:first.code,key:first.key}
  if(local){
   const second=await request({action:'join',code:first.code,name:name.toLowerCase()==='player 2'?'Player B':'Player 2'},true)
   duo={[first.me]:first.key,[second.me]:second.key}
  }
  storage.set('nick',name);remember();front.hidden=false;dock.hidden=true
  viewKey='';state=first;location.hash='match';$('open').textContent='Resume room →'
  present(first);ding()
 }catch(e){toast(e.message)}finally{pending=false}
}
function localKey(op){
 if(!duo||!state?.artist)return session.key
 if(op==='guess'||op==='state'&&state.phase==='draw')return duo[Object.keys(duo).find(id=>id!==state.artist)]
 if(op==='ready'||op==='ink'||op==='state'&&state.phase==='ready')return duo[state.artist]
 return session.key
}
async function act(action,data={}){
 if(!session||pending||polling&&action==='state')return
 const me=session,id=++serial
 if(action==='state')polling=true;else pending=true
 const packet={...data,action,code:me.code,key:localKey(action),token:state?.token,round:state?.round}
 try{
  let r=await request(packet,!!duo)
  if(me!==session||id<rev)return
  rev=id
  if(duo&&r.phase==='draw'&&action!=='guess')r=await request({action:'state',code:me.code,key:duo[r.players.find(q=>q.id!==r.artist).id]},true)
  if(duo&&r.phase==='ready'&&r.me!==r.artist)r=await request({action:'state',code:me.code,key:duo[r.artist]},true)
  if(duo&&['reveal','final'].includes(r.phase)&&r.me!==r.host)r=await request({action:'state',code:me.code,key:me.key},true)
  present(r)
 }catch(e){
  if(action==='ink')dirty=true
  if(action!=='state'||Date.now()-notice>7500){toast(action==='state'?'Reconnecting… '+e.message:e.message);notice=Date.now()}
  if(/expired|Session ended/.test(e.message))detach()
 }finally{if(action==='state')polling=false;else pending=false}
}
function detach(){
 session=duo=state=null;remember();dirty=false;stroke=null;lines=[];area.innerHTML='';viewKey='';$('open').textContent='Play with friends ↗'
 history.replaceState(null,'',location.pathname+'#home');route()
}
$('exitroom').onclick=()=>{
 if(!session)return detach()
 if(!confirm('Leave the room? Your current seat will be released.'))return
 request({...session,action:'leave'},!!duo).catch(()=>{});detach()
}
$('invite').onclick=()=>share(location.origin+location.pathname+'?room='+session.code)
const tm=ms=>ms===null?'Missed':(ms/1000).toFixed(1)+'s'
const player=(r,id)=>r.players.find(q=>q.id===id)
function leaderboard(r){
 const arr=[...r.players].sort((x,y)=>y.points-x.points)
 return arr.map((p,i)=>`<div class="person"><span class="avatar">${p.name[0].toUpperCase()}</span><div><b>${safe(p.name)}</b> ${p.id===r.me&&!duo?'· You':''}<div class="tiny">${!p.here?'Away':r.phase==='lobby'?p.id===r.host?'Host':'Ready':p.id===r.artist?'Artist':p.hit!==null?'Correct at '+tm(p.hit):p.used>=2?'No guesses left':'Guesser'}</div></div><strong>${r.phase==='reveal'&&p.gain?'+'+p.gain+' / ':''}${r.points}</strong></div>`).join('')
}
function present(r){
 state=r;serverTime=Date.now()
 if(location.hash!=='#match')return
 const host=r.host===r.me||!!duo, artist=r.artist===r.me||!!duo, art=player(r,r.artist)
 $('roomtitle').textContent=(duo?'Local duo':'Room '+r.code)+'  /  '+(r.round?'Round '+r.round+' of '+r.total:'Lobby')
 $('invite').hidden=!!duo
 const k=r.token+r.phase+r.round+host+artist
 const fresh=k!==viewKey
 if(fresh){
  viewKey=k;dirty=false;stroke=null;seq=r.seq??0;lines=structuredClone(r.d);visiblePrompt=false
  const panel=content=>`<div class="arena"><article class="card pad">${content}</article><aside class="card pad"><span class="overline">SCOREBOARD</span><div id="scores"></div><div class="rule caption">+60 for a correct guess · +40 for beating the bot · +60 for a successful artist</div></aside></div>`
  if(r.phase==='lobby'){
   area.innerHTML=panel(`<span class="overline">${duo?'SHARED SCREEN':'SHARE YOUR CODE'}</span><h1 class="codeword">${duo?'Local duo':r.code}</h1><p>${duo?'Take turns drawing. The guesser looks away until the artist hides the secret word.':'Invite 1–5 friends with your room code. Every player draws once.'}</p><p id="count"></p>${host?'<button class="btn dark" id="start">Start match →</button>':'<p>Waiting for the host to start…</p>'}`)
   if(host)$('start').onclick=()=>act('start')
  }
  if(r.phase==='ready'){
   area.innerHTML=panel(`<div class="overline">ARTIST / ${safe(art.name)}</div><h2>${duo?'Guesser, look away.':artist?'Your turn to draw.':safe(art.name)+' is getting ready.'}</h2>
   <div id="private" class="secret">${duo?'<button class="btn" id="peek">Show word to artist</button>':artist?cat(r.answer):'Stand by…'}</div>
   <p>${artist?'Remember the word. No writing or numbers.':'Choose from eight objects. You have two guesses.'} <span id="clock"></span></p>
   ${artist?'<button class="btn dark" id="ready">Hide word & start →</button>':''}`)
   if(artist){
    $('ready').hidden=!!duo;$('ready').onclick=()=>act('ready')
    if(duo)$('peek').onclick=()=>{$('private').textContent=cat(r.answer);$('ready').hidden=false}
   }
   ding(740)
  }
  if(r.phase==='draw'){
   area.innerHTML=`<div class="arena"><div class="card"><div class="toolbar"><b>${duo?safe(art.name)+' draws':artist?'Draw a '+cat(r.answer).toLowerCase():safe(art.name)+' is drawing'}</b><span id="clock" class="timer"></span></div><div class="deadline"><div id="timebar"></div></div><div class="canvas"><svg viewBox="0 0 480 340" id="board" aria-label="Live sketch"></svg><span class="corner" id="waiting"></span></div>${artist?'<div class="toolbar"><button id="undoGame">↶ Undo</button><span class="tiny" id="capacity"></span><button id="clearGame">Clear</button></div>':''}</div>
   <aside class="card pad"><div id="botHint" class="overline"></div>${!artist||duo?'<h3 id="who"></h3><p id="tries" aria-live="polite"></p><div class="options" id="picks">'+choices()+'</div>':'<h3>Get your friends to guess.</h3><p>Start with the outline. Add details that make the object stand out.</p>'}<div id="scores"></div></aside></div>`
   if(artist)attachPen()
   if(!artist||duo){
    $('who').textContent=duo?player(r,r.me).name+', guess!':'What is it?'
    $('picks').onclick=e=>{if(e.target.dataset.guess!==undefined)act('guess',{value:+e.target.dataset.guess})}
   }
   ding(920)
  }
  if(r.phase==='reveal'){
   const people=r.players.filter(q=>q.hit!==null).sort((a,b)=>a.hit-b.hit)
   const first=people.length&&(r.bot===null||people[0].hit<r.bot)?people[0].name+' beat the bot':r.bot!==null?'The bot got there first':'Nobody got it this time'
   area.innerHTML=panel(`<span class="overline">${r.reason}</span><h2>${safe(first)}</h2><div class="minipaper"><svg viewBox="0 0 480 340">${ink(r.d)}</svg><div><div class="tag">Secret word</div><h2>${cat(r.answer)}</h2><p>First human · ${tm(people[0]?.hit??null)}<br>First AI hit · ${tm(r.bot)}</p></div></div>
   <div class="tiny">AI GUESSES / FIRST AND CHANGED ANSWERS</div><div class="trail">${r.history.filter((v,i)=>!i||v[1]!==r.history[i-1][1]).map(([t,c])=>`<span>${tm(t)} · ${cat(c)}</span>`).join('')||'No drawing to read'}</div>
   <div class="row">${host?'<button class="btn dark" id="nextRound">Continue →</button>':'Waiting for host…'}<button class="link" id="review">Review in sketch lab</button></div>`)
   if(host)$('nextRound').onclick=()=>act('next')
   $('review').disabled=!r.d.length;$('review').onclick=()=>{reset(structuredClone(r.d),null);location.hash='studio'}
   ding(1040)
  }
  if(r.phase==='final'){
   const high=Math.max(...r.players.map(p=>p.points)),winners=r.players.filter(p=>p.points===high).map(p=>p.name)
   const msg=winners.join(' & ')+(winners.length>1?' tied':' wins')+' · '+high+' pts'
   area.innerHTML=panel(`<span class="overline">FINAL SCORE</span><h2>${safe(msg)}</h2><p>The AI recognised ${r.botScore} of ${r.round} prompts.</p><div class="row">${host?'<button id="again" class="btn dark">Rematch</button>':'Waiting for host…'}<button id="shareWin" class="btn">Share result</button></div>`)
   if(host)$('again').onclick=()=>act('rematch')
   $('shareWin').onclick=()=>share('SketchAhead / '+msg+' · AI got '+r.botScore+'/'+r.round)
   ding(880);setTimeout(()=>ding(1320),190)
  }
 }
 if($('scores'))$('scores').innerHTML=leaderboard(r)
 if(r.phase==='lobby'){
  const n=r.players.filter(p=>p.here).length;$('count').textContent=n+' players connected'+(n<2?' · Waiting for a friend':'')
  if(host)$('start').disabled=n<2
 }
 if(r.phase==='draw'){
  if(!artist)lines=r.d
  drawLines()
  $('botHint').textContent=r.bot===null?'AI / Watching…':'AI / Answered at '+tm(r.bot)
  if(!artist||duo){
   const p=player(r,r.me)
   $('tries').textContent=p.hit!==null?'Correct! Waiting for the reveal.':p.used===2?'Out of guesses.':p.used?'Try again · 1 guess left':'Two guesses. Pick an object.'
   for(const el of $('picks').querySelectorAll('button'))el.disabled=!r.d.length||p.used===2||p.hit!==null||r.guess.includes(+el.dataset.guess)
  }
 }
 clock()
}
function clock(){
 if(!state||!$('clock'))return
 const left=Math.max(0,state.left-(Date.now()-serverTime))
 $('clock').textContent=Math.ceil(left/1000)+'s';$('clock').classList.toggle('urgent',left<6000)
 if($('timebar'))$('timebar').style.width=Math.min(100,left/350)+'%'
}
function choices(){return R.cats.map((_,i)=>`<button class="btn" data-guess="${i}">${cat(i)}</button>`).join('')}
function drawLines(){
 if(!$('board'))return
 $('board').innerHTML=ink(lines)
 $('waiting').textContent=lines.length?'':'Waiting for the first stroke…'
 if($('capacity'))$('capacity').textContent=lines.length+' / 80 strokes'
}
function attachPen(){
 const el=$('board')
 const xy=e=>{const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(el.getScreenCTM().inverse());return [Math.round(Math.max(0,Math.min(480,q.x))),Math.round(Math.max(0,Math.min(340,q.y)))]}
 function paint(){dirty=true;drawLines()}
 el.onpointerdown=e=>{if(!e.isPrimary||stroke||e.button!==0)return;if(lines.length>=80||lines.flat().length>=5000)return toast('Canvas full. Undo or clear to continue.');stroke=[xy(e)];lines.push(stroke);el.setPointerCapture(e.pointerId);paint()}
 el.onpointermove=e=>{if(!stroke||!e.isPrimary||lines.flat().length>=5000)return;const q=xy(e),p=stroke.at(-1);if(Math.hypot(q[0]-p[0],q[1]-p[1])>2){stroke.push(q);paint()}}
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{if(e.isPrimary){stroke=null;paint()}}
 $('undoGame').onclick=()=>{lines.pop();stroke=null;paint()}
 $('clearGame').onclick=()=>{lines=[];stroke=null;paint()}
}
setInterval(()=>{
 if(!session)return
 if(location.hash!=='#match'){if(Date.now()-stamp>5000){stamp=Date.now();act('state')}return}
 clock()
 if(pending)return
 if(dirty&&state?.phase==='draw'){dirty=false;act('ink',{seq:++seq,d:structuredClone(lines)})}
 else if(Date.now()-stamp>(state?.phase==='draw'?240:800)){stamp=Date.now();act('state')}
},100)
function handleRoutes(){
 if(location.hash==='#match'){if(!session){location.hash='home';return}viewKey='';act('state')}
 document.body.classList.toggle('ingame',location.hash==='#match')
}
window.addEventListener('hashchange',handleRoutes)
try{if(hosted)session=JSON.parse(sessionStorage.getItem('sa-room'))}catch{}
if(session){$('open').textContent='Resume room →';handleRoutes()}
else if(location.hash==='#match')location.hash='home'
const joined=new URL(location.href).searchParams.get('room')
if(joined&&!session&&hosted)lobby(joined)
if(online)fetch('/health').then(r=>{if(!r.ok)throw Error();return r.json()}).then(()=>status('Online')).catch(()=>status('Local mode'))
// Daily solo race. The date seeds the same five distinct test sketches on every device.
function dailySet(){
 const day=Math.floor(Date.now()/86400000)
 let seed=day>>>0
 function rand(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(n*seed/4294967296)}
 const ids=R.cats.map((_,i)=>i)
 return ids.slice(0,5).map(()=>examples[ids.splice(rand(ids.length),1)[0]*8+rand(8)])
}
const dayKey=new Date().toISOString().slice(0,10)
let race=[],turn=0,points=0,streak=0,longest=0,lastTime=0,runId=0,actualWins=0
function dailyStart(){
 if(session&&location.hash==='#match')return
 dock.hidden=true;front.hidden=true;race=dailySet();turn=0;points=streak=longest=actualWins=0
 dock.hidden=false;dock.innerHTML=`<div class="overline">DAILY / ${dayKey} UTC</div><h2>Five sketches. One shot each.</h2><p>Guess as the ink appears. Each sketch takes 12 seconds. The AI checks every 2 seconds. Get 60 points for a hit and 40 more for beating its first correct guess. A miss breaks your streak.</p><p>Best today · ${+storage.get(dayKey,0)} / 500</p><button id="launch" class="btn dark wide">Start challenge →</button><button class="link" id="escapeDaily">Back to menu</button>`
 $('escapeDaily').onclick=()=>{dock.hidden=true;front.hidden=false}
 $('launch').onclick=()=>{location.hash='daily';dailyRound()}
}
function dailyRound(){
 const id=++runId,item=race[turn],d=item.d
 let bot=null
 for(let ms=2000;ms<=12000;ms+=2000){
  const v=E.score(M,E.features(E.prefix(d,ms/12000)))[R.winner]
  if(top(v)===item.label){bot=ms;break}
 }
 $('dailyarea').innerHTML=`<div class="arena"><div class="card pad"><div class="row between"><span class="overline">SKETCH ${turn+1} / 5</span><b id="dailytime"></b></div><svg class="dailyart" id="dailyink" viewBox="0 0 480 340"></svg><div class="row between"><b>${points} pts</b><span>${streak} correct in a row</span></div></div><div class="card pad" id="dailybox"><h2>What do you see?</h2><p>Choose once before the timer runs out.</p><div class="options" id="dailyguess">${choices()}</div><a href="#home" class="link">End challenge</a></div></div>`
 const start=performance.now(),display=fitted(d)
 function end(value){
  if(id!==runId)return
  runId++
  const ms=Math.min(12000,performance.now()-start),right=value===item.label&&ms<12000,won=right&&(bot===null||ms<bot),gain=right?(won?100:60):0
  points+=gain;streak=right?streak+1:0;longest=Math.max(streak,longest);if(won)actualWins++
  $('dailyink').innerHTML=ink(display);$('dailytime').textContent='+'+gain+' pts'
  $('dailybox').innerHTML=`<div class="overline">${won?'FASTER THAN AI':right?'CORRECT':'MISSED'}</div><h2>${cat(item.label)}</h2><p>${ms===12000?'Time expired':'You picked '+cat(value)+' at '+tm(ms)}. AI first correct guess · ${tm(bot)}.</p><button class="btn dark" id="onward">${turn===4?'See score':'Next sketch'} →</button>`
  ding(right?870:240)
  $('onward').onclick=()=>{turn++;if(turn<5)return dailyRound()
   const high=Math.max(points,+storage.get(dayKey,0));storage.set(dayKey,high)
   $('dailyarea').innerHTML=`<div class="card pad gameover"><span class="overline">DAILY COMPLETE</span><h1>${points} / 500</h1><p>You beat the bot ${actualWins} times. Longest streak · ${longest}. Best today · ${high}.</p><div class="row"><button id="shareDaily" class="btn dark">Copy scorecard</button><a class="btn" href="#home">Main menu</a></div></div>`
   $('shareDaily').onclick=()=>share('SketchAhead · '+dayKey+' · '+points+'/500 · Beat the AI '+actualWins+'/5 · Best streak '+longest+(online?' · '+location.origin:''))
  }
 }
 $('dailyguess').onclick=e=>{if(e.target.dataset.guess!==undefined)end(+e.target.dataset.guess)}
 function tick(now){
  if(runId!==id)return
  const t=Math.max(0,now-start)
  if(t>=12000)return end(-1)
  $('dailyink').innerHTML=ink(E.prefix(display,reduced.matches?Math.ceil((t+1)/3000)*.25:Math.max(.002,t/12000)))
  $('dailytime').textContent=((12000-t)/1000).toFixed(1)+'s'
  requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
$('dailyBtn').onclick=dailyStart
window.addEventListener('hashchange',()=>{if(location.hash!=='#daily'){runId++;if($('launch')){front.hidden=false;dock.hidden=true}}})
if(location.hash==='#daily')location.hash='home'
if(!reduced.matches)for(let i=0;i<22;i++){
 const particle=document.createElement('i');particle.className='spark'
 particle.style.cssText='width:2px;height:2px;top:'+(15+Math.random()*80)+'%;left:'+(43+Math.random()*53)+'%;animation-delay:-'+Math.random()*6+'s;animation-duration:'+(4+Math.random()*5)+'s'
 $('sky').append(particle)
}

if(online)$('demoLink').href='/demo.mp4'
