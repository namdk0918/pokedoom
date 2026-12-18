import { BOX_LIMIT, cleanStats, rollStats, species, TEAM_LIMIT, type Captured, type Encounter, type Stats } from './monsters';

const legacyKey='pokedoom:captures:v1', previousKey='pokedoom:fieldbook:v2', saveKey='pokedoom:fieldbook:v3';
export type RecordBook={ dex:number[]; shiny:number[]; boxes:Captured[]; team:string[]; riftWon?:true };
const validId=(id:unknown):id is number=>typeof id==='number' && Number.isInteger(id) && id>=1 && id<=species.length;
type EarlierCapture=Omit<Captured,'stats'>&{stats?:Partial<Stats>};
const validEntry=(p:unknown):p is EarlierCapture=>{
  if(typeof p!=='object'||!p)return false;
  const c=p as Captured;
  return typeof c.key==='string' && validId(c.id) && typeof c.shiny==='boolean' && Number.isInteger(c.box) && c.box>=0 && c.box<BOX_LIMIT;
};
const mergeStats=(a:Stats,b:Stats):Stats=>({attack:Math.max(a.attack,b.attack),defense:Math.max(a.defense,b.defense),speed:Math.max(a.speed,b.speed)});
export function consolidate(entries:EarlierCapture[],party:string[]){
  const bySpecies=new Map<number,Captured>(),aliases=new Map<string,number>(),priority=new Map([...new Set(party)].map((key,i)=>[key,i]));
  for(const c of entries){
    const stats=cleanStats(c.id,c.stats),prior=bySpecies.get(c.id);
    aliases.set(c.key,c.id);
    if(!prior){bySpecies.set(c.id,{...c,stats});continue;}
    const anchor=(priority.get(c.key)??Infinity)<(priority.get(prior.key)??Infinity)?c:prior;
    bySpecies.set(c.id,{...anchor,shiny:prior.shiny||c.shiny,stats:mergeStats(prior.stats,stats)});
  }
  const team=[...new Set(party.flatMap(key=>{const id=aliases.get(key),p=id?bySpecies.get(id):undefined;return p?[p.key]:[];}))].slice(0,TEAM_LIMIT);
  return {boxes:[...bySpecies.values()],team};
}
function readKey(key:string){
  try{return JSON.parse(localStorage.getItem(key)??'null');}catch{return null;}
}
export function loadBook():RecordBook {
  const raw=readKey(saveKey)??readKey(previousKey);
  const legacy=readKey(legacyKey);
  const {boxes,team}=consolidate(Array.isArray(raw?.boxes)?raw.boxes.filter(validEntry):[],Array.isArray(raw?.team)?raw.team.filter((k:unknown)=>typeof k==='string'):[]);
  const dex=[...new Set<number>([...(Array.isArray(legacy)?legacy.filter(validId):[]),...(Array.isArray(raw?.dex)?raw.dex.filter(validId):[]),...boxes.map(c=>c.id)])];
  const shiny=[...new Set<number>([...(Array.isArray(raw?.shiny)?raw.shiny.filter(validId):[]),...boxes.filter(p=>p.shiny).map(p=>p.id)])];
  return {dex,shiny,boxes,team,...(raw?.riftWon===true?{riftWon:true as const}:{})};
}
export function storeBook(book:RecordBook) {
  try { localStorage.setItem(saveKey,JSON.stringify(book)); } catch { /* Progress remains available in this session. */ }
}
export function recordCatch(book:RecordBook,e:Encounter,key:string):RecordBook {
  const prior=book.boxes.find(p=>p.id===e.id),stats=e.stats?cleanStats(e.id,e.stats):rollStats(e.id);
  const dex=book.dex.includes(e.id)?book.dex:[...book.dex,e.id],shiny=e.shiny&&!book.shiny.includes(e.id)?[...book.shiny,e.id]:book.shiny;
  if(prior)return {...book,dex,shiny,boxes:book.boxes.map(p=>p===prior?{...p,shiny:p.shiny||e.shiny,stats:mergeStats(p.stats,stats)}:p)};
  const counts=Array<number>(BOX_LIMIT).fill(0); for(const p of book.boxes)counts[p.box]++;
  const block=Math.min(...counts.map(n=>Math.floor(n/24)));
  const box=counts.findIndex(n=>n<(block+1)*24);
  const captured={...e,key,box,stats};
  return {...book,dex,shiny,boxes:[...book.boxes,captured]};
}
