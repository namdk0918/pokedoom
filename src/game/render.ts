import { sprite, type Encounter, type SkillKind } from './monsters';
import { realms, riftRegion } from './realms';
import { allyPosition, balls, THROW_TIME, type Prop, type World } from './world';
import { plates, safeZone, waveRadius, waveThickness } from './boss';

export const W=480,H=270;
const plane=.80,zoom=W/(2*plane),depth=new Float32Array(W);
const eye=(w:World)=>.47+w.air*.46;
const dangerRGB=[255,111,75],safeRGB=[82,221,248],crackRGB=[206,131,255];
const wallTop=new Int16Array(W);
const textures=new Map<number,{sky:HTMLCanvasElement;wall:HTMLCanvasElement}>();
const palettes=realms.map(r=>[...r.floor,r.sky[1],r.accent].map(hex=>[1,3,5].map(n=>parseInt(hex.slice(n,n+2),16))));
let surface:{canvas:HTMLCanvasElement;ctx:CanvasRenderingContext2D;data:ImageData}|undefined;
type Art={img:HTMLImageElement; bounds?:[number,number,number,number]};
const images=new Map<number,Art>();
const artKey=(p:Encounter)=>p.id+(p.shiny?2048:0);
function buffer(w:number,h:number) {const cv=document.createElement('canvas');cv.width=w;cv.height=h;return [cv,cv.getContext('2d')!] as const;}
export function preload(list:Encounter[],refresh:()=>void) {
  const subscribed:HTMLImageElement[]=[];
  const unique=new Set<number>();
  for(const p of list){
    const k=artKey(p);if(unique.has(k))continue;unique.add(k);
    let art=images.get(k);
    if(!art){const img=new Image();img.src=sprite(p.id,p.shiny);art={img};images.set(k,art);}
    if(!art.img.complete){art.img.addEventListener('load',refresh);subscribed.push(art.img);}
  }
  return ()=>subscribed.forEach(img=>img.removeEventListener('load',refresh));
}

function polygon(c:CanvasRenderingContext2D,fill:string,points:number[]) {
  c.fillStyle=fill;c.beginPath();c.moveTo(points[0],points[1]);for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);c.closePath();c.fill();
}
function line(c:CanvasRenderingContext2D,stroke:string,width:number,...p:number[]){
  c.strokeStyle=stroke;c.lineWidth=width;c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.stroke();
}
function circle(c:CanvasRenderingContext2D,x:number,y:number,r:number,col:string){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
function star(c:CanvasRenderingContext2D,x:number,y:number,r:number,col:string) {polygon(c,col,[x-r,y,x-2,y-2,x,y-r,x+2,y-2,x+r,y,x+2,y+2,x,y+r,x-2,y+2]);}

function scenery(realm:number) {
  const cached=textures.get(realm);if(cached)return cached;
  const r=realms[realm], [sky,c]=buffer(W*2,H+130),[wall,t]=buffer(96,64),m=H/2+65;
  const grad=c.createLinearGradient(0,0,0,m);
  grad.addColorStop(0,r.sky[0]);grad.addColorStop(.72,r.sky[1]);grad.addColorStop(1,r.sky[2]);
  c.fillStyle=grad;c.fillRect(0,0,sky.width,m);
  for(let x=0;x<sky.width;x+=240){
    if(realm===0){
      if(x%W===0){circle(c,x+176,137,37,'#e89861');circle(c,x+184,131,34,'#ad534b');}
      polygon(c,'#512b3a',[x,m,x+32,155,x+49,172,x+85,136,x+104,109,x+132,104,x+155,146,x+175,164,x+194,153,x+238,m]);
      line(c,'#da644a',2,x+127,110,x+116,126,x+119,141,x+93,168,x+99,179);
      line(c,'#f3a55e',2,x+125,109,x+145,140,x+140,153,x+168,177);
      for(let i=0;i<11;i++){c.fillStyle=i%3?'#eba36f80':'#ffd48cab';c.fillRect(x+((i*67)%231),60+(i*27)%132,1+i%2,2);}
    } else if(realm===1){
      for(let i=0;i<7;i++)polygon(c,'#a7efe816',[x+21+i*34,0,x+33+i*34,0,x+75+i*20,m,x+63+i*20,m]);
      for(let i=0;i<13;i++){const a=x+(i*41)%231,b=64+(i*29)%121;c.strokeStyle='#a6eee485';c.lineWidth=1;c.beginPath();c.arc(a,b,2+i%4,0,7);c.stroke();}
      polygon(c,'#164658',[x,m,x+38,174,x+90,184,x+129,150,x+169,176,x+222,167,x+240,m]);
    } else if(realm===2){
      if(x%W===0)circle(c,x+160,110,29,'#ffdca5');
      for(let i=0;i<8;i++)circle(c,x+i*32,172+(i*11)%23,13+i%4*4,i%2?'#e2b2c7':'#f4c9cf');
      for(let i=0;i<8;i++)circle(c,x+i*32,186+(i*9)%15,19+i%3*4,'#d69fbd');
      for(let i=0;i<8;i++)star(c,x+(i*47)%230,63+(i*21)%100,2+i%3,'#ffeabd');
    } else if(realm===3){
      if(x%W===0)circle(c,x+172,152,39,'#ffd88b');
      polygon(c,'#855a66',[x,m,x+36,167,x+58,159,x+81,161,x+111,179,x+138,183,x+172,174,x+228,m]);
      for(const i of [37,205]){line(c,'#473a4c',5,x+i-11,m,x+i-7,171,x+i+4,142);for(let j=0;j<5;j++)line(c,'#473a4c',3,x+i+4,142,x+i-19+j*11,132+(j-2)**2*4,x+i-27+j*14,146+Math.abs(j-2)*3);}
    } else if(realm===4){
      for(let i=0;i<12;i++){const a=x+(i*29)%239,y=132+(i*17)%52;line(c,'#2d4b42',4,a+4,m,a,y);circle(c,a,y,17+i%5*4,i%2?'#396352':'#315749');}
      for(let i=0;i<5;i++)polygon(c,'#dfed9b21',[x+i*55,0,x+18+i*55,0,x+46+i*40,m,x+28+i*40,m]);
    } else if(realm===5){
      for(let i=0;i<52;i++){c.fillStyle=i%5===0?'#c9dcff':'#a6b4ed9e';c.fillRect(x+(i*73+13)%237,19+(i*53)%174,1+Number(i%8===0),1);}
      if(x%W===0){
        circle(c,x+156,122,47,'#5b7ebb');circle(c,x+148,115,44,'#7facd4');
        c.save();c.beginPath();c.arc(x+154,122,46,0,7);c.clip();
        for(let j=0;j<9;j++)line(c,j%2?'#b3dacb50':'#5968a562',4+j%4,x+101,96+j*7,x+206,81+j*8);
        c.restore();c.strokeStyle='#b5cae5b8';c.lineWidth=3;c.beginPath();c.ellipse(x+155,126,75,13,-.35,0,Math.PI);c.stroke();
      }
      polygon(c,'#141b37',[x,m,x+36,183,x+74,189,x+100,175,x+132,188,x+167,182,x+199,190,x+239,m]);
    } else if(realm===6){
      for(let i=0;i<8;i++){const k=x+i*35;polygon(c,i%2?'#395a77':'#537b98',[k-19,m,k+4,106+(i*37)%61,k+20,127+(i*13)%54,k+42,m]);}
      polygon(c,'#a5dee998',[x,0,x+239,0,x+233,31,x+218,21,x+202,82,x+187,24,x+160,12,x+140,69,x+113,32,x+90,24,x+68,69,x+53,18,x+31,39]);
    } else if(realm===7){
      for(let i=0;i<9;i++){const k=x+i*28,h=64+(i*31)%86;c.fillStyle=i%2?'#251d39':'#342745';c.fillRect(k,m-h,22,h);for(let j=0;j<13;j++){c.fillStyle=(i+j)%3?'#a66bb162':'#80d8e6b0';c.fillRect(k+4+(j%3)*6,m-h+9+Math.floor(j/3)*13,3,4);}}
      if(x%W===0)line(c,'#ffa7eaa1',2,x+179,30,x+150,65,x+179,68,x+140,109);
    } else {
      if(x%W===0){circle(c,x+172,120,36,'#c5add9');circle(c,x+185,109,33,'#635176');}
      for(let i=0;i<8;i++){const k=x+i*34,j=132+(i*13)%47;polygon(c,i%2?'#352a43':'#42334e',[k-6,m,k,j,k+7,j-13,k+14,j,k+18,m]);}
      for(let i=0;i<6;i++)line(c,'#c0a9d540',2,x+(i*43)%170,157+i*6,x+70+(i*31)%166,158+i*6);
    }
  }
  const floor=c.createLinearGradient(0,m,0,sky.height);floor.addColorStop(0,r.floor[0]);floor.addColorStop(1,r.floor[1]);
  c.fillStyle=floor;c.fillRect(0,m,sky.width,sky.height-m);
  for(let tile=0;tile<3;tile++){
    t.fillStyle=r.wall[tile===0?0:1];t.fillRect(tile*32,0,32,64);
    for(let y=0;y<64;y++)for(let x=0;x<32;x++){
      const n=(x*31+y*17+(x*y*7)%23)%19-9;
      t.fillStyle=n>0?`rgb(255 242 204 / ${n/80})`:`rgb(2 13 18 / ${-n/58})`;t.fillRect(tile*32+x,y,1,1);
    }
    const ix=tile*32;
    if(realm===0||realm===4){for(let y=7;y<64;y+=13){t.fillStyle='#13172079';t.fillRect(ix,y,32,2);t.fillRect(ix+(y%3)*9+5,y,2,13);}}
    if(realm===0){line(t,'#f189575e',1,ix+3,6,ix+6,19,ix+4,35,ix+13,40,ix+11,60);}
    if(realm===1){for(let j=1;j<6;j++){circle(t,ix+3+j*4,55-j*j*.85,2+j%3,j%2?'#eba184a3':'#94e4de74');}}
    if(realm===2){for(let j=4;j<29;j+=6){t.fillStyle='#efe0c863';t.fillRect(ix+j,4,2,56);}t.fillStyle='#f2d7a68f';t.fillRect(ix,5,32,3);t.fillRect(ix,56,32,3);}
    if(realm===3){for(let j=6;j<64;j+=11){line(t,'#ebbe805a',1,ix,j,ix+15,j-2,ix+31,j+1);}}
    if(realm===4){line(t,'#b6c37475',2,ix+25,0,ix+20,15,ix+22,23,ix+15,37,ix+18,51);for(let j=0;j<5;j++)polygon(t,'#809f5a',[ix+20,10+j*7,ix+10,6+j*8,ix+13,13+j*8]);}
    if(realm===5||realm===7){
      t.fillStyle='#151c37a6';t.fillRect(ix+2,5,28,12);t.fillRect(ix+3,38,26,18);
      line(t,r.wall[2],1,ix+4,10,ix+27,10);line(t,r.wall[2]+'98',1,ix+5,38,ix+27,38,ix+27,55,ix+5,55,ix+5,38);
      for(let j=0;j<4;j++){t.fillStyle=j%2?r.accent:'#72dedca2';t.fillRect(ix+7+j*5,45,2,2);}
    }
    if(realm===6){line(t,'#b5f4ffb0',1,ix+8,1,ix+17,18,ix+10,33,ix+21,45,ix+26,61);line(t,'#f2ffff62',1,ix+18,18,ix+25,22,ix+29,34);}
    if(realm===8){t.fillStyle='#211c31a8';t.fillRect(ix+7,25,18,31);t.fillRect(ix+12,21,8,7);line(t,'#b6a2bc64',1,ix+6,56,ix+6,28,ix+12,19,ix+21,19,ix+26,28,ix+26,56);}
    t.fillStyle='#081a192a';t.fillRect(ix,0,2,64);t.fillRect(ix+31,0,1,64);t.fillRect(ix,62,32,2);
    if(tile===2){t.fillStyle=r.wall[2];t.fillRect(ix+7,17,18,2);}
  }
  const result={sky,wall};textures.set(realm,result);return result;
}

function floorPlane(out:CanvasRenderingContext2D,w:World,mid:number,dx:number,dy:number){
  const sw=W/2,sh=Math.ceil(H/2);
  if(!surface){const [canvas,ctx]=buffer(sw,sh);surface={canvas,ctx,data:ctx.createImageData(sw,sh)};}
  const {canvas,ctx,data}=surface,pixels=data.data;
  const start=Math.min(sh,Math.max(0,Math.ceil(mid/2))),mode=w.realm;
  const attack=w.boss?.attack,safe=attack&&safeZone(attack,w.clock),cameraHeight=eye(w);
  const rings=attack?.zones.flatMap(z=>{
    const age=w.clock-z.at;
    if(attack.kind==='collapse')return z===safe?[{p:z.p,r:z.radius,flash:false}]:[];
    if(attack.kind==='wave')return !z.done&&age>=-.18?[{p:z.p,r:Math.min(z.radius,Math.max(.65,waveRadius(z,w.clock))),flash:age>=0}]:[];
    return age<.22?[{p:z.p,r:z.radius,flash:age>=0}]:[];
  })??[];
  for(let yy=start;yy<sh;yy++){
    const z=zoom*cameraHeight/Math.max(1,yy*2+1-mid),r=z*plane;
    let ux=w.x+dx*z+dy*r,uy=w.y+dy*z-dx*r;
    const stepx=-2*dy*r/sw,stepy=2*dx*r/sw,distance=Math.min(.94,z*.034);
    for(let xx=0;xx<sw;xx++,ux+=stepx,uy+=stepy){
      const i=(yy*sw+xx)*4,gx=Math.floor(ux),gy=Math.floor(uy),a=ux-gx,b=uy-gy;
      const seed=(gx*53+gy*31)&15,grit=((Math.floor(a*42)*137+Math.floor(b*45)*97+gx*11+gy*7)&15)*.013;
      const seam=a<.039||b<.039,bevel=!seam&&(a<.084||b<.084);
      const [dark,light,fog,accent]=palettes[w.boss?riftRegion(gx,gy):mode];
      let shade=.27+seed*.017+grit-(seam?.26:0)+(bevel?.17:0),emissive=0;
      if(mode===0){const crack=Math.abs(a-(.26+Math.sin((uy+gx)*8)*.12));if((gx*5+gy*13)%13<2&&crack<.06)emissive=crack<.025?.83:.37;}
      if(mode===1)shade+=Math.max(0,Math.sin(ux*2.4+Math.sin(uy*4.7))*Math.cos(uy*3.8))*.22;
      if(mode===2)shade+=((gx+gy)&1)?.14:-.12;
      if(mode===3)shade+=(Math.sin(uy*16+Math.cos(ux*5))*.05);
      if(mode===4)shade+=Math.sin(ux*2)*Math.cos(uy*3)*.22;
      if(mode===5||mode===7){if(gy%7===5&&b>.05&&b<.12)emissive=mode===5?.43:.65;else if(a>.88&&b>.88)emissive=.24;}
      if(mode===6)shade+=Math.max(0,Math.cos((ux+uy)*5+Math.cos(ux*9)))*.24;
      shade=Math.max(0,Math.min(1,shade));
      let scar=0,threat=safe?.17:0,color=dangerRGB;
      if(w.boss){
        const sx=Math.abs(ux-Math.round(ux/12)*12-((gy*13%7)-3)*.17),sy=Math.abs(uy-Math.round(uy/12)*12-((gx*17%9)-4)*.15);
        const offsetX=ux-18.5,offsetY=uy-18.5;
        const inner=Math.abs(offsetY+offsetX*.34+((gx*7%11)-5)*.11);
        scar=Math.min(sx,sy,inner)<.105?2:Math.min(sx,sy,inner)<.25?1:0;
        for(const ring of rings){
          const d2=(ux-ring.p.x)**2+(uy-ring.p.y)**2;
          if(attack?.kind==='wave'){
            if(d2<=(ring.r+waveThickness)**2&&d2>=Math.max(0,ring.r-waveThickness)**2)threat=ring.flash?.89:.62;
          }else if(d2<ring.r**2){
            const rim=d2>(ring.r-.18)**2;
            if(safe)color=safeRGB;
            threat=Math.max(threat,ring.flash?.85:rim?.85:seam?.26:.48);
          }
        }
      }
      for(let k=0;k<3;k++){
        const value=dark[k]+(light[k]-dark[k])*shade;
        const base=(value+(accent[k]-value)*emissive)*(1-distance)+fog[k]*distance*.56;
        const torn=scar===2?crackRGB[k]*(1-distance*.66):scar===1?base*.38:base;
        pixels[i+k]=torn*(1-threat)+color[k]*threat;
      }
      pixels[i+3]=255;
    }
  }
  if(start<sh){ctx.putImageData(data,0,0,0,start,sw,sh-start);out.drawImage(canvas,0,start,sw,sh-start,0,start*2,W,(sh-start)*2);}
}

const shards=[
  {r:0,points:[0,0,125,0,108,45,143,86,89,153,0,193]},
  {r:1,points:[125,0,210,0,229,62,204,84,141,100,157,82,117,41]},
  {r:5,points:[212,0,321,0,337,50,317,107,263,130,207,96,239,61]},
  {r:6,points:[325,0,480,0,480,78,417,119,329,110,348,49]},
  {r:4,points:[0,191,88,155,139,106,177,174,104,223,0,247]},
  {r:3,points:[144,104,206,90,255,139,238,200,175,216,181,170]},
  {r:2,points:[259,139,318,112,351,155,327,217,239,242,241,198]},
  {r:7,points:[327,116,414,123,480,82,480,197,393,177,353,162]},
  {r:8,points:[351,173,395,185,480,202,480,270,287,270,331,227]},
];
function riftSky(c:CanvasRenderingContext2D,angle:number,mid:number){
  c.fillStyle='#160e29';c.fillRect(0,0,W,H);
  for(const {r,points} of shards){
    c.save();c.beginPath();for(let i=0;i<points.length;i+=2){const x=points[i],y=points[i+1]+(mid-H/2)*.66;if(i)c.lineTo(x,y);else c.moveTo(x,y);}c.closePath();
    c.strokeStyle=realms[r].accent+'91';c.lineWidth=2;c.stroke();c.clip();
    c.drawImage(scenery(r).sky,Math.floor(angle/(Math.PI*2)*W+r*13)%W,H/2+65-mid,W,H,0,0,W,H);
    c.restore();
  }
}

function landscape(c:CanvasRenderingContext2D,w:World,mid:number) {
  const {sky,wall}=scenery(w.realm);
  const angle=(w.angle%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
  if(w.boss)riftSky(c,angle,mid);else c.drawImage(sky,Math.floor(angle/(Math.PI*2)*W),H/2+65-mid,W,H,0,0,W,H);
  const dx=Math.cos(w.angle),dy=Math.sin(w.angle);
  floorPlane(c,w,mid,dx,dy);
  for(let col=0;col<W;col+=2){
    const r=(2*(col+1)/W-1)*plane,rx=dx-dy*r,ry=dy+dx*r;
    let x=Math.floor(w.x),y=Math.floor(w.y),side=0,d=0;
    const sxn=rx<0?-1:1,syn=ry<0?-1:1,ddx=Math.abs(1/(rx||1e-9)),ddy=Math.abs(1/(ry||1e-9));
    let sx=(rx<0?w.x-x:x+1-w.x)*ddx,sy=(ry<0?w.y-y:y+1-w.y)*ddy;
    for(let i=0;i<75;i++){
      if(sx<sy){d=sx;sx+=ddx;x+=sxn;side=0;}else{d=sy;sy+=ddy;y+=syn;side=1;}
      if(w.map[y]?.[x]!=='0')break;
    }
    depth[col]=depth[col+1]=d;
    const raw=side?w.x+d*rx:w.y+d*ry,loc=raw-Math.floor(raw),cell=Number(w.map[y]?.[x]??1);
    const height=Math.round(zoom*(cell===1?1.03:cell===2?1.19:1.48)/Math.max(.08,d));
    const bottom=Math.round(mid+zoom*eye(w)/d),top=bottom-height;
    wallTop[col]=wallTop[col+1]=Math.max(-32000,Math.min(H,top));
    const tile=Math.min(31,Math.floor(loc*32));
    const region=w.boss?riftRegion(x,y):w.realm;
    c.drawImage(w.boss?scenery(region).wall:wall,(cell-1)*32+tile,0,1,64,col,top,2,height);
    const fog=palettes[region][2];
    c.fillStyle=`rgb(${fog[0]*.36|0} ${fog[1]*.4|0} ${fog[2]*.53|0} / ${Math.min(.71,d*.029+(side?.17:0))})`;c.fillRect(col,top,2,height);
    if(d<19){c.fillStyle=realms[region].accent+'72';c.fillRect(col,top,2,Math.max(1,Math.round(height*.01)));c.fillStyle='#10151c66';c.fillRect(col,bottom-2,2,2);}
  }
  return [dx,dy];
}

function camera(w:World,dx:number,dy:number,x:number,y:number){const a=x-w.x,b=y-w.y;return {z:a*dx+b*dy,p:-a*dy+b*dx};}
function bossEffects(c:CanvasRenderingContext2D,w:World,mid:number,dx:number,dy:number,reduced:boolean){
  const b=w.boss,a=b?.attack;if(!b||!a||a.kind==='wave')return;
  const safe=safeZone(a,w.clock);
  for(const z of a.zones){
    const age=w.clock-z.at;
    if(a.kind==='collapse'?z!==safe:age>.22||age<-.65)continue;
    const v=camera(w,dx,dy,z.p.x,z.p.y);
    if(v.z<.25)continue;
    const x=Math.round(W*.5+zoom*v.p/v.z),y=Math.round(mid+zoom*eye(w)/v.z);
    if(x<0||x>=W||v.z>depth[x]+.12)continue;
    const height=Math.min(110,zoom/v.z*(a.kind==='meteor'&&age<0&&!reduced?Math.max(.05,-age*4):.25));
    if(a.kind==='meteor'){
      if(age<0)line(c,'#ffad776f',2,x,y-height,x,y);
      circle(c,x,y-height,Math.min(12,Math.max(2,(age<0?12:30)/v.z)),age<0?'#ffe395':'#ffd09dcb');
    }else line(c,safe?'#8ef5ff':'#dc9cff',3,x,y-height,x,y);
  }
}
function trimmed(art:Art) {
  if(art.bounds)return art.bounds;
  const img=art.img,[cv,c]=buffer(96,96);c.drawImage(img,0,0,96,96);
  const px=c.getImageData(0,0,cv.width,cv.height).data;let l=96,t=96,r=0,b=0;
  for(let y=0;y<96;y++)for(let x=0;x<96;x++)if(px[(y*96+x)*4+3]>50){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
  const x=img.naturalWidth/96,y=img.naturalHeight/96;
  art.bounds=l<=r?[Math.floor(l*x),Math.floor(t*y),Math.max(1,Math.ceil((r-l+1)*x)),Math.max(1,Math.ceil((b-t+1)*y))]:[0,0,img.naturalWidth,img.naturalHeight];
  return art.bounds;
}
function portrait(c:CanvasRenderingContext2D,mon:Encounter,x:number,bottom:number,size:number){
  const a=images.get(artKey(mon));
  if(!a?.img.complete||!a.img.naturalWidth)return;
  const bounds=trimmed(a),scale=size/Math.max(bounds[2],bounds[3]);
  const w=Math.max(1,Math.round(bounds[2]*scale)),h=Math.max(1,Math.round(bounds[3]*scale));
  c.drawImage(a.img,...bounds,Math.round(x-w/2),Math.round(bottom-h),w,h);
}
function propArt(c:CanvasRenderingContext2D,w:World,x:number,y:number,s:number,style:number){
  const r=realms[w.realm];
  polygon(c,r.wall[0],[x-s*.46,y,x-s*.38,y-s*.57,x+s*.08,y-s*.83,x+s*.4,y-s*.56,x+s*.48,y]);
  polygon(c,r.wall[1],[x-s*.37,y-s*.54,x+s*.08,y-s*.82,x+s*.18,y-s*.45,x+s*.01,y-s*.14,x-s*.36,y-s*.15]);
  polygon(c,r.wall[2]+'b0',[x-s*.35,y-s*.54,x+s*.08,y-s*.82,x+s*.38,y-s*.57,x+s*.12,y-s*.47]);
  if(w.realm===1||w.realm===4){for(let i=0;i<3;i++)line(c,i%2?r.accent:r.wall[2],Math.max(1,s*.043),x+s*.06,y-s*.1,x+s*(i-1)*.23,y-s*(.61+(i+style)%2*.24),x+s*(i-1)*.3,y-s*(.8+i%2*.2));}
}

function hitPixels(c:CanvasRenderingContext2D,x:number,y:number,size:number,age:number,seed:number,reduced:boolean){
  if(age<0||age>.42)return;
  const p=reduced?.35:age/.42;
  c.save();c.globalAlpha=(1-age/.42)*.92;
  for(let i=0;i<9;i++){
    const a=(i*2.4+seed*.63),r=size*(.11+(i%4)*.055)*(.42+p),s=Math.max(1,Math.min(5,size*.027));
    c.fillStyle=i%3?'#b72c44':'#f27677';
    c.fillRect(Math.round(x+Math.cos(a)*r),Math.round(y+Math.sin(a)*r+size*p*p*.14),s,s);
  }
  c.restore();
}

function figures(c:CanvasRenderingContext2D,w:World,mid:number,dx:number,dy:number,reduced:boolean){
  type Row={z:number;p:number; prop?:Prop; mon?:World['enemies'][number]};
  const rows:Row[]=[];
  for(const mon of w.enemies)if(mon.hp||w.clock-mon.finishedAt<.57){const v=camera(w,dx,dy,mon.x,mon.y);if(v.z>.19&&v.z<25)rows.push({...v,mon});}
  for(const prop of w.props){const v=camera(w,dx,dy,prop.x,prop.y);if(v.z>.23&&v.z<24&&!w.allies.some(a=>a.prop===prop&&a.until>w.clock))rows.push({...v,prop});}
  rows.sort((a,b)=>b.z-a.z);
  for(const {z,p,mon,prop} of rows){
    const giant=!!w.boss&&mon===w.boss.core;
    const x=Math.round(W/2+zoom*p/z),size=Math.min(giant?400:220,Math.max(3,zoom*(giant?3.65:prop?prop.size:mon?.rare?.85:.58)/z));
    const y=Math.round(mid+zoom*eye(w)/z),start=Math.max(0,Math.floor(x-size*.58)),end=Math.min(W,Math.ceil(x+size*.58));
    if(start>=end)continue;
    c.save();c.beginPath();let draw=false;
    for(let i=start;i<end;i++){
      if(depth[i]>z){c.rect(i,0,1,H);draw=true;}
      else if(wallTop[i]>y-size-8){c.rect(i,0,1,wallTop[i]);draw=true;}
    }
    if(!draw){c.restore();continue;}c.clip();
    c.fillStyle='#090c154b';c.beginPath();c.ellipse(x,y,size*.48,Math.max(1,size*.083),0,0,7);c.fill();
    if(prop)propArt(c,w,x,y,size,prop.style);
    if(mon){
      if(!mon.hp){
        const n=Math.max(0,1-(w.clock-mon.finishedAt)*1.76);
        if(mon.result==='catch'){star(c,x,y-size*.4,Math.max(2,size*.49*n),'#ffe68b');circle(c,x,y-size*.42,size*.13*n,'#fff4c8');}
        else{c.globalAlpha=n;portrait(c,mon,x,y,size*n);for(let j=0;j<5;j++)circle(c,x+(j-2)*size*(1-n)*.27,y-size*(.29+(j%3)*.11),Math.max(1,size*.09*n),'#a994a5');c.globalAlpha=1;hitPixels(c,x,y-size*.43,size,w.clock-mon.finishedAt,mon.index,reduced);}
        c.restore();continue;
      }
      const bob=reduced||w.mode==='ready'?0:giant?-3+Math.sin(w.clock*4.2)*3-Math.abs(Math.sin(mon.stride))*5:-Math.round(Math.abs(Math.sin(mon.stride))*Math.min(8,12/z));
      if(giant&&w.boss){
        const color=plates[w.boss.plate].color,cy=y-size*.49+bob;
        c.strokeStyle=color+'72';c.lineWidth=Math.max(1,size*.019);c.beginPath();c.arc(x,cy,size*.40,0,7);c.stroke();
        c.strokeStyle=color+'ad';c.lineWidth=1;c.beginPath();c.arc(x,cy,size*.43,0,7);c.stroke();
        for(let i=0;i<12;i++){const a=i*Math.PI/6+(reduced?0:w.clock*.17),r=size*.44;star(c,x+Math.cos(a)*r,cy+Math.sin(a)*r,Math.max(1.5,size*.021),i===w.boss.plate?'#fffcea':color);}
      } else if(mon.rare){c.fillStyle='#b49bff49';c.beginPath();c.ellipse(x,y,size*.40,Math.max(2,size*.083),0,0,7);c.fill();star(c,x,y-size-bob-3,Math.max(3,size*.07),'#d4bbff');}
      c.globalAlpha=giant?1:Math.max(.50,1-z*.024);
      if(!reduced&&mon.hit>w.clock)c.filter='brightness(1.55)';
      portrait(c,mon,x,y+bob,size);c.filter='none';c.globalAlpha=1;
      const hitAge=w.shotTarget===mon&&w.clock-w.shotAt<.42?w.clock-w.shotAt:w.clock-mon.hit+.24;
      if(mon.hit>0&&hitAge>=0)hitPixels(c,x,y-size*.46,size,hitAge,mon.index,reduced);
      if(mon.shiny){star(c,x+size*.38,y-size*.72,Math.max(3,size*.1),'#ffe58d');star(c,x-size*.36,y-size*.56,Math.max(2,size*.072),'#fff3cf');}
      if(!giant&&mon===w.target&&w.mode==='play'){
        const width=Math.min(52,Math.max(16,size*.69)),top=Math.min(y-8,Math.max(10,y-size-8));
        c.fillStyle='#182522';c.fillRect(x-width/2-1,top-1,width+2,5);c.fillStyle=mon.rare?'#d4bbff':mon.shiny?'#ffd27b':'#a7e085';c.fillRect(x-width/2,top,width*mon.hp/mon.max,3);
      }
    }
    c.restore();
  }
}

const skillColor:Record<SkillKind,string>={fire:'#ff8b45',mind:'#da9bfd',steel:'#e9ecff',water:'#65dfff',leaf:'#a6ed74',spark:'#ffec76',strike:'#ffe0b0'};
function allies(c:CanvasRenderingContext2D,w:World,mid:number,dx:number,dy:number,reduced:boolean){
  if(w.mode==='ready')return;
  for(let i=w.allies.length-1;i>=0;i--){
    const a=w.allies[i],p=allyPosition(w,i),view=camera(w,dx,dy,p.x,p.y),size=Math.round(89/view.z);
    const x=W/2+zoom*view.p/view.z,y=Math.min(H-13,mid+zoom*.45/view.z),kick=a.until>w.clock&&!reduced?Math.sin((a.until-w.clock)*8)*8:0;
    c.globalAlpha=.8;circle(c,x,y+2,12,'#283c2e91');c.globalAlpha=1;
    if(!a.hp)c.globalAlpha=.42;
    portrait(c,a.pet,x-kick*.2,y-kick,size);c.globalAlpha=1;
    hitPixels(c,x,y-size*.43,size,w.clock-a.hitAt,i,reduced);
    c.fillStyle='#233029';c.fillRect(x-10,y+4,20,3);c.fillStyle=a.hp/a.max>.35?'#93df9a':'#ff9a79';c.fillRect(x-10,y+4,20*a.hp/a.max,3);
    if(!a.target||a.until<w.clock)continue;
    const t=camera(w,dx,dy,a.target.x,a.target.y);
    if(t.z<.45)continue;
    const tx=W/2+zoom*t.p/t.z,ty=mid+zoom*.12/t.z,phase=1-(a.until-w.clock)/.64,col=skillColor[a.kind];
    if(tx< -45||tx>W+45)continue;
    const px=x+(tx-x)*phase,py=y-30+(ty-y+30)*phase;
    if(a.kind==='fire'){
      for(let j=0;j<7;j++){const k=Math.max(0,phase-j*.05);circle(c,x+(tx-x)*k,y-31+(ty-y+31)*k+Math.sin(j*2+phase*11)*6,3+(7-j)*.6,j%2?'#ffe27d':col);}
    }else if(a.kind==='mind'){
      const source=a.source&&camera(w,dx,dy,a.source.x,a.source.y);
      const sx=source&&source.z>.25?Math.max(-24,Math.min(W+24,W/2+zoom*source.p/source.z)):x;
      const sy=source&&source.z>.25?Math.min(H,mid+zoom*.44/source.z):y-24;
      const bx=sx+(tx-sx)*phase,by=sy+(ty-sy)*phase-Math.sin(phase*Math.PI)*55;
      circle(c,bx,by,16,'#a767ef60');propArt(c,w,bx,by+8,17,a.prop?.style??0);star(c,bx-14,by-4,4,col);star(c,bx+14,by-9,5,col);
    }else if(a.kind==='steel'){
      c.save();c.translate(px,py-19);c.rotate(-1.4+phase*2.4);
      polygon(c,'#b57b72',[-4,0,4,0,4,25,-4,25]);polygon(c,'#546885',[-14,-14,14,-14,18,-7,14,4,-14,4,-18,-7]);polygon(c,col,[-14,-14,14,-14,15,-8,-15,-8]);c.restore();
    }else{
      line(c,col,2,x,y-24,px,py);star(c,px,py,8,col);if(a.kind==='water')circle(c,px,py,5,'#bfefff');
    }
    if(phase>.64)star(c,tx,ty,15*(1-phase)+4,col);
  }
}

function ball(c:CanvasRenderingContext2D,x:number,y:number,r:number,index:number,spin=0) {
  c.save();c.translate(Math.round(x),Math.round(y));c.rotate(spin);
  const b=balls[index];circle(c,0,0,r+1.7,'#17212b');circle(c,0,0,r,'#f8ecdc');
  c.fillStyle=b.color;c.beginPath();c.arc(0,0,r,Math.PI,2*Math.PI);c.closePath();c.fill();
  if(index!==0){polygon(c,b.dark,[-r*.77,-r*.32,-r*.50,-r*.69,-r*.28,-r*.75,-r*.23,-r*.24]);polygon(c,b.dark,[r*.77,-r*.32,r*.50,-r*.69,r*.28,-r*.75,r*.23,-r*.24]);}
  line(c,'#18232b',r*.14,-r,0,r,0);circle(c,0,0,r*.26,'#152731');circle(c,0,0,r*.14,'#fdf7e7');
  circle(c,-r*.36,-r*.52,r*.14,'#fff7df8f');c.restore();
}
function throwingHand(c:CanvasRenderingContext2D,x:number,y:number,reach:number,open:boolean){
  c.save();c.translate(x,y);c.rotate(reach*-.15);
  polygon(c,'#171d29',[-39,95,-31,55,-21,25,-27,5,-24,-7,-17,-9,-11,1,13,-8,26,-2,30,9,27,27,42,66,54,100]);
  polygon(c,'#39464e',[-34,96,-27,53,-15,30,22,29,39,64,50,96]);
  polygon(c,'#586570',[-27,61,-17,33,8,34,2,47,-12,70,-20,96,-34,96]);
  polygon(c,'#202b38',[-24,51,-17,31,22,30,28,48,17,53,-16,56]);
  polygon(c,'#a86452',[-23,5,-22,-5,-17,-6,-11,6,-5,5,4,-2,16,-6,25,0,28,9,25,23,19,33,-14,34,-21,22]);
  polygon(c,'#e3a780',[-22,5,-21,-4,-17,-4,-11,9,-6,9,5,0,16,-4,24,1,26,9,19,18,-5,25,-15,24]);
  polygon(c,'#f0c19b',[-19,7,-16,5,-8,13,-2,13,8,4,19,2,20,7,10,14,2,20,-8,20]);
  if(open){
    polygon(c,'#161d29',[-10,9,-7,-9,-3,-17,3,-17,4,-12,9,-21,15,-19,15,-13,20,-18,25,-14,24,-7,29,-11,32,-6,29,9,20,22,-5,23]);
    polygon(c,'#e3a780',[-9,9,-5,-8,-1,-15,2,-14,0,0,4,1,10,-18,13,-17,10,0,14,0,21,-15,23,-13,19,1,24,2,28,-8,30,-6,27,9,18,19,-4,20]);
  } else {
    line(c,'#8c5148',2,16,-2,21,2,24,10,21,17);line(c,'#9e6054',2,-20,13,-13,16,-12,22);
  }
  c.restore();
}

function rifleArt(c:CanvasRenderingContext2D,w:World,sway:number,bob:number,reduced:boolean){
  const age=w.clock-w.shotAt,recoil=age<.19&&!reduced?Math.sin(Math.min(1,age/.19)*Math.PI)*7+Math.max(0,1-age/.19)*4:0;
  c.save();c.translate(W*.505+sway,H+bob+recoil);c.rotate(reduced?0:sway*.002+recoil*.004);
  polygon(c,'#1a202a',[-141,35,-125,4,-96,-12,-60,-45,-48,-61,-23,-67,-13,-56,-16,-37,-32,-24,-52,-4,-50,30]);
  polygon(c,'#455660',[-136,31,-121,7,-92,-8,-63,-34,-43,-33,-49,-18,-72,8,-81,38]);
  polygon(c,'#617682',[-122,9,-96,-5,-64,-29,-55,-26,-70,-9,-108,14,-130,19]);
  polygon(c,'#ca886d',[-57,-39,-48,-55,-32,-61,-20,-56,-17,-47,-24,-39,-33,-33,-43,-29]);
  polygon(c,'#ecb690',[-54,-40,-45,-53,-32,-58,-23,-53,-25,-47,-36,-42,-45,-31]);
  polygon(c,'#171d29',[11,-122,22,-123,25,-110,24,-93,34,-80,36,-63,55,-39,72,-16,97,47,38,45,3,12,-3,-8,-22,-20,-19,-42,-6,-75,4,-89,7,-109]);
  polygon(c,'#464454',[13,-120,20,-120,22,-108,19,-92,26,-78,20,-70,6,-73,9,-91,11,-107]);
  polygon(c,'#657785',[14,-118,19,-118,18,-107,15,-90,12,-87]);
  polygon(c,'#752f2c',[0,-81,19,-88,30,-79,33,-63,20,-46,2,-43,-9,-53]);
  polygon(c,'#bf7153',[1,-80,17,-86,26,-78,26,-65,17,-55,-1,-51,-7,-56]);
  polygon(c,'#df9866',[2,-77,14,-83,19,-80,13,-66,0,-60,-4,-61]);
  for(let i=0;i<3;i++)line(c,'#844034',1,2+i*5,-72,0+i*6,-64);
  polygon(c,'#354351',[-10,-48,3,-56,29,-61,47,-45,52,-23,37,-4,10,9,-15,-12,-20,-29]);
  polygon(c,'#637384',[-9,-47,6,-55,27,-59,42,-46,27,-33,7,-31,-14,-37]);
  polygon(c,'#262c39',[4,-28,31,-30,38,-23,32,-12,19,-8,13,7,18,21,31,37,18,47,2,34,-4,16,-6,2,0,-14]);
  polygon(c,'#798494',[3,-28,10,-28,7,-14,3,3,1,15,7,31,18,42,15,43,3,33,-3,14,-1,-6]);
  polygon(c,'#b16a4c',[36,-34,53,-28,65,-13,72,8,58,22,42,14,32,-2]);
  polygon(c,'#704239',[48,-27,56,-22,66,-11,70,5,63,12,54,3,48,-7]);
  polygon(c,'#1a202a',[133,39,111,10,77,-9,62,-22,54,-28,46,-28,40,-21,43,-14,37,-13,37,-4,46,8,51,23,56,42]);
  polygon(c,'#a45e51',[41,-15,45,-19,52,-18,48,-26,55,-25,64,-17,79,-5,88,7,70,22,55,17,47,7]);
  polygon(c,'#e3a780',[42,-14,46,-17,54,-15,51,-23,56,-23,65,-15,77,-5,83,2,76,9,63,10,53,4]);
  line(c,'#8a5049',2,50,-12,58,-5,63,-3);line(c,'#895046',2,48,-7,55,0,61,3);
  polygon(c,'#42535f',[63,12,80,2,93,6,114,18,132,39,56,41,52,24]);
  polygon(c,'#607684',[63,19,83,6,96,12,117,29,107,33,84,26,71,31,57,35]);
  if(age<.10){
    star(c,16,-124,reduced?6:16*(1-age/.1)+4,'#ffad69');star(c,16,-124,reduced?4:9,'#fff4ca');
  }
  c.restore();
}

function equipment(c:CanvasRenderingContext2D,w:World,reduced:boolean){
  const t=w.toss,age=t?w.clock-t.start:0;
  const weight=reduced?0:w.walkWeight;
  const sway=Math.sin(w.walk*.5)*10*weight,bob=(Math.abs(Math.sin(w.walk))*6-2)*weight;
  if(t&&age<.47){
    const arc=reduced?0:Math.sin(Math.min(1,age/.47)*Math.PI);
    throwingHand(c,W*.75-arc*63+sway,H-19-arc*55+bob,arc,true);
    if(age<THROW_TIME){
      const p=age/THROW_TIME;
      ball(c,W*.73+(W*.5-W*.73)*p,H-34+(H*.5-H+34)*p-Math.sin(p*Math.PI)*(reduced?20:39),21-15*p,t.ball,reduced?0:p*4);
    }
  }else if(w.stock.length){
    const x=W*.75+sway,y=H-31+bob;
    throwingHand(c,x,y+7,0,false);ball(c,x-4,y-11,21,w.stock[0]);
  }else if(!t){
    rifleArt(c,w,sway,bob,reduced);
  }
  if(t?.target&&age>THROW_TIME&&age<.58){
    const p=(age-THROW_TIME)/.24;
    for(let i=0;i<6;i++){const a=i*Math.PI/3;star(c,W/2+Math.cos(a)*(9+p*28),H/2+Math.sin(a)*(9+p*24),Math.max(2,5-4*p),t.target.hp?'#ffe9b3':'#ffdb73');}
  }
  if(w.clock-w.shotAt<.12&&w.shotTarget){star(c,W/2,H/2,7,'#ffce9b');}
}

export function render(c:CanvasRenderingContext2D,w:World,reduced:boolean){
  c.imageSmoothingEnabled=false;
  const mid=H/2+Math.round(w.pitch+(reduced?0:Math.cos(w.walk*2)*w.walkWeight*2.4)),[dx,dy]=landscape(c,w,mid);
  figures(c,w,mid,dx,dy,reduced);bossEffects(c,w,mid,dx,dy,reduced);allies(c,w,mid,dx,dy,reduced);equipment(c,w,reduced);
  if(w.mode==='play'){
    const x=W/2,y=H/2,col=w.target?'#ffe681':'#fbf1df';
    line(c,'#1d242caa',3,x-10,y,x-4,y);line(c,'#1d242caa',3,x+4,y,x+10,y);
    line(c,col,1,x-10,y,x-4,y);line(c,col,1,x+4,y,x+10,y);line(c,col,1,x,y-10,x,y-4);line(c,col,1,x,y+4,x,y+10);
  }
  if(w.hurt>0){
    c.strokeStyle=`rgb(201 44 65 / ${Math.min(.37,w.hurt*.76)})`;c.lineWidth=reduced?6:14;c.strokeRect(0,0,W,H);
    if(!reduced){const a=.54-w.hurt;hitPixels(c,35,51,80,a,4,false);hitPixels(c,W-43,H-36,70,a,8,false);}
  }
  if(!reduced&&w.healing>0){c.strokeStyle=`rgb(155 247 182 / ${w.healing*.64})`;c.lineWidth=12;c.strokeRect(0,0,W,H);}
}
