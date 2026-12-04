import {PLACEABLE_KIT_COSTS} from './placeable-kit-costs.mjs';
/** CoupleFit-owned instant construction recipe, not a source-game catalog.
 * Existing multi-day workshop recipes retain their processing requirements. */
import {createRecipeDefinition} from './ported/crafting/crafting-recipe.mjs';
export const STORAGE_CHEST_KIT_ID='(BC)storage_chest_kit';
export const WORKBENCH_CRAFTABLES=Object.freeze({storage_chest_kit:Object.freeze({name:'橡木储物箱套件',physicalPlacement:true}),river_trap:Object.freeze({name:'柳编鱼笼',physicalPlacement:true}),world_sign:Object.freeze({name:'庭院标牌',physicalPlacement:true})});
const descriptions={storage_chest_kit:'将4份枯木制成一个可自由摆放的36格储物箱。',river_trap:'将4份枯木和2份野草纤维编成鱼笼，在池塘摆放后投饵捕鱼。',world_sign:'将2份枯木制成庭院标牌，摆放后可展示自己拥有的物品图案。'};
export const WORKBENCH_RECIPE_CATALOG=Object.freeze(Object.entries(WORKBENCH_CRAFTABLES).map(([id,spec])=>({id,recipe:createRecipeDefinition({name:id,displayName:spec.name,description:descriptions[id],ingredients:Object.entries(PLACEABLE_KIT_COSTS[id]).map(([item,n])=>['(O)'+item,n]),outputs:[id],numberProducedPerCraft:1,bigCraftable:true})})));
