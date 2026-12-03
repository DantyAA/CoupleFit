/** ItemQueryContext/ItemQueryResult records, without hidden Game1 globals. */
export function createItemQueryContext({location=null,player=null,rng=null,customFields=null}={},globals={}){return{location:location??globals.location??null,player:player??globals.player??null,rng,queryString:null,parentContext:null,customFields};}
export function createChildItemQueryContext(parent){return{...createItemQueryContext({location:parent?.location??null,player:parent?.player??null,rng:parent?.rng??null}),parentContext:parent??null};}
export function createItemQueryResult(Item,overrides={}){return{Item,OverrideBasePrice:null,OverrideStackSize:null,OverrideShopAvailableStock:null,OverrideTradeItemId:null,OverrideTradeItemAmount:null,SyncStacksWith:null,...overrides};}
/** Flat host adapter keeps the complete source result rather than dropping shop
 * metadata. Consumers must explicitly commit those shop/sync effects themselves. */
export function flattenItemQueryResult(result){return{...result.Item,queryResult:result};}
