import {enumValue,sourceInteger,sourceBoolean} from './schema-utils.mjs';
export const WildTreeGrowthStage=Object.freeze({Seed:0,Sprout:1,Sapling:2,Bush:3,Tree:5});
export const normalizeWildTreeGrowthStage=value=>value===null?null:enumValue(value,WildTreeGrowthStage,'growth stage');
/** WildTreeChopItemData.IsValidForGrowthStage maps pre-tree stage4 to Bush3. */
export function isValidWildTreeChopStage(data,size,isStump){sourceInteger(size,'size');sourceBoolean(isStump,'isStump');if(size===4)size=3;const min=normalizeWildTreeGrowthStage(data.MinSize??null),max=normalizeWildTreeGrowthStage(data.MaxSize??null),forStump=Object.hasOwn(data,'ForStump')?data.ForStump:false;if(forStump!==null)sourceBoolean(forStump,'ForStump');return !(min!==null&&size<min||max!==null&&size>max||forStump!==null&&forStump!==isStump);}
