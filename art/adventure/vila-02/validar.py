from pathlib import Path
from PIL import Image
import json
base=Path(__file__).resolve().parent
data=json.loads((base/'sheets.json').read_text())
count=0
for name,s in data['sheets'].items():
 maps={k:Image.open(base/'arte'/v.replace('.png','@8x.png')) for k,v in s['files'].items()}
 size=s['width']*8,s['height']*8
 assert all(im.size==size for im in maps.values()),name
 alpha=maps['color'].getchannel('A')
 assert alpha.tobytes()==maps['normal'].getchannel('A').tobytes()
 assert set(alpha.tobytes())<={0,255}
 used=Image.new('L',size)
 for n,o in s['pieces'].items():
  x,y,w,h=[8*o[k] for k in ('x','y','w','h')]
  box=x,y,x+w,y+h
  assert x>=0 and y>=0 and x+w<=size[0] and y+h<=size[1]
  assert not used.crop(box).getbbox() and alpha.crop(box).getbbox(),(name,n)
  used.paste(255,box);count+=1
 for pos,(opacity,inside) in enumerate(zip(alpha.tobytes(),used.tobytes())):
  assert not opacity or inside
  for m in ('wind','glow'):
   if m in maps:
    p=maps[m].getpixel((pos%size[0],pos//size[0]))
    assert opacity or not any(p[:3])
    if m=='wind':assert len(set(p[:3]))==1
 print(name,size,len(maps))
for name,seq in data['animations'].items():
 s=data['sheets'][seq['sheet']]
 im=Image.open(base/'arte'/s['files']['color'].replace('.png','@8x.png'))
 frames=[]
 for n in seq['frames']:
  o=s['pieces'][n];x,y,w,h=[8*o[k] for k in ('x','y','w','h')]
  frames.append(im.crop((x,y,x+w,y+h)).tobytes())
 assert len(set(frames))==4,name
print(count,'peças,',len(data['animations']),'sequências OK')
