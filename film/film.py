# film.py motion|held l|p worker workers : renders the page's film
import sys,time,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
A=[0,18,40,56,80,94,106,118,130,142,154,166]      # scene time at each resting place
N=[36,44,32,48,42,36,36,36,36,36,36]              # pictures between them
K=[0];T=[0.]
for a,b,n in zip(A,A[1:],N):
    T+=[a+(b-a)*i/n for i in range(1,n+1)];K.append(K[-1]+n)
if __name__=='__main__':
    from scene import *
    mode,kind,w,W=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]);por=kind=='p'
    out=f'{D}/{mode}_{kind}';os.makedirs(out,exist_ok=True)
    if mode=='motion':
        size=(600,1000) if por else (1280,720);spp=6;cy.max_bounces=3;cy.glossy_bounces=2;cy.diffuse_bounces=1;cy.adaptive_threshold=.08
        ks=range(0,len(T),2 if por or 'even' in sys.argv else 1);seen=[];[seen.append(k) for s in(16,8,4,2,1) for k in ks if k%s==0 and k not in seen]
        jobs=[(f'{k:03d}',T[k],None) for k in seen if k not in K]
    else:
        size=(1080,1800) if por else (2400,1350);spp=16;jobs=[('000',0.,None),('end',50.,'end'),('board',50.,'board')]+[(f'{k:03d}',T[k],None) for k in K[1:]]
    for n,(name,f,v) in enumerate(jobs):
        p=f'{out}/{name}.png'
        if n%W!=w or os.path.exists(p):continue
        t=time.time();shoot(f,*size,spp,p+'.part.png',por,view=v);os.replace(p+'.part.png',p);print('DONE',mode,kind,name,round(time.time()-t,1),f'{n+1}/{len(jobs)}',flush=True)
