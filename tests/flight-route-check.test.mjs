import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from '../libs/three/three.js-master/three.js-master/build/three.module.min.js';
import { clamp, orbitalPosition } from '../simulation-core.mjs';
const source=fs.readFileSync(new URL('../solar-flight.mjs',import.meta.url),'utf8');
const section=source.slice(source.indexOf('    approach.copy(f.start)'),source.indexOf('    aim.copy(f.initialAim)'));
assert.ok(section.includes('camera.position'));
const sample=new Function('THREE','clamp','f','world','e','approach','destination','chord','arc','up','camera',section);
let count=0,closestSun=Infinity,closestSurface=Infinity,maxStep=0;
const planets=[['Venus',2.08,18,.0068,.615],['Earth',2.3,24,.0167,1],['Mars',1.27,30,.0934,1.881],['Jupiter',6.45,50,.0489,11.86],['Saturn',6.4,70,.0565,29.46],['Uranus',4.6,100,.0457,84.01],['Neptune',4.1,120,.0113,164.8]];
const daysPerSecond=Number(source.match(/ORBIT_DAYS_PER_SECOND = (\d+(?:\.\d+)?)/)[1]);
const flightSeconds=Number(source.match(/duration:(\d+(?:\.\d+)?)/)[1]);
for(const moving of [false,true]) for(const [name,rad,a,ec,period] of planets) for(let p=0;p<8;p++) for(const distance of [25,65,275,520]) for(const pitch of [.11,1.2,1.57,2.5,3.03]) for(let direction=0;direction<8;direction++){
 const pos=orbitalPosition(a,ec,p*Math.PI/4);
 const world=new THREE.Vector3(pos[0],0,pos[1]);const phi=direction*Math.PI/4;
 const f={start:new THREE.Vector3(distance*Math.sin(pitch)*Math.cos(phi),distance*Math.cos(pitch),distance*Math.sin(pitch)*Math.sin(phi)),b:{name,radius:rad}};
 const approach=new THREE.Vector3(), destination=new THREE.Vector3(),chord=new THREE.Vector3(),arc=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),camera={position:new THREE.Vector3()};
 let old=null;
 for(let k=0;k<=120;k++){
   const t=k/120,e=t*t*(3-2*t);
   if(moving){const [x,z]=orbitalPosition(a,ec,p*Math.PI/4+2*Math.PI*daysPerSecond*flightSeconds*t/(365.25*period));world.set(x,0,z);}
   sample(THREE,clamp,f,world,e,approach,destination,chord,arc,up,camera);
   const r=camera.position.length(); assert.ok(Number.isFinite(r)&&r>=13.99,'solar clearance');closestSun=Math.min(closestSun,r);
   if(old)maxStep=Math.max(maxStep,old.distanceTo(camera.position));old=camera.position.clone();
   if(k===120){const delta=camera.position.distanceTo(world)-rad;assert.ok(delta>=4.5,'destination clearance');closestSurface=Math.min(closestSurface,delta);}
 }
 count++;
}
console.log({flightRoutes:count,closestSun,closestSurface,maxStep});

