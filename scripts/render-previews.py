"""Reproduce the six adaptive preview renders using the actual GLBs and studio shader.
Optional offline tool. Needs numpy, moderngl, Pillow, and EGL. No browser or network.
Run at the project root: python scripts/render-previews.py
"""
import json, math, re, struct
from pathlib import Path
import moderngl as gl
import numpy as np
from PIL import Image
code = Path("components/three/optics.ts").read_text()
shaders = dict(re.findall(r"export const (\w+) = `([^`]+)`;", code))
vs = shaders["vertex"]
fs = shaders["fragment"].replace("${studioLights}", shaders["studioLights"])
ctx=gl.create_standalone_context(backend="egl")
vs = "#version 330\nin vec3 position,normal;uniform mat4 modelMatrix,modelViewMatrix,projectionMatrix;uniform vec3 cameraPosition;\n"+vs.replace("varying","out")
fs = "#version 330\nout vec4 frag;\n"+fs.replace("varying","in").replace("gl_FragColor","frag")
program=ctx.program(vertex_shader=vs,fragment_shader=fs)
def rot(angle,axis):
    c,s=math.cos(angle),math.sin(angle)
    a=np.eye(4);x,y=[(1,2),(2,0),(0,1)][axis]
    a[x,x]=a[y,y]=c; a[x,y]=-s;a[y,x]=s
    return a
scenes=[
 ("sapphire","ceylon-blue-sapphire",[.005,.075,.98],1.77),
 ("sapphire","yellow-sapphire",[.96,.48,.045],1.77),
 ("sapphire","padparadscha-sapphire",[.93,.235,.155],1.77),
 ("ruby","ruby",[.97,.008,.055],1.76),
 ("emerald","emerald",[.008,.615,.21],1.58),
 ("spinel","rose-spinel",[.995,.107,.32],1.72)]
for kind,name,color,ior in scenes:
    raw=Path(f"public/gem-vault-all/{kind}-glass.glb").read_bytes()
    chunk=struct.unpack_from("<I",raw,12)[0];meta=json.loads(raw[20:20+chunk])
    acc=meta['accessors'][0];view=meta['bufferViews'][acc['bufferView']]
    pts=np.frombuffer(raw[28+chunk+view.get('byteOffset',0):],'<f4',acc['count']*3).reshape(-1,3,3)
    norms=np.cross(pts[:,1]-pts[:,0],pts[:,2]-pts[:,0]);norms/=np.linalg.norm(norms,axis=1)[:,None]
    dist=(norms*pts[:,0]).sum(axis=1)
    facets=np.column_stack([norms,dist])
    _,idx=np.unique(facets.round(4),axis=0,return_index=True)
    flat=np.zeros([64,4],dtype='f4');flat[:len(idx)]=facets[np.sort(idx)]
    program['facets'].write(flat.tobytes());program['total'].value=len(idx)
    program['ior'].value=ior;program['tint'].value=color
    geom=ctx.buffer(np.hstack([pts.reshape(-1,3),norms.repeat(3,axis=0)]).astype('f4').tobytes())
    vao=ctx.vertex_array(program,[(geom,"3f 3f","position","normal")])
    for hero in ([True,False] if name=="ceylon-blue-sapphire" else [False]):
        size=1600 if hero else 1100
        cam=5.25
        radius=1.265 if hero else (1.5 if kind in ["ruby","emerald"] else 1.27)
        f=cam/radius
        pr=np.array([[f,0,0,0],[0,f,0,0],[0,0,-1.002,-.2002],[0,0,-1,0]])
        model=rot(.30 if hero else .11,2)@rot(.77 if hero else .96,0)@rot(.68 if hero else .29,1)
        model[1,3]=.075 if hero else .04
        v=np.eye(4);v[2,3]=-cam
        for key,m in zip(['projectionMatrix','modelMatrix','modelViewMatrix'],[pr,model,v@model]):program[key].write(m.T.astype('f4').tobytes())
        program['cameraPosition'].value=(0,0,cam)
        fb=ctx.simple_framebuffer((size,size),components=4);fb.use();ctx.enable(gl.DEPTH_TEST|gl.CULL_FACE);fb.clear(0,0,0,0);vao.render()
        im=Image.frombytes("RGBA",(size,size),fb.read(components=4),'raw','RGBA',0,-1)
        dim=1080 if hero else 768
        im.resize((dim,dim),Image.Resampling.LANCZOS).save("public/renders/"+("hero" if hero else name)+".webp",quality=96,method=6)
        fb.release()
    geom.release();vao.release()
