"""Trains the small spiking network behind the digit demo and writes js/data/digits.js.
   Usage: python3 train_digits.py mnist.npz 64 30 ../js/data/digits.js      (needs numpy; mnist.npz holds x_train, y_train, x_test, y_test)
   With the weights rounded to 8 bits, js/spikes.js reads 98.0% of the 10,000 test digits correctly after 100 ms."""
# Training uses the rate of a leaky integrate-and-fire neuron: a constant current I fires every -tau*ln(1-th/I) seconds.
import numpy as np,json,sys,time,base64
r=np.random.default_rng(3);d=np.load(sys.argv[1]);tau=.02
def small(x):                       # 28x28 -> 14x14 by averaging, 0..1
    x=x.reshape(-1,14,2,14,2).mean((2,4))/255.;return x
def shift(x):
    dx,dy=r.integers(-2,3,2);return np.roll(np.roll(x,dx,2),dy,1)
def warp(x):                        # one random small affine per batch
    a,s,k=r.normal(0,.13),1+r.normal(0,.10),r.normal(0,.12);c=np.array([[np.cos(a),-np.sin(a)+k],[np.sin(a),np.cos(a)]])/s
    g=np.stack(np.meshgrid(np.arange(28),np.arange(28),indexing='ij'),-1)-13.5;q=g@c.T+13.5+r.normal(0,1.,2);i=np.floor(q).astype(int);f=q-i
    X=np.pad(x,((0,0),(1,2),(1,2)));i=np.clip(i,-1,27)+1
    return X[:,i[...,0],i[...,1]]*(1-f[...,0])*(1-f[...,1])+X[:,i[...,0]+1,i[...,1]]*f[...,0]*(1-f[...,1])+X[:,i[...,0],i[...,1]+1]*(1-f[...,0])*f[...,1]+X[:,i[...,0]+1,i[...,1]+1]*f[...,0]*f[...,1]
def rate(I,ref=.002):               # firing rate /100 Hz, and a smooth slope for learning
    I=np.minimum(I,30.);on=I>1.02;J=np.where(on,I,2.);T=ref-tau*np.log(1-1/J);R=np.where(on,1/T,0)/100
    dT=-tau/(J*J*(1-1/J));g=np.where(on,-dT/T/T/100,0);g=np.clip(g,0,1.2);return R,np.where(on,g,np.where(I>-.5,.25,0))
X=d['x_train'].astype(np.float32);Y=d['y_train'];Xt=small(d['x_test'].astype(np.float32)).reshape(-1,196);Yt=d['y_test']
H=int(sys.argv[2]);W=r.normal(0,.12,(196,H));B=np.full(H,.8);V=r.normal(0,.3,(H,10));C=np.zeros(10)
P=[W,B,V,C];M=[0*p for p in P];S=[0*p for p in P];n=0;t0=time.time();ep=int(sys.argv[3]);tot=ep*60000//128
for e in range(ep):
    o=r.permutation(60000)
    for k in range(0,59904,128):
        j=o[k:k+128];x=X[j];x=warp(x);x=np.clip(small(x),0,1).reshape(-1,196);x=x*(1+r.normal(0,.15));x=np.clip(x*1.3,0,1)
        I=x@W+B;h,g=rate(I);z=h@V+C;z-=z.max(1,keepdims=True);p=np.exp(z);p/=p.sum(1,keepdims=True);p[np.arange(len(j)),Y[j]]-=1;p/=len(j)
        gz=(p@V.T)*g;G=[x.T@gz+2e-5*W,gz.sum(0),h.T@p+2e-5*V,p.sum(0)];n+=1;lr=.003*(.5+.5*np.cos(np.pi*n/tot))+2e-5
        for i in range(4):M[i]=.9*M[i]+.1*G[i];S[i]=.999*S[i]+.001*G[i]**2;P[i]-=lr*M[i]/(1-.9**n)/(np.sqrt(S[i]/(1-.999**n))+1e-8)
    x=np.clip(Xt*1.3,0,1);h,_=rate(x@W+B);a=((h@V+C).argmax(1)==Yt).mean();print('epoch',e,'rate-model test accuracy',round(float(a),4),'mean rate Hz',round(float(h.mean()*100),1),'s',round(time.time()-t0),flush=True)
V=V-V.mean(1,keepdims=True);C=C-C.mean()
q=lambda a:(np.round(a/np.abs(a).max()*127).astype(np.int8),float(np.abs(a).max()/127));w,kw=q(W);v,kv=q(V);f=lambda a:base64.b64encode(a.tobytes()).decode()
net=dict(hidden=H,W=f(w),kW=round(kw,7),V=f(v),kV=round(kv,7),B=[round(float(x),4) for x in B],C=[round(float(x),4) for x in C],tau=.02,ref=.002,tauOut=.05,th=8.)
open(sys.argv[4],'w').write('window.DIGITS='+json.dumps(net,separators=(',',':'))+';\n')
