import { useSearchParams } from 'react-router';
import { ArrowLeft, ArrowRight, BookOpen, Search } from 'lucide-react';
import { number, species, sprite } from './monsters';
import { matchesRealm, realms } from './realms';

const pageSize=24;
export default function Dex({ captures,shiny }: { captures: Set<number>;shiny:Set<number> }) {
  const [params,setParams]=useSearchParams();
  const term=params.get('q') ?? '', query=term.trim().toLowerCase().replace(/^#/,'');
  const caught=params.get('caught')==='1';
  const matches=species.filter(p=>(!caught || captures.has(p.id)) && (!query || p.name.toLowerCase().includes(query) || number(p.id,4).includes(query)));
  const pages=Math.max(1,Math.ceil(matches.length/pageSize));
  const page=Math.max(1,Math.min(pages,Math.floor(Number(params.get('p'))) || 1));
  function change(key: string,value: string,replace=true) {
    const next=new URLSearchParams(params);
    if(key!=='p')next.delete('p');
    if(value)next.set(key,value);else next.delete(key);
    setParams(next,{replace,preventScrollReset:true,flushSync:true});
  }
  return <section className="pd-dex">
    <div className="pd-intro"><div><div className="pd-kicker"><span aria-hidden="true"/> 포획 기록</div><h1>전국도감</h1><p>1,025종 중 {captures.size.toLocaleString('ko-KR')}종을 포획했어요. 포켓몬마다 타입에 맞는 월드에서 만날 수 있어요.</p></div></div>
    <div className="pd-dex-tools"><label className="pd-search"><Search size={18} aria-hidden="true"/><span className="sr-only">포켓몬 이름 또는 도감 번호</span><input name="q" type="search" autoComplete="off" spellCheck={false} placeholder="피카츄 또는 0025…" value={term} onChange={e=>change('q',e.target.value)}/></label>
      <button type="button" aria-pressed={caught} onClick={()=>change('caught',caught?'':'1',false)}><BookOpen size={17} aria-hidden="true"/> 포획한 종만</button></div>
    <p className="pd-results" role="status">{matches.length.toLocaleString('ko-KR')}종 · {page} / {pages} 페이지</p>
    {matches.length ? <ul className="pd-dex-grid">{matches.slice((page-1)*pageSize,page*pageSize).map(p=><li key={p.id}>
      <article className="pd-dex-card">
        <span className="pd-dex-number">#{number(p.id,4)}</span>{captures.has(p.id)&&<span className="pd-caught">{shiny.has(p.id)?'이로치 포획':'포획 완료'}</span>}
        <img src={sprite(p.id,shiny.has(p.id))} alt="" width="96" height="96" loading="lazy"/><strong>{p.name}</strong><small>{p.types.join(' / ')}</small>
        <div className="pd-dex-stats"><span>공격 {p.attack}</span><span>방어 {p.defense}</span><span>스피드 {p.speed}</span></div>
        <small className="pd-dex-habitat">{p.rare?'전설·환상 · ':''}{realms.filter((_,i)=>matchesRealm(p.type,i)).map(r=>r.name).join(' · ')}</small>
      </article>
    </li>)}</ul> : <div className="pd-empty">{caught && !captures.size ? '아직 포획한 포켓몬이 없어요. 전투실에서 첫 포획에 도전해 보세요.' : '찾는 포켓몬이 없어요. 이름이나 도감 번호를 바꿔 보세요.'}</div>}
    {pages>1 && <nav className="pd-pager" aria-label="도감 페이지"><button type="button" disabled={page===1} onClick={()=>change('p',String(page-1),false)}><ArrowLeft size={16} aria-hidden="true"/> 이전</button><span>{page} / {pages}</span><button type="button" disabled={page===pages} onClick={()=>change('p',String(page+1),false)}>다음 <ArrowRight size={16} aria-hidden="true"/></button></nav>}
  </section>;
}
