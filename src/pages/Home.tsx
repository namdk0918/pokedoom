import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { Backpack, BookOpen, CloudSun, Crosshair, Flame, Gamepad2, Ghost, Map, Orbit, Palmtree, Snowflake, Trees, Waves, Zap } from 'lucide-react';
import Arena from '../game/Arena';
import Boxes from '../game/Boxes';
import Dex from '../game/Dex';
import { BOX_LIMIT, RIFT_TITLE, species, TEAM_LIMIT, type Encounter } from '../game/monsters';
import { realmIndex, realms, WILD_COUNT } from '../game/realms';
import { loadBook, recordCatch, storeBook } from '../game/save';
import './game.css';

const total=species.length.toLocaleString('ko-KR');
const worldIcons={flame:Flame,waves:Waves,cloud:CloudSun,palm:Palmtree,trees:Trees,orbit:Orbit,ice:Snowflake,zap:Zap,ghost:Ghost};

export default function Home() {
  const [params]=useSearchParams();
  const location=useLocation(),navigate=useNavigate();
  const [book,setBook]=useState(loadBook);
  const bookRef=useRef(book);
  useEffect(()=>storeBook(bookRef.current),[]);
  const riftDialog=useRef<HTMLDialogElement>(null);
  const mode=params.get('view'),isDex=mode==='dex',isBoxes=mode==='boxes';
  const [riftAdmission,setRiftAdmission]=useState(false);
  const isRift=mode==='rift'&&riftAdmission;
  useEffect(()=>{if(mode!=='rift')setRiftAdmission(false);},[mode]);
  const realm=realmIndex(params.get('world'));
  const wave=Number.isInteger(location.state?.wave)&&location.state.wave>1?Math.min(999,location.state.wave):1;
  const realmQuery=realm===0?'':`world=${realms[realm].id}`;
  const battleHref=realmQuery?`/?${realmQuery}`:'/';
  const dexHref=`/?view=dex${realmQuery?`&${realmQuery}`:''}`;
  const boxHref=`/?view=boxes${realmQuery?`&${realmQuery}`:''}`;
  const team=book.team.flatMap(key=>{const p=book.boxes.find(c=>c.key===key);return p?[p]:[];});
  const canRift=team.length===TEAM_LIMIT;
  const update=useCallback((next:ReturnType<typeof loadBook>)=>{bookRef.current=next;storeBook(next);setBook(next);},[]);
  const catchOne=useCallback((e:Encounter)=>{
    const id=typeof crypto.randomUUID==='function'?crypto.randomUUID():`${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const prev=bookRef.current,merged=prev.boxes.some(p=>p.id===e.id);
    update(recordCatch(prev,e,id));return merged;
  },[update]);
  const next=useCallback((value:number)=>{
    if(value>=0&&value<realms.length)void navigate(value?`/?world=${realms[value].id}`:'/',{replace:true,preventScrollReset:true,state:{wave:wave+1}});
  },[navigate,wave]);
  const toggle=(key:string)=>{
    const prev=bookRef.current;
    if(prev.team.includes(key))update({...prev,team:prev.team.filter(k=>k!==key)});
    else if(prev.team.length<TEAM_LIMIT&&prev.boxes.some(p=>p.key===key))update({...prev,team:[...prev.team,key]});
  };
  const move=(key:string,box:number)=>{
    if(!Number.isInteger(box)||box<0||box>=BOX_LIMIT)return;
    const prev=bookRef.current;
    update({...prev,boxes:prev.boxes.map(p=>p.key===key?{...p,box}:p)});
  };
  const release=useCallback((key:string)=>{
    const prev=bookRef.current;
    if(prev.boxes.some(p=>p.key===key))update({...prev,boxes:prev.boxes.filter(p=>p.key!==key),team:prev.team.filter(k=>k!==key)});
  },[update]);
  const lose=useCallback((p:{key:string})=>release(p.key),[release]);
  const winRift=useCallback(()=>{const prev=bookRef.current;if(!prev.riftWon)update({...prev,riftWon:true});},[update]);
  const exitRift=()=>void navigate(battleHref,{replace:true});

  return <div className="pd-app">
    <a className="pd-skip" href="#pokedoom-main">본문으로 건너뛰기</a>
    <header className="pd-header"><div className="pd-wrap pd-header-inner">
      <Link to="/" className="pd-brand" aria-label="포케둠 전투실 홈"><span className="pd-brand-mark" aria-hidden="true"><i/></span><span translate="no">POKÉDOOM<small>포케둠</small></span></Link>
      <nav className="pd-nav" aria-label="게임 메뉴">
        <Link to={battleHref} aria-current={!isDex&&!isBoxes?'page':undefined}><Gamepad2 size={17} aria-hidden="true"/> 전투실</Link>
        <Link to={dexHref} aria-current={isDex?'page':undefined}><BookOpen size={16} aria-hidden="true"/> 전국도감</Link>
        <Link to={boxHref} aria-current={isBoxes?'page':undefined}><Backpack size={16} aria-hidden="true"/> 보관함</Link>
      </nav>
      <Link to={dexHref} className="pd-progress" aria-label={`전국도감 ${book.dex.length}종 포획, 전체 ${total}종`}><Crosshair size={15} aria-hidden="true"/> <b>{book.dex.length.toLocaleString('ko-KR')}</b><span>/ {total}</span></Link>
    </div></header>
    <main id="pokedoom-main" className="pd-wrap pd-main">
      {book.riftWon&&<p className="pd-rift-title"><span>획득 칭호</span> <strong>{RIFT_TITLE}</strong></p>}
      {isDex?<Dex captures={new Set(book.dex)} shiny={new Set(book.shiny)}/>:isBoxes?<Boxes book={book} team={team} boxHref={boxHref} battleHref={battleHref} toggle={toggle} move={move} release={release}/>:isRift?<>
        <section className="pd-rift-intro"><div><Link to={battleHref}>← 전투실</Link><h1>빅뱅</h1><p>아홉 월드가 무너진 자리, 아르세우스가 기다려요.</p></div></section>
        <Arena key="rift" realm={5} team={team} onCatch={catchOne} boxHref={boxHref} wave={1} onNext={next} rift={{exit:exitRift,lose,win:winRift}}/>
      </>:<>
        <section className="pd-intro pd-field-intro"><div>
          <div className="pd-kicker"><span aria-hidden="true"/> 레트로 1인칭 월드 탐험</div>
          <h1 className="pd-title" translate="no" aria-label="포케둠">POKÉ<span>DOOM</span><i aria-hidden="true"/></h1>
          <p>볼을 보급받으며 지역 포켓몬을 상대하고, 다음 랜덤 월드로 돌파하세요.</p>
        </div><div className="pd-manifest" aria-label={`월드당 야생 포켓몬 ${WILD_COUNT}마리`}><div><Map size={16} aria-hidden="true"/> 월드당 야생 포켓몬</div><strong>{WILD_COUNT}<small>마리</small></strong></div></section>
        <nav className="pd-realms" aria-label="탐험 월드 선택">{realms.map((r,i)=>{const Icon=worldIcons[r.glyph];return <Link key={r.id} aria-current={i===realm?'page':undefined} to={i?`/?world=${r.id}`:'/'} style={{'--realm-tint':r.tint,'--realm-accent':r.accent} as CSSProperties}><Icon size={21} aria-hidden="true"/><span><b>{r.name}</b><small>{r.note}</small></span><i aria-hidden="true"/></Link>;})}</nav>
        <div className="pd-rift-gate"><span><b>아르세우스</b><small>{canRift?`동행 ${TEAM_LIMIT}마리 편성 완료 · 입장할 수 있어요.`:`동행 ${team.length} / ${TEAM_LIMIT} · 보관함에서 자리를 모두 채우세요.`}</small></span><button type="button" aria-describedby="pd-rift-gate-note" disabled={!canRift} onClick={()=>riftDialog.current?.showModal()}><Zap size={15} aria-hidden="true"/> 빅뱅</button><span id="pd-rift-gate-note" className="sr-only">동행 포켓몬을 5마리 편성하면 열려요.</span></div>
        <dialog ref={riftDialog} className="pd-dialog" aria-labelledby="pd-rift-title"><h2 id="pd-rift-title">빅뱅을 열까요?</h2><p>아홉 월드가 한 전장으로 합쳐져요. 여기서 쓰러진 동행은 보관함과 편성에서 영구적으로 사라져요. 전국도감 기록은 남아요.</p><div><button type="button" autoFocus onClick={()=>riftDialog.current?.close()}>취소</button><button type="button" className="pd-danger" onClick={()=>{riftDialog.current?.close();if(canRift){setRiftAdmission(true);void navigate(`/?view=rift${realmQuery?`&${realmQuery}`:''}`,{replace:true});}}}>빅뱅 열기</button></div></dialog>
        <Arena key={`${realm}:${wave}`} realm={realm} team={team} onCatch={catchOne} boxHref={boxHref} wave={wave} onNext={next}/>
      </>}
    </main>
    <footer className="pd-wrap pd-footer"><span>비공식 팬 게임 · 포켓몬 정보와 이미지: <a href="https://pokeapi.co/" target="_blank" rel="noreferrer">PokéAPI</a></span><span>도감·보관함·동료 선택은 이 브라우저에 저장돼요.</span></footer>
  </div>;
}
