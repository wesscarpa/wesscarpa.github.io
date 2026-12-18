"""Export a small local geometry preview from the repository's STEP model.
Requires cadquery, numpy, matplotlib and Pillow. Colors are illustrative."""
from pathlib import Path
import cadquery as cq
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection
ROOT=Path(__file__).resolve().parents[1]
shape=cq.importers.importStep(str(ROOT/'project_files/Strain Gauge.step')).val()
center=np.array(shape.BoundingBox().center.toTuple())
vertices=[]; faces=[]
for i, solid in enumerate(shape.Solids()):
    v,t=solid.tessellate(0.12,0.35)
    b=solid.BoundingBox()
    color=0 if i==0 else (1 if b.zlen>0.4 else 2)
    offset=len(vertices)
    vertices.extend([np.round(np.array(a.toTuple())-center,3).tolist() for a in v])
    faces.extend([[a+offset,b+offset,c+offset,color] for a,b,c in t])
print(len(vertices),len(faces))
v=np.array(vertices)
a=np.deg2rad(25); e=np.deg2rad(48)
rotation=np.array([[np.cos(a),-np.sin(a),0],[np.sin(a)*np.sin(e),np.cos(a)*np.sin(e),np.cos(e)],[np.sin(a)*np.cos(e),np.cos(a)*np.cos(e),-np.sin(e)]])
p=v@rotation.T
f=np.array(faces); tri=p[f[:,:3]]
order=np.argsort(-tri[:,:,2].mean(axis=1))
norm=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);norm/=np.maximum(np.linalg.norm(norm,axis=1,keepdims=True),1e-6)
palette=np.array([[0.11,0.50,0.34],[0.19,0.23,0.27],[0.71,0.73,0.67]])
colors=palette[f[:,3]]*(0.65+0.35*np.abs(norm@np.array([-.35,.5,.79])))[:,None]
fig,ax=plt.subplots(figsize=(8,5),dpi=120)
fig.patch.set_facecolor('#101c25');ax.set_facecolor('#101c25')
ax.add_collection(PolyCollection(tri[order,:,:2],facecolors=colors[order],edgecolors=colors[order],linewidths=.15))
ax.autoscale();ax.set_aspect('equal');ax.axis('off');ax.margins(.12)
fig.subplots_adjust(0,0,1,1);fig.savefig(ROOT/'assets/strain-gauge.webp',format='webp',dpi=120)
