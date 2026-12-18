import names from './species.json';
import traits from './traits.json';
import rarity from './rarity.json';

export const TEAM_LIMIT=5;
export const BOX_LIMIT=10;
export const RIFT_TITLE='당뇨병걸린김채민';

export const typeNames=['','노말','격투','비행','독','땅','바위','벌레','고스트','강철','불꽃','물','풀','전기','에스퍼','얼음','드래곤','악','페어리'];
const stat=(value:number,scale:number)=>Math.max(1,Math.min(15,Math.round(value/scale*15)));
export const species=names.map((name,i)=>{
  const [atk,def,spd,primary,secondary]=traits[i];
  return { id:i+1,name,attack:stat(atk,175),defense:stat(def,180),speed:stat(spd,160),type:[primary,secondary].filter(Boolean),types:[primary,secondary].filter(Boolean).map(t=>typeNames[t]),rare:rarity[i]!==0 };
});
export const sprite=(id:number,shiny=false)=>`/monster/${shiny?'shiny/':''}${id}.png`;
export const number=(n:number,width=2)=>String(n).padStart(width,'0');
export type Stats={attack:number;defense:number;speed:number};
export type Encounter={ id:number; shiny:boolean; stats?:Stats };
export type Captured=Encounter&{ key:string; box:number; stats:Stats };
export const statKeys=['attack','defense','speed'] as const;
export function cleanStats(id:number,stats?:Partial<Stats>):Stats {
  const base=species[id-1];
  const value=(k:keyof Stats)=>typeof stats?.[k]==='number'&&Number.isFinite(stats[k])?Math.min(15,Math.max(1,Math.round(stats[k]))):base[k];
  return {attack:value('attack'),defense:value('defense'),speed:value('speed')};
}
export function rollStats(id:number,rng=Math.random):Stats {
  const base=species[id-1],roll=(k:keyof Stats)=>base[k]+Math.floor(rng()*5)-2;
  return cleanStats(id,{attack:roll('attack'),defense:roll('defense'),speed:roll('speed')});
}
export type SkillKind='fire'|'mind'|'steel'|'water'|'leaf'|'spark'|'strike';
export const skills={fire:'화염 방사',mind:'염력 투척',steel:'강철 망치',water:'물의 파동',leaf:'잎날 도약',spark:'전격 돌진',strike:'동료 돌진'} as const;
const elemental: Partial<Record<number,SkillKind>>={9:'steel',10:'fire',11:'water',12:'leaf',13:'spark',14:'mind'};
export function skillFor(id:number):SkillKind {
  return species[id-1].type.map(t=>elemental[t]).find(Boolean)??'strike';
}
const attackTypes={fire:10,mind:14,steel:9,water:11,leaf:12,spark:13} as const;
export function skillType(id:number,kind=skillFor(id)){return kind==='strike'?species[id-1].type[0]:attackTypes[kind];}
