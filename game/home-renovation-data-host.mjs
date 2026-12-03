import {normalizeHomeRenovation} from './ported/data/home-renovations/home-renovation.mjs';
const fail=code=>{const e=new Error(code);e.code=code;throw e;};
/** Existing own rectangular footprint only. Price is NOT its material cost. */
export function houseDesignRenovationData(design){return normalizeHomeRenovation({AnimationType:'build',CheckForObstructions:true,Requirements:[],RenovateActions:[],RectGroups:[{Rects:[{X:0,Y:0,Width:design.width,Height:design.depth}]}],CustomFields:{'couplefit.origin':'house-design','couplefit.materialCostExternal':'true','couplefit.sourceRoomActionsAvailable':'false'}});}
export function houseRenovationArea(design){const rect=houseDesignRenovationData(design).RectGroups[0].Rects[0];return rect.Width*rect.Height;}
const int=value=>{if(typeof value!=='string'||!/^\s*[+-]?\d+\s*$/.test(value))fail('RENOVATION_INT_REQUIRED');const n=Number(value);if(!Number.isInteger(n)||n< -2147483648||n>2147483647)fail('RENOVATION_INT_REQUIRED');return n;};
/** Source GetAvailableRenovations requirements. No C# reflection or mail store is fabricated. */
export function checkRenovationRequirements(input,{readValue,hasOrWillReceiveMail}={}){
 const d=normalizeHomeRenovation(input);if(d.Requirements===null)fail('RENOVATION_REQUIREMENTS_REQUIRED');
 for(const r of d.Requirements){if(r.Type==='Value'){if(typeof readValue!=='function')fail('RENOVATION_VALUE_ADAPTER_REQUIRED');const negate=r.Value?.startsWith('!'),expected=int(negate?r.Value.slice(1):r.Value),actual=readValue(r.Key);if(!Number.isInteger(actual)||((actual===expected)!==!negate))return false;}
 else if(r.Type==='Mail'){if(typeof hasOrWillReceiveMail!=='function')fail('RENOVATION_MAIL_ADAPTER_REQUIRED');const present=hasOrWillReceiveMail(r.Key);if(typeof present!=='boolean')fail('RENOVATION_MAIL_BOOLEAN_REQUIRED');if(present!==(r.Value==='1'))return false;}
 else fail('RENOVATION_REQUIREMENT_TYPE_UNSUPPORTED');}return true;
}
/** Atomic host plans only; no callback is run mid-plan. Host must validate
 * clearance, apply all actions + existing material debit in the same snapshot. */
export function renovationActionPlan(input,index){const d=normalizeHomeRenovation(input);if(!Number.isInteger(index)||index<0||index>2147483647)fail('RENOVATION_SELECTION_REQUIRED');if(d.RenovateActions===null)fail('RENOVATION_ACTIONS_REQUIRED');return d.RenovateActions.map(r=>{if(r.Type==='Value')return{type:'setValue',key:r.Key,value:r.Value==='selected'?index:int(r.Value)};if(r.Type==='Mail')return{type:r.Value==='0'?'removeMail':'addMail',key:r.Key};return fail('RENOVATION_ACTION_TYPE_UNSUPPORTED');});}
