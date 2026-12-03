/** Existing market data only. Purchase and sale remain one existing coin wallet. */
import {MARKET_CATALOG} from './market-catalog.mjs';
import {normalizeShopData} from './ported/data/shops/shop-data.mjs';
export function existingMarketShopData(){return normalizeShopData({Currency:0,Items:Object.entries(MARKET_CATALOG).filter(([,v])=>Number.isSafeInteger(v.buy)&&v.buy>=0).map(([id,v])=>({Id:id,ItemId:id,Price:v.buy,AvailableStock:-1,CustomFields:{'couplefit.origin':'MARKET_CATALOG'}})),CustomFields:{'couplefit.currency':'existing-farm-coins','couplefit.artAvailable':'false'}});}
export function marketPurchaseEntry(itemId,context={}){const stock=existingMarketStock(context).find(row=>row.item.itemId===itemId);return stock?{...stock.entry,Price:stock.price,AvailableStock:stock.availableStock,stock}:null;}

import {getShopStock} from './ported/shops/shop-builder.mjs';
import {resolveItems} from './ported/items/item-query-string.mjs';
import {applySpawnItemFields} from './ported/items/item-query-resolver.mjs';
/** Existing real seed stock now follows ShopBuilder base price then both modifier
 * lists. Caller may provide actual query/condition/RNG/world adapters. */
export function existingMarketStock(context={}){
 const shop=context.shop??existingMarketShopData();
 const createItem=id=>{const key=id.startsWith('(O)')?id.slice(3):id,entry=MARKET_CATALOG[key];return entry?{itemId:key,qualifiedItemId:`(O)${key}`,count:1,quality:0,objectType:true,maxStack:999,name:entry.name}:null;};
 return getShopStock('couplefit.market',shop,{...context,createItem,appliesProfitMargins:context.appliesProfitMargins??(()=>false),resolveEntries:context.resolveEntries??((entry,options)=>{if(entry.RandomItemId?.length){const e=new Error('MARKET_RANDOM_ENTRY_PROVIDER_REQUIRED');e.code=e.message;throw e;}return resolveItems(entry.ItemId,{...context,createItem},{mode:'All',perItemCondition:entry.PerItemCondition,maxItems:entry.MaxItems,...options}).map(item=>({item:applySpawnItemFields(item,entry,{...context,createItem})}));})});
}
