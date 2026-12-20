// Single-file release builder. All fonts, art and learned weights work offline.
const fs=require('node:fs'),read=p=>fs.readFileSync(p,'utf8'),b64=p=>fs.readFileSync(p).toString('base64')
const css=[['DMSans_400Regular','DM',400],['DMSans_700Bold','DM',700],['SpaceGrotesk_700Bold','Space',700],['DMMono_400Regular','Mono',400]].map(([f,n,w])=>'@font-face{font-family:'+n+';font-weight:'+w+';src:url(data:font/woff;base64,'+b64('fonts/'+f+'.woff')+')}').join('')
let s=read('page.html').replace('/*FONTS*/',()=>css).replace('/*MIDNIGHT*/',()=>read('midnight.css').replace('ARTWORK','data:image/webp;base64,'+b64('midnight.webp')))
s=s.replace('/*ISLANDS*/',()=>read('islands.css')).replace('/*ISLANDSCRIPT*/',()=>read('islands.js'))
for(const file of ['engine','app','game','party'])s=s.replace('/*'+file.toUpperCase()+'*/',()=>read(file+'.js'))
for(const file of ['examples','models','results'])s=s.replace('__'+file+'__',()=>read(file+'.json'))
s=s.replace('<!--LICENSES-->',()=>'<!--'+fs.readdirSync('fonts').filter(f=>f.endsWith('txt')).map(f=>read('fonts/'+f)).join('').replaceAll('--','—')+'-->')
fs.writeFileSync('index.html',s)
