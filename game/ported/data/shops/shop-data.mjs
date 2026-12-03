import {shape} from '../machines/schema-helpers.mjs';
import {nullableList,sourceBoolean} from '../wild-trees/schema-utils.mjs';
import {normalizeShopItemData} from './shop-item-data.mjs';
import {normalizeShopOwnerData} from './shop-owner-data.mjs';
import {normalizeShopThemeData} from './shop-theme-data.mjs';
import {normalizeStackSizeVisibility} from './stack-size-visibility.mjs';
export function normalizeShopData(input={}){const d=shape(input,{Currency:0,StackSizeVisibility:null,OpenSound:null,PurchaseSound:null,PurchaseRepeatSound:null,PriceModifiers:null,PriceModifierMode:0,Owners:null,VisualTheme:null,SalableItemTags:null,Items:[],CustomFields:null,ApplyProfitMargins:null},{Currency:'int',OpenSound:'string',PurchaseSound:'string',PurchaseRepeatSound:'string',PriceModifiers:'modifiers',PriceModifierMode:'mode',SalableItemTags:'strings',CustomFields:'map'});if(d.StackSizeVisibility!==null)d.StackSizeVisibility=normalizeStackSizeVisibility(d.StackSizeVisibility);if(d.ApplyProfitMargins!==null)sourceBoolean(d.ApplyProfitMargins,'ApplyProfitMargins');d.Owners=nullableList(d.Owners,normalizeShopOwnerData,'Owners');d.VisualTheme=nullableList(d.VisualTheme,normalizeShopThemeData,'VisualTheme');d.Items=nullableList(d.Items,normalizeShopItemData,'Items');return d;}
