const fs=require('fs'),E=require('./engine');
const items=JSON.parse(fs.readFileSync(0,'utf8'));
const models=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):null;
console.log(JSON.stringify(items.flatMap(d=>[.25,.5,.75,1].map(f=>{
 const x=E.features(E.prefix(d,f));
 if(!models)return x;
 const a=E.score(models,x);
 return [a.tree,a.bag,a.boost]
}))))
