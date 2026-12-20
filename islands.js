(()=>{
const canvas=document.getElementById('island-scene'),ctx=canvas.getContext('2d');
const islands=[[.24,.20,'garden'],[.76,.20,'forest'],[.50,.46,'arena'],[.24,.73,'tower'],[.76,.73,'lab']];
function draw(){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 const d=Math.min(devicePixelRatio||1,2);canvas.width=w*d;canvas.height=h*d;ctx.scale(d*w/800,d*h/700);
 const g=ctx.createLinearGradient(0,0,800,700);g.addColorStop(0,'#71968a');g.addColorStop(1,'#214f56');ctx.fillStyle=g;ctx.fillRect(0,0,800,700);
 function ellipse(x,y,rx,ry,color){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
 function line(x,y,X,Y,color,width){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
 for(let i=0;i<110;i++){let x=(i*137)%800,y=(i*79)%700;line(x,y,x+12+i%23,y-3,'#b7d1ba55',1)}
 for(const [x,y] of islands){if(x===.5)continue;line(400,322,x*800,y*700,'#e6d8a0',5)}
 function tree(x,y,s){line(x,y,x,y-27*s,'#634a32',5*s);ellipse(x,y-30*s,13*s,19*s,'#334f37');ellipse(x-5*s,y-35*s,9*s,12*s,'#78945b')}
 for(const [u,v,type] of islands){
 const x=u*800,y=v*700,r=type==='arena'?105:91;
 ellipse(x,y+18,r+14,48,'#a8c8b044');ellipse(x,y+12,r,43,'#625a48');ellipse(x,y,r,39,'#b6a77c');ellipse(x,y-5,r-7,33,'#83905a');
 for(let i=0;i<9;i++){let a=i*2.4;tree(x+Math.cos(a)*(r-18),y+Math.sin(a)*22, .55+(i%3)*.15)}
 if(type==='tower'||type==='lab'||type==='arena'){
 let bw=type==='tower'?40:76,bh=type==='tower'?83:48;
 ctx.fillStyle='#8b7655';ctx.fillRect(x-bw/2+7,y-bh+5,bw,bh);
 ctx.fillStyle='#e5d3a7';ctx.fillRect(x-bw/2,y-bh,bw,bh);
 ellipse(x,y-bh,bw/2+5,12,'#a76e43');
 for(let j=0;j<3;j++){ctx.fillStyle='#53665c';ctx.fillRect(x-bw/2+8+j*(bw-12)/3,y-bh+18,6,14)}
 }else if(type==='garden'){tree(x,y,1.7)}
 else{for(let j=0;j<5;j++)tree(x-40+j*20,y-8,1.25)}
 }
 ctx.fillStyle='#e9d6a5';ctx.beginPath();ctx.moveTo(405,570);ctx.lineTo(445,570);ctx.lineTo(425,582);ctx.fill();line(425,570,425,530,'#654a34',2);ctx.beginPath();ctx.moveTo(425,530);ctx.lineTo(425,566);ctx.lineTo(400,566);ctx.fill();
}
new ResizeObserver(draw).observe(canvas);draw();
document.querySelectorAll('[data-model]').forEach(a=>a.addEventListener('click',()=>{setTimeout(()=>document.querySelector('#methods [data-key="'+a.dataset.model+'"]')?.click(),0)}));
})();