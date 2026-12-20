// The trainer, HTTP server and standalone page all use this exact feature map.
const Engine=(()=>{
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function prefix(d,f){
  if(f>=1)return d;
  let left=d.reduce((l,s)=>l+s.slice(1).reduce((v,p,i)=>v+length(p,s[i]),0),0)*f;
  const out=[];
  for(const s of d){
    const t=[s[0]];out.push(t);
    for(let i=1;i<s.length;i++){
      const p=s[i-1],q=s[i],l=length(p,q);
      if(l>left){t.push(p.map((v,j)=>v+(q[j]-v)*left/l));return out}
      t.push(q);left-=l;
    }
  }
  return out;
}
function box(d){
  const pts=d.flat(),x=pts.map(p=>p[0]),y=pts.map(p=>p[1]),left=Math.min(...x),top=Math.min(...y),
  w=Math.max(...x)-left,h=Math.max(...y)-top,side=Math.max(w,h,0.0001);
  return [left+(w-side)/2,top+(h-side)/2,side,w,h]
}
const names=['Strokes','Width share','Ink length in box widths','Longest stroke share','First stroke share','Closed strokes','Horizontal ink','Vertical ink','Downward slant','Upward slant','Ink near centre','Ink on left','Ink at top','Ink low down','Ink near edges','Ink in top third','Ink in middle third','Ink in bottom third','Ink in left third','Ink in centre column','Ink in right third','Grid cells touched'];
for(let i=0;i<36;i++)names.push('Ink in '+String.fromCharCode(65+i%6)+(1+Math.floor(i/6)));
function features(d){
 const [x,y,r,w,h]=box(d),grid=Array(36).fill(0),dirs=[0,0,0,0],areas=Array(11).fill(0),lens=[];
 let total=0,loops=0;
 for(const s of d){
  let l=0;
  for(let i=1;i<s.length;i++){
   const a=s[i-1],b=s[i],dx=b[0]-a[0],dy=b[1]-a[1],v=length(a,b)/r,n=Math.ceil(v*48);
   total+=v;l+=v;
   dirs[Math.abs(dx)>2*Math.abs(dy)?0:Math.abs(dy)>2*Math.abs(dx)?1:dx*dy>0?2:3]+=v;
   for(let j=0;j<n;j++){
    const u=(a[0]+dx*(j+0.5)/n-x)/r,t=(a[1]+dy*(j+0.5)/n-y)/r;
    const ix=Math.min(5,Math.max(0,Math.floor(u*6))),iy=Math.min(5,Math.max(0,Math.floor(t*6))),z=v/n;
    grid[iy*6+ix]+=z;
    if(Math.hypot(u-.5,t-.5)<.26)areas[0]+=z;
    if(u<.5)areas[1]+=z;if(t<.5)areas[2]+=z;if(t>.75)areas[3]+=z;
    if(Math.max(Math.abs(u-.5),Math.abs(t-.5))>.39)areas[4]+=z;
    areas[5+(iy>>1)]+=z;areas[8+(ix>>1)]+=z;
   }
  }
  if(l>.3&&length(s[0],s.at(-1))/r<.14)loops++;
  lens.push(l)
 }
 const part=v=>v/Math.max(total,1e-8);
 return [d.length,w/Math.max(w+h,1e-8),total,part(Math.max(...lens)),part(lens[0]),loops,...dirs.map(part),...areas.map(part),grid.filter(z=>z>0).length,...grid.map(part)].map(Math.fround)
}
function tree(t,x,trace){
 let i=0;while(t[i].length===4){const [f,c,left,right]=t[i],yes=x[f]<=c;
 if(trace)trace.push([f,c,x[f],yes]);i=yes?left:right}
 return t[i][0]
}
const top=a=>a.indexOf(Math.max(...a));
function score(models,x){
 let trace=[]; const single=tree(models.tree,x,trace);
 const members=models.bag.map(t=>tree(t,x)),bag=single.map((_,i)=>members.reduce((z,v)=>z+v[i],0)/members.length);
 let logits=models.base.slice(),stages=[];
 for(const round of models.boost){
  const inc=round.map(t=>tree(t,x)*models.rate);
  logits=logits.map((z,i)=>z+inc[i]);
  const ex=logits.map(v=>Math.exp(v-Math.max(...logits))),sum=ex.reduce((a,b)=>a+b,0);
  stages.push({inc,scores:ex.map(v=>v/sum)});
 }
 return {tree:single,trace,members,bag,stages,boost:stages.at(-1).scores}
}
return {prefix,features,names,score,top,box}
})();
if(typeof module!=="undefined")module.exports=Engine;
