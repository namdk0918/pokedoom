import { useEffect, useMemo, useRef, useState, type PointerEvent, type CSSProperties } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Backpack, Crosshair, Heart, HeartPlus, Map, Mouse, Pause, Play, Radio, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router';
import { ARCEUS } from './boss';
import { number, RIFT_TITLE, skills, skillFor, species, sprite, TEAM_LIMIT, type Captured, type Encounter } from './monsters';
import { action, balls, BALL_CAP, createRift, createWorld, dash, DASH_COOLDOWN, HEAL_LIMIT, healPlayer, jump, snapshot, tick, turn, type Cue, type Snapshot } from './world';
import { realms, WILD_COUNT } from './realms';
import { H, W, preload, render } from './render';
import { RiftBrief, RiftStatus } from './RiftHud';

const keyCodes=new Set(['KeyW','KeyA','KeyS','KeyD','KeyH','KeyI','KeyK','KeyR','KeyF','KeyQ','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space']);
const controls=[['ArrowLeft','왼쪽 보기',RotateCcw],['KeyW','앞으로',ArrowUp],['ArrowRight','오른쪽 보기',RotateCcw],['KeyA','왼쪽 이동',ArrowLeft],['KeyS','뒤로',ArrowDown],['KeyD','오른쪽 이동',ArrowRight]] as const;

export function BallIcon({ index }: { index:number }) {
  const b=balls[index];
  return <span className={`pd-ball-icon pd-ball-${index}`} style={{'--ball':b.color,'--ball-dark':b.dark} as CSSProperties} aria-hidden="true"><i/></span>;
}

function Radar({ map,info }: { map:string[];info:Snapshot }) {
  const width=map[0].length,height=map.length;
  const packed=useMemo(()=>map.map((row,y)=>[...row].map((n,x)=>n==='0'?'':`M${x+.07} ${y+.07}h.86v.86h-.86z`).join('')).join(''),[map]);
  return <svg className="pd-map" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="월드 지도와 현재 위치">
    <rect width={width} height={height} fill={info.boss?'#261e36':'#20302b'}/>{info.boss&&<path d="M0 12H37 M0 24H37 M12 0V37 M24 0V37" stroke="#c88dff" opacity=".55" strokeWidth=".24"/>}<path d={packed} fill="#9bb49b" opacity=".58"/>
    {info.boss?.zones.filter(z=>!z.done).map((z,i)=><circle key={i} cx={z.x} cy={z.y} r={z.r} fill={info.boss?.safe?'#52ddf846':'none'} stroke={info.boss?.safe?'#8ef5ff':'#ffa282'} strokeWidth=".19"/>)}
    {info.mode!=='ready'&&info.blips.map(p=><circle key={p.id} cx={p.x} cy={p.y} r={p.rare?.25:.17} fill={p.rare?'#e5baff':'#ef9b7b'} opacity={p.rare?1:.77}/>)}
    <circle cx={info.x} cy={info.y} r=".75" fill="#ffe187"/><path d="M .3 -.48 L 1.3 0 L .3 .48 Z" transform={`translate(${info.x} ${info.y}) rotate(${info.angle*180/Math.PI})`} fill="#ffe187"/>
  </svg>;
}

export function TeamSlots({team,boxHref,health}: {team:Captured[];boxHref:string;health?:Snapshot['allies']}) {
  return <div className="pd-team-slots">
    {Array.from({length:TEAM_LIMIT},(_,i)=>{const p=team[i],hp=p?health?.find(a=>a.pet.key===p.key):undefined;return <Link key={i} to={p?`${boxHref}&box=${p.box+1}&mon=${encodeURIComponent(p.key)}`:boxHref} aria-label={p?`${species[p.id-1].name}, 동료 ${i+1}${hp?`, 체력 ${hp.hp}/${hp.max}`:''}`:`동료 ${i+1} 선택`}>
      {p?<><img src={sprite(p.id,p.shiny)} alt="" width="40" height="40"/><b>{species[p.id-1].name}</b><small>{hp?hp.hp?`${hp.hp} / ${hp.max}`:'쓰러짐':skills[skillFor(p.id)]}</small>{hp&&<meter min={0} max={hp.max} value={hp.hp} aria-label={`${species[p.id-1].name} 체력`}/>}</>:<><span aria-hidden="true">＋</span><small>빈 자리</small></>}
    </Link>;})}
  </div>;
}

type ArenaProps={realm:number;team:Captured[];onCatch:(e:Encounter)=>boolean|void;boxHref:string;wave:number;onNext:(realm:number)=>void;rift?:{exit:()=>void;lose:(p:Captured)=>void;win:()=>void}};
export default function Arena({ realm,team,onCatch,boxHref,wave,onNext,rift }: ArenaProps) {
  const [initial]=useState(()=>{if(rift)return createRift(team);const w=createWorld(realm,team);if(wave>1){w.mode='play';w.notice='새 월드에 도착했어요.';}return w;});
  const world=useRef(initial),keys=useRef(new Set<string>());
  const [info,setInfo]=useState(()=>snapshot(initial));
  const [muted,setMuted]=useState(()=>{try{return sessionStorage.getItem('pokedoom:sound')!=='on';}catch{return true;}});
  const [aimMode,setAimMode]=useState<'free'|'armed'|'locked'|'fallback'>('free');
  const canvas=useRef<HTMLCanvasElement>(null),primary=useRef<HTMLButtonElement>(null);
  const monitor=useRef<HTMLDivElement>(null);
  const audio=useRef<AudioContext|null>(null),enabled=useRef(!muted);
  const paint=useRef<()=>void>(()=>{}),sprites=useRef<()=>void>(()=>{}),mouse=useRef<{x:number;y:number}|null>(null),edge=useRef({x:0,y:0});
  const drag=useRef<{x:number;y:number;dist:number;id:number}|null>(null);
  const r=realms[realm],live=info.mode==='play';
  const rifle=info.selected===null;
  const edgeAim=aimMode==='fallback'||aimMode==='armed';
  const boss=info.boss;
  const lose=rift?.lose;
  const win=rift?.win;

  useEffect(()=>{
    if(info.mode!=='won'||info.next<0)return;
    const timer=window.setTimeout(()=>onNext(info.next),2500);
    return ()=>window.clearTimeout(timer);
  },[info.mode,info.next,onNext]);

  function audioReady(){
    if(!enabled.current||typeof AudioContext==='undefined')return;
    try{audio.current??=new AudioContext();void audio.current.resume().catch(()=>{});}catch{/* Optional audio. */}
  }
  function tone(cue:Cue){
    const a=audio.current;if(!enabled.current||!a||a.state!=='running')return;
    const notes:Record<Cue,[number,number,number]>={throw:[440,180,.19],hit:[125,61,.13],catch:[390,970,.23],hurt:[113,55,.17],skill:[230,430,.12],shot:[158,41,.12],step:[86,41,.069],heal:[290,720,.30],supply:[356,600,.19],clear:[420,1050,.35],jump:[145,255,.11],dash:[230,62,.15]};
    const [lo,hi,len]=notes[cue],o=a.createOscillator(),g=a.createGain(),now=a.currentTime;
    o.type=cue==='hurt'||cue==='shot'?'square':'triangle';o.frequency.setValueAtTime(lo,now);o.frequency.exponentialRampToValueAtTime(hi,now+len*.77);
    g.gain.setValueAtTime(cue==='step'?.042:cue==='skill'?.032:.085,now);g.gain.exponentialRampToValueAtTime(.001,now+len);
    o.connect(g).connect(a.destination);o.start();o.stop(now+len+.01);
  }
  function publish(){setInfo(snapshot(world.current));paint.current();}
  function lockMouse(){
    const el=canvas.current;
    if(!el||document.pointerLockElement===el)return;
    const frame=window.frameElement;
    if(frame?.hasAttribute('sandbox')&&!frame.getAttribute('sandbox')?.split(/\s+/).includes('allow-pointer-lock')){setAimMode('fallback');return;}
    if(navigator.userActivation?.isActive===false){setAimMode('armed');return;}
    try {
      if(!el.requestPointerLock){setAimMode('fallback');return;}
      void Promise.resolve(el.requestPointerLock()).catch(()=>setAimMode('fallback'));
    } catch {setAimMode('fallback');}
  }
  function begin(){
    const w=world.current;
    if(rift&&(w.mode==='won'||w.mode==='lost')){rift.exit();return;}
    if(w.mode==='won'){onNext(w.next);return;}
    if(w.mode==='lost'){world.current=createWorld(realm,team);sprites.current();}
    world.current.mode='play';world.current.notice=rift?'균열이 열렸어요. 바닥의 공격 예고를 보고 피하세요.':'조준점을 맞추고 볼을 던지세요.';
    keys.current.clear();mouse.current=null;edge.current={x:0,y:0};audioReady();publish();canvas.current?.focus({preventScroll:true});
    if((monitor.current?.getBoundingClientRect().bottom??0)>window.innerHeight)monitor.current?.scrollIntoView({block:'start',behavior:'instant'});
  }
  function pause(){
    if(world.current.mode!=='play')return;
    keys.current.clear();mouse.current=null;drag.current=null;edge.current={x:0,y:0};world.current.mode='pause';publish();
    if(document.pointerLockElement===canvas.current)document.exitPointerLock();
    requestAnimationFrame(()=>primary.current?.focus({preventScroll:true}));
  }
  function act(){audioReady();if(action(world.current,tone))publish();}
  function heal(){if(healPlayer(world.current,tone))publish();}
  function leap(){if(jump(world.current,tone))publish();}
  function burst(){if(dash(world.current,keys.current,tone))publish();}
  function healButton(){heal();canvas.current?.focus({preventScroll:true});}
  function release(){keys.current.delete('HoldFire');}

  useEffect(()=>{
    const c=canvas.current?.getContext('2d',{alpha:false});if(!c)return;
    const field=canvas.current;
    let wasLocked=false;
    const lockChange=()=>{
      const locked=document.pointerLockElement===field;
      if(locked){wasLocked=true;mouse.current=null;edge.current={x:0,y:0};setAimMode('locked');}
      else if(wasLocked){wasLocked=false;setAimMode('free');pause();}
    };
    const lockError=()=>setAimMode('fallback');
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    const draw=()=>render(c,world.current,motion.matches);
    let frame=0,assetFrame=0,last=0,lastUI=0,pending=false,unsubscribe=()=>{};
    const refresh=()=>{if(world.current.mode==='play'||assetFrame)return;assetFrame=requestAnimationFrame(()=>{assetFrame=0;draw();});};
    sprites.current=()=>{unsubscribe();const w=world.current;unsubscribe=preload([...w.enemies,...w.allies.map(a=>a.pet)],refresh);};
    sprites.current();
    function loop(now:number){
      const w=world.current;
      if(w.mode==='play'){
        const dt=last?Math.min(.046,(now-last)/1000):0;
        if(edge.current.x||edge.current.y)turn(w,edge.current.x*dt,edge.current.y*dt);
        const serial=w.boss?.serial;
        tick(w,dt,keys.current,onCatch,tone,lose);
        if(w.boss?.serial!==serial)sprites.current();
        draw();
        if(now-lastUI>85||w.mode!=='play'){setInfo(snapshot(w));lastUI=now;}
        if(w.mode!=='play'){keys.current.clear();drag.current=null;if(document.pointerLockElement===field)document.exitPointerLock();requestAnimationFrame(()=>primary.current?.focus({preventScroll:true}));}
      }
      if(w.mode==='won'&&w.boss)win?.();
      last=now;
      if(w.mode==='play')frame=requestAnimationFrame(loop);else pending=false;
    }
    paint.current=()=>{draw();if(world.current.mode==='play'&&!pending){pending=true;last=0;frame=requestAnimationFrame(loop);}};
    const down=(e:KeyboardEvent)=>{
      if(e.code==='Escape'){if(world.current.mode==='play'){e.preventDefault();pause();}return;}
      if(world.current.mode==='play'&&(e.code==='ShiftLeft'||e.code==='ShiftRight')&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();canvas.current?.focus({preventScroll:true});lockMouse();return;}
      if(world.current.mode!=='play'||!keyCodes.has(e.code)||e.altKey||e.ctrlKey||e.metaKey||(e.target as HTMLElement)?.closest('input,select,textarea,button,a'))return;
      e.preventDefault();
      if(e.code==='Space'){if(!e.repeat)leap();}
      else if(e.code==='KeyQ'){if(!e.repeat)burst();}
      else if(e.code==='KeyF'){keys.current.add('KeyF');if(!e.repeat)act();}
      else if(e.code==='KeyH'){if(!e.repeat)heal();}
      else keys.current.add(e.code);
    };
    const up=(e:KeyboardEvent)=>{keys.current.delete(e.code);};
    const hidden=()=>{if(document.hidden)pause();};
    document.addEventListener('visibilitychange',hidden);window.addEventListener('blur',pause);window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('pointerup',release);
    document.addEventListener('pointerlockchange',lockChange);document.addEventListener('pointerlockerror',lockError);
    if(world.current.mode==='play'){canvas.current?.focus({preventScroll:true});audioReady();}
    paint.current();
    return ()=>{unsubscribe();cancelAnimationFrame(frame);cancelAnimationFrame(assetFrame);document.removeEventListener('visibilitychange',hidden);document.removeEventListener('pointerlockchange',lockChange);document.removeEventListener('pointerlockerror',lockError);if(document.pointerLockElement===field)document.exitPointerLock();window.removeEventListener('blur',pause);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('pointerup',release);const a=audio.current;audio.current=null;if(a&&a.state!=='closed')void a.close().catch(()=>{});};
    // Changing a world or active team mounts a fresh arena; game handlers read mutable refs.
  },[realm,onCatch,lose,win]);

  function pointerMove(e:PointerEvent<HTMLCanvasElement>){
    if(!live)return;
    if(document.pointerLockElement===e.currentTarget){turn(world.current,e.movementX,e.movementY);return;}
    const d=drag.current;
    if(e.pointerType!=='mouse'){
      if(d?.id!==e.pointerId)return;
      const dx=e.clientX-d.x,dy=e.clientY-d.y;d.dist+=Math.hypot(dx,dy);d.x=e.clientX;d.y=e.clientY;
      if(d.dist>3)turn(world.current,dx*1.3,dy*1.25);
      return;
    }
    const last=mouse.current;mouse.current={x:e.clientX,y:e.clientY};
    const rect=e.currentTarget.getBoundingClientRect();
    const nx=2*(e.clientX-rect.left)/rect.width-1,ny=2*(e.clientY-rect.top)/rect.height-1;
    const steer=(n:number,zone:number)=>Math.sign(n)*Math.min(1,Math.max(0,(Math.abs(n)-zone)/(1-zone)));
    edge.current=edgeAim?{x:steer(nx,.52)*590,y:steer(ny,.70)*175}:{x:0,y:0};
    if(last)turn(world.current,Math.max(-95,Math.min(e.clientX-last.x,95))*(edgeAim?.63:1),Math.max(-95,Math.min(e.clientY-last.y,95))*(edgeAim?.63:1));
  }
  const overlay={
    ready:{title:r.title,sub:`${r.name} 월드 · 야생 ${WILD_COUNT}마리`,button:'탐험 시작',note:'랜덤 볼 보급 · 이로치 1/25 · 회복 10회'},
    pause:{title:'탐험 일시정지',sub:r.name,button:'계속하기',note:'계속하기를 누른 뒤 Shift로 마우스를 고정할 수 있어요.'},
    lost:{title:'체력이 바닥났어요',sub:`포획 ${info.caught} · 격파 ${info.defeated}`,button:'새 탐험 시작',note:'포획한 포켓몬은 보관함에 남아요.'},
    won:{title:'웨이브 돌파',sub:`포획 ${info.caught} · 격파 ${info.defeated}`,button:'바로 이동',note:`잠시 뒤 ${realms[info.next]?.name??'다음 월드'}로 자동 이동해요.`},
  } as const;
  const riftCards={
    ready:{title:'아르세우스',sub:'아홉 월드가 찢어진 곳',button:'보스전 시작',note:'공격 예고를 보고 피하세요. 동행이 쓰러지면 다시 돌아오지 않아요.'},
    pause:{title:'보스전 일시정지',sub:'빅뱅 전장',button:'계속하기',note:'전장을 나가도 사라진 동행은 돌아오지 않아요.'},
    lost:{title:'균열에 삼켜졌어요',sub:'아르세우스 전투 종료',button:'전투실로 돌아가기',note:'살아남은 동행만 보관함에 남았어요.'},
    won:{title:'아르세우스 격파',sub:'아홉 월드의 균열이 닫혔어요',button:'전투실로 돌아가기',note:`칭호 획득: ${RIFT_TITLE}`},
  } as const;
  const card=info.mode==='play'?null:(rift?riftCards:overlay)[info.mode];
  const target=info.target??(info.mode==='ready'?initial.enemies[0]:null);
  const map=initial.map;
  return <div className={`pd-layout pd-field-layout${rift?' pd-rift-field':''}`} style={{'--realm-tint':rift?'#584470':r.tint,'--realm-accent':boss?.plate.color??r.accent} as CSSProperties}>
    <div className="pd-machine"><div ref={monitor} className="pd-monitor">
      <div className="pd-monitor-bar"><span><i/> {rift?'빅뱅 전장':r.name} <span className="pd-wave-number">{rift?'아르세우스':`웨이브 ${number(wave)}`}</span></span><div className="pd-screen-actions">
        {live&&<div className="pd-dash-status"><span>대시 {info.dashIn?`${info.dashIn.toFixed(1)}초`:'준비'}</span><meter min={0} max={DASH_COOLDOWN} value={DASH_COOLDOWN-info.dashIn} aria-label="대시 충전"/></div>}
        <button type="button" aria-label="게임 소리" aria-pressed={!muted} title={muted?'소리 켜기':'소리 끄기'} onClick={()=>{enabled.current=muted;setMuted(!muted);try{sessionStorage.setItem('pokedoom:sound',muted?'on':'off');}catch{/* Sound is still available. */}audioReady();}}>{muted?<VolumeX size={16}/>:<Volume2 size={16}/>}</button>
        {live&&<button type="button" aria-label="일시정지" title="일시정지" onClick={pause}><Pause size={16}/></button>}
      </div></div>
      <div className={`pd-viewport${live?' is-live':''}${aimMode==='locked'?' pd-locked-aim':edgeAim?' pd-edge-aim':''}`}>
        <canvas ref={canvas} width={W} height={H} tabIndex={live?0:-1} data-yaw={info.angle} data-pitch={info.pitch} data-air={info.air} aria-label="1인칭 탐험 화면. Shift로 조준 모드를 켜고, 클릭이나 F로 행동해요. 스페이스는 점프, Q는 대시예요."
          onPointerEnter={()=>{mouse.current=null;}}
          onPointerLeave={()=>{mouse.current=null;edge.current={x:0,y:0};release();}}
          onPointerDown={e=>{if(!live||e.button!==0)return;canvas.current?.focus({preventScroll:true});if(e.pointerType==='mouse'){if(aimMode==='armed'||e.shiftKey){lockMouse();return;}if(aimMode==='fallback')e.currentTarget.setPointerCapture(e.pointerId);keys.current.add('HoldFire');act();return;}drag.current={x:e.clientX,y:e.clientY,dist:0,id:e.pointerId};e.currentTarget.setPointerCapture(e.pointerId);}}
          onPointerMove={pointerMove}
          onPointerUp={e=>{if(!live||e.button!==0)return;if(e.pointerType==='mouse'){release();return;}const d=drag.current;drag.current=null;if(d?.id===e.pointerId&&d.dist<6)act();}}
          onPointerCancel={()=>{drag.current=null;release();}}>월드 탐험 화면</canvas>
        <div className="pd-scanlines" aria-hidden="true"/>
        {live&&info.target&&!boss?.attack&&(!boss||info.target.id!==ARCEUS)&&<div className={`pd-game-label${info.target.shiny?' pd-shiny':''}${info.target.rare?' pd-rare':''}`}><Crosshair size={14} aria-hidden="true"/>{info.target.shiny?'이로치 ':''}{species[info.target.id-1].name} {info.target.rare&&<em>전설·환상</em>}<b>{info.target.hp}/{info.target.max}</b></div>}
        {live&&!rift&&<div className={`pd-gear${rifle?' pd-gear-rifle':''}`} data-testid="gear" aria-label="현재 장비">{rifle?<Crosshair size={15} aria-hidden="true"/>:<BallIcon index={info.selected!}/>}<span><b>{rifle?'AK-47':balls[info.selected!].name}</b><small>{rifle?`다음 보급 판정 ${info.supplyIn}초`:`보급 판정 ${info.supplyIn}초`}</small></span></div>}
        {live&&boss&&<RiftStatus boss={boss}/>}
        {live&&info.skill&&<div className="pd-battle-skill"><Sparkles size={14} aria-hidden="true"/>{info.skill}</div>}
        {card&&<div className="pd-overlay"><div className="pd-overlay-content">
          <span className="pd-stage">{card.sub}</span><h2>{card.title}</h2><button type="button" ref={primary} className="pd-start" onClick={begin}>{card.button}<Play size={15} fill="currentColor" aria-hidden="true"/></button><p>{card.note}</p>{rift&&(info.mode==='pause'||info.mode==='ready')&&<button type="button" className="pd-rift-exit" onClick={rift.exit}>전장 나가기</button>}
        </div></div>}
      </div>
      <div className="pd-hud pd-wave-hud">
        <div><Heart size={18} aria-hidden="true"/><span><small>체력</small><b data-testid="health">{info.hp}<sup>%</sup></b></span></div>
         <div><Crosshair size={18} aria-hidden="true"/><span><small>{rift?'장비':'남은 볼'}</small>{rift?<b className="pd-weapon-name">AK-47</b>:<b data-testid="balls-left">{number(info.stock)} <sup>/ {BALL_CAP}</sup></b>}</span></div>
        <div><Radio size={18} aria-hidden="true"/><span><small>{rift?'소환체':'남은 야생'}</small><b data-testid="wild-count">{number(info.wild)} {!rift&&<sup>/ {WILD_COUNT}</sup>}</b></span></div>
        <div><button type="button" className="pd-heal" disabled={!live||!info.heal||info.hp===100} onClick={healButton} aria-label={`체력 회복, ${info.heal}회 남음`}><HeartPlus size={16} aria-hidden="true"/><span><small>회복</small><b data-testid="heal-count">{info.heal}<sup> / {HEAL_LIMIT}</sup></b></span></button></div>
      </div>
    </div>
    <div className="pd-controls"><Mouse size={17} aria-hidden="true"/><span className="pd-fine-hint" role="status">{aimMode==='locked'?'마우스 고정됨':aimMode==='armed'?'가장자리 조준 중 · 전투 화면을 클릭하면 고정을 시도해요.':aimMode==='fallback'?'가장자리 조준 중 · 화면 끝에 마우스를 두면 계속 돌아요.':<><kbd>Shift</kbd> 마우스 조준</>}</span><span className="pd-coarse-hint">화면을 끌어 조준하고 탭해서 사용해요.</span><span className="pd-fine-hint"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 이동 <kbd>R</kbd> 달리기</span><span className="pd-fine-hint"><kbd>Space</kbd> 점프 <kbd>Q</kbd> 대시</span><span className="pd-fine-hint"><kbd>F</kbd> 공격 <kbd>H</kbd> 회복</span><span className="pd-escape"><kbd>Esc</kbd> 일시정지</span></div>
    {live&&<div className="pd-touch" aria-label="터치 조작"><div>{controls.map(([code,label,Icon])=><button key={code} type="button" aria-label={label} onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);keys.current.add(code);}} onPointerUp={()=>keys.current.delete(code)} onLostPointerCapture={()=>keys.current.delete(code)} onClick={e=>{if(!e.detail){keys.current.add(code);window.setTimeout(()=>keys.current.delete(code),150);}}}><Icon size={19} className={code==='ArrowRight'?'pd-flip':undefined} aria-hidden="true"/></button>)}</div>
      <div className="pd-touch-actions"><button type="button" className="pd-touch-fire" onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);keys.current.add('HoldFire');act();}} onPointerUp={release} onLostPointerCapture={release} onClick={e=>{if(!e.detail)act();}}>{rifle?<Crosshair size={16} aria-hidden="true"/>:<BallIcon index={info.selected!}/>} {rifle?'공격':'볼 던지기'}</button><button type="button" onPointerDown={e=>{if(e.button===0){e.preventDefault();leap();}}} onClick={e=>{if(!e.detail)leap();}}>점프</button><button type="button" aria-disabled={info.dashIn>0} onPointerDown={e=>{if(e.button===0){e.preventDefault();burst();}}} onClick={e=>{if(!e.detail)burst();}}>대시</button></div></div>}
    </div>
    <aside className="pd-sidebar" aria-label="월드 정보">
      <section className="pd-panel pd-brief"><div className="pd-panel-cap"><Map size={16} aria-hidden="true"/><h2>월드 지도</h2></div><div className="pd-brief-body">
        <div className="pd-realm-status"><b>{rift?'아홉 세계의 균열':r.name}</b><span>{rift?'빅뱅':r.note}</span></div>
        <div className="pd-radar"><Radar map={map} info={info}/><div><Map size={13} aria-hidden="true"/> {rift?'붕괴 지대':r.title}<span><i/> 현재 위치</span></div></div>
        {!rift&&<div className="pd-encounter-count"><span>포획 <b data-testid="caught-count">{info.caught}</b></span><span>격파 <b data-testid="defeated-count">{info.defeated}</b></span></div>}
        <div className="pd-signal-body">{target?<img src={sprite(target.id,target.shiny)} width="45" height="45" alt=""/>:rifle?<Crosshair size={22} aria-hidden="true"/>:<BallIcon index={info.selected!}/>}<div><b>{target?`${target.shiny?'이로치 ':''}${species[target.id-1].name}`:'탐험 소식'}</b><p role="status">{info.notice}</p></div></div>
      </div></section>
      {boss?<RiftBrief boss={boss}/>:<><section className="pd-panel pd-signal"><div className="pd-panel-cap"><Backpack size={16} aria-hidden="true"/><h2>동행 포켓몬</h2><Link to={boxHref}>보관함</Link></div><TeamSlots team={team} boxHref={boxHref} health={info.allies}/></section>
      <details className="pd-panel pd-supply-notes"><summary>볼 보급 확률</summary><p>보급할 때 각각 굴려요. 여러 볼이 당첨되면 가장 희귀한 볼 하나가 들어와요.</p><dl>{[...balls].reverse().map(b=><div key={b.name}><dt>{b.name}</dt><dd>{Math.round(b.chance*100)}%</dd></div>)}</dl></details></>}
    </aside>
  </div>;
}
