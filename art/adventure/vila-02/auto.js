function canonical(m){
 for(let i=1;i<8;i+=2)if(!(m&1<<(i-1))||!(m&1<<((i+1)%8)))m&=~(1<<i)
 return m
}
const offsets=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]]
const masks=[...new Set(Array.from({length:256},(_,i)=>canonical(i)))]
function choose(x,y,at){
 let k=at(x,y),m=0
 offsets.forEach(([u,v],i)=>{if(at(x+u,y+v)===k)m|=1<<i})
 return masks.indexOf(canonical(m))
}
if(typeof module!='undefined')module.exports={masks,canonical,choose}
