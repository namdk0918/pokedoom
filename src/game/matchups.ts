// Non-neutral type matchups from PokéAPI's type_efficacy data.
const chart: readonly (readonly [number[], number[], number[]])[]=[
  [[],[],[]], [[],[6,9],[8]], [[1,6,9,15,17],[3,4,7,14,18],[8]],
  [[2,7,12],[6,9,13],[]], [[12,18],[4,5,6,8],[9]], [[4,6,9,10,13],[7,12],[3]],
  [[3,7,10,15],[2,5,9],[]], [[12,14,17],[2,3,4,8,9,10,18],[]], [[8,14],[17],[1]],
  [[6,15,18],[9,10,11,13],[]], [[7,9,12,15],[6,10,11,16],[]], [[5,6,10],[11,12,16],[]],
  [[5,6,11],[3,4,7,9,10,12,16],[]], [[3,11],[12,13,16],[5]], [[2,4],[9,14],[17]],
  [[3,5,12,16],[9,10,11,15],[]], [[16],[9],[18]], [[8,14],[2,17,18],[]], [[2,16,17],[4,9,10],[]],
];

export function matchup(attack:number,defenders:readonly number[]) {
  const [weak,resist,immune]=chart[attack]??chart[0];
  return defenders.reduce((n,t)=>n*(immune.includes(t)?0:weak.includes(t)?2:resist.includes(t)?.5:1),1);
}
export const matchupLabel=(n:number)=>n===0?'효과 없음':n>1?`효과가 굉장해요 ×${n}`:n<1?`효과가 약해요 ×${n}`:'보통 ×1';
