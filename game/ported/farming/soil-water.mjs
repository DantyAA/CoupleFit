/** HoeDirt.isWatered / needsWatering / dayUpdate water-state core.
 * Rain is supplied by the world after the overnight crop step. Fertilizer and
 * paddy eligibility are host inputs, never inferred from health or real time.
 */
export function isSoilWatered(state){if(![0,1,2].includes(state))throw new TypeError('Invalid soil state');return state===1;}
export function soilNeedsWatering({hasCrop,ready=false,regrows=false,needsWater=true}){
 if([hasCrop,ready,regrows,needsWater].some(v=>typeof v!=='boolean'))throw new TypeError('Invalid soil crop context');
 return hasCrop&&(!ready||regrows)&&needsWater;
}
export function overnightSoilWater(state,{paddy=false,retentionChance=0,rng}={}){
 isSoilWatered(state);
 if(typeof paddy!=='boolean'||!Number.isFinite(retentionChance)||retentionChance<0||retentionChance>1)throw new TypeError('Invalid soil day context');
 if(paddy)return state===0?1:state;
 let retained=retentionChance===1;
 if(retentionChance>0&&retentionChance<1){if(typeof rng!=='function')throw new TypeError('Soil retention needs random source');const roll=rng();if(!Number.isFinite(roll)||roll<0||roll>=1)throw new TypeError('Invalid soil random value');retained=roll<retentionChance;}
 return retained?state:0;
}
