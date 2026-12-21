from PIL import Image,ImageDraw
import json,math,random
random.seed(42)
r=random.randint
S=json.load(open('sheets.json'))['sheets']
P='2b1f27 583345 844337 ac603a d18a46 f4bc68 ffe2a0 fff0ce 384538 51632e 73882e 98ad39 b9ca47 e0df69 255351 377054 589255 8cb852 452e3a 795049 9e7463 c4a181 e9ca9a 7b293a b63c37 dc5340 f47d4d 314055 37597a 5483a0 86b6bc a7d9cf 437f99 56a4b5 72c2c3 c4eed6 645661 8b7880 b2a099 d6c5ae f6e1be e99969 ffc48a ff9b77 ffc13b fff387 d99045 e1a551 edb960 c98239 363145 555071 357779 49a299 a23752 f86366 ffa08b'.split()
def c(i):return '#'+P[i]
D={}
def start(w=16,h=16,b=None):
 global a,d
 a=Image.new('RGBA',(w,h),c(b) if b!=None else None);d=ImageDraw.Draw(a)
def B(x,y,X,Y,i):d.rectangle((x,y,X,Y),c(i))
def L(x,y,X,Y,i):d.line((x,y,X,Y),c(i))
def E(x,y,w,h,i):d.ellipse((x-w,y-h,x+w,y+h),c(i))
def dot(x,y,i):B(x,y,x,y,i)
def save(k,i,out=False):
 if out:
  for y in range(a.height):
   for x in range(a.width):
    if not a.getpixel((x,y))[3] and any(0<=u<a.width and 0<=v<a.height and a.getpixel((u,v))[3] and a.getpixel((u,v))!= (43,31,39,255) for u,v in [(x-1,y),(x+1,y),(x,y+1),(x,y-1)]):dot(x,y,0)
 D[k,i]=a.copy()
T,N,H,A,F=S.keys()
def flower(x,y):
 L(x-1,y,x+1,y,7);L(x,y-1,x,y+1,7);dot(x,y,44)
for i in range(1,17):
 start()
 if i<8:
  B(0,0,15,15,11 if i<5 else 47)
  for _ in range(5):
   x,y=r(1,13),r(1,14);L(x,y,x+r(0,2),y,r(11,12) if i<5 else r(46,48))
  if i in (2,3,4):
   x=i*3;L(x,9,x-2,7,10);L(x,9,x+1,6,10);dot(x,8,13)
   if i==2:flower(11,4)
   if i==4:E(5,5,4,2,12);L(3,5,5,5,13)
  if i==6:B(4,6,6,7,49);L(4,6,5,6,6)
  if i==7:L(5,4,7,7,46);L(7,7,5,9,46)
 elif i<=10:
  B(0,0,15,15,37)
  for y in (0,8):
   for x in range(-8+y//2,16,8):
    d.rounded_rectangle((x,y,x+7,y+6),2,c(38));L(x+2,y,x+5,y,40);B(x+1,y+4,x+6,y+5,39);B(x+2,y+2,x+5,y+4,39)
  if i==9:L(2,7,5,7,10);dot(5,6,12)
  if i==10:L(6,12,8,10,37)
 elif i<14:
  B(0,0,15,15,33)
  for x,y in [(2,4),(9,12),(11,3)]:
   x+=i-11;L(x,y,x+3,y,34);L(x-2,y+1,x,y+1,32)
  if i==13:L(5,8,9,8,35);L(7,6,7,10,35)
 elif i==14:
  for x,y in [(4,9),(9,5),(12,11)]:L(x,y,x+1,y+2,9);flower(x,y)
 elif i==15:
  for x,y in [(3,7),(7,4),(12,6),(10,9),(5,10)]:
   L(8,13,x,y,9);L(7,12,x,y-1,12);dot(x,y-1,13)
 else:L(3,12,12,6,2);L(7,9,6,5,2);L(3,11,6,9,4)
 save(T,i)
def tile(i,x,y):return D[T,i].getpixel((x%16,y%16))
def coast(i,t,x,y,f=0):
 if t<0:return tile(1,x,y)
 if i==11:
  if t<2:return c(2)
  if t<3:return c(32)
  if t<4 and (x+y+f)%7<5:return c(35)
  return tile(i,x-f,y)
 return tile(i,x,y)
for i in range(17,23):
 for f in range(4 if i==21 else 1):
  start(48,48)
  for y in range(48):
   for x in range(48):
    u,v=abs(x-23.5),abs(y-23.5)
    t=(20.5-(u**6+v**6)**(1/6) if i%2 else math.hypot(u,v)-11)+math.sin(x*1.5+y*.7)*.7+math.cos(y*1.7-x*.5)*.7
    d.point((x,y),coast([5,8,11][(i-17)//2],t,x,y,f))
  if not f:save(T,i)
  if i==21:save(F,17+f)
def wall(i):
 start(b=22);B(0,0,15,1,21);B(0,14,15,15,19);L(0,14,15,14,4);L(1,3,4,3,6);L(12,10,15,10,21)
 if i==4:
  B(2,2,13,12,18);B(3,3,12,11,4);B(4,4,11,10,30);B(4,4,11,5,29);L(4,8,6,6,31);L(9,9,11,7,31);B(7,3,8,11,3);L(3,7,12,7,3);B(1,12,14,13,2);L(2,12,13,12,5)
 if i==5:
  B(1,2,14,15,18);B(2,1,13,14,2);B(3,2,12,14,4)
  for x in (3,6,9,12):L(x,3,x,14,3)
  B(4,3,11,7,18);B(5,4,10,6,52);dot(10,10,44);L(3,14,12,14,19)
 save(N,i)
for i in (3,4,5):wall(i)
for i,p in [(1,23),(2,27)]:
 start(48,80)
 for j in range(6):a.paste(D[N,[4,3,4,3,5,3][j]],(j%3*16,48+j//3*16))
 for x in (0,45):
  B(x,48,x+2,79,0);B(x+1,49,x+1,78,3)
 B(0,45,47,49,18);B(1,46,46,47,4)
 for y in range(3,44,5):
  m=1+(43-y)//6
  B(m-1,y,48-m,y+5,0)
  for x in range(-8+(y%2)*4,48,8):
   l,h=max(m,x),min(47-m,x+7)
   if h<l:continue
   B(l,y,h,y+4,p);B(l,y,h,y+3,p+1);B(l,y,h,y+2,p+2);L(l,y,l,y+3,p+1)
   if h-l>3:L(l+1,y,h-2,y,p+3);dot(h-1,y+3,p+2)
 B(5,1,42,5,0);B(6,2,41,4,p+1);L(6,2,41,2,p+3)
 for x in (5,39):B(x,0,x+3,5,0);B(x+1,1,x+2,4,p+2)
 B(0,44,47,46,0);L(1,45,46,45,4)
 for x in (4,39):B(x,47,x+4,51,18);B(x+1,47,x+3,50,3);L(x+1,47,x+3,47,5)
 save(N,i)
start(48,48)
for z in (7,39):
 B(z-1,7,z+1,41,2);L(z-1,7,z-1,41,5)
 for y in (z-2,z+3):B(7,y,39,y+2,2);L(7,y,39,y,5)
for x in (7,23,39):
 for y in (7,23,39):
  if x==y==23:continue
  B(x-2,y-5,x+2,y+6,18);B(x-1,y-4,x+1,y+5,3);L(x-1,y-3,x-1,y+3,4);B(x-2,y-5,x+2,y-3,5);dot(x,y,6)
save(N,6,True)
def leaf(x,y,w,h,p):
 E(x,y,w,h,p);E(x,y-1,w-1,h-1,p+1);E(x-1,y-h//2,w-2,max(1,h//2),p+2)
 for _ in range(w):
  X=x+r(2-w,w-2);Y=y+r(0,h-2);L(X,Y,X+1,Y,p+r(1,2))
 for _ in range(w//2):
  X=x+r(2-w,w-2);Y=y-h//2-r(0,1);L(X,Y,X+1,Y,p+3)
for i in (1,2):
 start(32,48)
 B(13,21,18,46,18);B(14,25,17,46,3);L(14,32,14,45,5);L(16,39,16,44,2)
 for s in (-1,1):
  for j in range(3):L(15+j,38,15+j+8*s,28,2+j);L(15+j,43,15+j+s*5,46,2+j)
 if i==1:
  for t in [(16,26,10,8),(8,24,6,6),(23,23,6,7),(17,19,7,7),(9,15,6,6),(22,13,6,6),(15,9,8,7)]:leaf(*t,9)
 else:
  for y,w in [(32,13),(25,11),(18,9),(11,6)]:
   for x in range(-w,w+1):
    h=y-abs(x)//3+(abs(x)%4)//2
    for j in range(h-2*(w-abs(x))//3-4,h+1):dot(x+16,j,14+min(2,(h-j)//2))
    if x%3==0:L(x+16,h-4,x+16,h-5,17)
  for j in range(9):L(16-j//3,j+1,16+j//3,j+1,17 if j<5 else 16)
 save(H,i,True)
for i in (3,4):
 if i==3:
  start();leaf(5,10,4,4,9);leaf(10,10,4,4,9);leaf(8,7,4,4,9)
 else:
  for x,y in [(4,10),(8,6),(11,11)]:E(x,y,1,1,55);dot(x,y,6);dot(x,y-1,56)
 save(H,i,True)
start();E(7,10,6,4,36);E(8,9,6,4,38);E(7,8,5,3,39);L(5,6,9,6,40);L(11,8,9,11,37);save(H,5,True)
for i in (6,9):
 start(16 if i==6 else 32)
 if i==6:
  B(3,6,12,14,2)
  for x in (3,6,10):L(x,8,x-1,14,4)
  E(8,6,5,3,5);E(8,6,3,2,3);E(8,6,2,1,6);dot(8,6,4)
 else:
  B(5,4,26,14,2);E(5,9,4,5,3)
  for y in (5,8,11):L(4,y,25,y,4);L(7,y,13,y,5)
  B(12,2,15,6,3);L(12,2,15,2,5);E(26,9,3,5,5);E(26,9,2,3,3);E(26,9,1,2,6)
 save(H,i,True)
start();B(1,2,14,14,2)
for x in range(3,14,3):L(x,3,x,13,3)
for y in (2,13):B(1,y,14,y+1,4);L(2,y,13,y,5)
for x in (1,13):B(x,4,x+1,12,4);dot(x,5,6)
L(3,12,12,4,5);L(4,12,12,5,4);save(H,8,True)
for f in range(4):
 start(16,32);B(6,11,9,30,18);L(7,13,7,28,4);B(4,28,11,30,27);L(4,28,11,28,29);B(3,5,12,13,18);B(4,6,11,11,44);B(6,9,9,11,45);L(7,9,7+[0,-1,0,1][f],[7,6,8,7][f],45);L(3,13,12,13,4)
 for y in range(5):L(7-y,1+y,8+y,1+y,29 if y<3 else 27)
 dot(7,1,5);save(F,29+f,True)
 if not f:save(H,7)
 for g,(k,i) in enumerate([(T,11),(H,3),(H,4),(T,15),(H,1),(H,2)]):
  b=D[k,i];w,h=b.size;start(w,h)
  for y in range(h):
   off=f if not g else [0,-1,0,1][f] if y<h*.54 else 0
   for x in range(w):d.point((x,y),b.getpixel(((x-off)%w,y-1 if f==2 and g and 0<y<h*.43 else y)))
  save(F,[1,5,9,13,21,25][g]+f)
for j in range(3):
 for f in range(4):
  start(16,32);y=3-(f==2);s=[0,-1,0,1][f];side=j==2
  for t in (-1,1):
   x=7+t*(1+abs(s)*2 if side else 2);v=29-(s*t>0 and not side)*2
   B(x-1,22,x+1,v,27);B(x-1-side,v-2,x+1,v+1,18);L(x-1,v-1,x+1,v-1,3)
  B(4,y+12,11,y+20,52);B(5,y+12,10,y+18,53);L(4,y+20,11,y+20,28)
  for t in (-1,1):
   x=7+t*5;v=y+18+s*t;B(x,y+14,x+1,v,52);B(x,v,x+1,v+1,42)
  E(7,y+8,6,5,18);E(7,y+9,5,4,41)
  if j!=1:
   B(3 if side else 4,y+7,7 if side else 11,y+11,42)
   for x in ([4] if side else [5,10]):L(x,y+8,x,y+9,0);dot(x,y+10,43)
   if side:B(8,y+6,13,y+11,18);B(8,y+9,9,y+10,41)
  else:E(7,y+9,5,4,18);B(4,y+9,10,y+10,19)
  B(3,y+13,11,y+14,24);L(4,y+13,10,y+13,26);B(9,y+14,10,y+16,25)
  if j:
   x=10 if side else 4;B(x,y+15,x+(3 if side else 7),y+20,18);B(x+1,y+15,x+(3 if side else 6),y+19,4);L(x+1,y+16,x+(3 if side else 6),y+16,5);dot(x+2,y+17,44)
  E(7,y+4,6,4,24);E(7,y+3,5,3,25);L(5,y+1,8,y+1,26);B(1,y+5,13,y+6,23);L(2,y+5,12,y+5,26);B(9,y+4,11,y+6,44);dot(10,y+5,6)
  save(A,4*j+f+1,True)
def rgb(i):return tuple(bytes.fromhex(P[i]))
for k,spec in S.items():
 size=spec['width'],spec['height']
 maps={m:Image.new('RGBA' if m in ('normal','color') else 'RGB',size) for m in spec['files']}
 for n,o in spec['pieces'].items():
  i=int(n);a=D[k,i];w,h=a.size;assert (w,h)==(o['w'],o['h'])
  X,Y=o['x'],o['y'];maps['color'].paste(a,(X,Y))
  def height(x,y):
   if not(0<=x<w and 0<=y<h):return 0
   R,G,Bb,aa=a.getpixel((x,y));return (0.6+(R+G+Bb)/700) if aa else 0
  for y in range(h):
   for x in range(w):
    p=a.getpixel((x,y))
    if not p[3]:continue
    pos=X+x,Y+y
    floor=k==T or k==F and (i<=4 or 17<=i<=20)
    def ht(u,v):return height(u%w,v%h) if floor else height(u,v)
    nx,ny=[sum((ht(x-u*j,y-v*j)-ht(x+u*j,y+v*j))*z for j,z in [(1,.46),(2,.24),(3,.12)]) for u,v in [(1,0),(0,-1)]]
    if floor:nx*=.43;ny*=.43
    if k==N and i<=2 and y<46:ny+=.36
    z=127/math.sqrt(1+nx*nx+ny*ny)
    maps['normal'].putpixel(pos,tuple(round(128+t*z) for t in [nx,ny,1])+(255,))
    if k==N and p[:3] in map(rgb,[29,30,31]) and (i==4 or i<=2 and y>=48):maps['glow'].putpixel(pos,(255,200,112))
    if (k==H and i==7 or k==F and i>=29) and p[:3] in map(rgb,[44,45]):maps['glow'].putpixel(pos,(255,210,122) if p[:3]==rgb(45) else (200,150,80))
    if k==H and i<=4:
     v=round(max(0,1-(y-(1 if i<=2 else 2))/(34 if i<=2 else 13))*(255 if i<=2 else 166));maps['wind'].putpixel(pos,(v,)*3)
 for m,img in maps.items():img.save('arte/'+spec['files'][m])
