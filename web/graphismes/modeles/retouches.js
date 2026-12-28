// ─────────────────────────────────────────────────────────────
//  Les quartiers que src/modeles laisse dessiner au moteur (choix.js : 'moteur') :
//  - leur dessin assemblé : réserve en herbe et plus boisée à chaque niveau, compost rentré dans la bordure, usine de dessalement dans l'axe
//    de la case, la place des dômes du campus ;
//  - DROITS : les quartiers vus de face, posés sans être tournés.
//  retoucher(type, v, mod) : une fois par modèle assemblé (Buildings.model, par e.modeles).
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { MODELS } from '../engine/models.js';
import { QUARTIERS } from '../engine/Quartiers.js';
import '../engine/Specialites.js'; // (les spécialités du campus, inscrites avant qu'on les retouche)
import { makeRng } from '../engine/noise.js';
import { arbre, vert as verdure, lire, aligner, extraire, dilater, commun, retraitDe, hexagone } from './fusion.js';
// le campus : une place gardée libre ('-') sous les dômes et les antennes que ce niveau a vraiment
const campus = QUARTIERS.find(q => q.id === 'campus').par.moderne;
for (const id in MODELS) if (id.startsWith('moderne_q_campus')) {
  const dessin = MODELS[id];
  MODELS[id] = (rng, v = 2, liens) => {
    campus.p = (v === 0 ? [0] : [0, 1, 5]).map(i => ['-', Math.sin(i * Math.PI / 3) * 0.55, Math.cos(i * Math.PI / 3) * 0.55]);
    try { return dessin(rng, v, liens); } finally { delete campus.p; }
  };
}

export const DROITS = /^moderne_q_(transports|parc|theatre|camp|militaire|securite|hopital|gare)|~(ecole|electronique|robotique|decharge)/;
const lin=(h)=>{const c=new THREE.Color(h);return [c.r,c.g,c.b];};
export function retoucher(type,variant,mod){
  const rng=makeRng('retouche'+type+variant);
  const b=type.replace('moderne_q_','').split('~')[0],spe=type.includes('~'); if(mod.retouche)return mod;
  const quoi=b==='reserve'?'herbe':b==='dechets'&&!spe?'rentrer':b==='dessalement'?'aligner':null; if(!quoi||variant>2)return mod;
  mod.retouche=true;hexagone(quoi==='aligner');
  const G=[['body',mod.body],['win',mod.win],['neon',mod.neon],['body',mod.d1?.body],['win',mod.d1?.win],['body',mod.d2?.body],['win',mod.d2?.win]].filter(x=>x[1]&&!x[1].empty);
  const E=G.map(([cle,g],k)=>{const geo=g.build();return {geo:geo.index?geo.toNonIndexed():geo,cle:k};}),L=lire(E,false),out=G.map(()=>[]);
  const mettre=(m,o={})=>out[m.cle].push(extraire({geo:m.geo,tri:m.tri,...o}));
  if(quoi==='aligner'){aligner(L);for(const m of L.sol)mettre(m,{bord:m.lim});for(const m of L.plats)mettre(m,{bord:0.728});for(const x of L.bat){const off=retraitDe(x.ms,0.79);for(const m of x.ms)mettre(m,{off});}}
  else if(quoi==='rentrer'){ // un pan posé sur la bordure rentre, avec tout ce qu'il porte
    const D=0.728,pans=L.plats.filter(m=>m.cells.size>150).map(m=>({m,off:retraitDe([m],D)})).filter(p=>Math.hypot(...p.off)>0.008);
    for(const m of L.sol)mettre(m);const de=(x,z)=>pans.find(p=>x>p.m.x0-0.02&&x<p.m.x1+0.02&&z>p.m.z0-0.02&&z<p.m.z1+0.02&&[...dilater([Math.min(127,Math.max(0,Math.floor((x+1)*64)))+128*Math.min(127,Math.max(0,Math.floor((z+1)*64)))],1)].some(c=>p.m.cells.has(c)))?.off;
    for(const m of L.plats)mettre(m,{off:de(m.cx,m.cz)});for(const x of L.bat){const o=de(x.x,x.z)||[0,0],r=retraitDe(x.ms,0.76);const off=Math.hypot(...r)>Math.hypot(...o)?r:o;for(const m of x.ms)mettre(m,{off});}
  } else { // la réserve : de l'herbe, et des arbres de plus en plus nombreux et hauts
    const vert=lin([0x7fa64a,0x6f9c42,0x5f913c][variant]);
    for(const m of L.sol){mettre(m);if(m.et>1.7&&m.y0<0.01){const g=out[m.cle].at(-1).attributes.color;for(let i=0;i<g.count;i++)g.setXYZ(i,...vert);}}
    const A=L.bat.filter(arbre),plein=new Set(),net=new Set(),oree=new Set(),boise=(b)=>b.aire<0.03&&verdure(b);
    const fixe=new Set([...L.plats,...L.bat.filter(b=>!boise(b))].flatMap(b=>[...b.cells])); for(let k=0;k<6;k++){ // (une clairière à chaque entrée, du côté sans chemin ni cabane : la rue et son parking, acces.js)
      const u=Math.cos(k*Math.PI/3),v=Math.sin(k*Math.PI/3),[S]=[1,-1].map(s=>{const Z=new Set();for(let r=0.55;r<0.86;r+=0.01)for(let w=-0.075;w<0.18;w+=0.01)Z.add(Math.floor((u*r-v*w*s+1)*64)+128*Math.floor((v*r+u*w*s+1)*64));return Z;}).sort((a,b)=>commun(a,fixe)-commun(b,fixe));for(const c of S)oree.add(c);
    }
    const etang=new Set(L.plats.filter(m=>{const C=m.geo.attributes.color,i=m.tri[0];return C.getZ(i)>C.getX(i)*2&&m.cells.size>60;}).flatMap(m=>[...m.cells]));
    for(const m of L.plats)mettre(m,{bord:0.728});for(const x of L.bat)if(!(x.aire<0.008&&commun(x.cells,etang))&&!(boise(x)&&commun(x.cells,oree)))for(const m of x.ms)mettre(m); // (rien ne pousse dans l'étang)
    for(const c of oree)net.add(c);for(const m of L.plats)for(const c of m.cells)net.add(c);for(const x of L.bat)for(const c of dilater(x.cells,1))plein.add(c);
    for(let k=0,n=0;n<[0,22,46][variant]&&k<900&&A.length;k++){const p=A[Math.floor(rng()*A.length)],a=rng()*6.283,d=0.2+Math.sqrt(rng())*0.5,x=Math.cos(a)*d,z=Math.sin(a)*d,s=0.9+rng()*[0,0.55,0.95][variant],c=Math.floor((x+1)*64)+128*Math.floor((z+1)*64);
      if(Math.max(Math.abs(x),Math.abs(x*0.5+z*0.866),Math.abs(x*0.5-z*0.866))>0.66)continue;const Z=dilater([c],3);if(commun(Z,plein)||commun(dilater([c],Math.ceil(Math.sqrt(p.aire/Math.PI)*s*64)+1),net))continue; // (la cime ne couvre ni l'étang ni les chemins)
      for(const q of Z)plein.add(q);n++;for(const m of p.ms)mettre(m,{tr:{s,x0:p.x,z0:p.z,x,z,y:L.ySol,ry:a}});}
  }
  hexagone(false);
  G.forEach(([,g],k)=>{const p=[],n=[],c=[];for(const q of out[k]){for(const x of q.attributes.position.array)p.push(x);for(const x of q.attributes.normal.array)n.push(x);for(const x of q.attributes.color.array)c.push(x);}g.pos=p;g.nor=n;g.col=c;});
  return mod;
}
