// Coordenadas em pixels do mundo. Chamar ao montar o terreno, antes dos personagens.
// tipo(x,y) devolve grass, dirt, stone ou water. pintar(x,y,cor) recebe CSS hex.
// Use margem de 26 pixels ao calcular por blocos. Guarde a distância em cache.
export function corProfundidade(x,y,d){
 const l=d+Math.round(1.5*Math.sin(y*.62+x*.13))
 if(d>=7&&l<=10)return '#28b6c4'
 if(l>20&&((y%17)+17)%17===3&&((x%29)+29)%29<4)return '#4596c3'
 if(l>22)return l<26?'#216ca5':'#215893'
 return null
}
export function tufos(x,y,tipo,pintar){
 if(tipo(x,y)!=='grass')return
 for(const [u,v] of [[0,1],[1,0],[0,-1],[-1,0]]){
 const other=tipo(x+u,y+v)
 if(!other||other==='grass')continue
 const h=Math.imul(x+391,374761393)^Math.imul(y+151,668265263)
 const k=(Math.imul(h^(h>>>13),1274126177)>>>0)%100
 if(k>(other==='water'?40:26))continue
 const p=(i,j,c)=>pintar(x+i*v+j*u,y-i*u+j*v,'#'+c)
 const length=k%3+1
 if(v===1||u===1)p(0,length+1,other==='stone'?'504663':'763c32')
 p(0,length,'205e38');p(-1,length-1,'2c7738')
 p(0,length-1,'58af42');p(0,length-2,'92d54a')
 if(k%2){p(1,length-3,'a4e256');p(-1,length-2,'70c444')}
 }
}
