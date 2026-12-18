import { Backpack, ChevronLeft, ChevronRight, Play, Sparkles } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { TeamSlots } from './Arena';
import { BOX_LIMIT, number, skillFor, skills, species, sprite, TEAM_LIMIT, type Captured } from './monsters';
import type { RecordBook } from './save';

const pageSize=24;
export default function Boxes({book,team,boxHref,battleHref,toggle,move,release}: {book:RecordBook;team:Captured[];boxHref:string;battleHref:string;toggle:(key:string)=>void;move:(key:string,box:number)=>void;release:(key:string)=>void}) {
  const [params,setParams]=useSearchParams();
  const dialog=useRef<HTMLDialogElement>(null), heading=useRef<HTMLHeadingElement>(null);
  const [notice,setNotice]=useState('');
  const box=Math.max(0,Math.min(BOX_LIMIT-1,(Math.floor(Number(params.get('box'))) || 1)-1));
  const entries=book.boxes.filter(p=>p.box===box),count=Math.max(1,Math.ceil(entries.length/pageSize));
  const page=Math.max(1,Math.min(count,Math.floor(Number(params.get('p'))) || 1));
  const shown=entries.slice((page-1)*pageSize,page*pageSize);
  const selected=entries.find(p=>p.key===params.get('mon'))??shown[0];
  const data=selected?species[selected.id-1]:null,chosen=!!selected&&book.team.includes(selected.key),full=team.length>=TEAM_LIMIT;
  function change(values:Record<string,string>){const next=new URLSearchParams(params);for(const [k,v] of Object.entries(values)){if(v)next.set(k,v);else next.delete(k);}setParams(next,{preventScrollReset:true,flushSync:true});}
  return <section className="pd-dex pd-boxes">
    <div className="pd-intro"><div><div className="pd-kicker"><span aria-hidden="true"/> 개체 보관 및 동료 편성</div><h1 ref={heading} tabIndex={-1}>포켓몬 보관함</h1><p>잡은 포켓몬 {book.boxes.length.toLocaleString('ko-KR')}마리 · 동행 {TEAM_LIMIT}마리를 편성하면 빅뱅이 열려요.</p><p role="status">{notice}</p></div></div>
    <div className="pd-box-layout"><div>
      <nav className="pd-box-tabs" aria-label="보관 박스 선택">{Array.from({length:BOX_LIMIT},(_,i)=><button key={i} type="button" aria-pressed={box===i} onClick={()=>change({box:String(i+1),p:'',mon:''})}>{i+1}번 박스 <span>{book.boxes.filter(p=>p.box===i).length}</span></button>)}</nav>
      {!entries.length?<div className="pd-empty pd-box-empty"><Backpack size={26} aria-hidden="true"/><h2>아직 비어 있는 박스예요</h2><p>새로 포획한 개체는 빈 박스에 들어와요. 예전 기록은 전국도감에서 볼 수 있어요.</p><Link to={battleHref}>탐험하러 가기 <Play size={13} aria-hidden="true"/></Link></div>:
        <ul className="pd-box-grid">{shown.map((p,i)=>{const mon=species[p.id-1];return <li key={p.key}><button type="button" aria-pressed={selected?.key===p.key} aria-label={`${p.shiny?'이로치 ':''}${mon.name}, 박스 ${box+1}의 ${number((page-1)*pageSize+i+1)}번`} onClick={()=>change({mon:p.key})}>
          <span className="pd-dex-number">#{number(p.id,4)}</span>{p.shiny&&<Sparkles size={13} className="pd-box-star" aria-label="이로치"/>}
          <img src={sprite(p.id,p.shiny)} alt="" width="76" height="76" loading="lazy"/><b>{mon.name}</b><small>{book.team.includes(p.key)?'동행 중':mon.types.join(' / ')}</small>
        </button></li>;})}</ul>}
      {count>1&&<nav className="pd-pager" aria-label="박스 페이지"><button type="button" disabled={page===1} onClick={()=>change({p:String(page-1),mon:''})}><ChevronLeft size={16}/> 이전</button><span>{page} / {count}</span><button type="button" disabled={page===count} onClick={()=>change({p:String(page+1),mon:''})}>다음 <ChevronRight size={16}/></button></nav>}
    </div><aside className="pd-sidebar" aria-label="동료와 선택한 포켓몬">
      <section className="pd-panel pd-signal"><div className="pd-panel-cap"><Backpack size={16} aria-hidden="true"/><h2>동행 중 {team.length} / {TEAM_LIMIT}</h2></div><TeamSlots team={team} boxHref={boxHref}/></section>
      {selected&&data&&<section className="pd-panel pd-box-detail"><div className="pd-panel-cap"><h2>개체 정보</h2>{selected.shiny&&<span className="pd-box-star"><Sparkles size={14}/> 이로치</span>}</div><div className="pd-detail-body">
        <div className="pd-detail-name"><img src={sprite(selected.id,selected.shiny)} alt="" width="75" height="75"/><div><h3>{data.name}</h3><p>#{number(data.id,4)} · {data.types.join(' / ')}</p></div></div>
        <dl>{[['공격',selected.stats.attack],['방어',selected.stats.defense],['스피드',selected.stats.speed]].map(([k,v])=><div key={k}><dt>{k}</dt><dd><meter min={0} max={15} value={Number(v)} aria-label={`${k} ${v}/15`}/><b>{v}/15</b></dd></div>)}</dl>
        <p className="pd-detail-skill"><Sparkles size={14} aria-hidden="true"/> 자동 스킬: <b>{skills[skillFor(selected.id)]}</b></p>
        <button type="button" className="pd-team-toggle" aria-pressed={chosen} disabled={!chosen&&full} onClick={()=>toggle(selected.key)}>{chosen?'동행 해제':full?`동료 ${TEAM_LIMIT}마리가 모두 찼어요`:'동료로 선택'}</button>
        <label className="pd-move-box">다른 박스로 이동<select value={selected.box} onChange={e=>{const next=Number(e.target.value);move(selected.key,next);change({box:String(next+1),p:'',mon:selected.key});}}>{Array.from({length:BOX_LIMIT},(_,i)=><option key={i} value={i}>{i+1}번 박스</option>)}</select></label>
         <button type="button" className="pd-release" onClick={()=>dialog.current?.showModal()}>놓아주기</button>
         <dialog ref={dialog} className="pd-dialog" aria-labelledby="pd-release-title"><h2 id="pd-release-title">{selected.shiny?'이로치 ':''}{data.name} 놓아주기</h2><p>이 개체가 보관함{chosen?'과 동행 편성':''}에서 영구적으로 사라져요. 전국도감 기록은 남아요.</p><div><button type="button" autoFocus onClick={()=>dialog.current?.close()}>취소</button><button type="button" className="pd-danger" onClick={()=>{dialog.current?.close();release(selected.key);setNotice(`${data.name}을(를) 놓아줬어요.`);heading.current?.focus();}}>놓아주기</button></div></dialog>
      </div></section>}
    </aside></div>
  </section>;
}
