from build import *
import base64,io
s=json.load(open('project.json'))['scenes'][0]
def at(x,y,m='buildings'):return s[m].get(f'{x},{y}','')
def ground(x,y):return at(x,y,'terrain')
random.seed(3)
layers=[];lights=[]
for f in range(4):
 a=Image.new("RGBA",(480,384));d=ImageDraw.Draw(a)
 random.seed(3)
 for y in range(24):
  for x in range(30):
   t=ground(x,y);X=x*16;Y=y*16
   i={'grass':r(1,4),'water':11,'dirt':r(5,7),'stone':r(8,10)}[t]
   if t=='grass':
    a.paste(D[T,1],(X,Y))
    if r(0,2)==1:a.paste(D[T,i],(X,Y))
    if not at(x,y) and r(0,5)==1:
     b=random.choice([D[F,13+f],D[T,14],D[T,16]]);a.alpha_composite(b,(X,Y))
   else:
    edges=[(dx,dy) for dx in (-1,0,1) for dy in (-1,0,1) if ground(x+dx,y+dy)=='grass' and at(x+dx,y+dy)!='door']
    for u in range(16):
     for v in range(16):
      gap=min([math.hypot((u if dx<0 else 15-u) if dx else 0,(v if dy<0 else 15-v) if dy else 0) for dx,dy in edges]+[20])
      d.point((X+u,Y+v),coast(i,gap-2+math.sin((X+u)*.7+v*.35)+math.cos((Y+v)*.62+u*.33),X+u,Y+v,f if i==11 else 0))
 for y in range(24):
  for x in range(30):
   t=at(x,y);X=x*16;Y=y*16
   if not t:continue
   if t in ('wall','window','door') or t.startswith('roof'):
    col=0 if not at(x-1,y) in ('wall','window','door',t) else 2 if not at(x+1,y) in ('wall','window','door',t) else 1
    if t.startswith('roof'):
     row=0 if at(x,y-1)!=t else 2 if at(x,y+1)!=t else 1
     b=D[N,1+(t=='roof-blue')].crop((16*col,16*row,16*col+16,16*row+16))
    else:
     b=D[N,{'wall':3,'window':4,'door':5}[t]].copy()
     if col!=1:
      q=0 if not col else 13;b.paste(D[N,1].crop((32*col//2+q,64,32*col//2+q+3,80)),(q,0))
     if t=='window' and not f:lights.append([X+8,Y+7,22])
   elif t=='fence':
    def idx(l,h):return 0 if l!='fence' else 2 if h!='fence' else 1
    u=16*idx(at(x-1,y),at(x+1,y));v=16*idx(at(x,y-1),at(x,y+1))
    if at(x-1,y)!=t and at(x+1,y)!=t:u=0;v=16
    if at(x,y-1)!=t and at(x,y+1)!=t:v=0;u=16
    b=D[N,6].crop((u,v,u+16,v+16))
    if v==0 and u==16 and (at(x-1,y)!=t or at(x+1,y)!=t):
     if at(x-1,y)!=t:b.paste((0,0,0,0),(0,0,5,16))
     else:b.paste((0,0,0,0),(10,0,16,16))
    if at(x-1,y)!=t and at(x+1,y)!=t and at(x,y-1)!=t:b.paste(D[N,6].crop((5,2,10,9)),(5,2))
   else:
    b=D[H,8] if t=='crate' else D[F,dict(tree=21,pine=25,bush=5+4*((x+y)%2),lamp=29)[t]+f]
    if t=='lamp' and not f:lights.append([X+8,Y-7,47])
    d.ellipse((X-2,Y+11,X+17,Y+15),'#616835')
   a.alpha_composite(b,(X+8-b.width//2,Y+16-b.height))
 if not f:
  snap=a.copy();snap.alpha_composite(D[A,1],(224,176));snap.resize((960,768),0).save('Vila.png')
 def url(im):
  buf=io.BytesIO();im.save(buf,'PNG');return 'data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode()
 layers.append(url(a))
open('Vila.html','w').write(open('page').read().replace('DATA',json.dumps(layers+[url(Image.open('arte/hero_color.png'))])).replace('LIGHTS',json.dumps(lights)).replace('BLOCK',json.dumps([f'{x},{y}' for x in range(30) for y in range(24) if ground(x,y)=='water' or at(x,y) not in ('','door')])))
