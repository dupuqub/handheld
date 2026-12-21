const {masks,choose,canonical}=require('./auto.js'),assert=require('node:assert/strict'),fs=require('fs'),{PNG}=require('pngjs'),meta=require('./autotile.json')
assert.equal(masks.length,47)
let xy=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]]
for(let m=0;m<256;m++){
 let i=choose(0,0,(x,y)=>!x&&!y||!!(m&(1<<xy.findIndex(([u,v])=>u===x&&v===y))))
 assert.equal(i,meta.lookup[m]);assert.equal(masks[i]&85,m&85)
 for(let j=1;j<8;j+=2)assert.equal(!!(masks[i]&1<<j),[j-1,j,(j+1)%8].every(b=>m&1<<b))
}
const read=k=>PNG.sync.read(fs.readFileSync('arte/'+k+'@8x.png'))
for(let k of [...meta.types,'details']){
 let a=read(k+'_color'),b=read(k+'_normal'),w=k==='details'?192:128,cols=k==='details'?4:8
 assert.equal(a.width,w*cols);assert.equal(a.height,k==='details'?4*w:6*w)
 let active=new Set()
 for(let n=3;n<a.data.length;n+=4){
 assert.equal(a.data[n],b.data[n])
 if(a.data[n])active.add(Math.floor(n/4/a.width/w)*cols+Math.floor((n>>2)%a.width/w))
 }
 assert.equal(active.size,k==='details'?16:47)
}
let a=read('hero_color')
for(let j=0;j<2;j++)for(let x=0;x<128;x++)for(let y=0;y<256;y++){
 let pixel=(f,u)=>a.data.readUInt32BE(4*((y+j*256)*512+128*f+u))
 assert.equal(pixel(1,x),pixel(3,y>=191?127-x:x))
}
console.log('256 combinações, 329 tiles, 16 detalhes e alternância das botas OK')
