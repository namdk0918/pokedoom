import { ArrowUp, Backpack, Sparkles } from 'lucide-react';
import { attackHints } from './boss';
import { matchup } from './matchups';
import { species, sprite, typeNames } from './monsters';
import type { Snapshot } from './world';

type BossInfo=NonNullable<Snapshot['boss']>;

export function RiftStatus({boss}:{boss:BossInfo}) {
  return <>
    {boss.attack&&<div className={`pd-rift-cast pd-rift-cast-${boss.phase}`}><div role="status"><strong>{boss.attackName}</strong><span>{boss.safe?.inside?'안전지대 안이에요.':boss.between?'두 번째 붕괴가 다가와요.':boss.phase==='warning'?attackHints[boss.attack]:'공격 발동'}</span></div>{boss.eta>0&&!boss.between&&<small aria-hidden="true">{boss.eta.toFixed(1)}초</small>}</div>}
    {boss.safe&&!boss.safe.inside&&<div className="pd-rift-direction" aria-hidden="true"><ArrowUp size={18} style={{transform:`rotate(${boss.safe.direction}rad)`}}/></div>}
    <div className="pd-boss-health"><div><strong>아르세우스</strong><span>{boss.stage===2?'격화 · ':''}{typeNames[boss.plate.type]} 타입</span><b>{boss.hp} / {boss.max}</b></div><meter min={0} max={boss.max} value={boss.hp} aria-label="아르세우스 체력"/></div>
  </>;
}

export function RiftBrief({boss}:{boss:BossInfo}) {
  const weak=typeNames.filter((_,i)=>i>0&&matchup(i,[boss.plate.type])>1);
  const resist=typeNames.filter((_,i)=>i>0&&matchup(i,[boss.plate.type])===.5);
  const immune=typeNames.filter((_,i)=>i>0&&matchup(i,[boss.plate.type])===0);
  return <>
    <section className="pd-panel pd-rift-plate" aria-label="아르세우스 타입 상성"><div className="pd-panel-cap"><Sparkles size={16} aria-hidden="true"/><h2>{boss.plate.name}</h2></div><dl><div><dt>약점 ×2</dt><dd>{weak.join(' · ')||'없음'}</dd></div><div><dt>저항 ×½</dt><dd>{resist.join(' · ')||'없음'}</dd></div><div><dt>무효 ×0</dt><dd>{immune.join(' · ')||'없음'}</dd></div></dl></section>
    <section className="pd-panel pd-rift-party"><div className="pd-panel-cap"><Backpack size={16} aria-hidden="true"/><h2>동행 포켓몬</h2></div>
      {boss.allies.length>0?<ul>{boss.allies.map(({pet,hp,max})=><li key={pet.key}><img src={sprite(pet.id,pet.shiny)} width="38" height="38" alt=""/><div><b>{species[pet.id-1].name}</b><meter min={0} max={max} value={hp} aria-label={`${species[pet.id-1].name} 체력 ${hp}/${max}`}/></div><small>{hp}/{max}</small></li>)}</ul>:<p>남아 있는 동행이 없어요.</p>}
      {boss.lost.length>0&&<p role="status">보관함에서 사라짐: {boss.lost.join(', ')}</p>}
    </section>
  </>;
}
