const {PNG}=require('pngjs'),fs=require('fs'),spec=require('./sheets.json'),S=spec.sheets
const read=n=>PNG.sync.read(fs.readFileSync(n+'.png')),write=(n,a)=>fs.writeFileSync(n+'.png',PNG.sync.write(a))
function make(width,height,fn){
 let a=new PNG({width,height})
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
 let p=fn(x,y);if(p)a.data.set(p,4*(y*width+x))
 }return a
}
function get(a,x,y){x=Math.floor(x);y=Math.floor(y);if(x<0||y<0||x>=a.width||y>=a.height)return [0,0,0,0];let n=4*(y*a.width+x);return a.data.subarray(n,n+4)}
const V=read('fontes/vila'),H=read('fontes/viajante'),T=read('fontes/solo')
function cut(a,n,w,h,cols=4,rows=4){
 let i=n%cols,j=Math.floor(n/cols),l=1e4,r=0,t=1e4,b=0
 for(let y=Math.round(j*a.height/rows);y<(j+1)*a.height/rows;y++)for(let x=Math.round(i*a.width/cols);x<(i+1)*a.width/cols;x++){
 if(get(a,x,y)[3]>195){l=Math.min(x,l);t=Math.min(y,t);r=Math.max(x,r);b=Math.max(y,b)}
 }
 let scale=Math.min((w-4)/(r-l+1),(h-2)/(b-t+1))
 return make(w,h,(x,y)=>{
 let u=(x+.5-w/2)/scale+(r+l+1)/2,v=b+1+(y+.5-h)/scale
 if(u<l||u>=r+1||v<t||v>=b+1)return
 let p=get(a,u,v);if(p[3]>140)return [...p.slice(0,3),255]
 })
}
let D={},put=(k,n,a)=>D[k+n]=a
const M0=read("fontes/materiais"),tr=read("fontes/detalhes")
for(let j=0;j<3;j++){
 let profile=cut(H,11,128,256,4,3),passing=cut(H,10,128,256,4,3),idle=cut(H,j*4,128,256,4,3),stride=cut(H,j*4+1,128,256,4,3)
 for(let f=0;f<4;f++)put('hero',1+4*j+f,make(128,256,(x,y)=>{
 if(j===2&&f===2)return get(passing,x,y)
 if(j===2&&f===3){let q=get(profile,x,y);return y<198||!q[3]?q:[...q.slice(0,3).map(c=>Math.min(255,c*(x<54?.67:1.35))),255]}
 if(f%2==0)return get(idle,x,y+(f==2&&y<200?3:0))
 // A single gait rig swaps the boots below the belt, preserving the feather and bag.
 let p=get(stride,x,y)
 if((j==0?f==1:f==3)&&y>=191){
 if(j<2)return get(stride,127-x,y)
 if(p[3])return [...p.slice(0,3).map(c=>Math.min(255,c*(x<58?.67:1.35))),255]
 }
 return p
 }))
}
for(let [j,i] of [0,1,4,5,6,7,8,9,10].entries()){
 let {w,h}=S.nature.pieces[j+1];put('nature',j+1,cut(V,i,8*w,8*h))
}
for(let i=1;i<=2;i++)put('buildings',i,cut(V,i+1,384,640))
for(let i=3;i<6;i++){let obj=cut(tr,i==4?2:0,128,128);put("buildings",i,make(128,128,(x,y)=>i>3&&get(obj,x,y)[3]?get(obj,x,y):get(M0,60+x*2,680+y*2)))}
let fence=cut(V,11,192,128)
put('buildings',6,make(384,384,(x,y)=>{
 if(y<128||y>=256)return get(fence,x%192,y%128)
 if(x>14&&x<38||x>346&&x<370)return get(fence,15+(x<73?x-15:x-347),y%76+39)
}))
let mod=(x,w)=>(x%w+w)%w
function soil(n,x,y){
 let p=get(T,10+608*(n%2)+mod(x,384)*606/384+(n%2)*19,10+627*(n>>1)+mod(y,384)*606/384)
 if(n===0)return [p[0]*.78,p[1]*.87,p[2]+12,255]
 return p
}
for(let i=1;i<=13;i++)put('terrain',i,make(128,128,(x,y)=>soil(Math.max(0,Math.floor((i-2)/3)),x+128*(i%3),y+128*(i%2))))
for(let i=14;i<=16;i++)put('terrain',i,cut(V,i-2,128,128))
function island(i,f){
 return make(384,384,(x,y)=>{
 let u=Math.abs(x-192),v=Math.abs(y-192),z=(i%2?164-Math.hypot(u**5,v**5)**.2:Math.hypot(u,v)-86)+4*Math.sin(x*.18+y*.07)+3*Math.sin(y*.28-x*.06)
 if(z<0)return soil(0,x,y)
 if(i>=21&&z<13)return z<8?[107,67,44,255]:[255,236,165,255]
 return soil(1+Math.floor((i-17)/2),x+Math.round(Math.sin(y/15+f*1.57)*4),y)
 })
}
for(let i=17;i<=22;i++)put('terrain',i,island(i,0))
for(let [j,k] of ['terrain11','nature3','nature4','terrain15','terrain21','nature1','nature2','nature7'].entries()){
 let a=D[k],{width:w,height:h}=a
 for(let f=0;f<4;f++)put('animations',j*4+f+1,j===4?island(21,f):make(w,h,(x,y)=>{
 if(!j)return get(a,mod(x+Math.round(4*Math.sin(y/13+f*1.57)),w),y)
 let p=get(a,x,y)
 if(j===7)return p[3]&&y>30&&y<90&&p[0]>200&&p[1]>120?[255,Math.min(255,p[1]*[1,.84,.96,.76][f]),p[2],255]:p
 let amp=Math.max(0,1-y/(h*.72))
 return get(a,x+Math.round(amp*[0,4,0,-4][f]),y+Math.round(amp*(f===2?3:0)))
 }))
}
for(let [k,s] of Object.entries(S)){
 let out={}
 for(let m in s.files)out[m]=make(s.width*8,s.height*8,()=>m=='wind'||m=='glow'?[0,0,0,255]:null)
 for(let [n,o] of Object.entries(s.pieces)){
 let a=D[k+n],{width:w,height:h}=a
 let ht=(x,y)=>{let p=get(a,x,y);return p[3]?(.55+p[1]/320):0}
 let lamp=k==='nature'&&n==7||k==='animations'&&n>=29
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 let p=get(a,x,y);if(!p[3])continue
 let q=4*((8*o.y+y)*out.color.width+8*o.x+x)
 out.color.data.set(p,q)
 let u=0,v=0
 for(let d of [2,6,13]){u+=(ht(x-d,y)-ht(x+d,y))*.31;v+=(ht(x,y+d)-ht(x,y-d))*.31}
 let z=127/Math.hypot(u,v,1)
 out.normal.data.set([128+z*u,128+z*v,128+z,255],q)
 if(out.wind&&n<=4){let a=Math.max(0,1-y/(h*.72))*(n<=2?255:160);out.wind.data.set([a,a,a,255],q)}
 let window=k==='buildings'&&(n==4&&x>40&&x<88&&y>25&&y<72||n<=2&&y>526&&y<568&&Math.abs(Math.abs(x-192)-98)<25)
 if((window||lamp&&y>30&&y<90)&&p[0]>220&&p[1]>130)out.glow.data.set([255,p[1],Math.floor(p[2]*.7),255],q)
 }
 }
 for(let m in out)write('arte/'+s.files[m].slice(0,-4)+'@8x',out[m])
}
const hd=JSON.parse(JSON.stringify(spec));hd.scale=8
for(let s of Object.values(hd.sheets)){
 for(let key of ['width','height'])s[key]*=8
 for(let o of Object.values(s.pieces))for(let k of ['x','y','w','h'])o[k]*=8
 for(let k in s.files)s.files[k]=s.files[k].replace('.png','@8x.png')
}
fs.writeFileSync('atlas.json',JSON.stringify(hd,null,2))
eval(fs.readFileSync('kit.cjs','utf8'))
