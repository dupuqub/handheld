const fs=require('fs'),{PNG}=require('pngjs'),meta=require('./autotile.json'),assets={}
for(let k of [...meta.types,'details','buildings','nature','animations','hero','terrain']){
 let p=PNG.sync.read(fs.readFileSync('arte/'+k+'_color@8x.png'))
 let s=meta.types.includes(k)||k==='terrain'?2:1
 let a=new PNG({width:p.width/s,height:p.height/s})
 for(let i=0;i<a.width*a.height;i++)a.data.writeUInt32BE(p.data.readUInt32BE(4*s*((i%a.width)+Math.floor(i/a.width)*p.width)),4*i)
 assets[k]='data:image/png;base64,'+PNG.sync.write(a).toString('base64')
}
fs.writeFileSync('Vila.html',fs.readFileSync('page.html','utf8').replace('/*DATA*/','const assets='+JSON.stringify(assets)+',scene='+JSON.stringify(require('./project.json').scenes[0])+',kit='+JSON.stringify(meta)+';\n'+fs.readFileSync('auto.js','utf8')))
