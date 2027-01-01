import os,sys,glob,json,base64,shutil;from PIL import Image,ImageFilter,ImageChops;from concurrent.futures import ProcessPoolExecutor
sys.argv=sys.argv[:2];from film import K,T
D=os.path.dirname(os.path.abspath(__file__));O=os.path.join(os.path.dirname(D),'assets','film');C=D+'/webp'
def grade(im):
    w,h=im.size;hi=im.point(lambda v:max(0,v-165)*255//90);s=hi.resize((w//4,h//4),Image.BILINEAR);b=s.filter(ImageFilter.GaussianBlur(w/4*.02)).resize((w,h),Image.BICUBIC)
    return ImageChops.screen(im,Image.merge('RGB',[c.point(lambda v,m=m:int(v*m)) for c,m in zip(b.split(),(.16,.22,.34))]))
def one(j):
    src,dst,size,q=j
    if os.path.exists(dst) and os.path.getmtime(dst)>os.path.getmtime(src):return
    im=grade(Image.open(src).convert('RGB'))
    if size:im=im.resize(size,Image.LANCZOS)
    im.save(dst+'.tmp','WEBP',quality=q,method=6);os.replace(dst+'.tmp',dst)
if __name__=='__main__':
    J=[]
    for k,small in(('l',(1280,720)),('p',(600,1000))):
        os.makedirs(f'{C}/{k}',exist_ok=True);png=lambda p:[x for x in glob.glob(p) if '.part' not in x]
        for p in png(f'{D}/motion_{k}/*.png'):J.append((p,f'{C}/{k}/{os.path.basename(p)[:-4]}.webp',None,46))
        for p in png(f'{D}/held_{k}/*.png'):
            n=os.path.basename(p)[:-4];J.append((p,f'{C}/{k}/{n if n in("board","end") else "h"+n}.webp',None if n!='board' else ((1600,900) if k=='l' else (720,1200)),78 if n!='board' else 60))
            if n not in('board','end'):J.append((p,f'{C}/{k}/{n}.webp',small,68))
    with ProcessPoolExecutor(int(os.environ.get('N','2'))) as e:list(e.map(one,J))
    shutil.rmtree(O,ignore_errors=True);os.makedirs(O);L={}
    for k in 'lp':
        have={os.path.basename(p)[:-5] for p in glob.glob(f'{C}/{k}/*.webp')};A=[f'{q:03d}' for q in K];seq=sorted((n for n in have if n[0].isdigit() and n not in A),key=lambda n:(-next(s for s in(16,8,4,2,1) if int(n)%s==0),int(n)))
        coarse=[n for n in seq if int(n)%4==0];fine=[n for n in seq if int(n)%4];hs=['h'+n for n in A[1:]]+['board','end']
        packs=[['000','h000'],A[1:]]+[hs[i:i+5] for i in range(0,len(hs),5)];rest=len(packs)
        packs=packs[:2]+[coarse[i:i+26] for i in range(0,len(coarse),26)]+packs[2:]+[fine[i:i+30] for i in range(0,len(fine),30)] if not os.environ.get('REST') else packs
        # packs a visitor who asked for less motion needs come first in their own count
        packs=[[n for n in p if n in have] for p in packs];packs=[p for p in packs if p]
        for i,p in enumerate(packs):open(f'{O}/{k}{i}.js','w').write('film('+json.dumps({k+n:base64.b64encode(open(f'{C}/{k}/{n}.webp','rb').read()).decode() for n in p},separators=(',',':'))+')')
        last=max((i for i,p in enumerate(packs) if any(n[0]=='h' or n in('board','end') for n in p)),default=0)
        L[k]=dict(packs=len(packs),rest=last+1);print(k,L[k],'pictures',len(have),'MB',round(sum(os.path.getsize(f'{O}/{k}{i}.js') for i in range(len(packs)))/1e6,1),'first pack KB',os.path.getsize(f'{O}/{k}0.js')//1024 if packs else 0)
    open(f'{O}/list.js','w').write('window.FILM='+json.dumps(L,separators=(',',':'))+'\n')
