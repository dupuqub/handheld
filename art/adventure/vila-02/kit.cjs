const {masks,canonical}=require('./auto.js')
const M=read('fontes/materiais'),trim=read('fontes/detalhes')
const parts=['porta','porta-azul','janela-flor','janela','mansarda','mansarda-azul','chamine','padaria','hera','arandela','toldo','varanda','oculo','relogio','escada','floreira']
const types=['dirt','stone','water','roof-red','roof-blue','wall','wood']
const info={cell:16,scale:8,tile:128,columns:8,directions:['N','NE','E','SE','S','SW','W','NW'],types,parts,masks,lookup:Array.from({length:256},(_,m)=>masks.indexOf(canonical(m)))}
fs.writeFileSync('autotile.json',JSON.stringify(info,null,2))
let extras=parts.map((_,i)=>{let j=i>>2,k=i%4,X=[[0,320,610,926,1254],[0,325,639,912,1254],[0,328,601,918,1254],[0,310,598,929,1254]][j],Y=[0,331,620,924,1254];return cut(make(X[k+1]-X[k],Y[j+1]-Y[j],(x,y)=>get(trim,X[k]+x,Y[j]+y)),0,192,192,1,1)})
function surface(k,x,y){
 if(k<3)return soil(k+1,x,y)
 if(k==5)return get(M,60+x*2,680+y*2)
 if(k==6)return get(M,650+x*2,631+y*1.81)
 let u=x<64?x:127-x
 return get(M,(k-3)*627+24+u*2.09,48+y*1.655)
}
function tint(p,l){return [0,1,2].map(i=>Math.min(255,p[i]*l)).concat(255)}
function tile(k,m,x,y){
 let u=x<64?x:127-x,v=y<64?y:127-y,h=x<64?64:4,b=y<64?1:16,d=x<64?(y<64?128:32):(y<64?2:8)
 let ax=m&h?200:u,ay=m&b?200:v
 if(m&h&&m&b&&!(m&d)){ax=Math.max(u,v);ay=ax}
 let z=Math.min(ax,ay)
 if(k<3){
 let n=3*Math.sin(x*Math.PI/8)+2*Math.cos(y*Math.PI/4)+1.6*Math.sin((x+y)*Math.PI/3.2)
 if(!(m&h)&&!(m&b))z=Math.min(z,26-Math.hypot(Math.max(0,26-u),Math.max(0,26-v)))
 if(m&h&&m&b&&!(m&d))z=Math.hypot(u,v)
 z+=n
 if(z<12)return soil(0,x,y)
 if(k===2&&z<24)return z<17?[109,66,37,255]:z<21?[38,91,78,255]:[179,241,196,255]
 return tint(surface(k,x,y),z<16?.79:1)
 }
 if(z<2)return [52,29,32,255]
 if(z<14){
 let q=ax<ay?get(M,650+y*2,633+z*5):get(M,650+x*2,633+z*5)
 return tint(q,z>11?.55:1)
 }
 return tint(surface(k,x,y),z<21?.68:1)
}
function saveKit(name,a,glow){
 write('arte/'+name+'_color@8x',a)
 write('arte/'+name+'_normal@8x',make(a.width,a.height,(x,y)=>{
 if(!get(a,x,y)[3])return
 let f=(u,v)=>get(a,u,v)[1]/512,nx=f(x-3,y)-f(x+3,y),ny=f(x,y+3)-f(x,y-3)+(name.startsWith('roof')?.32:0),z=127/Math.hypot(1,nx,ny)
 return [128+nx*z,128+ny*z,128+z,255]
 }))
 if(glow)write('arte/'+name+'_glow@8x',make(a.width,a.height,(x,y)=>{
 let i=Math.floor(y/192)*4+Math.floor(x/192),p=get(a,x,y)
 return [2,3,4,5,9,12].includes(i)&&p[3]&&p[0]>238&&p[1]>151&&p[2]<157?[255,187,87,255]:[0,0,0,255]
 }))
}
saveKit('details',make(768,768,(x,y)=>get(extras[Math.floor(x/192)+4*Math.floor(y/192)],x%192,y%192)),true)
if(!process.env.DETAILS)for(let [k,name] of types.entries())saveKit(name,make(1024,768,(x,y)=>{
 let m=masks[(x>>7)+8*(y>>7)]
 if(m!=null)return tile(k,m,x%128,y%128)
}))
