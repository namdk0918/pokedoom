import { buildMap, buildRiftMap, flood, matchesRealm, nextRealm, opening, realms, riftSpawn, solid, spawn, WILD_COUNT, type Point } from './realms';
import { cleanStats, rollStats, skillFor, skills, skillType, species, TEAM_LIMIT, type Captured, type Encounter, type SkillKind } from './monsters';
import { attackNames, bossPhase, createBoss, nextHazard, plates, safeZone, tickBoss, waveRadius, WAVE_SPEED, waveThickness, type Boss } from './boss';
import { matchup, matchupLabel } from './matchups';

export const balls=[
  { name:'몬스터볼', chance:.8, power:4, color:'#ec6157', dark:'#9b3335' },
  { name:'하이퍼볼', chance:.30, power:8, color:'#f3ce55', dark:'#26333b' },
  { name:'퀵볼', chance:.05, power:4, color:'#60bfeb', dark:'#2570ad' },
  { name:'마스터볼', chance:.01, power:0, color:'#d993fc', dark:'#773fa7' },
] as const;
export const BALL_CAP=20;
export const HEAL_LIMIT=10;
export const LEGENDARY_CHANCE=.02;
export const SUPPLY_INTERVAL=6;
export const QUICK_LIMIT=5;
export const THROW_TIME=.34;
export const JUMP_TIME=.74;
export const DASH_TIME=.18;
export const DASH_COOLDOWN=1.8;
export type Mode='ready'|'play'|'pause'|'lost'|'won';
export type Cue='throw'|'hit'|'catch'|'hurt'|'skill'|'shot'|'step'|'heal'|'supply'|'clear'|'jump'|'dash';
export type Enemy=Encounter&Point&{ rare:boolean; hp:number; max:number; hit:number; attackAt:number; finishedAt:number; result:'catch'|'defeat'|null; index:number; stride:number; facing:number };
export type Prop=Point&{ size:number; style:number };
export type Assist={ pet:Captured; kind:SkillKind; hp:number; max:number; hitAt:number; until:number; charge:number; target:Enemy|null; prop:Prop|null; source:Point|null };
export type Toss={ start:number; ball:number; target:Enemy|null; instant:boolean; resolved:boolean };
export type World=ReturnType<typeof createWorld>;
export type Snapshot=ReturnType<typeof snapshot>;

function shuffled<T>(items:T[],rng:()=>number) {
  for(let i=items.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[items[i],items[j]]=[items[j],items[i]];}
  return items;
}
const cell=(map:string[],x:number,y:number)=>Math.floor(y)*map[0].length+Math.floor(x);
const populations=realms.map((_,i)=>{
  const matches=species.filter(m=>matchesRealm(m.type,i));
  return {regular:matches.filter(m=>!m.rare),rare:matches.filter(m=>m.rare)};
});

export function rollSupply(rng=Math.random) {
  for(let i=balls.length-1;i>=0;i--)if(rng()<balls[i].chance)return i;
  return -1;
}
function loadBalls(rng:()=>number) {
  const result:number[]=[];
  for(let attempt=0;result.length<BALL_CAP&&attempt<200;attempt++){const roll=rollSupply(rng);if(roll>=0)result.push(roll);}
  while(result.length<BALL_CAP)result.push(0);
  return result;
}
export function createWorld(realm:number,team:Captured[]=[],rng=Math.random) {
  const map=buildMap(realm),w=map[0].length,{paths,queue}=flood(map,spawn);
  const outside=queue.map(i=>({x:i%w+.5,y:Math.floor(i/w)+.5})).filter(p=>Math.hypot(p.x-spawn.x,p.y-spawn.y)>7.2&&!opening.some(o=>Math.floor(o.x)===Math.floor(p.x)&&Math.floor(o.y)===Math.floor(p.y)));
  const cells=shuffled(outside,rng), pools=populations[realm];
  const enemies:Enemy[]=Array.from({length:WILD_COUNT},(_,i)=>{
    const p=opening[i]??cells[i-opening.length];
    const population=rng()<LEGENDARY_CHANCE&&pools.rare.length?pools.rare:pools.regular;
    const {id,rare}=population[Math.floor(rng()*population.length)],shiny=rng()<1/25,stats=rollStats(id,rng),{defense}=stats;
    const max=rare?38+defense:12+Math.floor(defense/3);
    return { ...p,id,shiny,stats,rare,hp:max,max,hit:0,attackAt:0,finishedAt:-10,result:null,index:i,stride:0,facing:0 };
  });
  const props:Prop[]=[{x:4.4,y:3.2,size:.61,style:0},{x:5.4,y:7.2,size:.56,style:1},...cells.slice(WILD_COUNT,WILD_COUNT+32).map((p,i)=>({...p,size:.36+(i%5)*.09,style:i%3}))];
  const allies:Assist[]=team.slice(0,TEAM_LIMIT).map((entry,i)=>{const pet={...entry,stats:cleanStats(entry.id,entry.stats)},max=52+pet.stats.defense*2;return {pet,kind:skillFor(pet.id),hp:max,max,hitAt:-1,until:0,charge:.85+i*.38,target:null,prop:null,source:null};});
  return {realm,map,x:spawn.x,y:spawn.y,angle:0,pitch:0,clock:0,mode:'ready' as Mode,enemyCount:enemies.length,enemies,props,allies,rng,
    hp:100,stock:loadBalls(rng),supplyAt:SUPPLY_INTERVAL,throws:0,caught:0,defeated:0,hurt:0,heal:HEAL_LIMIT,healing:0,
    walk:0,walkWeight:0,air:0,jumpAt:-10,dashAt:-10,dashX:0,dashY:0,paths,pathAt:0,target:null as Enemy|null,shotAt:-10,shotTarget:null as Enemy|null,next:-1,
    toss:null as Toss|null,boss:null as Boss|null,showSkill:'',skillUntil:0,notice:`${realms[realm].title} 진입 대기`};
}

export function createRift(team:Captured[]=[],rng=Math.random):World {
  const w=createWorld(5,team,rng),boss=createBoss(),map=buildRiftMap();
  return {...w,...riftSpawn,pitch:23,map,boss,paths:flood(map,riftSpawn).paths,enemies:[boss.core],enemyCount:0,props:[],stock:[],supplyAt:Infinity,notice:'아홉 월드의 균열 한가운데에 아르세우스가 나타났어요.'};
}

export function turn(w:World,dx:number,dy:number) { w.angle=(w.angle+dx*.0055)%(Math.PI*2);w.pitch=Math.max(-59,Math.min(59,w.pitch-dy*.36)); }
export function playerMotion(keys:Set<string>){
  return {forward:+(keys.has('KeyW')||keys.has('ArrowUp'))-+(keys.has('KeyS')||keys.has('ArrowDown')),strafe:+keys.has('KeyD')-+keys.has('KeyA')};
}
export const dashing=(w:World)=>w.clock-w.dashAt<DASH_TIME;
export function jump(w:World,tone:(cue:Cue)=>void){
  if(w.mode!=='play'||w.clock-w.jumpAt<JUMP_TIME+.10)return false;
  w.jumpAt=w.clock;tone('jump');return true;
}
export function dash(w:World,keys:Set<string>,tone:(cue:Cue)=>void){
  if(w.mode!=='play'||w.clock-w.dashAt<DASH_COOLDOWN)return false;
  const {forward,strafe}=playerMotion(keys),f=strafe?forward:forward||1,len=Math.hypot(f,strafe);
  w.dashX=(Math.cos(w.angle)*f-Math.sin(w.angle)*strafe)/len;
  w.dashY=(Math.sin(w.angle)*f+Math.cos(w.angle)*strafe)/len;
  w.dashAt=w.clock;tone('dash');return true;
}
export function healPlayer(w:World,tone:(cue:Cue)=>void) {
  if(w.mode!=='play'||w.hp>=100||!w.heal)return false;
  w.heal--;w.hp=Math.min(100,w.hp+25);w.healing=.57;w.notice=`체력을 회복했어요. 회복 ${w.heal}회 남음`;tone('heal');return true;
}
function clear(w:World,x:number,y:number,ex:number,ey:number) {
  const dx=ex-x,dy=ey-y,steps=Math.ceil(Math.hypot(dx,dy)*7);
  for(let i=1;i<steps;i++)if(solid(w.map,x+dx*i/steps,y+dy*i/steps))return false;
  return true;
}
function move(map:string[],p:Point,dx:number,dy:number,r:number) {
  const free=(x:number,y:number)=>!solid(map,x-r,y-r)&&!solid(map,x+r,y-r)&&!solid(map,x-r,y+r)&&!solid(map,x+r,y+r);
  if(free(p.x+dx,p.y))p.x+=dx;
  if(free(p.x,p.y+dy))p.y+=dy;
}
export function aim(w:World) {
  const c=Math.cos(w.angle),s=Math.sin(w.angle);
  let target:Enemy|null=null,best=w.boss?23:11;
  for(const e of w.enemies){
    if(!e.hp)continue;
    const x=e.x-w.x,y=e.y-w.y,front=x*c+y*s,side=Math.abs(-x*s+y*c);
    const giant=e===w.boss?.core;
    if(front>.05&&front<best&&side<(giant?1.45:e.rare?.53:.38)+front*.026&&(giant?Math.abs(w.pitch-(200-140*w.air)/front)<22+210/front:Math.abs(w.pitch+(37+140*w.air)/front)<20+64/front)&&clear(w,w.x,w.y,e.x,e.y)){target=e;best=front;}
  }
  return target;
}
export function tossBall(w:World,tone:(cue:Cue)=>void) {
  if(w.mode!=='play'||w.toss||!w.stock.length)return false;
  const i=w.stock.shift()!;w.throws++;
  w.toss={start:w.clock,ball:i,target:aim(w),instant:i===3||(i===2&&w.throws<=QUICK_LIMIT),resolved:false};
  tone('throw');return true;
}
function fire(w:World,tone:(cue:Cue)=>void) {
  if(w.mode!=='play'||w.toss||w.stock.length||w.clock-w.shotAt<.145)return false;
  w.shotAt=w.clock;const e=aim(w);w.shotTarget=e;tone('shot');
  if(!e)return true;
  e.hp=Math.max(0,e.hp-(w.boss&&e===w.boss.core?(bossPhase(w.boss)===2?7:9):w.boss?12:e.rare?6:8));e.hit=w.clock+.14;
  if(e.hp===0){e.result='defeat';e.finishedAt=w.clock;w.defeated++;w.notice=`${species[e.id-1].name} 격파`;}
  return true;
}
export function action(w:World,tone:(cue:Cue)=>void) {return w.stock.length?tossBall(w,tone):fire(w,tone);}

function resolve(w:World,onCatch:(e:Encounter)=>boolean|void,tone:(cue:Cue)=>void) {
  const toss=w.toss;
  if(!toss||toss.resolved)return;
  toss.resolved=true;
  const e=toss.target,b=balls[toss.ball];
  if(!e?.hp){w.notice=`${b.name}이 빗나갔어요.`;return;}
  const name=`${e.shiny?'이로치 ':''}${species[e.id-1].name}`;
  e.hp=toss.instant?0:Math.max(0,e.hp-b.power);
  e.hit=w.clock+.24;
  if(e.hp){w.notice=`${b.name} 명중 · ${name} 기력 −${b.power}`;tone('hit');return;}
  e.finishedAt=w.clock;e.result='catch';w.caught++;w.hp=Math.min(100,w.hp+9);
  const merged=onCatch({id:e.id,shiny:e.shiny,stats:e.stats});
  w.notice=merged?`${name} 포획! 같은 종과 합쳐 더 좋은 능력치를 남겼어요.`:`${name} 포획! 보관함에 등록했어요.`;tone('catch');
}

export function allyPosition(w:World,i:number):Point {
  const offset=[-.97,.97,-.53,.53,0][i],front=[1.54,1.54,2.02,2.02,2.65][i];
  const a=Math.cos(w.angle),b=Math.sin(w.angle);
  return {x:w.x+a*front-b*offset,y:w.y+b*front+a*offset};
}
function assist(w:World,tone:(cue:Cue)=>void) {
  let best:Enemy|null=null,dist=8;
  for(let i=0;i<w.allies.length;i++){
    const ally=w.allies[i];
    if(!ally.hp||ally.charge>w.clock)continue;
    if(!best)for(const e of w.enemies){
      if(e.hp<=1)continue;
      const d=Math.hypot(e.x-w.x,e.y-w.y);
      if(d<(e===w.boss?.core?Math.max(10,dist):dist)&&clear(w,w.x,w.y,e.x,e.y)){dist=d;best=e;}
    }
    if(!best){ally.charge=w.clock+.2;continue;}
    const stats={...species[ally.pet.id-1],...ally.pet.stats};
    const e:Enemy=best;
    const p=allyPosition(w,i);
    ally.target=e;ally.until=w.clock+.64;ally.charge=w.clock+Math.max(1.25,3.05-stats.speed*.105);
    ally.source=p;ally.prop=null;
    if(ally.kind==='mind'){
      const nearby=w.props.filter(item=>Math.hypot(item.x-w.x,item.y-w.y)<6).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0];
      if(nearby){ally.source={x:nearby.x,y:nearby.y};ally.prop=nearby;}
    }
    const boss=w.boss&&e===w.boss.core?w.boss:null;
    const factor=matchup(skillType(stats.id,ally.kind),boss?[plates[boss.plate].type]:species[e.id-1].type);
    const power=boss?4+Math.round(stats.attack*.45):2+Math.max(1,Math.round(stats.attack/3-e.max/18))+(ally.kind==='steel'?2:0);
    if(factor){e.hp=Math.max(1,e.hp-Math.max(1,Math.round(power*factor)));e.hit=w.clock+.24;e.attackAt=Math.max(e.attackAt,w.clock+.55);}
    w.showSkill=`${stats.name} · ${skills[ally.kind]}${factor!==1?` · ${matchupLabel(factor)}`:''}`;w.skillUntil=w.clock+1.25;tone('skill');
    best=null;dist=8;
  }
}

export function tick(w:World,dt:number,keys:Set<string>,onCatch:(e:Encounter)=>boolean|void,tone:(cue:Cue)=>void,onLoss:(p:Captured)=>void=()=>{}) {
  w.clock+=dt;w.hurt=Math.max(0,w.hurt-dt);w.healing=Math.max(0,w.healing-dt);
  const leap=Math.min(1,(w.clock-w.jumpAt)/JUMP_TIME);w.air=4*leap*(1-leap);
  w.angle+=(+keys.has('ArrowRight')-+keys.has('ArrowLeft'))*dt*2.25;
  if(keys.has('KeyI')||keys.has('KeyK'))turn(w,0,(+keys.has('KeyK')-+keys.has('KeyI'))*dt*220);
  const {forward,strafe}=playerMotion(keys);
  const speed=(keys.has('KeyR')?4.35:3.05)*dt/Math.max(1,Math.hypot(forward,strafe));
  let travelled=0;
  const previousPlayer={x:w.x,y:w.y};
  const burst=Math.max(0,Math.min(dt,w.dashAt+DASH_TIME-(w.clock-dt)));
  if(forward||strafe||burst>0){
    const x=w.x,y=w.y;
    if(burst>0)move(w.map,w,w.dashX*15.5*burst,w.dashY*15.5*burst,.21);
    else move(w.map,w,(Math.cos(w.angle)*forward-Math.sin(w.angle)*strafe)*speed,(Math.sin(w.angle)*forward+Math.cos(w.angle)*strafe)*speed,.21);
    travelled=Math.hypot(x-w.x,y-w.y);const phase=w.walk;w.walk+=travelled*4.78;
    if(Math.floor(phase/Math.PI)!==Math.floor(w.walk/Math.PI))tone('step');
  }
  w.walkWeight+=(Number(travelled>0)-w.walkWeight)*Math.min(1,dt*12);
  if(w.clock>=w.pathAt){w.paths=flood(w.map,w).paths;w.pathAt=w.clock+.35;}
  const width=w.map[0].length;
  const guard=w.allies.reduce((n,a)=>n+(a.hp?a.pet.stats.defense:0),0)/12;
  if(w.clock>.95)for(const e of w.enemies){
    if(!e.hp||e===w.boss?.core)continue;
    const d=Math.hypot(w.x-e.x,w.y-e.y);
    if(d>8.2||w.clock<e.hit)continue;
    if(d<.81&&w.hurt<=0&&w.air<.64&&e.attackAt<=w.clock&&clear(w,w.x,w.y,e.x,e.y)){
      const m=species[e.id-1];
      const {attack}=e.stats??m;
      const power=e.rare?10+attack*.84:3+attack*.43;
      const guarded=!w.boss?w.allies.find((a,i)=>{const p=allyPosition(w,i);return a.hp>0&&w.clock-a.hitAt>.35&&Math.hypot(p.x-e.x,p.y-e.y)<1.28&&clear(w,p.x,p.y,e.x,e.y);}):null;
      e.attackAt=w.clock+(e.rare?1.05:1.7);
      if(guarded){
        const pet=species[guarded.pet.id-1],factor=matchup(m.type[0],pet.type);
        if(factor){guarded.hp=Math.max(0,guarded.hp-Math.max(1,Math.round((power-guarded.pet.stats.defense*.35)*factor)));guarded.hitAt=w.clock;}
        w.notice=guarded.hp?`${pet.name} 방어 · ${matchupLabel(factor)}`:`${pet.name}이(가) 쓰러졌어요. 다음 월드에서 다시 함께해요.`;
      }else{w.hp=Math.max(0,w.hp-Math.max(2,Math.round(power-guard)));w.hurt=e.rare?.45:.53;if(!w.toss)w.notice=`${e.rare?'전설·환상 ':''}${m.name}의 반격!`;}
      tone('hurt');
    }
    if(d<.66||d>7.9||!w.boss&&e.index>3&&w.clock<2.6)continue;
    const n=w.paths[cell(w.map,e.x,e.y)];
    const p=clear(w,w.x,w.y,e.x,e.y)?w:n>=0?{x:n%width+.5,y:Math.floor(n/width)+.5}:e;
    const len=Math.hypot(p.x-e.x,p.y-e.y)||1,velocity=(.49+(e.stats??species[e.id-1]).speed*.036+(e.rare?.21:0)+(w.boss?.95:0))*dt;
    const dx=(p.x-e.x)*velocity/len,dy=(p.y-e.y)*velocity/len;
    if(!w.enemies.some(other=>other!==e&&other.hp&&Math.abs(other.x-e.x)<.55&&Math.abs(other.y-e.y)<.55&&Math.hypot(other.x-e.x-dx,other.y-e.y-dy)<.41&&Math.hypot(other.x-e.x-dx,other.y-e.y-dy)<Math.hypot(other.x-e.x,other.y-e.y))){
      const ox=e.x,oy=e.y;move(w.map,e,dx,dy,.15);e.stride+=Math.hypot(e.x-ox,e.y-oy)*11;e.facing=dx<-.015?-1:dx>.015?1:e.facing;
    }
  }
  if(w.boss&&w.hp>0)tickBoss(w,dt,previousPlayer,allyPosition,(p,dx,dy)=>move(w.map,p,dx,dy,.42),(a,b)=>clear(w,a.x,a.y,b.x,b.y),onLoss,tone);
  if(w.hp>0){
    for(const a of w.allies)if(a.prop&&a.target&&a.until<=w.clock){const p=a.target;if(!solid(w.map,p.x,p.y)){a.prop.x=p.x;a.prop.y=p.y;}a.prop=null;}
    assist(w,tone);
  }
  if(w.toss&&w.clock-w.toss.start>=THROW_TIME){
    resolve(w,onCatch,tone);
    if(w.clock-w.toss.start>.53){w.toss=null;if(!w.stock.length)w.notice+=' · 소총 모드';}
  }
  if(w.clock>=w.supplyAt){
    w.supplyAt=w.clock+SUPPLY_INTERVAL;
    if(w.stock.length<BALL_CAP){
      const wasEmpty=!w.stock.length,roll=rollSupply(w.rng);
      if(roll>=0){w.stock.push(roll);w.notice=`${balls[roll].name} 보급${wasEmpty?' · 포획 모드로 복귀':''}`;tone('supply');}
    }
  }
  w.target=aim(w);
  if(w.hp>0&&(keys.has('HoldFire')||keys.has('KeyF')))fire(w,tone);
  if(!w.toss){
    if(w.boss&&w.boss.core.hp===0){w.mode='won';w.notice='아르세우스를 쓰러뜨렸어요.';tone('clear');}
    else if(!w.boss&&w.caught+w.defeated===w.enemyCount){w.next=nextRealm(w.realm,w.rng);w.mode='won';w.notice=`웨이브 완료 · ${realms[w.next].name}으로 이동해요.`;tone('clear');}
    else if(!w.hp)w.mode='lost';
  }
}

export function snapshot(w:World) {
  const v=w.target;
  const b=w.boss,a=b?.attack;
  const waveETA=(p:Point,at:number)=>at-w.clock+Math.max(0,Math.hypot(w.x-p.x,w.y-p.y)-waveThickness)/WAVE_SPEED;
  const z=a&&(a.kind==='wave'?a.zones.find(z=>!z.done&&waveETA(z.p,z.at)>=-.12)??nextHazard(a):nextHazard(a));
  const distance=z?Math.hypot(w.x-z.p.x,w.y-z.p.y):0;
  const eta=a&&z?z.at-w.clock+(a.kind==='wave'?Math.max(0,distance-waveThickness)/WAVE_SPEED:0):0;
  const pocket=a&&safeZone(a,w.clock);
  const safe=pocket?{...pocket.p,radius:pocket.radius,inside:distance<=pocket.radius,direction:Math.atan2(pocket.p.y-w.y,pocket.p.x-w.x)-w.angle}:null;
  return {mode:w.mode,hp:w.hp,stock:w.stock.length,selected:w.toss?.ball??w.stock[0]??null,throws:w.throws,caught:w.caught,defeated:w.defeated,wild:b?w.enemies.filter(e=>e!==b.core&&e.hp>0).length:w.enemyCount-w.caught-w.defeated,
    heal:w.heal,next:w.next,supplyIn:Math.max(0,Math.ceil(w.supplyAt-w.clock)),notice:w.notice,x:+w.x.toFixed(2),y:+w.y.toFixed(2),angle:+w.angle.toFixed(2),pitch:+w.pitch.toFixed(2),skill:w.skillUntil>w.clock?w.showSkill:'',
    dashIn:Math.max(0,Math.ceil((DASH_COOLDOWN-(w.clock-w.dashAt))*10)/10),air:w.air,
    allies:w.allies.map(a=>({pet:a.pet,hp:a.hp,max:a.max})),
    boss:b?{hp:b.core.hp,max:b.core.max,stage:bossPhase(b),plate:plates[b.plate],attack:a?.kind??null,phase:z?(eta>0?'warning':'strike'):null,attackName:a?attackNames[a.kind]:null,safe,between:a?.kind==='collapse'&&!safe&&a.zones.some(z=>!z.done),eta:Math.max(0,Math.ceil(eta*10)/10),
      zones:a?.zones.filter(z=>a.kind!=='collapse'||z===pocket).map(z=>({x:z.p.x,y:z.p.y,r:a.kind==='wave'?Math.min(z.radius,waveRadius(z,w.clock)):z.radius,done:z.done}))??[],lost:b.lost,allies:w.allies.map(a=>({pet:a.pet,hp:a.hp,max:a.max}))}:null,
    blips:w.enemies.filter(e=>e.hp>0).map(e=>({id:e.index,x:+e.x.toFixed(2),y:+e.y.toFixed(2),rare:e.rare})),
    target:v?.hp?{id:v.id,shiny:v.shiny,rare:v.rare,hp:v.hp,max:v.max}:null};
}
