// ─────────────────────────────────────────────────────────────
//  La fusion d'un quartier du moteur et de son modèle : les deux sont découpés en bâtiments, puis recomposés sur un seul sol, sans
//  chevauchement et sans rien qui sorte de l'hexagone (melanger) ; dans un quartier spécialisé, la spécialité est au centre, agrandie,
//  et le tissu ordinaire se réduit à quelques bâtiments bas (vedette). Et la nature : les formes des modèles aux couleurs du moteur.
//  Repère d'une case : hexagone de rayon 1. Une entrée : { geo (non indexée), cle (matériau), … }.
// ─────────────────────────────────────────────────────────────
import * as THREE from '../three/three.module.js';
import { MODELS } from '../engine/models.js';
import { CATALOG } from '../engine/Buildings.js';
import { makeRng } from '../engine/noise.js';

const N=128, PAS=2/N, cel=v=>Math.min(N-1,Math.max(0,Math.floor((v+1)/PAS)));
const vue=new Int32Array(N*N);let tampon=0; // (la dernière emprise qui a compté chaque case : un Set ne reçoit chaque case qu'une fois)
/** Les morceaux d'une géométrie (sommets reliés), avec leur emprise au sol. */
export function morceaux(geo,cle,petit){
  const P=geo.attributes.position.array,n=P.length/3;
  if(!geo.groupes){ // les triangles de chaque morceau (les mêmes une fois la géométrie tournée ou agrandie)
    const pere=new Int32Array(n).map((_,i)=>i),vu=new Map(),G=new Map();
    const rac=i=>{while(pere[i]!==i){pere[i]=pere[pere[i]];i=pere[i];}return i;};
    for(let i=0;i<n;i++){const k=((Math.round(P[3*i]*2e3)+16384)*32768+Math.round(P[3*i+1]*2e3)+16384)*32768+Math.round(P[3*i+2]*2e3)+16384,j=vu.get(k);if(j===undefined)vu.set(k,i);else pere[rac(i)]=rac(j);if(i%3)pere[rac(i)]=rac(i-1);}
    for(let i=0;i<n;i+=3){const r=rac(i),g=G.get(r);if(g)g.push(i);else G.set(r,[i]);}
    geo.groupes=[...G.values()];
  }
  return geo.groupes.map(tri=>{const m={geo,cle,petit,tri,x0:9,x1:-9,z0:9,z1:-9,y0:9,y1:-9,cells:new Set()},id=++tampon;
    for(const i of tri){const a=3*i,X0=P[a],Z0=P[a+2],X1=P[a+3],Z1=P[a+5],X2=P[a+6],Z2=P[a+8];
      m.x0=Math.min(m.x0,X0,X1,X2);m.x1=Math.max(m.x1,X0,X1,X2);m.z0=Math.min(m.z0,Z0,Z1,Z2);m.z1=Math.max(m.z1,Z0,Z1,Z2);m.y0=Math.min(m.y0,P[a+1],P[a+4],P[a+7]);m.y1=Math.max(m.y1,P[a+1],P[a+4],P[a+7]);
      const e=Math.ceil(Math.sqrt(Math.max((X1-X0)**2+(Z1-Z0)**2,(X2-X0)**2+(Z2-Z0)**2,(X2-X1)**2+(Z2-Z1)**2))/PAS)+1;
      for(let p=0;p<=e;p++)for(let q=0;q<=e-p;q++){const u=p/e,v=q/e,w=1-u-v,c=cel(X0*u+X1*v+X2*w)+N*cel(Z0*u+Z1*v+Z2*w);if(vue[c]!==id){vue[c]=id;m.cells.add(c);}}
    }
    m.cx=(m.x0+m.x1)/2;m.cz=(m.z0+m.z1)/2;m.et=Math.max(m.x1-m.x0,m.z1-m.z0);return m;});
}
export const dilater=(S,d)=>{const o=new Set();for(const c of S){const i=c%N,j=(c-i)/N;for(let a=-d;a<=d;a++)for(let b=-d;b<=d;b++)if(a*a+b*b<=d*d+1&&i+a>=0&&i+a<N&&j+b>=0&&j+b<N)o.add(i+a+N*(j+b));}return o;};
export const commun=(A,B)=>{let n=0;for(const c of A)if(B.has(c))n++;return n;};
/** Le sol (grand socle), les plats (allées, bassins, champs) et les bâtiments (morceaux hauts regroupés). souder : bâtiments mitoyens ensemble. */
function empiler(haut){ // une pièce posée sur une plus grande la suit (un balcon qui n'en touche que le coin est à l'immeuble d'à côté)
  const G=[],label=new Map();
  for(const m of haut){let l=label.get(cel(m.cx)+N*cel(m.cz));if(l&&m.et>0.06&&m.cells.size<30){let n=0;for(const c of m.cells)if(label.get(c)===l)n++;if(n<m.cells.size*0.5)l=null;}if(l){l.push(m);continue;}const g=[m];G.push(g);for(const c of m.cells)if(!label.has(c))label.set(c,g);}
  return G;
}
export function lire(entrees,souder,couper=9){
  const T=entrees.flatMap(({geo,cle,petit})=>morceaux(geo,cle,petit)), grand=T.filter(m=>m.et>1.35&&m.y1<0.14);
  const ySol=grand.length?Math.max(...grand.filter(m=>m.cells.size>N*N*0.25).map(m=>m.y1),0):0;
  const sol=grand,reste=T.filter(m=>!grand.includes(m)),haut=reste.filter(m=>m.y1>ySol+0.04),plats=reste.filter(m=>m.y1<=ySol+0.04);
  haut.sort((a,b)=>b.cells.size-a.cells.size);
  const G=[],label=new Map();
  if(souder){ // les cases hautes voisines forment un bâtiment (les fils et barrières, trop fins, ne soudent pas)
    const plein=new Set();for(const m of haut)if(m.y1-ySol>0.05&&m.cells.size>=6)for(const c of m.cells)plein.add(c);
    let k=0;for(const c0 of plein){if(label.has(c0))continue;const pile=[c0];label.set(c0,k);while(pile.length){const c=pile.pop();for(const d of [1,-1,N,-N])if(plein.has(c+d)&&!label.has(c+d)){label.set(c+d,k);pile.push(c+d);}}k++;}
    const parK=new Map();for(const m of haut){const v=new Map();let bk=-1,bn=0;for(const c of m.cells){const l=label.get(c);if(l===undefined)continue;const q=(v.get(l)||0)+1;v.set(l,q);if(q>bn){bn=q;bk=l;}}
      if(bk<0){G.push([m]);continue;}(parK.get(bk)||parK.set(bk,[]).get(bk)).push(m);}
    G.push(...parK.values());
    // un anneau d'immeubles mitoyens se recoupe en immeubles
    for(let i=G.length-1;i>=0;i--){const t=new Set();for(const m of G[i])for(const c of m.cells)t.add(c);if(t.size*PAS*PAS>couper)G.push(...empiler(G.splice(i,1)[0]));}
  } else G.push(...empiler(haut));
  const bat=G.map(ms=>{const cells=new Set();let y1=-9,y0=9;for(const m of ms){for(const c of m.cells)cells.add(c);y1=Math.max(y1,m.y1);y0=Math.min(y0,m.y0);}
    let x=0,z=0;for(const c of cells){x+=(c%N+0.5)*PAS-1;z+=(Math.floor(c/N)+0.5)*PAS-1;}x/=cells.size;z/=cells.size;
    return {ms,cells,h:y1-ySol,vol:y0>ySol+0.05,x,z,r:Math.hypot(x,z),aire:cells.size*PAS*PAS};});
  // une pièce en l'air (pales, antenne, enseigne) suit le bâtiment juste dessous ; un tuyau entre deux bâtiments n'en suit aucun
  const pose=bat.filter(b=>!b.vol),reste2=[];
  for(const v of bat)if(v.vol){const Z=dilater(v.cells,2);let bg=null,bn=0,nb=0;for(const b of pose){const n=commun(b.cells,Z);if(n)nb++;if(n>bn){bn=n;bg=b;}}
    if(bg&&(nb===1||v.aire<0.02||v.h>0.45)){bg.ms.push(...v.ms);bg.h=Math.max(bg.h,v.h);if(v.aire<bg.aire)for(const c of v.cells)bg.cells.add(c);}else reste2.push(v);}
  return {sol,plats,bat:[...pose,...reste2],ySol};
}
const TRONC=new THREE.Color(0x7a5236);
/** Un arbre du moteur, en toute saison (son feuillage jaunit, puis tombe) : à la couleur de son tronc. */
export const arbre=b=>b.aire<0.03&&b.ms.length<4&&b.ms.some(m=>{const C=m.geo.attributes.color,i=m.tri[0];return C&&Math.abs(C.getX(i)-TRONC.r)+Math.abs(C.getY(i)-TRONC.g)+Math.abs(C.getZ(i)-TRONC.b)<0.03;});
/** De la verdure : un arbre, un buisson, un bosquet. */
export const vert=b=>arbre(b)||(()=>{const m=b.ms.reduce((a,c)=>c.cells.size>a.cells.size?c:a),C=m.geo.attributes.color,i=m.tri[0];return C&&C.getY(i)>C.getX(i)*1.25&&C.getY(i)>C.getZ(i)*1.25;})();
/** La parcelle d'un bâtiment retiré part avec lui (vide : ce plat était le sien ; menus : les bouts qui traînaient dessus s'en vont) ; des arbres y poussent. */
function friches(E,gardes,menus,plein,arbres){
  const K=new Set(gardes),nus=E.bat.filter(b=>!K.has(b)&&b.aire>0.006&&!b.vol),D=new Set(),Gc=new Set(),murs=new Set(gardes.filter(b=>b.aire>0.006).flatMap(b=>[...b.cells]));
  for(const b of nus)for(const c of b.cells)D.add(c); for(const b of K)for(const c of b.cells)Gc.add(c);
  const D2=dilater(D,4),M1=dilater(murs,1),vide=m=>{if(m.y0>E.ySol+0.012&&commun(m.cells,M1)<m.cells.size*0.6)return true;const d=commun(m.cells,D);return (d>m.cells.size*0.25&&commun(m.cells,Gc)<m.cells.size*0.15)||(m.cells.size<40&&commun(m.cells,D2)>m.cells.size*0.8&&commun(m.cells,Gc)<m.cells.size*0.3);};
  const baton=b=>{let x0=9,x1=-9,z0=9,z1=-9;for(const m of b.ms){x0=Math.min(x0,m.x0);x1=Math.max(x1,m.x1);z0=Math.min(z0,m.z0);z1=Math.max(z1,m.z1);}const L=Math.hypot(x1-x0,z1-z0);return L>0.06&&b.aire/L<0.04&&!vert(b)&&commun(b.cells,murs)<b.cells.size*0.5;}; // (les balcons d'un immeuble retiré ; ceux du premier étage, tout bas, sont des plats : vide)
  for(let k=menus.length-1;k>=0;k--){const b=menus[k];if(baton(b)||D.has(cel(b.x)+N*cel(b.z))||(b.h<0.05&&vide(b)))menus.splice(k,1);}
  const plants=E.bat.filter(b=>!b.vol&&b.aire<0.008&&b.h>0.045&&b.h<0.2&&arbre(b)),bois=[];
  if(plants.length)for(const b of nus)for(const [dx,dz] of [[0,0],[0.075,0.05],[-0.07,0.06]]){if(bois.length>=arbres)break;const p=plants[bois.length%plants.length],t={s:1.15,x0:p.x,z0:p.z,x:b.x+dx,z:b.z+dz,y:E.ySol,ry:bois.length};
    if(Math.max(...FACES.map(([a,c])=>t.x*a+t.z*c))>0.68)continue;const cs=dilater(cellsTr(p.cells,t),1);if(commun(cs,plein))continue;for(const c of cs)plein.add(c);bois.push({p,t});}
  return {vide,bois};
}
const secteur=(x,z)=>((Math.round(Math.atan2(z,x)/(Math.PI/3))%6)+6)%6;
/**
 * cfg.mode 'secteurs' : le modèle prend les secteurs cfg.s (défaut 0,2,4) et le cœur si cfg.coeur ; le moteur le reste.
 *     'phare' : les plus gros bâtiments du modèle jusqu'à cfg.part de la case ; le moteur bâtit tout autour.
 * cfg.sol 'moteur' (défaut) ou 'modele'. cfg.marge : cases libres autour des pièces du modèle.
 */
function melanger(E,M,cfg={}){
  const {mode='phare',s=[0,2,4],coeur=false,part=0.34,sol='moteur',marge=1,rc=0.24}=cfg;
  const S=new Set(s),pris=(x,z)=>Math.hypot(x,z)<rc?coeur:S.has(secteur(x,z));
  const score=b=>b.aire*(0.15+b.h),tri=[...M.bat].sort((a,b)=>score(b)-score(a));
  if(cfg.sansEolienne)M={...M,bat:M.bat.filter(b=>!(b.aire<0.03&&b.h>0.3&&b.ms.some(m=>m.y0>M.ySol+0.25&&m.et>0.1)))};
  const choisis=[];
  if(mode==='secteurs') { const hm=Math.max(...tri.map(b=>b.h)); // les pièces signature (tour, cheminée, coupole) d'abord, puis les secteurs du modèle
    choisis.push(...M.bat.filter(b=>!b.vol&&(pris(b.x,b.z)||tri.indexOf(b)<(cfg.force||0)||(cfg.hautes&&hm>0.4&&b.h>hm*0.6)||cfg.avec?.(b)))); }
  else { let a=0; for(const b of tri){ if(b.vol)continue; if(choisis.length&&(a+b.aire>part*2.6||choisis.length>=(cfg.n||9)))continue; choisis.push(b);a+=b.aire; if(a>part*2.6)break; } }
  const occ=new Set();for(const b of choisis)for(const c of b.cells)occ.add(c);
  let zone=dilater(occ,marge);
  // les plats du modèle : ceux de ses secteurs, ou ceux qui portent ses bâtiments
  const pres=dilater(occ,3),platM=M.plats.filter(m=>!(m.cells.size*PAS*PAS>(cfg.dalle??0.8)&&!/eau|water|Eau/.test(m.cle.name||''))&&(mode==='secteurs'?pris(m.cx,m.cz)&&m.et<0.9:commun(m.cells,pres)>=m.cells.size*(cfg.plat??0.5)));
  const platOcc=new Set();for(const m of platM)for(const c of m.cells)platOcc.add(c);
  const zoneP=new Set([...zone,...platOcc]);
  const batE=E.bat.filter(b=>{ if(b.vol||cfg.filtreE&&!cfg.filtreE(b))return false; return commun(b.cells,zone)<=b.cells.size*0.04&&commun(b.cells,platOcc)<=b.cells.size*0.35; });
  const menusE=batE.filter(b=>b.aire<=0.006),grosE=batE.filter(b=>b.aire>0.006),pleinF=new Set([...zoneP]);for(const b of batE)for(const c of b.cells)pleinF.add(c);
  const {vide,bois}=cfg.friches?friches(E,batE,menusE,pleinF,cfg.arbres??0):{vide:()=>false,bois:[]};batE.length=0;batE.push(...grosE,...menusE);
  const platE=E.plats.filter(m=>commun(m.cells,zoneP)<m.cells.size*(cfg.tolP??0.45)&&(m.et>0.6||!vide(m)));
  // les petites pièces du modèle (arbres, voitures, mobilier) partout où il reste de la place
  const plein=new Set(occ);for(const b of batE)for(const c of b.cells)plein.add(c);
  const petits=M.bat.filter(b=>!choisis.includes(b)&&!b.vol&&b.aire<(cfg.petit??(mode==='secteurs'?0.3:0.05))).sort((a,b)=>score(b)-score(a)).filter(b=>{if(commun(b.cells,dilater(plein,0))>0)return false;for(const c of b.cells)plein.add(c);return true;});
  if(cfg.tolP){const P=new Set(petits.flatMap(b=>[...b.cells]));for(let k=platE.length-1;k>=0;k--)if(commun(platE[k].cells,P)>platE[k].cells.size*cfg.tolP)platE.splice(k,1);
    const nus=new Set(E.bat.filter(b=>!batE.includes(b)).flatMap(b=>[...b.cells])),ote=new Set(E.plats.filter(m=>!platE.includes(m)).flatMap(m=>[...m.cells]));for(let k=platE.length-1;k>=0;k--)if((platE[k].et<0.25&&commun(platE[k].cells,ote)>platE[k].cells.size*0.8)||(platE[k].y1>E.ySol+0.004&&commun(platE[k].cells,nus)>platE[k].cells.size*0.6))platE.splice(k,1);} // (et ce qui était posé sur une dalle ôtée, ou le rez-de-chaussée d'un bâtiment retiré)
  const out={moteur:[],modele:[],dy:E.ySol-M.ySol};
  const dansSol=sol==='moteur'?E.sol:M.sol;
  // rien ne sort de l'hexagone : les sols y sont découpés net (bord), les bâtiments qui mordent sont ramenés vers l'intérieur
  const bord=cfg.bord??(sol==='modele'?0.806:0.782),tient=(b,garder)=>{const o=retrait(b.ms,Math.max(bord,0.79));if(Math.hypot(...o)>0.1&&!garder)return false;b.off=o;return true;};
  const bE=batE.filter(b=>tient(b)),bM=[...choisis.filter(b=>tient(b,true)),...petits.filter(b=>tient(b))];
  const sE=[...(sol==='moteur'?dansSol:E.sol.filter(m=>m.cells.size<N*N*0.18)),...platE],sM=[...(sol==='modele'?dansSol:[]),...platM];
  const plats=(L)=>{const G=new Map();for(const m of L){const k=m.lim??(m.et<1.35?DEDANS:bord);(G.get(k)||G.set(k,[]).get(k)).push(m);}return [...G].flatMap(([bord,ms])=>grouper(ms).map(g=>({...g,bord})));},bats=(L)=>{const G=new Map();for(const b of L){const k=b.off.map(x=>x.toFixed(3)).join();(G.get(k)||G.set(k,{off:b.off,ms:[]}).get(k)).ms.push(...b.ms);}return [...G.values()].flatMap(({off,ms})=>grouper(ms).map(g=>({...g,off})));};
  const pistes=new Set();for(const m of E.sol)if(m.cells.size<N*N*0.12)for(const c of m.cells)pistes.add(c);
  out.note=choisis.reduce((s,b)=>s+b.aire*(0.1+b.h),0)*0.7-commun(occ,pistes)*PAS*PAS*(cfg.piste??4)+batE.reduce((s,b)=>s+b.aire*(0.1+b.h),0)+platE.reduce((s,m)=>s+m.cells.size*PAS*PAS*0.12,0)+petits.reduce((s,b)=>s+b.aire*(0.1+b.h),0);out.moteur=[...plats(sE),...bats(bE),...bois.flatMap(({p,t})=>grouper(p.ms).map(g=>({...g,tr:t})))];out.modele=[...plats(sM),...bats(bM)];out.gardes=bE;
  return out;
}
const facesA=a=>[0,1,2,3,4,5].map(k=>[Math.cos(a+k*Math.PI/3),Math.sin(a+k*Math.PI/3)]),TERRE=facesA(0),EAU=facesA(Math.PI/6);
let FACES=TERRE; // (l'hexagone de la case dans le repère du quartier : le moteur tourne ceux du bord de l'eau vers la mer, d'un demi-côté)
/** Le déplacement [x, z] qui fait rentrer des pièces dans l'hexagone d'apothème lim. */
function retrait(ms,lim){
  const M=FACES.map(()=>-9);for(const m of ms){const P=m.geo.attributes.position;for(const i of m.tri)for(let k=0;k<3;k++){const X=P.getX(i+k),Z=P.getZ(i+k);FACES.forEach(([a,b],f)=>{M[f]=Math.max(M[f],X*a+Z*b);});}}
  let x=0,z=0;for(let t=0;t<6;t++)FACES.forEach(([a,b],f)=>{const d=M[f]+x*a+z*b-lim;if(d>1e-4){x-=a*d;z-=b*d;}});return [x,z];
}
/** Une géométrie coupée net au bord de l'hexagone ('mer' : jusqu'au bord de la case du côté de l'eau, la face 1 d'EAU). */
function decouper(g,bord){
  const A=Object.entries(g.attributes),out=A.map(()=>[]),n=g.attributes.position.count,ip=A.findIndex(([k])=>k==='position');
  for(let i=0;i<n;i+=3){
    let poly=[0,1,2].map(k=>A.map(([,a])=>Array.from({length:a.itemSize},(_,d)=>a.array[(i+k)*a.itemSize+d])));
    for(const [f,[a,b]] of FACES.entries()){const lim=bord==='mer'?(f===1?0.862:0.782):bord,D=poly.map(v=>v[ip][0]*a+v[ip][2]*b-lim);if(D.every(d=>d<=1e-5))continue;const q=[];
      for(let k=0;k<poly.length;k++){const l=(k+1)%poly.length;if(D[k]<=0)q.push(poly[k]);if((D[k]<0&&D[l]>0)||(D[k]>0&&D[l]<0)){const t=D[k]/(D[k]-D[l]);q.push(poly[k].map((v,c)=>v.map((x,d)=>x+(poly[l][c][d]-x)*t)));}}
      poly=q;if(!poly.length)break;}
    for(let k=1;k<poly.length-1;k++)for(const v of [poly[0],poly[k],poly[k+1]])v.forEach((x,c)=>out[c].push(...x));
  }
  const o=new THREE.BufferGeometry();A.forEach(([k,a],c)=>o.setAttribute(k,new THREE.BufferAttribute(new a.array.constructor(out[c]),a.itemSize,a.normalized)));return o;
}
const DEDANS=0.728; // (l'intérieur de la bordure de couleur : ni dalle, ni allée, ni champ ne la recouvre)
function grouper(ms){const G=new Map();for(const m of ms){const k=m.geo;(G.get(k)||G.set(k,{geo:m.geo,cle:m.cle,petit:m.petit,tri:[]}).get(k)).tri.push(...m.tri);}return [...G.values()];}
/** Agrandir et déplacer un groupe de pièces : { s, x0, z0 (son centre) → x, z, y (le sol), ry }. */
const matriceDe=tr=>new THREE.Matrix4().makeTranslation(tr.x,tr.y,tr.z).multiply(new THREE.Matrix4().makeRotationY(tr.ry||0)).multiply(new THREE.Matrix4().makeScale(tr.s,tr.s,tr.s)).multiply(new THREE.Matrix4().makeTranslation(-tr.x0,-tr.y,-tr.z0));
/** La géométrie réduite aux triangles gardés. */
export function extraire({geo,tri,off,bord,tr}){
  const o=new THREE.BufferGeometry();for(const [k,a] of Object.entries(geo.attributes)){const q=a.itemSize,t=new a.array.constructor(tri.length*3*q);tri.forEach((i,j)=>{for(let d=0;d<3*q;d++)t[j*3*q+d]=a.array[i*q+d];});o.setAttribute(k,new THREE.BufferAttribute(t,q,a.normalized));}
  if(tr)o.applyMatrix4(matriceDe(tr));
  if(off&&(off[0]||off[1]))o.translate(off[0],0,off[1]);
  return bord?decouper(o,bord):o;
}

/** L'échelle qui laisse de la place au moteur autour du plus gros bâtiment du modèle. */
const echelleDe=(M,cfg)=>{const a=Math.max(0,...M.bat.map(b=>b.aire));return cfg.ech||(cfg.mode==='secteurs'||a<0.4?1:Math.max(cfg.min||0.74,Math.sqrt(0.4/a)));};

const VIVANTS=/Mat_(Feuillage|Palme|Herbe|Rocher|SousBois)/;
/** Les feuillages du modèle aux couleurs vives du moteur : franches en bas, celles du modèle vers la cime (les fleurs et les fruits restent). */
export function teinter(o,couleur,[bas,haut]=[0.85,0.3]){
  const T=new THREE.Color(couleur),L=c=>c[0]*0.3+c[1]*0.59+c[2]*0.11,lt=L([T.r,T.g,T.b])||0.1;
  o.traverse(m=>{ if(!m.isMesh||!VIVANTS.test(m.material.name)||!m.geometry.attributes.color)return;
    const g=m.geometry=m.geometry.clone(),C=g.attributes.color,P=g.attributes.position,n=C.count,moy=[0,0,0];let y0=9,y1=-9;
    for(let i=0;i<n;i++){moy[0]+=C.getX(i)/n;moy[1]+=C.getY(i)/n;moy[2]+=C.getZ(i)/n;y0=Math.min(y0,P.getY(i));y1=Math.max(y1,P.getY(i));}
    const lm=L(moy)||0.1;
    for(let i=0;i<n;i++){const c=[C.getX(i),C.getY(i),C.getZ(i)];if(Math.hypot(c[0]-moy[0],c[1]-moy[1],c[2]-moy[2])>0.33||(/SousBois/.test(m.material.name)&&T.g>T.r&&c[0]>c[1]*1.2))continue; // (les épis et les tiges brunes restent bruns)
      const t=(P.getY(i)-y0)/(y1-y0||1),k=bas+(haut-bas)*Math.min(1,Math.max(0,(t-0.4)*2.2)),e=Math.min(1.5,L(c)/lm)*Math.max(1,Math.min(1.2,lm/lt));
      C.setXYZ(i,c[0]*(1-k)+T.r*e*k,c[1]*(1-k)+T.g*e*k,c[2]*(1-k)+T.b*e*k);}
    C.needsUpdate=true; });
  return o;
}
/** Une forêt mêlée : les plantes du modèle (toutes si garder, sinon une sur deux) ; rend aussi si une plante du moteur tient en (x, z). */
export function meler(modele,garder){
  const M=lire(modele,true),tri=M.bat.filter(b=>!b.vol).sort((a,b)=>b.aire*b.h-a.aire*a.h);
  const pris=garder?M.bat:tri.filter((b,i)=>i%2===0||b.aire<0.02),occ=new Set();for(const b of pris)if(b.aire>0.004)for(const c of b.cells)occ.add(c);
  if(garder)for(const m of [...M.plats,...(garder==='sol'?M.sol:[])])for(const c of m.cells)occ.add(c);
  const zone=dilater(occ,garder?3:5);
  return {modele:grouper([...pris.flatMap(b=>b.ms),...M.plats,...(garder==='sol'?M.sol:[])]),libre:(x,z)=>!zone.has(cel(x)+N*cel(z))};
}

/** La couleur moyenne d'une espèce du moteur : celle de ses sommets (écorce exceptée), fois celle de la plante. */
export function couleurEspece(geo,item){
  const C=geo.attributes.color,P=geo.attributes.position,o=new THREE.Color(item);if(!C)return o;let y1=-9,n=0;const m=[0,0,0];for(let i=0;i<P.count;i++)y1=Math.max(y1,P.getY(i));
  for(const vert of [true,false]){if(n)break;for(let i=0;i<C.count;i++){const a=C.getX(i),b=C.getY(i),c=C.getZ(i);if(vert?b>a*1.1&&b>c*1.1:P.getY(i)>y1*0.3){m[0]+=a;m[1]+=b;m[2]+=c;n++;}}} // (le feuillage, s'il est vert, plutôt que les fleurs)
  return n?o.multiply(new THREE.Color(m[0]/n,m[1]/n,m[2]/n)):o;
}

// ── Quartiers spécialisés : la spécialité en vedette ──
const memeEmprise=(a,b)=>Math.abs(a.x0-b.x0)<0.02&&Math.abs(a.x1-b.x1)<0.02&&Math.abs(a.z0-b.z0)<0.02&&Math.abs(a.z1-b.z1)<0.02;
/** Les cases d'un bâtiment une fois déplacé et agrandi. */
function cellsTr(cells,t){const o=new Set(),c=Math.cos(t.ry||0),q=Math.sin(t.ry||0);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i+0.5)*PAS-1-t.x,z=(j+0.5)*PAS-1-t.z,u=(x*c-z*q)/t.s+t.x0,v=(x*q+z*c)/t.s+t.z0;if(Math.abs(u)<1&&Math.abs(v)<1&&cells.has(cel(u)+N*cel(v)))o.add(i+N*j);}return o;}
/** La pièce maîtresse d'un quartier lu : { heros : ses bâtiments, tr : où et à quelle échelle la poser (centre, dans rayon), platO : les cases prises, … }. */
function enVedette(M,bases,cfg,centre,rayon,max){
  const commune=m=>m.geo.commun||bases.some(b=>memeEmprise(m,b));
  for(const b of M.bat){let a=0,t=0;for(const m of b.ms){t+=m.cells.size;if(!commune(m))a+=m.cells.size;}b.spe=a/t;}
  let S=M.bat.filter(b=>b.spe>0.5&&!b.vol); if(!S.length)S=[...M.bat].filter(b=>!b.vol).sort((a,b)=>b.aire*b.h-a.aire*a.h).slice(0,1);
  // les bâtiments de la spécialité qui se touchent presque vont ensemble
  if(cfg.bassin){ // (la spécialité est au sol : bassin, enclos) ses plus grands plats, avec ce qui s'y trouve
    const P=M.plats.filter(m=>!commune(m)&&m.cells.size*PAS*PAS>0.02&&m.et<0.75).sort((a,b)=>b.cells.size-a.cells.size)[0];
    if(P)S.unshift({ms:[P],cells:P.cells,h:0.02,vol:false,x:P.cx,z:P.cz,r:0,aire:9});
  }
  if(cfg.panneaux){ // (agrandi avec la serre, son panneau solaire devenait géant : il part, cadre et pied compris)
    const bleus=M.bat.flatMap(b=>b.ms).filter(m=>{const C=m.geo.attributes.color.array,i=3*m.tri[0];return C[i+2]>C[i]*4&&C[i+2]>C[i+1]*1.8&&m.cells.size>30;}),Z=dilater(new Set(bleus.flatMap(m=>[...m.cells])),2);
    for(const b of S)b.ms=b.ms.filter(m=>!bleus.includes(m)&&!(m.et<0.35&&commun(m.cells,Z)>m.cells.size*0.85)); S=S.filter(b=>b.ms.length);
    for(const b of S){b.cells=new Set(b.ms.flatMap(m=>[...m.cells]));b.aire=b.cells.size*PAS*PAS;}
  }
  const gros=S.filter(b=>b.aire>0.006),reste=new Set(gros),amas=[];
  while(reste.size){const pile=[[...reste][0]],g=[];reste.delete(pile[0]);while(pile.length){const b=pile.pop();g.push(b);const Z=dilater(b.cells,cfg.lien??4);for(const o of [...reste])if(commun(o.cells,Z)){reste.delete(o);pile.push(o);}}amas.push(g);}
  const note=g=>g.reduce((s,b)=>s+b.aire*(0.12+b.h),0);amas.sort((a,b)=>note(b)-note(a));
  const heros=amas[0]||S,ch=new Set();for(const b of heros)for(const c of b.cells)ch.add(c);
  const X=[...ch].map(c=>(c%N+0.5)*PAS-1),Z=[...ch].map(c=>(Math.floor(c/N)+0.5)*PAS-1),x0=(Math.min(...X)+Math.max(...X))/2,z0=(Math.min(...Z)+Math.max(...Z))/2;
  const ray=Math.max(...X.map((x,i)=>Math.hypot(x-x0,Z[i]-z0))),hB=Math.max(...heros.map(b=>b.h)),ech=Math.max(cfg.min||0.8,Math.min(max,rayon/ray,Math.max(1,0.74/hB)));
  const tr={s:ech,x0,z0,x:centre[0],z:centre[1],y:M.ySol,ry:0},occ=cellsTr(ch,tr);
  const presH=dilater(ch,2),platH=M.plats.filter(m=>m.cells.size*PAS*PAS<0.8&&commun(m.cells,presH)>=m.cells.size*0.45&&!(cfg.gazon&&(()=>{const C=m.geo.attributes.color.array,i=3*m.tri[0];return C[i+1]>C[i]*1.15&&C[i+1]>C[i+2]*1.5&&m.cells.size>120;})())),platO=new Set(occ);
  for(const m of platH)for(const c of cellsTr(m.cells,tr))platO.add(c);
  const petitsH=S.filter(b=>!heros.includes(b)&&b.aire<=0.006&&commun(b.cells,dilater(ch,6)));
  return {S,amas,heros,ech,tr,platH,petitsH,platO};
}
/**
 * E, M : quartiers lus (lire) ; bases : les morceaux des niveaux ordinaires du modèle ; M.bat[].ms[].base : pièce du quartier de base (d'après son nom).
 * La plus belle pièce de la spécialité (modèle) au centre, agrandie ; ses autres pièces et celles du moteur (secteurs) autour ;
 * puis cfg.ordinaires bâtiments communs, bas et au bord. second ({ M, bases, cfg, centre }) : une deuxième spécialité, sa pièce maîtresse à côté de la première.
 */
function vedette(E,M,bases,cfg={},second=null){
  const {rayon=0.4,max=1.55,ordinaires=7,secteursE=[90,-30,210],centre=[0,0]}=cfg;
  const un=enVedette(M,bases,cfg,centre,rayon,max),deux=second&&enVedette(second.M,second.bases,second.cfg,second.centre,rayon,max);
  const {S,amas,heros,ech,tr,platH,petitsH}=un,platO=new Set([...un.platO,...(deux?deux.platO:[])]);
  const plein=dilater(platO,1),prendre=(L,tol,out,n=99)=>{for(const b of L){if(out.length>=n)break;if(b.vol||commun(b.cells,plein)>b.cells.size*tol)continue;out.push(b);for(const c of b.cells)plein.add(c);}return out;};
  const parNote=(a,b)=>b.aire*(0.12+b.h)-a.aire*(0.12+a.h);
  // les autres pièces de la spécialité : modèle, puis moteur
  const autres=cfg.seul||deux?[]:prendre(amas.slice(1).flat().sort(parNote),0.05,[]);
  const secE=b=>secteursE.some(a=>Math.hypot(b.x-Math.cos(a*Math.PI/180)*0.55,b.z-Math.sin(a*Math.PI/180)*0.55)<(cfg.rayE??0.25));
  const spE=prendre(E.bat.filter(b=>secE(b)).sort(parNote),0.06,[]);
  // le tissu ordinaire : quelques bâtiments bas au bord, un sur deux ; arbres et voitures où il reste de la place
  const hH=Math.max(...heros.map(b=>b.h))*ech,ord=E.bat.filter(b=>!secE(b)&&b.aire>0.006&&b.h<Math.max(0.16,hH*0.75)&&b.r>0.4).sort((a,b)=>b.r-a.r);
  const comE=prendre(ord,0.04,[],ordinaires),menus=prendre(E.bat.filter(b=>!secE(b)&&b.aire<=0.006),0.02,[]);
  const petits=prendre(M.bat.filter(b=>!S.includes(b)&&b.aire<0.02),0,[]);
  const {vide,bois}=friches(E,[...spE,...comE,...menus],menus,plein,cfg.arbres??16);
  const zoneP=platO,platE=E.plats.filter(m=>commun(m.cells,zoneP)<m.cells.size*0.4&&(m.et>0.6||!vide(m))),pres=dilater(new Set(autres.flatMap(b=>[...b.cells])),3);
  const platM=M.plats.filter(m=>!platH.includes(m)&&m.cells.size*PAS*PAS<0.5&&autres.length&&commun(m.cells,pres)>=m.cells.size*0.5&&commun(m.cells,platO)<m.cells.size*0.2);
  const bord=cfg.bord??0.782,tient=(b,g)=>{const o=retrait(b.ms,Math.max(bord,0.79));if(Math.hypot(...o)>0.1&&!g)return false;b.off=o;return true;};
  const plats=(L)=>{const G=new Map();for(const m of L){const k=m.lim??(m.et<1.35?DEDANS:bord);(G.get(k)||G.set(k,[]).get(k)).push(m);}return [...G].flatMap(([bord,ms])=>grouper(ms).map(g=>({...g,bord})));},bats=L=>L.flatMap(b=>grouper(b.ms).map(g=>({...g,off:b.off})));
  const dansSol=cfg.sol==='modele'?M.sol:[];
  return {gardes:[...spE,...comE,...menus],dy:E.ySol-M.ySol,moteur:[...plats([...(cfg.sol==='modele'?[]:E.sol),...platE]),...bats([...spE,...comE,...menus].filter(b=>tient(b))),...bois.flatMap(({p,t})=>grouper(p.ms).map(g=>({...g,tr:t})))],
    modele:[...plats([...dansSol,...platM]),...grouper([...platH,...heros.flatMap(b=>b.ms),...petitsH.flatMap(b=>b.ms)]).map(g=>({...g,tr})),...(deux?grouper([...deux.platH,...deux.heros.flatMap(b=>b.ms),...deux.petitsH.flatMap(b=>b.ms)]).map(g=>({...g,tr:deux.tr})):[]),...bats([...autres.filter(b=>tient(b,true)),...petits.filter(b=>tient(b))])]};
}
const morceauxDe=(L)=>L.flatMap(({geo,cle})=>morceaux(geo,cle));

// ── Les réglages, par modèle ──
const TELS_QUELS=/^(aqueduc_n3|epuration_n[23]|dessalement_n3)$/; // (le dessin du moteur tel quel, sans ses rues : celles du jeu y entrent, voir acces.js)
const SECTEURS=new Set(['industrie','energie','dessalement','epuration']);
function reglage(id){
  const f=id.split('_')[0];
  if(!/_n\d$/.test(id)) return {vedette:true,...(f==='residentiel'&&{ordinaires:9}),...(id==='residentiel_social'&&{rayon:0.26,max:0.9,min:0.5}),...(/ecoquartier/.test(id)&&{panneaux:true,gazon:true}),...(id==='energie_solaire'&&{seul:true})};
  if(TELS_QUELS.test(id)) return {mode:'moteur'};
  if(f==='aqueduc') return {mode:'secteurs',coeur:true};
  if(f==='residentiel') return {mode:'secteurs',friches:true,arbres:14};
  if(f==='commerce') return {mode:'secteurs'};
  if(id==='dessalement_n1') return {mode:'secteurs',force:1,hautes:true,avec:b=>Math.hypot(b.x-0.08,b.z-0.22)<0.17,filtreE:b=>!(b.x>-0.29&&b.x<0.05&&b.z>-0.12&&b.z<0.285)}; // (les membranes du modèle entières, à la place de celles du moteur)
  if(SECTEURS.has(f)) return {mode:'secteurs',force:1,hautes:true,...(id==='industrie_n3'&&{sansEolienne:true})};
  if(f==='port') return {mode:'phare',souder:true};
  return {mode:'phare'};
}
const nu=g=>g.index?g.toNonIndexed():g;
/** Le quartier du moteur, sans ses rues vers les voisins : ses géométries, celles de ses détails de près, et ses pièces qui tournent. */
function duMoteur(type,variant,details){
  const m=MODELS[type](makeRng(type+variant),variant,CATALOG[type].liens?0:undefined),L=[],met=(g,cle,petit)=>{if(g&&!g.empty)L.push({geo:nu(g.build()),cle,petit});};
  L.fumees=m.emitters||[];met(m.body,'body');met(m.win,'win');met(m.neon,'neon');
  for(let n=1;n<=details;n++){const d=m['d'+n];if(d){met(d.body,'body',true);met(d.win,'win',true);}}
  for(const p of m.parts)if(p.speed){const geo=nu(p.geo).clone().translate(...p.pivot);if(p.axis==='z')geo.rotor={p:new THREE.Vector3(...p.pivot),ry:0};L.push({geo,cle:'body'});}
  return L;
}
/** Un modèle, aplati dans le repère de sa case (commun : la part reprise du quartier ordinaire ; rotor : le pivot des pales). */
function duModele(o){
  o.updateMatrixWorld(true);const L=[],q=new THREE.Quaternion(),e=new THREE.Euler();
  o.traverse(x=>{if(!x.isMesh||Array.isArray(x.material))return;const geo=nu(x.geometry).clone().applyMatrix4(x.matrixWorld);
    for(let p=x;p;p=p.parent){if(/^base_/.test(p.name))geo.commun=true;if(p.name==='rotor')geo.rotor={p:new THREE.Vector3().setFromMatrixPosition(p.matrixWorld),ry:e.setFromQuaternion(p.parent.getWorldQuaternion(q),'YXZ').y};}
    L.push({geo,cle:x.material});});
  return L;
}
/**
 * Le quartier fusionné, en un groupe à poser au centre de la case (userData.petit : un maillage à ne montrer que de près).
 * id : le modèle ; type, variant : le quartier du moteur ; creer(id) : fabrique un modèle ; mats : { body, win, neon } du moteur ;
 * deux : deux spécialités posées (celles du moteur occupent les six secteurs) ; cote : au bord de l'eau (le canal va jusqu'au bord de la case).
 */
// ce qui sert à plusieurs fusions : les quartiers du moteur déjà découpés, et les emprises des quartiers ordinaires des modèles
const decoupes=new Map(),memo=(k,f)=>decoupes.get(k)||decoupes.set(k,f()).get(k);
/** Au bord de l'eau : le socle et sa bordure retournés dans l'axe de la case ; l'eau du canal va jusqu'au bord côté mer, le muret du quai s'arrête à la bordure. */
export function aligner(L){
  const B=0.782,R=new THREE.Matrix4().makeRotationY(Math.PI/6),bleu=m=>{const C=m.geo.attributes.color.array,i=3*m.tri[0];return C[i+2]>C[i]*3&&C[i+2]>0.3;};
  L.sol=L.sol.flatMap(m=>{if(m.et>1.7){const geo=extraire({geo:m.geo,tri:m.tri}).applyMatrix4(R);return morceaux(geo,m.cle,m.petit).map(x=>Object.assign(x,{lim:B}));}m.lim=bleu(m)?'mer':DEDANS;return [m];});
  const bassin=L.plats.find(m=>bleu(m)&&m.cells.size>150); // (l'eau du bassin de prise, au même niveau que sa dalle : elles clignotaient)
  if(bassin)L.plats=L.plats.flatMap(m=>m.y1>=bassin.y1-0.001&&commun(m.cells,bassin.cells)>m.cells.size*0.9?morceaux(extraire({geo:m.geo,tri:m.tri}).translate(0,0.004,0),m.cle,m.petit):[m]);
  return L;
}
export function fusionnerQuartier({id,type,variant,creer,existe,mats,details=0,deux=false}){
  const cfg=reglage(id.split('+')[0]),cote=CATALOG[type].rule==='coast'; FACES=cote?EAU:TERRE; if(deux)cfg.secteursE=[90,30,-30,-90,-150,150];
  const [id1,suite]=id.split('+'),id2=suite&&id1.split('_')[0]+'_'+suite; // (« industrie_electronique+robotique » : les pièces maîtresses des deux modèles, côte à côte)
  const brut=cfg.mode==='moteur'?[]:duModele(creer(id1)),LE=memo(`${type}:${variant}:${details}:${!!cfg.souder}`,()=>{const D=duMoteur(type,variant,details),L=lire(D,!!cfg.souder,0.5);L.fumees=D.fumees;return cote?aligner(L):L;}); let r=null,A=new THREE.Matrix4(),tour=0;
  if(cfg.mode==='moteur')r={gardes:LE.bat,modele:[],moteur:[...LE.sol,...LE.plats,...LE.bat.flatMap(b=>b.ms)].map(m=>({...m,off:null}))};
  else if(cfg.vedette){
    const base=id.split('_')[0],bases=memo('base:'+base,()=>morceauxDe([1,2,3].map(n=>`${base}_n${n}`).filter(existe).flatMap(x=>duModele(creer(x)))).map(({x0,x1,z0,z1})=>({x0,x1,z0,z1})));
    r=vedette(LE,lire(brut,true,0.25),bases,id2?{...cfg,centre:[-0.33,0.08],rayon:0.34,max:1.15,min:0.45,ordinaires:4}:cfg,id2&&{M:lire(duModele(creer(id2)),true,0.25),bases,cfg:{...reglage(id2),min:0.45},centre:[0.33,-0.08]});
  } else {
    const couper=cfg.mode==='secteurs'?0.25:9,tourner=(t,s)=>new THREE.Matrix4().makeRotationY(t*Math.PI/3).multiply(new THREE.Matrix4().makeScale(s,s,s));
    const lireM=m=>lire(m?brut.map(x=>({...x,geo:Object.assign(x.geo.clone().applyMatrix4(m),{commun:x.geo.commun,rotor:x.geo.rotor,groupes:x.geo.groupes})})):brut,true,couper);
    const M0=lireM(),s=echelleDe(M0,cfg); // (l'orientation qui garde le plus de bâtiments ; au bord de l'eau, celle du quai)
    for(const t of cote?[0]:[0,1,2,3,4,5]){const m=tourner(t,s),q=melanger(LE,s===1&&!t?M0:lireM(m),cfg);if(!r||q.note>r.note*(t?1.04:1)){r=q;A=m;tour=t;}}
  }
  const K=new Set(r.gardes.filter(b=>!b.off||Math.hypot(...b.off)<0.01).flatMap(b=>[...b.cells])),KD=dilater(K,1),fumees=LE.fumees.filter(f=>KD.has(cel(f.x)+N*cel(f.z))&&r.gardes.some(b=>b.h+LE.ySol>f.y-0.12&&b.cells.has(cel(f.x)+N*cel(f.z)))).map(({x,y,z,type,rate})=>({x,y,z,type,rate}));
  const G=new THREE.Group(),poser=(p,mat,y,B,petit)=>{
    const geo=extraire(p); if(!geo.attributes.position.count)return; if(y)geo.translate(0,y,0);
    if(/Fumee/.test(mat.name||'')){for(const m of morceaux(geo)){const f=fumees.find(f=>Math.hypot(f.x-m.cx,f.z-m.cz)<0.14);if(!f)fumees.push({x:m.cx,y:m.y0+0.02,z:m.cz,type:id.startsWith('energie')?'steam':'smoke',rate:0.9});else if(m.y0<f.y){f.x=m.cx;f.y=m.y0+0.02;f.z=m.cz;}}return;} // (les boules figées du modèle : de la vraie fumée)
    const me=new THREE.Mesh(geo,mat); me.userData.petit=petit; if(!p.geo.rotor){G.add(me);return;}
    // les pales : un groupe « rotor » à leur axe, que le jeu fait tourner
    const ro=new THREE.Group(),v=p.geo.rotor.p.clone().applyMatrix4(B); if(p.tr)v.applyMatrix4(matriceDe(p.tr)); if(p.off){v.x+=p.off[0];v.z+=p.off[1];} v.y+=y;
    ro.name='rotor';ro.position.copy(v);ro.rotation.y=p.geo.rotor.ry+(B===A?tour*Math.PI/3:0)+(p.tr?.ry||0);ro.updateMatrix();geo.applyMatrix4(ro.matrix.clone().invert());ro.add(me);G.add(ro);
  },I=new THREE.Matrix4();
  for(const p of r.moteur)poser(p,mats[p.cle],0,I,p.petit);
  for(const p of r.modele)poser(p,p.cle,r.dy+0.002,A);
  G.userData.fumees=fumees; G.userData.place=!!CATALOG[type].liens; return G; // (place : une place centrale, dont une rue peut faire le tour)
}

// ── La nature ──
/** L'espèce du moteur qui répond à chaque plante des modèles. */
const ESPECES={palmier:'palm',palmier_nain:'fanpalm',feuillu_olive:'round',feuillu_dore:'round',feuillu_prune:'round',feuillu_etage:'round',sapin:'pine',sapin_jeune:'pine',cypres:'cypress',buisson:'bush',buisson_fleur:'fbush',buisson_mauve:'bush',
  herbe_doree:'tuft',herbe_epaisse:'lawn',rocher:'rock',rocher_volcanique:'rock',nenuphar:'lilyf',sarracenie:'pitcher',massette:'cattail',pampa:'pampa',fougere:'fern',tulipe_violette:'tulip',ble:'wheat'};
/** Une plante : la forme du modèle, les couleurs du moteur (couleurs : espèce → teintes semées par le moteur ; K : ses espèces). */
export function fusionnerPlante(id,o,K,couleurs,v){
  const esp=ESPECES[id],cs=couleurs[esp]||[0xffffff]; if(!K[esp])return o;
  return teinter(o,couleurEspece(K[esp].crown,cs[(v*7)%cs.length]),esp==='rock'?[0.6,0.2]:/dore|prune|mauve|etage/.test(id)?[1,0]:id==='ble'?[0.2,0.1]:/pampa|sarrac|nenuphar/.test(id)?[0.6,0.3]:[1,0.75]);
}
/** Une forêt ou un champ : les plantes du modèle aux teintes du moteur, et celles du moteur (semis : ce qu'il ferait pousser là) dans les vides. */
export function fusionnerForet(id,src,semis,K,mats){
  const verts=semis.map(x=>new THREE.Color(x.color)).filter(c=>c.g>c.r*0.9&&c.g>c.b),m=new THREE.Color(0,0,0);
  for(const c of verts)m.add(c); if(verts.length)m.multiplyScalar(1/verts.length); else m.set(0x5fa83a);
  if(id!=='ble')teinter(src,m,[0.95,0.45]);
  const r=meler(duModele(src),id==='pivot'?'sol':id==='ble'||id==='verger'),G=new THREE.Group(),poser=(geo,mat)=>G.add(new THREE.Mesh(geo,mat));
  for(const p of r.modele)poser(extraire(p),p.cle);
  const bas=/tulip|flower|tuft|fern/,q=new THREE.Quaternion(),M=new THREE.Matrix4(),H=new THREE.Vector3(0,1,0),col=new THREE.Color();
  for(const x of semis){
    if(Math.max(Math.abs(x.dx),Math.abs(x.dx*0.5+x.dz*0.866),Math.abs(x.dx*0.5-x.dz*0.866))>(bas.test(x.kind)?0.78:0.62))continue; // (la cime reste dans la case)
    if(!r.libre(x.dx,x.dz)&&!(id==='ble'&&/tulip|flower/.test(x.kind)&&Math.hypot(x.dx,x.dz)>0.3))continue;
    const k=K[x.kind];M.compose(new THREE.Vector3(x.dx,0,x.dz),q.setFromAxisAngle(H,x.ry),new THREE.Vector3(x.s,x.s,x.s));
    const crown=nu(k.crown).clone().applyMatrix4(M),C=crown.attributes.color;col.setHex(x.color);
    if(C)for(let i=0;i<C.count;i++)C.setXYZ(i,C.getX(i)*col.r,C.getY(i)*col.g,C.getZ(i)*col.b);
    else crown.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:crown.attributes.position.count*3},(_,i)=>[col.r,col.g,col.b][i%3]),3));
    poser(crown,k.shadow?mats.cime:mats.herbe);if(k.trunk)poser(nu(k.trunk).clone().applyMatrix4(M),mats.tronc);
  }
  return G;
}

export const retraitDe=(ms,lim)=>retrait(ms,lim),hexagone=eau=>{FACES=eau?EAU:TERRE;};
