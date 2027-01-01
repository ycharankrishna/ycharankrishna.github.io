import bpy,math,random,sys,os,numpy as np
from mathutils import Vector
D=os.path.dirname(os.path.abspath(__file__))
R=random.Random(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
C=bpy.data.collections.new('w');S.collection.children.link(C)

# ---------- materials ----------
def mat(name,base,metal=0,rough=.5,bevel=0,coat=0,noise=0,nscale=40,attr=None,emit=None):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF']
    b.inputs['Base Color'].default_value=(*base,1);b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough;b.inputs['Coat Weight'].default_value=coat
    if attr:
        a=n.new('ShaderNodeAttribute');a.attribute_name=attr;l.new(a.outputs['Color'],b.inputs['Base Color'])
    nrm=None
    if bevel:
        pass
    if noise:
        t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=nscale;t.inputs['Detail'].default_value=3
        g=n.new('ShaderNodeTexCoord');l.new(g.outputs['Object'],t.inputs['Vector'])
        u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=noise;u.inputs['Distance'].default_value=.01;l.new(t.outputs[0],u.inputs['Height'])
        if nrm:l.new(nrm,u.inputs['Normal'])
        nrm=u.outputs[0]
    if nrm:l.new(nrm,b.inputs['Normal'])
    if emit:
        b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=0
    return m
ICE=(.30,.50,1.)
M=dict(
 board=mat('board',(.0065,.0075,.0095),0,.50,noise=.25,nscale=9),
 black=mat('black',(.011,.012,.014),0,.52,noise=.35,nscale=60),
 satin=mat('satin',(.016,.017,.020),.2,.34),
 graph=mat('graph',(.05,.053,.06),.9,.38),
 silver=mat('silver',(.52,.55,.60),1,.28),
 pin=mat('pin',(.24,.27,.34),1,.28),
 lid=mat('lid',(.017,.019,.025),1,.31,noise=.10,nscale=220),
 sub=mat('sub',(.008,.010,.015),0,.56),
 ink=mat('ink',(.92,.95,1.),.1,.45),
 seam=mat('seam',(.0,.0,.0),0,.5,emit=ICE),
)
# traces: emission is a wavefront plus pulses along attribute d
def trace_mat():
    m=mat('trace',(.040,.045,.054),.75,.33);n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF']
    a=n.new('ShaderNodeAttribute');a.attribute_name='d';s=n.new('ShaderNodeSeparateColor');l.new(a.outputs['Color'],s.inputs[0])
    def V(name):
        v=n.new('ShaderNodeValue');v.name=v.label=name;return v.outputs[0]
    def op(o,x,y=None,z=None,c=False):
        k=n.new('ShaderNodeMath');k.operation=o;k.use_clamp=c
        for i,q in enumerate((x,y,z)):
            if q is None:continue
            if isinstance(q,(int,float)):k.inputs[i].default_value=q
            else:l.new(q,k.inputs[i])
        return k.outputs[0]
    d=op('MULTIPLY',s.outputs[0],20.);ph=s.outputs[1];on=s.outputs[2]
    P,T,F=V('P'),V('T'),V('F')
    wave=op('MULTIPLY',op('SUBTRACT',F,d),1.2,c=True)
    saw=op('FRACT',op('SUBTRACT',op('ADD',op('MULTIPLY',T,.9),ph),op('MULTIPLY',d,.16)))
    pulse=op('POWER',saw,9.)
    fall=op('POWER',2.718,op('MULTIPLY',d,-.17))
    e=op('MULTIPLY',op('MULTIPLY',op('ADD',op('MULTIPLY',fall,.10),op('MULTIPLY',pulse,3.2)),on),op('MULTIPLY',wave,P))
    b.inputs['Emission Color'].default_value=(*ICE,1);l.new(op('MULTIPLY',e,1.5),b.inputs['Emission Strength']);return m
M['trace']=trace_mat()

# ---------- mesh helpers ----------
def mesh(name,v,f,m,cols=None,parent=None,smooth=False):
    me=bpy.data.meshes.new(name);v=np.asarray(v,np.float32).reshape(-1,3);f=np.asarray(f,np.int32).reshape(-1,4)
    me.vertices.add(len(v));me.vertices.foreach_set('co',v.ravel());me.loops.add(f.size);me.loops.foreach_set('vertex_index',f.ravel())
    me.polygons.add(len(f));me.polygons.foreach_set('loop_start',np.arange(0,f.size,4,dtype=np.int32));me.polygons.foreach_set('loop_total',np.full(len(f),4,np.int32))
    if cols is not None:
        for k,c in cols.items():
            a=me.color_attributes.new(k,'FLOAT_COLOR','POINT');a.data.foreach_set('color',np.asarray(c,np.float32).ravel())
    me.update(calc_edges=True);me.validate();me.shade_flat();o=bpy.data.objects.new(name,me);me.materials.append(M[m] if isinstance(m,str) else m);C.objects.link(o)
    if parent:o.parent=parent
    return o
BF=np.array([[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]])
class Boxes:
    def __init__(s):s.v=[];s.c=[];s.g=[]
    def add(s,x0,y0,x1,y1,z0,z1,c=(0,0,0),g=0):
        s.v.append([[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]]);s.c.append(c);s.g.append(g)
    def make(s,name,m,parent=None,attrs=False,ch=0):
        if not s.v:return
        if ch:
            V=np.array(s.v,float);n=len(V);d=np.minimum(ch,.22*np.minimum(V[:,6,0]-V[:,0,0],np.minimum(V[:,6,1]-V[:,0,1],V[:,6,2]-V[:,0,2])))
            top=V[:,4:8].copy();sx=np.array([1,-1,-1,1]);sy=np.array([1,1,-1,-1]);mid=top.copy();mid[:,:,2]-=d[:,None];top[:,:,0]+=sx*d[:,None];top[:,:,1]+=sy*d[:,None]
            v=np.concatenate([V[:,0:4],mid,top],1);q=[]
            for k in(0,4):q+=[[k+i,k+(i+1)%4,k+4+(i+1)%4,k+4+i] for i in range(4)]
            q=np.array(q+[[8,9,10,11],[0,3,2,1]]);return mesh(name,v,q[None]+np.arange(n)[:,None,None]*12,m,None,parent)
        n=len(s.v);f=(BF[None]+np.arange(n)[:,None,None]*8)
        cols=None
        if attrs:
            c=np.repeat(np.c_[np.array(s.c),np.ones(n)],8,0);g=np.repeat(np.c_[np.array(s.g),np.zeros((n,2)),np.ones(n)],8,0);cols=dict(col=c,glow=g)
        return mesh(name,s.v,f,m,cols,parent)
def cyl(x,y,r,z0,z1,m,n=48,top=None):
    a=np.linspace(0,2*np.pi,n,endpoint=False);b=.06*r
    rings=[(r,z0),(r,z1-b),(r-b*.3,z1-b*.3),(r-b,z1),(0,z1)]
    v=[];[v.extend([[x+q*math.cos(t),y+q*math.sin(t),z] for t in a]) for q,z in rings]
    f=[[k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i] for k in range(4) for i in range(n)]
    o=mesh('cyl',v,f,m)
    o.data.polygons.foreach_set('use_smooth',[True]*len(f));return o

# ---------- board and traces ----------
b=Boxes();b.add(-40,-40,40,40,-.2,0);b.make('board','board')
tv,tf,tc=[],[],[]
def ribbon(p,w=.05,h=.016,on=1.,d0=0):
    p=[Vector(q) for q in p];ph=R.random();d=d0;N=len(p);L=[]
    for i,q in enumerate(p):
        a=(p[i]-p[i-1]).normalized() if i else (p[1]-p[0]).normalized();c=(p[i+1]-p[i]).normalized() if i<N-1 else a
        t=(a+c).normalized();nn=Vector((-t.y,t.x));k=w/2/max(.5,nn.dot(Vector((-a.y,a.x))))
        if i:d+=(p[i]-p[i-1]).length
        L.append((q+nn*k,q-nn*k,d))
    for i in range(N-1):
        s=len(tv)
        for (l,r,dd) in (L[i],L[i+1]):
            for q,z in((l,0),(l,h),(r,h),(r,0)):tv.append([q.x,q.y,z]);tc.append([min(dd/20,1),ph,on,1])
        for a in range(3):tf.append([s+a,s+a+1,s+4+a+1,s+4+a])
vias=[]
def rot(p,k):
    x,y=p
    for _ in range(k):x,y=-y,x
    return (x,y)
for side in range(4):
    n=34;pit=.125;pit2=.24
    for i in range(n):
        o=(i-(n-1)/2);q=o*pit;q2=o*pit2;edge=(n/2-abs(o))
        s1=2.62+.18+edge*.055;s2=s1+abs(q2-q);w0=0;L=s2+R.choice([1.2,2.4,3.6,5,7,9,12])+R.random()*.8
        pts=[(q,2.55),(q,s1),(q2,s2),(q2,L)]
        if R.random()<.0:pass
        ribbon([rot(p,side) for p in pts],.052 if i%6 else .085,on=1. if R.random()<.8 else .15)
        vias.append(rot((q2,L),side))
# nested corner routes (never cross the fan-outs)
for k in range(4):
    for j in range(9):
        a=5.3+j*.2;e=9+R.random()*9
        ribbon([rot(p,k) for p in[(a+.55,e),(a+.55,a+1.1),(a+1.1,a+.55),(e+R.random()*3,a+.55)]],.05,on=.0 if j%3 else .5,d0=5)
f=np.array(tf);mesh('traces',tv,f,'trace',dict(d=tc))
for x,y in vias:
    cyl(x,y,.085,0,.02,'pin',14);
    b=Boxes()
# ---------- components ----------
used=[]
def free(x0,y0,x1,y1,g=.12):
    return all(x1+g<a or x0-g>c or y1+g<b or y0-g>d for a,b,c,d in used)
BX={k:Boxes() for k in('black','satin','graph','silver','pin')};LBL=[]
def ic(x,y,w,h,z,pins=True):
    BX['black'].add(x-w/2,y-h/2,x+w/2,y+h/2,.05,z)
    if pins:
        for s in(-1,1):
            for i in range(int(h/.16)):
                yy=y-h/2+.1+i*.16;BX['silver'].add(x+s*w/2-(.0 if s>0 else .14),yy,x+s*w/2+(.14 if s>0 else .0),yy+.07,.0,.07)
            for i in range(int(w/.16)):
                xx=x-w/2+.1+i*.16;BX['silver'].add(xx,y+s*h/2-(.0 if s>0 else .14),xx+.07,y+s*h/2+(.14 if s>0 else 0),.0,.07)
def sink(x,y,w,h,z):
    BX['satin'].add(x-w/2,y-h/2,x+w/2,y+h/2,0,.3);n=int(w/.2)
    for i in range(n):BX['satin'].add(x-w/2+i*w/n,y-h/2,x-w/2+i*w/n+.075,y+h/2,.3,z)
def mlcc(x,y,l=.3,w=.16,h=.15,vert=False):
    a,b=(w,l) if vert else(l,w);BX['graph'].add(x-a/2,y-b/2,x+a/2,y+b/2,.015,h)
    for s in(-1,1):
        if vert:BX['silver'].add(x-a/2-.006,y+s*b/2-.035,x+a/2+.006,y+s*b/2+.035,.0,h+.006)
        else:BX['silver'].add(x+s*a/2-.035,y-b/2-.006,x+s*a/2+.035,y+b/2+.006,.0,h+.006)
def slot(x,y,w,h,z):
    BX['satin'].add(x-w/2,y-h/2,x+w/2,y-h/2+.12,0,z);BX['satin'].add(x-w/2,y+h/2-.12,x+w/2,y+h/2,0,z);BX['satin'].add(x-w/2,y-h/2,x+w/2,y+h/2,0,z*.35)
    for i in range(int(w/.14)):BX['pin'].add(x-w/2+.06+i*.14,y-.05,x-w/2+.11+i*.14,y+.05,.3,z*.8)
used+= [(-3.7,-3.7,3.7,3.7)]
# caps ringing the socket, in the clear corners
for k in range(4):
    for i in range(4):
        for j in range(3):
            x,y=rot((3.05+j*.34,3.05+i*.27),k);mlcc(x,y,vert=k%2==1)
def corridor(x,y):   # keep the camera's way in clear of tall parts
    return x<1.5 and y<-3.5 and x>-9.5 and y>-13
kinds=[('sink',(2.6,2.6)),('ic',(2.4,2.4)),('ic',(1.7,1.7)),('can',(1.15,1.15)),('ind',(1.25,1.25)),('slot',(5.2,.62)),('ic',(1.2,2.)),('can',(.8,.8)),('osc',(.9,.55)),('block',(1.5,2.6))]
for kd,(w,h) in [kinds[i%len(kinds)] for i in range(90)]+[(k,s) for _ in range(60) for k,s in(('can',(.8,.8)),('ic',(.9,1.3)),('ind',(.8,.8)),('osc',(.9,.55)))]:
    for _ in range(60):
        x,y=R.uniform(-19,19),R.uniform(-15,22)
        if R.random()<.5:w,h=h,w
        if not free(x-w/2,y-h/2,x+w/2,y+h/2,.22):continue
        far=max(abs(x),abs(y));low=corridor(x,y)
        if low and kd in('sink','can','block','slot'):continue
        used.append((x-w/2,y-h/2,x+w/2,y+h/2));t=min(1,(far-3.5)/8)
        if kd=='sink':sink(x,y,w,h,1.0+1.6*t)
        elif kd=='ic':ic(x,y,w,h,.22+.12*R.random())
        elif kd=='block':BX['black'].add(x-w/2,y-h/2,x+w/2,y+h/2,0,.9+2.2*t*R.random())
        elif kd=='slot' and w>h:slot(x,y,w,h,.9)
        elif kd=='can':
            r=w/2*.92;z=.7+1.1*t*R.random()+r*.6;cyl(x,y,r,.08,z,'satin');cyl(x,y,r*.84,z,z+.012,'silver',40);BX['black'].add(x-w/2,y-h/2,x+w/2,y+h/2,0,.09)
            for q in range(2):
                a=(r*.6,.012) if q else(.012,r*.6);BX['black'].add(x-a[0],y-a[1],x+a[0],y+a[1],z+.01,z+.0135)
        elif kd=='ind':BX['graph'].add(x-w/2,y-h/2,x+w/2,y+h/2,.04,.5);cyl(x,y,w*.36,.5,.53,'black',40)
        elif kd=='osc':BX['silver'].add(x-w/2,y-h/2,x+w/2,y+h/2,.02,.2)
        else:used.pop();continue
        break
for _ in range(420):
    x,y=R.uniform(-13,13),R.uniform(-12,14)
    if max(abs(x),abs(y))<4.4 or not free(x-.2,y-.2,x+.2,y+.2,.08):continue
    n=R.choice([1,2,3,4])
    if free(x-.2,y-.2,x+.2+.26*n,y+.2,.06):
        used.append((x-.2,y-.2,x+.26*n,y+.2));[mlcc(x+i*.26,y,vert=True) for i in range(n)]
for k,v in BX.items():v.make('parts_'+k,k,ch={'black':.03,'satin':.035,'graph':.02,'silver':.012,'pin':0}[k])

# ---------- socket ----------
b=Boxes();o,i,z=2.55,2.09,.40
b.add(-o,-o,o,-i,0,z);b.add(-o,i,o,o,0,z);b.add(-o,-i,-i,i,0,z);b.add(i,-i,o,i,0,z);b.add(-i,-i,i,i,0,.09);b.make('socket','satin',ch=.05)
b=Boxes()
for a in range(38):
    for c in range(38):
        x,y=-1.92+a*3.84/37,-1.92+c*3.84/37;b.add(x-.021,y-.021,x+.021,y+.021,.09,.17)
b.make('socketpins','pin')
b=Boxes()
for s in(-1,1):
    b.add(s*2.32-.2,2.55,s*2.32+.2,2.8,0,.3);b.add(s*2.32-.2,-2.8,s*2.32+.2,-2.55,0,.3)
b.make('lugs','graph',ch=.03)
b=Boxes();g=.012
for x0,y0,x1,y1 in((-i,-i,i,-i+g),(-i,i-g,i,i),(-i,-i,-i+g,i),(i-g,-i,i,i)):b.add(x0,y0,x1,y1,.17,.375)
b.make('seam','seam')

# ---------- chip ----------
E=lambda n:(lambda o:(C.objects.link(o),o)[1])(bpy.data.objects.new(n,None))
CH=E('chip');LID=E('lid');LID.parent=CH
b=Boxes();b.add(-2.03,-2.03,2.03,2.03,0,.11);b.make('substrate','sub',CH,ch=.02)
b=Boxes()
for a in range(38):
    for c in range(38):x,y=-1.92+a*3.84/37,-1.92+c*3.84/37;b.add(x-.032,y-.032,x+.032,y+.032,-.008,0)
b.make('lga','pin',CH)
b=Boxes()
for s in(-1,1):
    for q in range(9):
        t=-1.36+q*.34;b.add(s*1.7-.045,t-.08,s*1.7+.045,t+.08,.11,.17);b.add(t-.08,s*1.7-.045,t+.08,s*1.7+.045,.11,.17)
b.make('subcaps','graph',CH,ch=.012)
# lid: rim flange plus raised plateau, with chamfered step
def prism(levels,m,parent,cor=.14):
    v=[];f=[];n=24
    for h,z in levels:
        r=cor
        for (sx,sy,a0) in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
            for t in range(6):
                a=math.radians(a0+t*18);v.append([sx*(h-r)+r*math.cos(a),sy*(h-r)+r*math.sin(a),z])
    for k in range(len(levels)-1):
        for i in range(n):j=(i+1)%n;f.append([k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i])
    me=bpy.data.meshes.new('p');k=(len(levels)-1)*n;me.from_pydata(v,[],f+[list(range(k,k+n))]);me.materials.append(M[m]);o=bpy.data.objects.new('p',me);C.objects.link(o);o.parent=parent;return o
prism([(1.93,.112),(1.93,.215),(1.90,.235),(1.74,.235),(1.715,.345),(1.70,.363),(1.68,.373),(1.655,.375)],'lid',LID)
font=bpy.data.fonts.load(D+'/mona.ttf')
def text(s,size,x,y,z,parent,align='CENTER',m='ink',sp=1.):
    c=bpy.data.curves.new('t','FONT');c.body=s;c.font=font;c.size=size;c.align_x=align;c.align_y='CENTER';c.extrude=.0016;c.space_character=sp;c.materials.append(M[m]);o=bpy.data.objects.new('t',c);o.location=(x,y,z);C.objects.link(o);o.parent=parent;return o
text('CHARAN KRISHNA',.335,0,.18,.377,LID,sp=1.03)
text('VLSI AND FPGA ENGINEER',.128,0,-.20,.377,LID,sp=1.12)
text('ANDHRA PRADESH, INDIA',.092,-1.42,-1.36,.377,LID,'LEFT',sp=1.1)
text('YCK 2026',.092,1.42,-1.36,.377,LID,'RIGHT',sp=1.1)
me=bpy.data.meshes.new('pin1');me.from_pydata([(-1.45,1.45,.377),(-1.45,1.27,.377),(-1.27,1.45,.377)],[],[(0,1,2)]);me.materials.append(M['ink']);o=bpy.data.objects.new('pin1',me);C.objects.link(o);o.parent=LID

# ---------- die: seven blocks ----------
PAL=[(.20,.13,.42),(.12,.17,.46),(.08,.25,.48),(.07,.33,.44),(.30,.15,.40),(.40,.19,.34),(.14,.20,.38)]
FP=[(0,.60,.55,1),(.55,.72,1,1),(.55,.30,1,.72),(.27,.30,.55,.60),(0,.30,.27,.60),(0,0,.45,.30),(.45,0,1,.30)]
H=1.24;Z=.115
def W(u):return -H+2*H*u
DIE=E('die');DIE.parent=CH;BM=[]
b=Boxes();b.add(-1.40,-1.40,1.40,1.40,.11,Z+.018);b.make('silicon',mat('silicon',(.018,.021,.030),.85,.22),DIE)
b=Boxes()
for q in range(44):
    t=-1.33+q*2.66/43
    for s in(-1,1):b.add(t-.02,s*1.33-.028,t+.02,s*1.33+.028,Z+.018,Z+.026);b.add(s*1.33-.028,t-.02,s*1.33+.028,t+.02,Z+.018,Z+.026)
b.make('iopads','pin',DIE)
def blockmat(i):
    m=mat(f'blk{i}',(.1,.1,.1),.92,.27,attr='col');n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF']
    a=n.new('ShaderNodeAttribute');a.attribute_name='glow';s=n.new('ShaderNodeSeparateColor');l.new(a.outputs['Color'],s.inputs[0])
    v=n.new('ShaderNodeValue');v.name='A';k=n.new('ShaderNodeMath');k.operation='MULTIPLY';l.new(s.outputs[0],k.inputs[0]);l.new(v.outputs[0],k.inputs[1])
    b.inputs['Emission Color'].default_value=(*ICE,1);l.new(k.outputs[0],b.inputs['Emission Strength']);v.outputs[0].default_value=0
    u=n.new('ShaderNodeValue');u.name='B';w=n.new('ShaderNodeVectorMath');w.operation='SCALE';c=[q for q in n if q.type=='ATTRIBUTE' and q.attribute_name=='col'][0]
    l.new(c.outputs['Color'],w.inputs[0]);l.new(u.outputs[0],w.inputs['Scale']);l.new(w.outputs[0],b.inputs['Base Color']);return m
zz=Z+.018
def tint(i,k=.35):
    c=np.array(PAL[i]);j=np.array(PAL[(i+R.choice([-1,1]))%7]);c=(c+(j-c)*R.random()*.45)*np.array([.34,.38,.52]);return tuple(np.clip(c*(1-k+2*k*R.random()),0,1))
def cells(b,i,x0,y0,x1,y1,row=.022,h=.012,vert=False):
    # standard-cell rows
    A0,A1,B0,B1=(x0,x1,y0,y1) if not vert else(y0,y1,x0,x1);y=B0
    while y+row*.8<B1:
        x=A0
        while x<A1-.006:
            w=min(R.choice([.012,.018,.026,.04,.06]),A1-x)
            if R.random()<.93:
                z=h*(.4+R.random());q=(x,y,x+w-.004,y+row*.74) if not vert else(y,x,y+row*.74,x+w-.004);b.add(*q,zz,zz+z,tint(i),0)
            x+=w
        y+=row
def macro(b,i,x0,y0,x1,y1,h=.03,div=(1,1),lit=0):
    b.add(x0,y0,x1,y1,zz,zz+h,tint(i,.2),0);n,m=div;g=.006;w=(x1-x0-g)/n;v=(y1-y0-g)/m
    for a in range(n):
        for c in range(m):b.add(x0+g+a*w,y0+g+c*v,x0+a*w+w,y0+c*v+v,zz+h,zz+h+.004,tint(i,.3),lit*(R.random()<.10))
def wire(b,x0,y0,x1,y1,w=.0045,z=.046,g=1.):
    b.add(min(x0,x1)-w/2,min(y0,y1)-w/2,max(x0,x1)+w/2,max(y0,y1)+w/2,zz+z,zz+z+.004,(.30,.36,.46),g)
def grid(b,i,X0,Y0,X1,Y1,n,m,gap,fn):
    w=(X1-X0-gap*(n-1))/n;v=(Y1-Y0-gap*(m-1))/m
    for a in range(n):
        for c in range(m):x=X0+a*(w+gap);y=Y0+c*(v+gap);fn(a,c,x,y,x+w,y+v)
for i,(u0,v0,u1,v1) in enumerate(FP):
    b=Boxes();g=.022;x0,y0,x1,y1=W(u0)+g,W(v0)+g,W(u1)-g,W(v1)-g
    if i==0:   # event-driven neurons: clusters wired by long sparse axons
        def f(a,c,p,q,r,s):
            macro(b,i,p,q,r,q+(s-q)*.42,.034,(6,3),1);cells(b,i,p,q+(s-q)*.48,r,s)
        grid(b,i,x0,y0,x1,y1,5,4,.045,f)
        for k in range(10):
            yy=y0+(k+.5)*(y1-y0)/10;a=R.uniform(x0,x1-.4);wire(b,a,yy,a+R.uniform(.3,.8) if a<x1-.85 else x1,yy);xx=min(a+.1,x1);wire(b,xx,yy,xx,min(y1,yy+.2))
    elif i==1: # fixed-point datapath: long parallel stages
        n=8;w=(x1-x0)/n
        for k in range(n):
            macro(b,i,x0+k*w,y0,x0+k*w+w*.58,y1,.022+.02*(k%2),(1,16),1);cells(b,i,x0+k*w+w*.62,y0,x0+k*w+w*.95,y1,vert=True)
        for k in range(8):yy=y0+(k+.5)*(y1-y0)/8;wire(b,x0,yy,x1,yy,.006)
    elif i==2: # sixteen neurons
        def f(a,c,p,q,r,s):
            m=(r-p)*.3;cells(b,i,p,q,r,s);macro(b,i,p+m*.7,q+m*.7,r-m*.7,s-m*.7,.045,(4,4),1)
        grid(b,i,x0,y0,x1,y1,4,4,.05,f)
        for k in range(1,4):
            xx=x0+(x1-x0+.05)*k/4-.025;yy=y0+(y1-y0+.05)*k/4-.025;wire(b,xx,y0,xx,y1,z=.02);wire(b,x0,yy,x1,yy,z=.02)
    elif i==3: # 8 x 8 multiplier array
        def f(a,c,p,q,r,s):
            macro(b,i,p,q,r,s,.012+.034*((a+c)/14),(2,2),0)
            if (a+c)%3==0:wire(b,(p+r)/2-.012,(q+s)/2,(p+r)/2+.012,(q+s)/2,.012,.056)
        grid(b,i,x0,y0,x1,y1,8,8,.014,f)
        for k in range(1,8):
            xx=x0+(x1-x0+.014)*k/8-.007;wire(b,xx,y0,xx,y1,.005,.01)
    elif i==4: # guarded core
        cx,cy=(x0+x1)/2,(y0+y1)/2
        for k in range(5):
            t=k*.052;w=.026;q=(x0+t,y0+t,x1-t,y1-t)
            for a in((q[0],q[1],q[2],q[1]+w),(q[0],q[3]-w,q[2],q[3]),(q[0],q[1],q[0]+w,q[3]),(q[2]-w,q[1],q[2],q[3])):b.add(*a,zz,zz+.014+.008*k,tint(i,.15),0)
            if k%2:
                e=t+w+.013
                for a in((x0+e,y0+e,x1-e,y0+e),(x0+e,y1-e,x1-e,y1-e),(x0+e,y0+e,x0+e,y1-e),(x1-e,y0+e,x1-e,y1-e)):wire(b,*a,.006,.012)
        macro(b,i,x0+.27,y0+.27,x1-.27,y1-.27,.058,(5,6),1)
    elif i==5: # cores and shared cache
        def f(a,c,p,q,r,s):
            cells(b,i,p,q,r-(r-p)*.45,s);macro(b,i,r-(r-p)*.42,q,r,q+(s-q)*.46,.036,(3,5),1);macro(b,i,r-(r-p)*.42,q+(s-q)*.52,r,s,.028,(4,2),1)
        grid(b,i,x0,y0,x1,y1,3,2,.05,f);wire(b,x0,(y0+y1)/2,x1,(y0+y1)/2,.012,.02)
        for k in(1,2):xx=x0+(x1-x0+.05)*k/3-.025;wire(b,xx,y0,xx,y1,.008,.02)
    else:      # mesh of routers
        n,m=6,3;P=lambda a,c:(x0+(a+.5)*(x1-x0)/n,y0+(c+.5)*(y1-y0)/m)
        for a in range(n):
            for c in range(m):
                x,y=P(a,c);e=.052;b.add(x-e,y-e,x+e,y+e,zz,zz+.048,tint(i,.2),0);b.add(x-.016,y-.016,x+.016,y+.016,zz+.048,zz+.053,(.4,.46,.56),1.4)
                cells(b,i,x+.062,y+.03,x+(x1-x0)/n*.5+.05,y+(y1-y0)/m*.5-.02);macro(b,i,x-.10,y-(y1-y0)/m*.5+.025,x-.012,y-.066,.03,(3,3),1);cells(b,i,x-.15,y+.066,x+.045,y+(y1-y0)/m*.5-.02)
                if a<n-1:
                    for s in(-.014,.014):wire(b,x+e,y+s,P(a+1,c)[0]-e,y+s,.006,.03)
                if c<m-1:
                    for s in(-.014,.014):wire(b,x+s,y+e,x+s,P(a,c+1)[1]-e,.006,.03)
    m=blockmat(i);BM.append(m);b.make(f'block{i}',m,DIE,True)

# ---------- light ----------
S.world=bpy.data.worlds.new('w');S.world.use_nodes=True;S.world.node_tree.nodes['Background'].inputs[0].default_value=(.012,.014,.02,1)
def area(loc,to,sx,sy,p,col=(1,1,1)):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=p;l.color=col;o=bpy.data.objects.new('a',l);C.objects.link(o);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();o.visible_camera=False;return o
KEY=area((5,13,9),(0,0,0),11,3.2,1500,(.86,.92,1))
RIM=area((-13,3,5),(0,0,.5),2.4,8,520,(.62,.74,1))
TOP=area((1.5,-1,12),(0,0,0),5,5,130,(.9,.94,1))
LOW=area((9,-9,5),(1,0,0),3,5,170,(.80,.78,1))

# ---------- camera ----------
cam=bpy.data.cameras.new('c');CO=bpy.data.objects.new('c',cam);C.objects.link(CO);S.camera=CO;cam.dof.use_dof=True;cam.clip_start=.02
def smooth(t):t=max(0,min(1,t));return t*t*(3-2*t)
def step(f,a,b):return smooth((f-a)/(b-a))
def ctr(i):
    u0,v0,u1,v1=FP[i];return Vector((W((u0+u1)/2),W((v0+v1)/2),.33))
SEAT=.175
# frame: position, target, lens, f-stop
def orbit(t,az,el,r):
    a,e=math.radians(az),math.radians(el);return Vector(t)+Vector((math.cos(e)*math.cos(a),math.cos(e)*math.sin(a),math.sin(e)))*r
KF=[(0,(0,0,1.0),-114,25,14.2,50,3.2),
    (18,(0,0,1.0),-98,34,12.6,50,3.2),
    (38,(0,0,.35),-126,31,12.2,50,2.2),
    (56,(0,0,.3),-64,34,12.8,50,2.8),
    (80,(0,0,.32),-90,68,8.6,50,4.5),
    (94,ctr(0),-104,40,3.3,50,5.)]
AZ=[-104,-84,-72,-92,-108,-112,-78]
for i in range(1,7):KF.append((94+12*i,ctr(i),AZ[i],[0,38,42,46,46,38,36][i],[0,2.8,3.1,2.6,2.6,3.0,3.2][i],50,5.))
LAST=94+72
def hermite(ks,vs,f):
    if f<=ks[0]:return vs[0]
    if f>=ks[-1]:return vs[-1]
    j=max(k for k in range(len(ks)) if ks[k]<=f);j=min(j,len(ks)-2)
    def slope(k):
        if k in(0,len(ks)-1):return 0*vs[0]
        d0=(vs[k]-vs[k-1])/(ks[k]-ks[k-1]);d1=(vs[k+1]-vs[k])/(ks[k+1]-ks[k]);return (d0+d1)*.25
    h=ks[j+1]-ks[j];t=(f-ks[j])/h;a,b=vs[j],vs[j+1]
    return a*(2*t**3-3*t*t+1)+slope(j)*h*(t**3-2*t*t+t)+b*(-2*t**3+3*t*t)+slope(j+1)*h*(t**3-t*t)
def pose(f,portrait=False,view=None):
    ks=[k[0] for k in KF];t=Vector(hermite(ks,[np.array(k[1],float) for k in KF],f));az,el,r,ln,fs=[hermite(ks,[float(k[c]) for k in KF],f) for c in(2,3,4,5,6)]
    # chip descends 20..38, seam lights, board wakes, lid leaves 58..76
    hov=1.55*(1-step(f,16,37));CH.location=(0,0,SEAT+hov)
    CH.rotation_euler=(math.radians(-5)*(1-step(f,8,32)),math.radians(5)*(1-step(f,8,32)),math.radians(-7)*(1-step(f,4,32)))
    P=step(f,37,42);q=step(f,59,77)
    LID.location=(q*2.6,q*3.2,q*4.6);LID.rotation_euler=(-q*.75,q*.5,q*.35);
    hide=f>=76.5
    for o in LID.children:o.hide_render=hide
    n=M['trace'].node_tree.nodes;dim=1-.80*step(f,60,78);n['P'].outputs[0].default_value=P*dim*(1-.6*step(f,82,94));n['T'].outputs[0].default_value=(f-37)/16;n['F'].outputs[0].default_value=max(0,(f-37))*1.15
    M['seam'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=3.2*P*(1-.90*step(f,58,74))*(1-step(f,80,92))
    for i in range(7):
        c=94+12*i;a=1-min(1,abs(f-c)/8.5);a=smooth(a)
        if i==6 and f>c:a=1
        M_=BM[i].node_tree.nodes['A'];BM[i].node_tree.nodes['B'].outputs[0].default_value=1-.68*step(f,84,94)*(1-a);M_.outputs[0].default_value=2.6*a+.9*step(f,68,82)*(1-step(f,86,94))+.035
    dv=step(f,60,88);KEY.data.energy=1220*(1-.58*dv);TOP.data.energy=130-70*dv;RIM.data.energy=520*(1-.45*dv);LOW.data.energy=170*(1-.4*dv)
    KEY.location=Vector((5,13,9)).lerp(Vector((3,9,9)),dv);KEY.rotation_euler=(-KEY.location).to_track_quat('-Z','Y').to_euler()
    cam.lens=ln
    if portrait:r*=1.16;cam.sensor_fit='HORIZONTAL';cam.sensor_width=24;cam.shift_x=0;cam.shift_y=-.42
    else:cam.sensor_fit='HORIZONTAL';cam.sensor_width=36;cam.shift_x=-.19;cam.shift_y=0
    if view=='end':t=Vector((0,-.1,.4));az,el,r,fs=-90,21,10.5,2.4;cam.shift_x=0;cam.shift_y=.10 if not portrait else -.30
    if view=='board':t=Vector((-7.2,-3.4,0));az,el,r,fs=-90,89,13,9;cam.shift_x=0;cam.shift_y=0
    if view=='end' and portrait:r=12.4
    p=orbit(t,az,el,r);CO.location=p;CO.rotation_euler=(t-p).to_track_quat('-Z','Y').to_euler();cam.dof.focus_distance=(t-p).length*(.985);cam.dof.aperture_fstop=fs*(.19-.01*step(f,78,92))
S.render.engine='CYCLES';cy=S.cycles;cy.device='CPU';cy.use_denoising=True;cy.denoiser='OPENIMAGEDENOISE';cy.max_bounces=4;cy.diffuse_bounces=2;cy.glossy_bounces=2;cy.transmission_bounces=0;cy.caustics_reflective=False;cy.caustics_refractive=False;cy.sample_clamp_indirect=4;cy.use_adaptive_sampling=True;cy.adaptive_threshold=.05
S.render.use_persistent_data=True;S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.render.image_settings.file_format='PNG';S.render.resolution_percentage=100
def shoot(f,w,h,spp,path,portrait=False,exp=.74,view=None):
    S.view_settings.exposure=exp;S.render.resolution_x,S.render.resolution_y=w,h;cy.samples=spp;pose(f,portrait,view);S.render.filepath=path;bpy.ops.render.render(write_still=True)
