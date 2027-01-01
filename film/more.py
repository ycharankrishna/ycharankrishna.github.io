# more.py dive|in l|p worker workers   the camera's way down into each block, and where it lands
# more.py shine x worker workers       the same views lit by one low light, for the glow that follows the pointer
import sys,time,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from scene import *
from film import A,K
STEPS=dict(l=14,p=10)
TURN=[14,14,-12,10,-12,14,-12];NEAR=[1.30,1.16,1.18,.92,.95,1.24,1.36]      # how far the camera swings round, and how close it comes
def dive(i,u,por=False):
    c=94+12*i;pose(c,por);a=u
    k=KF[5+i];t0=Vector(k[1]);t1=Vector((ctr(i).x,ctr(i).y,.345));az0,el0,r0=k[2],k[3],k[4];r1=NEAR[i]
    t=t0.lerp(t1,a);az=az0+TURN[i]*a;el=el0+(23-el0)*a;r=r0*(r1/r0)**a*(1.16 if por else 1)
    p=orbit(t,az,el,r);CO.location=p;CO.rotation_euler=(t-p).to_track_quat('-Z','Y').to_euler();cam.dof.focus_distance=(t-p).length*(.985-.02*a);cam.dof.aperture_fstop=5*.18*(r0/r1)**(a*.95)
    n=BM[i].node_tree.nodes;n['A'].outputs[0].default_value*=1-.45*a
    for j in range(7):
        if j!=i:BM[j].node_tree.nodes['B'].outputs[0].default_value*=1-.35*a
def shine():
    # everything dark but one broad light opposite the camera, so metal edges catch it
    for l in(KEY,RIM,TOP,LOW):l.data.energy=0
    for m in BM:m.node_tree.nodes['A'].outputs[0].default_value=0
    M['trace'].node_tree.nodes['P'].outputs[0].default_value=0;M['seam'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=0
    S.world.node_tree.nodes['Background'].inputs[1].default_value=0
    f=CO.matrix_world.to_quaternion()@Vector((0,0,-1)) if False else (CO.rotation_euler.to_quaternion()@Vector((0,0,-1)));p=CO.location;t=p+f*(-p.z/f.z) if f.z<-.05 else Vector((0,0,0));d=Vector((t.x-p.x,t.y-p.y,0)).normalized();L=(t-p).length
    GL.location=t+d*L*.9+Vector((0,0,L*.62));GL.rotation_euler=(t-GL.location).to_track_quat('-Z','Y').to_euler();GL.data.size=L*1.5;GL.data.size_y=L*.5;GL.data.energy=34*L*L
GL=area((0,0,9),(0,0,0),4,4,0,(.80,.88,1))
def render(path,w,h,spp,bounce=4):
    S.view_settings.exposure=.74;S.render.resolution_x,S.render.resolution_y=w,h;cy.samples=spp;cy.max_bounces=bounce;S.render.filepath=path;bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    mode,kind,w,W_=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]);por=kind=='p';out=f'{D}/{mode}_{kind}';os.makedirs(out,exist_ok=True);jobs=[]
    if mode=='test':
        for i in range(7):
            for q in(0,1):jobs.append((f'{i}{"lp"[q]}',lambda i=i,q=q:dive(i,1,q==1),(480,270) if not q else (240,400),4,3))
        for n in(0,2,5):jobs.append((f's{n}',lambda n=n:(pose(A[n]),shine()),(640,360),6,3))
        jobs.append(('s_in2',lambda:(dive(2,1),shine()),(640,360),6,3))
    if mode=='in':jobs=[(f'{i}',lambda i=i:dive(i,1,por),(1080,1800) if por else (2400,1350),16,4) for i in range(7)]
    if mode=='dive':
        n=STEPS[kind];jobs=[(f'{i}_{k:02d}',lambda i=i,k=k:dive(i,k/n,por),(600,1000) if por else (1280,720),6,3) for k in sorted(range(1,n),key=lambda k:(k%2,k)) for i in range(7)]
    if mode=='shine':
        jobs=[(f'{k:03d}',lambda a=a:(pose(a),shine()),(1600,900),8,3) for a,k in zip(A,K)]+[('end',lambda:(pose(50.,False,'end'),shine()),(1600,900),8,3)]+[(f'in{i}',lambda i=i:(dive(i,1),shine()),(1600,900),8,3) for i in range(7)]
    for j,(name,go,size,spp,b) in enumerate(jobs):
        p=f'{out}/{name}.png'
        if j%W_!=w or os.path.exists(p):continue
        t=time.time();go();render(p+'.part.png',*size,spp,b);os.replace(p+'.part.png',p);print('DONE',mode,kind,name,round(time.time()-t,1),f'{j+1}/{len(jobs)}',flush=True)
