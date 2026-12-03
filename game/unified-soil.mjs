/** Tilled membership and moisture live inside the farm's single saved snapshot. */
export const soilId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,40}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
export const soilTile=id=>typeof id==='string'&&/^tile-(?:0|[1-9]\d{0,3})-(?:0|[1-9]\d{0,3})$/.test(id);
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===[...keys].sort().join(',');
export function soilIds(soil){return [...soil.tiles,...soil.legacyPlots];}
export function validateUnifiedSoil(soil,plots){
 if(!exact(soil,['schemaVersion','tiles','legacyPlots','watered','legacy'])||soil.schemaVersion!==1||!Array.isArray(soil.tiles)||soil.tiles.length>1000||!soil.tiles.every(soilTile)||!Array.isArray(soil.legacyPlots)||soil.legacyPlots.length>2000||!soil.legacyPlots.every(soilId)||!Array.isArray(soil.watered)||!exact(soil.legacy,['terrain','soil'])||Object.values(soil.legacy).some(v=>v!==null&&typeof v!=='string'))throw new TypeError('Invalid unified soil');
 const ids=soilIds(soil),known=new Set(ids);
 if(known.size!==ids.length||new Set(soil.watered).size!==soil.watered.length||soil.watered.some(id=>!known.has(id))||Object.entries(plots).some(([id,p])=>!known.has(id)||p.wateredToday!==soil.watered.includes(id)))throw new TypeError('Soil and crop water disagree');
 return soil;
}
export function createUnifiedSoil({tiles=[],legacyPlots=[],plots={},terrainRaw=null,soilRaw=null}={}){
 const known=new Set(tiles),legacy=[...new Set([...legacyPlots,...Object.keys(plots)])].filter(id=>!known.has(id));
 const soil={schemaVersion:1,tiles:[...tiles],legacyPlots:legacy,watered:Object.entries(plots).filter(([,p])=>p.wateredToday).map(([id])=>id),legacy:{terrain:terrainRaw,soil:soilRaw}};
 return validateUnifiedSoil(soil,plots);
}
export function createUnifiedSoilStores({store,onCommit=()=>{}}){
 const view=kind=>{const {soil,revision,schemaVersion,sourceRevisions}=store.soilView();return {schemaVersion:1,revision:schemaVersion===5?revision:sourceRevisions[kind],[kind==='terrain'?'tiles':'plots']:[...(kind==='terrain'?soil.tiles:soil.legacyPlots)]};};
 const commit=(command,options,kind)=>{
  const before=store.soilView(),current=view(kind);
  if(options?.expectedRevision!==undefined&&options.expectedRevision!==current.revision)throw Object.assign(Error('土地已变化，请重新读取。'),{code:'REVISION_CONFLICT'});
  onCommit(store.commit(command,{expectedRevision:before.revision,expectedSoilSources:before.soil.legacy}));return view(kind);
 };
 const reclaim=(plotId,options,kind)=>{
  if(!options||!Array.isArray(options.occupiedPlotIds)||!options.occupiedPlotIds.every(soilId)||new Set(options.occupiedPlotIds).size!==options.occupiedPlotIds.length)throw Error('无法确认土地占用。');
  return commit({type:'reclaimSoil',plotId},options,kind);
 };
 return {
  terrain:Object.freeze({load:()=>view('terrain'),till:(id,options)=>commit({type:'tillSoil',plotIds:[id]},options,'terrain'),tillMany:(ids,options)=>commit({type:'tillSoil',plotIds:ids},options,'terrain'),reclaim:(id,options)=>reclaim(id,options,'terrain')}),
  legacy:Object.freeze({load:()=>view('legacy'),preserve:id=>{const result=view('legacy');if(!result.plots.includes(id))throw Error('土地尚未登记。');return result;},reclaim:(id,options)=>reclaim(id,options,'legacy')})
 };
}
