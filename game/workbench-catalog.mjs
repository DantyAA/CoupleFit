/** CoupleFit-owned instant construction recipe, not a source-game catalog.
 * Existing multi-day workshop recipes retain their processing requirements. */
import {createRecipeDefinition} from './ported/crafting/crafting-recipe.mjs';
export const STORAGE_CHEST_KIT_ID='(BC)storage_chest_kit';
export const WORKBENCH_CRAFTABLES=Object.freeze({storage_chest_kit:Object.freeze({name:'橡木储物箱套件',physicalPlacement:true}),river_trap:Object.freeze({name:'柳编鱼笼',physicalPlacement:true}),world_sign:Object.freeze({name:'庭院标牌',physicalPlacement:true})});
export const WORKBENCH_RECIPE_CATALOG=Object.freeze([{id:'storage_chest_kit',recipe:createRecipeDefinition({name:'storage_chest_kit',displayName:'橡木储物箱套件',description:'将4份枯木制成一个可自由摆放的36格储物箱。',ingredients:[['(O)driftwood',4]],outputs:['storage_chest_kit'],numberProducedPerCraft:1,bigCraftable:true})}]);
