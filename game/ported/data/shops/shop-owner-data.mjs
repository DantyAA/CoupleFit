import {shape} from '../machines/schema-helpers.mjs';
import {nullableList} from '../wild-trees/schema-utils.mjs';
import {normalizeShopDialogueData} from './shop-dialogue-data.mjs';
import {ShopOwnerType} from './shop-owner-type.mjs';
/** Preserve backing Id=null; computed getter is shopOwnerId. Type is not serialized. */
export function normalizeShopOwnerData(input={}){const d=shape(input,{Condition:null,Portrait:null,Dialogues:null,RandomizeDialogueOnOpen:true,ClosedMessage:null,Id:null,Name:null},{Condition:'string',Portrait:'string',RandomizeDialogueOnOpen:'bool',ClosedMessage:'string',Id:'string',Name:'string'});d.Dialogues=nullableList(d.Dialogues,normalizeShopDialogueData,'Dialogues');const named=typeof d.Name==='string'?Object.keys(ShopOwnerType).find(k=>k.toLowerCase()===d.Name.trim().toLowerCase()):null;const numeric=typeof d.Name==='string'&&/^\s*[+-]?\d+\s*$/.test(d.Name)?Number(d.Name):NaN;const parts=typeof d.Name==='string'?d.Name.split(',').map(v=>Object.keys(ShopOwnerType).find(k=>k.toLowerCase()===v.trim().toLowerCase())):[];const combined=parts.length&&parts.every(Boolean)?parts.reduce((n,k)=>n|ShopOwnerType[k],0):NaN;const canonical=named??Object.keys(ShopOwnerType).find(k=>ShopOwnerType[k]===(Number.isNaN(numeric)?combined:numeric));if(canonical)d.Name=canonical;return d;}
export const shopOwnerId=d=>d.Id??d.Name;
export const shopOwnerType=d=>Object.hasOwn(ShopOwnerType,d.Name)?ShopOwnerType[d.Name]:ShopOwnerType.NamedNpc;
export function shopOwnerIsValid(d,npcName){const type=shopOwnerType(d),empty=npcName===null||npcName===undefined||typeof npcName==='string'&&npcName.trim()==='';return type===2||type===1&&!empty||type===3&&empty||type===0&&d.Name===npcName;}
