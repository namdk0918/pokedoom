export const realms = [
  { id:'inferno', name:'지옥', title:'잿빛 분화구', note:'불꽃 · 바위 · 땅', types:[10,6,5], glyph:'flame', hue:14, accent:'#ffad67', wall:['#391e2d','#b3483d','#f07243'], sky:['#311728','#994533','#f68b52'], floor:['#2b1823','#774039'], prop:'현무암', tint:'#663136' },
  { id:'ocean', name:'바다', title:'푸른 해저 동굴', note:'물 · 얼음', types:[11,15], glyph:'waves', hue:190, accent:'#6ee7ed', wall:['#163d4c','#357b87','#66c7ca'], sky:['#072942','#0a718b','#64b7b6'], floor:['#082531','#22637a'], prop:'산호 덩어리', tint:'#24586d' },
  { id:'heaven', name:'천국', title:'구름 위 신전', note:'비행 · 페어리 · 노말', types:[3,18,1], glyph:'cloud', hue:253, accent:'#ffdf87', wall:['#635587','#b6a9d7','#f3dba8'], sky:['#47447d','#957bb7','#f6bdaf'], floor:['#51466d','#af98b5'], prop:'대리석 장식', tint:'#574878' },
  { id:'hawaii', name:'하와이', title:'노을빛 해변', note:'풀 · 물 · 격투', types:[12,11,2], glyph:'palm', hue:32, accent:'#ffcb81', wall:['#614252','#ac755d','#e6a872'], sky:['#55406c','#e38075','#ffbc7e'], floor:['#63424c','#b28160'], prop:'해변 바위', tint:'#82534c' },
  { id:'jungle', name:'정글', title:'초록빛 고대 유적', note:'풀 · 벌레 · 독', types:[12,7,4], glyph:'trees', hue:128, accent:'#bde884', wall:['#193c33','#437052','#91a860'], sky:['#122f30','#416956','#9ca76b'], floor:['#192e29','#48614a'], prop:'이끼 기둥', tint:'#355644' },
  { id:'orbit', name:'우주', title:'궤도 관측 정거장', note:'에스퍼 · 강철 · 드래곤', types:[14,9,16], glyph:'orbit', hue:226, accent:'#a3cbff', wall:['#1b2445','#465b83','#98c9f6'], sky:['#0c1330','#262850','#535e91'], floor:['#141c39','#3d507d'], prop:'관측 모듈', tint:'#3b4679' },
  { id:'glacier', name:'빙하', title:'수정빙 동굴', note:'얼음 · 바위', types:[15,6], glyph:'ice', hue:204, accent:'#c7f2ff', wall:['#203957','#5586ab','#c5f1f7'], sky:['#172538','#5384a4','#a6d5dd'], floor:['#263e60','#6d9db8'], prop:'얼음 결정', tint:'#385d77' },
  { id:'neon', name:'번개 도시', title:'비 내리는 전력 거리', note:'전기 · 강철 · 격투', types:[13,9,2], glyph:'zap', hue:287, accent:'#ff9ce4', wall:['#291a3d','#604477','#df7ec5'], sky:['#161629','#563459','#76558e'], floor:['#211932','#51456a'], prop:'전력 단말기', tint:'#6b416d' },
  { id:'haunt', name:'유령 폐허', title:'안개 속 달빛 회랑', note:'고스트 · 악 · 독', types:[8,17,4], glyph:'ghost', hue:268, accent:'#d9afff', wall:['#292237','#655576','#b393c8'], sky:['#181629','#3d324f','#7b6990'], floor:['#262131','#584b64'], prop:'폐허 석상', tint:'#584667' },
] as const;

export type Realm = typeof realms[number];
export const realmIndex = (value: string | null) => Math.max(0,realms.findIndex(r=>r.id===value));
export const WILD_COUNT = 70;
const mw=35, mh=27;
const masonry = [
  [[7,1,1,6],[8,7,6,1],[11,10,1,8],[2,13,6,2],[3,20,9,1],[15,3,9,1],[17,4,1,10],[22,7,3,2],[23,11,6,1],[28,2,1,7],[30,12,4,2],[15,16,7,2],[20,18,1,5],[25,17,7,1],[26,21,2,4],[8,24,11,1],[32,21,2,3]],
  [[6,1,2,5],[4,7,7,1],[9,10,2,6],[2,17,5,3],[8,21,8,1],[14,2,7,2],[16,5,1,7],[13,13,9,2],[20,5,8,1],[23,9,2,7],[27,2,2,5],[29,8,1,8],[18,18,3,5],[23,19,9,2],[25,24,6,1],[32,2,1,11]],
  [[7,1,1,6],[8,8,6,1],[5,10,2,2],[12,3,10,1],[14,5,1,6],[18,7,2,2],[22,4,1,7],[26,2,1,8],[29,5,4,2],[29,10,1,6],[19,12,6,2],[7,13,1,9],[11,14,5,2],[16,17,1,7],[20,19,2,2],[24,17,8,1],[28,21,1,5],[4,24,9,1]],
  [[6,1,1,4],[8,7,6,2],[13,3,1,5],[4,10,3,3],[8,14,1,8],[3,20,5,1],[12,17,8,1],[16,2,8,1],[18,5,1,8],[21,10,9,2],[25,3,1,5],[29,1,2,5],[32,6,1,10],[25,14,2,7],[19,22,7,1],[30,22,1,4]],
  [[6,1,2,5],[8,7,7,2],[5,11,2,8],[10,12,7,1],[11,15,1,6],[6,22,6,1],[14,1,1,5],[18,4,5,2],[20,7,1,6],[24,2,2,5],[28,8,5,1],[29,12,1,7],[23,11,3,3],[19,16,7,1],[17,18,2,6],[24,20,1,5],[28,23,6,1]],
  [[10,1,2,7],[10,11,2,7],[4,11,2,4],[4,18,2,7],[10,22,7,2],[16,3,2,14],[21,5,2,16],[26,2,2,7],[26,13,2,8],[30,8,3,2],[31,18,3,2],[23,24,8,1]],
  [[5,1,4,2],[11,5,2,7],[16,2,7,3],[19,7,2,5],[25,2,3,3],[28,6,2,7],[24,10,3,3],[3,12,5,2],[8,15,2,8],[2,21,3,2],[13,14,4,2],[15,18,2,5],[22,15,2,9],[27,19,6,2],[30,13,3,2]],
  [[8,1,2,3],[13,1,4,7],[20,1,2,6],[26,2,6,3],[8,10,9,2],[4,14,2,9],[9,16,5,6],[17,16,3,9],[21,10,3,4],[26,8,5,5],[29,16,3,6],[22,22,6,2],[24,17,2,2]],
  [[4,1,6,2],[10,6,1,6],[14,2,2,7],[19,1,3,4],[20,8,2,7],[25,2,6,2],[27,6,2,6],[32,9,2,7],[8,14,5,2],[3,11,2,9],[10,20,1,6],[15,13,2,6],[15,22,6,1],[23,16,3,7],[29,18,2,6]],
];

export type Point = { x:number; y:number };
export const spawn = { x:2.15,y:5.5 };
export const opening: readonly Point[]=[{x:5.4,y:5.5},{x:6.3,y:3.65},{x:6.65,y:6.8},{x:8.8,y:5.85}];
export function nextRealm(current:number,rng=Math.random) {
  const i=Math.floor(rng()*(realms.length-1));
  return i>=current?i+1:i;
}
export const matchesRealm=(type:number[],index:number)=>realms[index].types.some(t=>type.includes(t));
export function buildMap(realm:number) {
  const map=Array.from({length:mh},(_,y)=>Array.from({length:mw},(_,x)=>Number(x===0||y===0||x===mw-1||y===mh-1)));
  for(const [x,y,w,h] of masonry[realm]) for(let row=y;row<y+h;row++) for(let col=x;col<x+w;col++) map[row][col]=2+(x+y+realm)%2;
  for(let y=3;y<=7;y++)for(let x=1;x<=9;x++)map[y][x]=0;
  return map.map(row=>row.join(''));
}

const fragments=[0,1,6,4,5,7,3,8,2];
export const riftSpawn={x:12.65,y:18.5};
export const riftCenter={x:18.5,y:18.5};
export const riftRegion=(x:number,y:number)=>fragments[Math.min(2,Math.max(0,Math.floor(y/12)))*3+Math.min(2,Math.max(0,Math.floor(x/12)))];
export function buildRiftMap(){
  const maps=realms.map((_,i)=>buildMap(i));
  return Array.from({length:37},(_,y)=>Array.from({length:37},(_,x)=>{
    if(x===0||x===36||y===0||y===36)return '1';
    // Open seams and crossings stitch the nine original layouts to the central arena.
    if(Math.hypot(x+.5-riftCenter.x,y+.5-riftCenter.y)<8||y===18||x===18||x%12<2||y%12<2)return '0';
    const original=maps[riftRegion(x,y)];
    return original[2+(y%12)*2][2+(x%12)*2];
  }).join(''));
}

export const solid=(map:string[],x:number,y:number)=>map[Math.floor(y)]?.[Math.floor(x)]!=='0';
export function flood(map:string[],start:Point) {
  const width=map[0].length,height=map.length, dirs=[1,-1,width,-width];
  const first=Math.floor(start.y)*width+Math.floor(start.x);
  const paths=new Int16Array(width*height).fill(-1); paths[first]=first;
  const queue=[first];
  for(let i=0;i<queue.length;i++)for(const d of dirs){
    const n=queue[i]+d;
    if(n>=0&&n<paths.length&&paths[n]===-1&&!solid(map,n%width,Math.floor(n/width))){paths[n]=queue[i];queue.push(n);}
  }
  return {paths,queue};
}
