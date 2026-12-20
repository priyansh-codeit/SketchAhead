const $=id=>document.getElementById(id), E=Engine,keys=['tree','bag','boost'],labels={tree:'Decision tree',bag:'Bagging',boost:'Gradient boosting'},cat=i=>R.cats[i][0].toUpperCase()+R.cats[i].slice(1),pct=n=>(100*n).toFixed(1)+'%',top=E.top;
const online=location.protocol.startsWith("http"),reduced=matchMedia("(prefers-reduced-motion: reduce)");
let sample=examples[11],drawing=[],pen=null,portion=100,method='tree',step=0,frame=null,sequence=0,selected=null,set=3,ghost=null,active=[],a=null;
const fitted=(d)=>{
 if(!d.length)return [];
 const [x,y,r]=E.box(d);
 return d.map(s=>s.map(p=>[100+(p[0]-x)*280/r,30+(p[1]-y)*280/r]))
}
const ink=(d,highlight=-1,width=4)=>d.map((s,i)=>`<path fill="none" stroke="${i===highlight?'#ff713a':'#182038'}" stroke-width="${i===highlight?width+1:width}" stroke-linecap="round" stroke-linejoin="round" d="M${s.join(' L')} l0.01 0"/>`).join('');
const best=(v,n=3)=>v.map((s,i)=>[i,s]).sort((a,b)=>b[1]-a[1]).slice(0,n);
const bars=v=>best(v).map(([i,s])=>`<div class="barrow"><b>${cat(i)}</b><div class="meter"><div class="fill" style="width:${pct(s)}"></div></div><span class="tiny">${pct(s)}</span></div>`).join('');
function status(t){$('network').innerHTML='<span class="signal"></span>'+t}
function gallery(){
 const pool=examples.filter(x=>x.split===$('split').value)
 $('gallery').innerHTML=R.cats.map((_,i)=>{
  let item=pool[i*8+set];
  return `<button data-i="${examples.indexOf(item)}" class="${sample===item?'active':''}"><svg viewBox="0 0 480 340" aria-hidden="true">${ink(fitted(item.d),-1,9)}</svg>${cat(i)}</button>`
 }).join('')
 $('splitnote').textContent=$('split').value==='test'?'These examples were held out of training. Pick a tile, then press Replay.':'The models learned from these examples. They illustrate how the models work. Use Results for unseen performance.'
}
function stop(){cancelAnimationFrame(frame);frame=null;$('play').textContent='▶ Replay'}
function reset(d,which){
 stop();sample=which;drawing=d;pen=null;portion=100;selected=null;ghost=null;step=0;gallery();update()
}
function choose(item){reset(item.d,item)}
$('gallery').onclick=e=>{const b=e.target.closest('button');if(b)choose(examples[+b.dataset.i])}
$('more').onclick=()=>{set=(set+1)%8;const i=sample?.label??1;choose(examples.filter(x=>x.split===$('split').value&&x.label===i)[set])}
$('split').onchange=()=>choose(examples.filter(x=>x.split===$('split').value&&x.label===(sample?.label??1))[set])
$('new').onclick=$('clear').onclick=()=>reset([],null)
$('undo').onclick=()=>reset(drawing.slice(0,-1),null)
$('restore').onclick=()=>{if(ghost){stop();portion=100;drawing=ghost;ghost=null;selected=null;update()}else if(sample)choose(sample);else choose(examples.filter(x=>x.split===$('split').value&&x.label===1)[set])}
const paper=$('paper')
function point(e){const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(paper.getScreenCTM().inverse());return [Math.round(Math.max(0,Math.min(480,p.x))),Math.round(Math.max(0,Math.min(340,p.y)))]}
paper.onpointerdown=e=>{
 if(pen||!e.isPrimary||e.button!==0)return
 if(sample)reset([],null)
 stop();if(drawing.length>=100||drawing.flat().length>=8000){$('hint').textContent='Full canvas · clear to start again';return}
 sequence++;portion=100;ghost=null;selected=null;pen=[point(e)];drawing.push(pen);paper.setPointerCapture(e.pointerId);$('hint').textContent='';paper.innerHTML=ink(drawing)
}
paper.onpointermove=e=>{
 if(!pen||!e.isPrimary)return
 const q=point(e),last=pen.at(-1)
 if(Math.hypot(q[0]-last[0],q[1]-last[1])>=2&&drawing.flat().length<8000){pen.push(q);paper.innerHTML=ink(drawing)}
}
paper.onpointerup=paper.onpointercancel=paper.onlostpointercapture=e=>{if(!pen||!e.isPrimary)return;pen=null;step=0;update()}
function seek(v){stop();portion=+v;step=0;if(!ghost)selected=null;update()}
$('scrub').oninput=e=>seek(e.target.value)
$('fraction').oninput=e=>seek(e.target.value)
$('play').onclick=()=>{
 if(frame){stop();update();return}
 if(reduced.matches){seek(portion>=100?25:Math.min(100,portion+25));return}
 if(portion===100)portion=0
 const t=performance.now()-portion*42
 $('play').textContent='Ⅱ Pause'
 let last=-1
 const tick=now=>{
  portion=Math.max(1,Math.min(100,Math.floor((now-t)/42)))
  if(portion===100){stop();update();return}
  if(portion!==last){last=portion;update(true)}
  frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&frame){stop();update()}})
function update(fast=false){
 const id=++sequence
 active=E.prefix(drawing,portion/100)
 const ok=active.length&&E.box(active)[2]>.001
 const n=active.length
 $('origin').textContent=(ghost?'EDITED':sample?(sample.split==='train'?'TRAINING':'HELD OUT'):'FREEHAND')+' / '+n+' stroke'+(n===1?'':'s')
 $('actual').textContent=sample&&!ghost?'Label · '+cat(sample.label):''
 $('pct').textContent=portion+'% ink';$('partial').textContent=portion+'%';$('fraction').value=$('scrub').value=portion
 $('play').disabled=$('scrub').disabled=$('fraction').disabled=!drawing.length;$('undo').disabled=!drawing.length
 if(reduced.matches)$('play').textContent='Step 25%'
 $('winner').textContent=labels[R.winner]
 $('hint').textContent=n?'':'Start drawing here'
 paper.innerHTML=ink(sample?fitted(drawing).length?E.prefix(fitted(drawing),portion/100):[]:active)
 if(!ok){
  a=null;$('live-comparison').innerHTML='';$('guess').textContent='Waiting for ink';$('bars').innerHTML='<p>Try a cat, sun, tree, umbrella, bicycle, fish, flower or house.</p>';$('change').innerHTML='Lift your pen to get a guess. The model only knows these eight objects.';lesson();return
 }
 a=E.score(M,E.features(active));render(fast)
 if(online&&!fast){
  fetch('/predict',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({drawing:active})})
  .then(r=>{if(!r.ok)throw Error();return r.json()}).then(v=>{if(sequence!==id)return;a=v.analysis;status('API connected');render(false)})
  .catch(()=>{if(sequence===id)status('Local fallback')})
 }
}
function render(fast){
 const v=a[R.winner],c=top(v)
 $('guess').textContent=cat(c)
 $('bars').innerHTML=bars(v)
 $('live-comparison').innerHTML=keys.map(k=>`<div class="model-strip ${k}"><span>${labels[k]}</span><strong>${cat(top(a[k]))}</strong><span>${pct(Math.max(...a[k]))}</span><div class="meter"><div class="fill" style="width:${pct(Math.max(...a[k]))}"></div></div></div>`).join('')
 const card=$('change')
 if(fast||portion!==100){card.innerHTML='<b>Rewind the ink</b><p>Each guess uses only the visible part. Return to 100% to test individual strokes.</p>'}
 else if(ghost){
  card.innerHTML=`<b>Stroke ${selected+1} removed</b><p>${cat(top(E.score(M,E.features(ghost))[R.winner]))} → ${cat(c)}. The model sees only the strokes that remain.</p><button class="link" id="back">Put it back ↶</button>`
  $('back').onclick=$('restore').onclick
 }else if(active.length>1){
  let strongest=null
  for(let j=0;j<active.length;j++){
   const d=active.filter((s,i)=>i!==j);if(E.box(d)[2]<.001)continue
   const probs=E.score(M,E.features(d))[R.winner],drop=v[c]-probs[c];
   if(!strongest||drop>strongest.drop)strongest={j,drop,probs,d}
  }
  if(strongest){
   const {j,drop,probs,d}=strongest
   paper.innerHTML=ink(sample?fitted(drawing):drawing,j)
   card.innerHTML=`<b>What if you erase stroke ${j+1}?</b><p>The ${cat(c).toLowerCase()} score ${drop>0?'drops':drop===0?'stays':'rises'} from ${pct(v[c])} to ${pct(probs[c])}. ${top(probs)!==c?cat(top(probs))+' takes the lead.':''}</p><button class="link" id="remove">Remove the orange stroke →</button>`
   $('remove').onclick=()=>{stop();ghost=drawing;drawing=d;selected=j;step=0;update()}
  }else card.innerHTML='Add another stroke to compare scores.'
 }else card.innerHTML='<b>One continuous stroke</b><p>Rewind to test early guesses. Draw a second stroke to try removing one.</p>'
 if(!$('inside').hidden)lesson()
}
function overlay(f){
 const d=fitted(active)
 let area=''
 if(f>=22){
  const i=f-22;
  for(let j=0;j<36;j++){
   const x=100+(j%6)*280/6,y=30+Math.floor(j/6)*280/6
   area+=`<rect x="${x}" y="${y}" width="46.67" height="46.67" stroke="#928f84" stroke-width=".65" fill="${i===j?'#ffe884':'none'}"/>`
  }
 }else if(f===11||f===12||f===13||f>=15&&f<=20){
  let x=100,y=30,w=280,h=280
  if(f===11)w/=2;else if(f===12)h/=2;else if(f===13){y+=210;h=70}
  else if(f<18){h/=3;y+=(f-15)*h}else{w/=3;x+=(f-18)*w}
  area=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffe884"/>`
 }
 $('small').innerHTML=area+ink(d,f===4?0:-1)
}
function lesson(){
 if(!a){$('lesson').innerHTML='<p>Choose a drawing in Studio to begin.</p>';$('stepper').innerHTML=$('allthree').innerHTML=$('small').innerHTML='';return}
 document.querySelectorAll('[data-key]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.key===method))
 $('allthree').innerHTML=keys.map(k=>`<div class="row between rule"><span>${labels[k]}</span><b>${cat(top(a[k]))} · ${pct(Math.max(...a[k]))}</b></div>`).join('')
 $('inkname').textContent=active.length+' visible stroke'+(active.length===1?'':'s')
 let text='',slider='',max=1;overlay(-1)
 if(method==='tree'){
  max=a.trace.length;step=Math.min(max-1,step)
  let [f,c,x,yes]=a.trace[step];overlay(f)
  const fmt=v=>(f===0||f===2||f===5||f===21)?Number(v.toFixed(3)):pct(v)
  text=`<h2>Ask one question at a time.</h2><p>A tree learns thresholds that separate labels. Follow the exact branch this drawing took.</p><div class="stage"><div class="tag">Question ${step+1} of ${max}</div><strong>${E.names[f]} ≤ ${fmt(c)}?</strong><p>Measured value: ${fmt(x)}. <b>${yes?'Yes → left branch':'No → right branch'}.</b></p><p>${f>=22?'The yellow square shows the tested cell. Letters run left to right and numbers run top to bottom.':f===1?'Width share is width divided by width plus height.':f===2?'The total pen distance is divided by the longer side of the sketch.':'Only the visible strokes are measured.'}</p></div><p>At the leaf, the most frequent label is <b>${cat(top(a.tree))}</b> (${pct(Math.max(...a.tree))} of training rows in this leaf).</p>`
  slider='Question'
 }else if(method==='bag'){
  max=a.members.length;step=Math.min(step,max-1)
  const c=top(a.bag),votes=a.members.filter(p=>top(p)===c).length
  text=`<h2>Ask 31 independent trees.</h2><p>Each learns from its own random sample of training rows, drawn with replacement. Pick a tree to inspect its contribution.</p><div class="votes">${a.members.map((v,i)=>`<button data-vote="${i}" class="${i===step?'chosen ':''}${top(v)===c?'win':''}">${cat(top(v))}</button>`).join('')}</div><b>Tree ${step+1} gives ${cat(c).toLowerCase()} ${pct(a.members[step][c])}.</b><p>${votes} of 31 trees rank ${cat(c).toLowerCase()} first. The model averages all 31 score vectors, giving ${cat(c).toLowerCase()} ${pct(a.bag[c])}. A count of first choices alone can give a different answer.</p>`
  slider='Tree'
 }else{
  max=a.stages.length;step=Math.min(step,max-1)
  const s=a.stages[step],c=top(a.boost),prev=step?a.stages[step-1].scores[c]:1/8
  text=`<h2>Correct earlier errors.</h2><p>During training, each new round learns from errors the previous rounds still make. During prediction, those learned corrections are added in order.</p><div class="stage"><div class="tag">Round ${step+1} of 45 · current leader</div><strong>${cat(top(s.scores))}</strong>${bars(s.scores)}</div><p>For ${cat(c).toLowerCase()}, this round adds <b>${s.inc[c]>=0?'+':''}${s.inc[c].toFixed(3)}</b> to its raw score. After normalising all eight classes, its share moves from ${pct(prev)} to ${pct(s.scores[c])}.</p>`
  slider='Round'
 }
 $('lesson').innerHTML=text
 $('stepper').innerHTML=`<div class="row"><button id="prev" class="btn" aria-label="Previous step" ${step===0?'disabled':''}>←</button><input type="range" aria-label="${slider}" min="1" max="${max}" value="${step+1}" id="step"><button id="next" class="btn" aria-label="Next step" ${step===max-1?'disabled':''}>→</button></div><p class="tiny">${slider} ${step+1} / ${max}</p>`
 $('prev').onclick=()=>{step--;lesson()};$('next').onclick=()=>{step++;lesson()}
 $('step').onchange=e=>{step=+e.target.value-1;lesson()}
}
$('methods').onclick=e=>{if(e.target.dataset.key){method=e.target.dataset.key;step=0;lesson()}}
$('lesson').onclick=e=>{if(e.target.dataset.vote){step=+e.target.dataset.vote;lesson()}}
const fmt=v=>v.toFixed(3)
function table(split){
 return `<div class="card pad note"><h3>${split==='validation'?'Validation · choosing the model':'Held-out test · checking the choice'}</h3><p>Macro F1 at each ink checkpoint, averaged equally across the eight classes.</p><div class="tablewrap"><table><thead><tr><th>Model</th><th>25%</th><th>50%</th><th>75%</th><th>100%</th><th>Mean</th></tr></thead><tbody>${keys.map(k=>`<tr class="${k===R.winner?'highlight':''}"><td>${labels[k]}</td>${[...R[split][k].f1,R[split][k].mean].map(v=>'<td>'+fmt(v)+'</td>').join('')}</tr>`).join('')}</tbody></table></div></div>`
}
$('tables').innerHTML=`<div class="report">${keys.map(k=>`<div class="card ${k===R.winner?'picked':''}"><b>${labels[k]}</b><h2>${pct(R.test[k].accuracy[3])}</h2><span class="tiny">Complete test sketch accuracy</span></div>`).join('')}</div>${table('validation')}${table('test')}<div class="note"><h3>Bagging led at the first checkpoint.</h3><p>With one quarter of the ink, bagging correctly identified 122 test drawings. Boosting identified 117. With the full drawing, boosting identified 192 and bagging identified 181. The same 240 drawings were used at every checkpoint.</p></div>
<div class="card pad note"><h3>Where boosting went wrong</h3><p>Full test drawings. Rows are actual labels and columns are guesses. Each row has 30 drawings.</p><div class="tablewrap"><table><tr><th>Actual</th>${R.cats.map((_,i)=>'<th>'+cat(i)+'</th>').join('')}</tr>${R.test.boost.matrix.map((row,i)=>'<tr><td>'+cat(i)+'</td>'+row.map((v,j)=>'<td style="background:'+(i===j?'#174d62':v>0?'#473429':'transparent')+'">'+v+'</td>').join('')+'</tr>').join('')}</table></div></div>`
$('whytitle').innerHTML='Why <em>gradient boosting?</em>'
$('rationale').innerHTML=`<h3>Best across the drawing process</h3><p>We chose the highest mean validation macro F1 across four equally weighted checkpoints. Gradient boosting reached 0.700, bagging 0.682 and one decision tree 0.532. The independent test mean was 0.663 for boosting. The final 80% accuracy describes complete test sketches only.</p>
<h3>What the algorithm learns</h3><p>Every visible sketch becomes 58 numbers describing stroke count, shape, direction and how the ink is spread across a 6 × 6 grid. Boosting learns 45 rounds of shallow trees, one tree per class in each round. Their contributions add up before the scores are normalised. A high score can still be wrong.</p>
<h3>The disappearing stroke</h3><p>The studio removes each stroke separately and recomputes the score of the original winner. Orange marks the removal with the largest drop, or the smallest increase if every removal raises the score. Removing ink can also change the bounding box. This tests sensitivity to an edit, not what a person intended.</p>
<h3>Limits of the experiment</h3><p>There are only eight possible answers. The model must choose one even if you draw a rocket. Eight of 30 complete tree drawings were mistaken for flowers. Early sketches can be ambiguous. The study uses one split, and performance on new artists or live touch input is unknown.</p>
<h3>Data and method</h3><p>Google’s <a class="link" href="https://github.com/googlecreativelab/quickdraw-dataset">Quick, Draw! dataset</a>, available under <a class="link" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, via this <a class="link" href="https://github.com/dhanoosh2410/FYP-25-S3-11_Picteractive_SourceCode/tree/726abaf834838c6b0807f29688e09f6e36409e96/server/data/sketches/train">subset</a>. We retained only stroke coordinates and IDs, converted points to pairs and generated partial paths. A stratified split assigns 1,120 drawings to training, 240 to validation and 240 to testing. All views of a drawing stay together. Ink is pen-down distance, not time.</p><a class="link" href="#inside">Walk through all three models →</a>`
function route(){
 const id=['home','studio','inside','results','why','match','daily'].includes(location.hash.slice(1))?location.hash.slice(1):'home'
 for(const el of document.querySelectorAll('main section'))el.hidden=el.id!==id
 for(const el of document.querySelectorAll('nav a'))if(el.hash==='#'+id)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')
 document.body.classList.toggle('landing',id==='home');stop();if(id==='inside'||id==='studio')update();window.scrollTo(0,0)
}
window.onhashchange=route
$('report').hidden=!online
status(online?'Connecting…':'Offline model')
choose(sample);route()
