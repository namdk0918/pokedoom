import { matchup, matchupLabel } from './matchups';
import { skillType, species, type Captured } from './monsters';
import { riftCenter, solid, type Point } from './realms';
import type { Assist, Cue, Enemy, World } from './world';

export const ARCEUS=493;
export const plates=[
  {name:'불구슬플레이트',type:10,color:'#ff9060'}, {name:'물방울플레이트',type:11,color:'#79d9fa'},
  {name:'우뢰플레이트',type:13,color:'#ffe267'}, {name:'초록플레이트',type:12,color:'#aff47c'},
  {name:'고드름플레이트',type:15,color:'#cbf8ff'}, {name:'주먹플레이트',type:2,color:'#ffa881'},
  {name:'대지플레이트',type:5,color:'#ffd188'}, {name:'원령플레이트',type:8,color:'#d6a6ff'},
  {name:'강철플레이트',type:9,color:'#cdd6f3'}, {name:'이상한플레이트',type:14,color:'#ff9cce'},
  {name:'용의플레이트',type:16,color:'#acb4ff'}, {name:'정령플레이트',type:18,color:'#ffd1eb'},
] as const;

export type Pattern='wave'|'collapse'|'meteor'|'summon';
export const attackNames={wave:'균열 파동',collapse:'공간 붕괴',meteor:'시간차 운석',summon:'균열 소환'};
export const attackHints={wave:'파동이 발밑에 닿기 직전에 점프하세요.',collapse:'푸른 안전지대로 대시하세요.',meteor:'낙하 지점이 차례대로 터져요. 원 밖으로 피하세요.',summon:'소환체가 여러 방향에서 몰려와요.'};
export type Hazard={p:Point;at:number;radius:number;done:boolean;hit:Set<string>};
export type BossAttack={kind:Pattern;from:Point;zones:Hazard[];start:number;end:number;type:number;phase:number};
export type Boss={core:Enemy;plate:number;used:number[];plateAt:number;attack:BossAttack|null;nextAt:number;last:Pattern|null;serial:number;lost:string[]};
export const WAVE_SPEED=13;
export const WAVE_HEIGHT=.45;
export const waveRadius=(z:Hazard,clock:number)=>Math.max(0,(clock-z.at)*WAVE_SPEED);
export const waveThickness=.52;
export const bossPhase=(b:Boss)=>b.core.hp<=b.core.max/2?2:1;
export const nextHazard=(a:BossAttack)=>a.zones.find(z=>!z.done)??a.zones.at(-1)!;
export function safeZone(a:BossAttack,clock:number){
  if(a.kind!=='collapse')return null;
  const z=nextHazard(a);
  return !z.done&&(z===a.zones[0]||z.at-clock<=.74)?z:null;
}
const hz=(p:Point,at:number,radius:number):Hazard=>({p,at,radius,done:false,hit:new Set()});

function enemy(id:number,index:number,p:Point,max:number,rare=false):Enemy {
  return {...p,id,index,rare,hp:max,max,shiny:false,hit:0,attackAt:0,finishedAt:-10,result:null,stride:0,facing:0};
}
export function createBoss():Boss {
  return {core:enemy(ARCEUS,0,riftCenter,640,true),plate:8,used:[8],plateAt:2.5,attack:null,nextAt:1.2,last:null,serial:1,lost:[]};
}

function nextPlate(b:Boss,allies:Assist[],rng:()=>number){
  if(b.used.length===plates.length)b.used=[b.plate];
  const score=(type:number)=>allies.reduce((n,a)=>n+1.4*matchup(type,species[a.pet.id-1].type)-matchup(skillType(a.pet.id,a.kind),[type]),0);
  const choices=plates.flatMap((p,i)=>b.used.includes(i)?[]:[{i,score:score(p.type)+rng()*.7}]);
  choices.sort((a,c)=>c.score-a.score);
  b.plate=choices[0].i;b.used.push(b.plate);
}
const minions=plates.map(p=>species.filter(s=>!s.rare&&s.type.includes(p.type)));
function summon(w:World,b:Boss,a:BossAttack){
  const pool=minions[b.plate];
  const active=w.enemies.filter(e=>e!==b.core&&e.hp>0).length;
  w.enemies=w.enemies.filter(e=>e===b.core||e.hp||w.clock-e.finishedAt<.6);
  let added=0;
  for(let i=0;i<16&&added<Math.min(a.phase===2?4:3,7-active);i++){
    const angle=Math.atan2(w.y-a.from.y,w.x-a.from.x)+i*2.399+.65;
    const p={x:a.from.x+Math.cos(angle)*2.5,y:a.from.y+Math.sin(angle)*2.5};
    if(solid(w.map,p.x,p.y)||Math.hypot(w.x-p.x,w.y-p.y)<1.4||w.enemies.some(e=>e.hp&&Math.hypot(e.x-p.x,e.y-p.y)<.65))continue;
    const m=pool[Math.floor(w.rng()*pool.length)];
    w.enemies.push(enemy(m.id,b.serial++,p,a.phase===2?20:16));added++;
  }
  w.notice=added?`아르세우스가 포켓몬 ${added}마리를 소환했어요.`:'소환체가 아직 전장에 남아 있어요.';
}

function safePocket(w:World,start:Point,angle:number,visible:(a:Point,b:Point)=>boolean){
  const roomy=(x:number,y:number)=>[-.25,.25].every(dx=>[-.25,.25].every(dy=>!solid(w.map,x+dx,y+dy)));
  for(const d of [3.05,2.45,1.8])for(let i=0;i<12;i++){
    const t=angle+i*Math.PI/6,p={x:start.x+Math.cos(t)*d,y:start.y+Math.sin(t)*d};
    if(!visible(start,p))continue;
    if(Array.from({length:16},(_,j)=>(j+1)/16).every(f=>roomy(start.x+(p.x-start.x)*f,start.y+(p.y-start.y)*f)))return p;
  }
  return start;
}

export function planAttack(w:World,b:Boss,kind:Pattern,allyAt:(w:World,i:number)=>Point,visible:(a:Point,b:Point)=>boolean):BossAttack {
  const from={x:b.core.x,y:b.core.y},clock=w.clock,phase=bossPhase(b),late=phase===2,type=plates[b.plate].type;
  const p={x:w.x,y:w.y},angle=w.angle+(w.rng()<.5?-1:1)*(Math.PI*.47+w.rng()*.4);
  let zones:Hazard[];
  if(kind==='wave'){
    const range=Math.max(14,Math.hypot(p.x-from.x,p.y-from.y)+5),at=clock+(late?.45:.66);
    zones=[hz(from,at,range)];if(late)zones.push(hz(from,at+.96,range));
  }else if(kind==='collapse'){
    const safe=safePocket(w,p,angle,visible),at=clock+(late?.68:.88);
    zones=[hz(safe,at,late?1.04:1.38)];
    if(late)zones.push(hz(safePocket(w,safe,angle+1.75,visible),at+2.03,1.14));
  }else if(kind==='meteor'){
    const preferred=w.allies.map((a,i)=>({i,m:matchup(type,species[a.pet.id-1].type)})).sort((a,c)=>c.m-a.m)[0];
    const target=preferred?allyAt(w,preferred.i):p;
    const at=clock+(late?.63:.82),radius=late?1.56:1.35,step=late?.27:.38;
    zones=Array.from({length:late?6:4},(_,i)=>{
      const a=angle+i*2.399,dist=i<2?0:i<4?2:3;
      const source=i%2===0?p:target;
      const point={x:source.x+Math.cos(a)*dist,y:source.y+Math.sin(a)*dist};
      return hz(solid(w.map,point.x,point.y)?p:point,at+i*step,radius);
    });
  }else zones=[hz(from,clock+(late?.46:.6),3)];
  const last=zones[zones.length-1];
  return {kind,from,zones,start:clock,end:last.at+(kind==='wave'?last.radius/WAVE_SPEED+.06:.28),type,phase};
}

export function tickBoss(w:World,dt:number,previousPlayer:Point,allyAt:(w:World,i:number)=>Point,walk:(p:Point,dx:number,dy:number)=>void,visible:(a:Point,b:Point)=>boolean,onLoss:(pet:Captured)=>void,tone:(cue:Cue)=>void){
  const b=w.boss;if(!b?.core.hp)return;
  const {core}=b,now=w.clock,dist=Math.hypot(w.x-core.x,w.y-core.y),late=bossPhase(b)===2;
  if(!b.attack&&now>=b.plateAt){nextPlate(b,w.allies,w.rng);b.plateAt=now+(late?1.55:2.45);w.notice=`${plates[b.plate].name} 장착`;}
  if(!b.attack&&now>=b.nextAt){
    const choices:Pattern[]=['wave','collapse','meteor','summon'];
    const available=choices.filter(k=>k!==b.last&&(k!=='summon'||w.enemies.filter(e=>e.hp).length<7));
    const kind=available[Math.floor(w.rng()*available.length)];
    b.attack=planAttack(w,b,kind,allyAt,visible);b.last=kind;w.notice=`${attackNames[kind]} 준비!`;tone('skill');
  }
  const a=b.attack;
  if(!a){
    if(dist>6.7){const p=w.paths[Math.floor(core.y)*w.map[0].length+Math.floor(core.x)];const goal=visible(core,w)||p<0?w:{x:p%w.map[0].length+.5,y:Math.floor(p/w.map[0].length)+.5};const d=Math.hypot(goal.x-core.x,goal.y-core.y)||1;walk(core,(goal.x-core.x)/d*dt*3.2,(goal.y-core.y)/d*dt*3.2);core.stride+=dt*11;}
    return;
  }
  for(const z of a.zones){
    if(now<z.at||z.done)continue;
    if(a.kind==='summon'){summon(w,b,a);z.done=true;continue;}
    const r=waveRadius(z,now),previous=waveRadius(z,now-dt);
    if(a.kind==='wave'&&previous>z.radius){z.done=true;continue;}
    const contact=(p:Point,key:string,old:Point)=>{
      if(z.hit.has(key))return false;
      const d=Math.hypot(p.x-z.p.x,p.y-z.p.y);
      if(a.kind==='wave'){
        const gap=d-waveThickness-r,oldGap=Math.hypot(old.x-z.p.x,old.y-z.p.y)-waveThickness-previous;
        if(r>z.radius+WAVE_SPEED*dt||(now-dt>=z.at&&gap*oldGap>0)||(now-dt<z.at&&gap>0))return false;
        z.hit.add(key);
        return w.air<WAVE_HEIGHT;
      }
      if(a.kind==='collapse')return d>z.radius;
      return d<z.radius;
    };
    const power=(a.kind==='wave'?29:a.kind==='collapse'?40:24)+(a.phase===2?4:0),fallen:Assist[]=[];
    w.allies.forEach((ally,i)=>{
      if(z.hit.has(ally.pet.key))return;
      const pet=species[ally.pet.id-1];
      // Companions follow the player's evasive move on the same beat.
      const position=a.kind==='meteor'?allyAt(w,i):w;
      if(!contact(position,ally.pet.key,{x:position.x+previousPlayer.x-w.x,y:position.y+previousPlayer.y-w.y}))return;
      z.hit.add(ally.pet.key);
      const factor=matchup(a.type,pet.type);
      if(!factor){w.notice=`${pet.name} · ${matchupLabel(factor)}`;return;}
      ally.hp=Math.max(0,ally.hp-Math.max(1,Math.round((power*.63-ally.pet.stats.defense*.46)*factor)));
      ally.hitAt=now;w.notice=`${pet.name} 피격 · ${matchupLabel(factor)}`;
      if(!ally.hp)fallen.push(ally);
    });
    if(contact(w,'player',previousPlayer)){z.hit.add('player');w.hp=Math.max(0,w.hp-power);w.hurt=.48;tone('hurt');}
    if(a.kind!=='wave')z.done=true;
    if(fallen.length){
      const names=fallen.map(a=>species[a.pet.id-1].name);
      w.allies=w.allies.filter(a=>!fallen.includes(a));b.lost.push(...names);
      for(const ally of fallen)onLoss(ally.pet);
      w.notice=`${names.join(', ')} · 쓰러져 보관함에서 사라졌어요.`;
    }
  }
  if(now>=a.end){b.attack=null;b.nextAt=now+(late?.18:.36)+w.rng()*.19;}
}
