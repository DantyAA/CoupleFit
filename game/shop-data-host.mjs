/** Existing market data only. Purchase and sale remain one existing coin wallet. */
import {MARKET_CATALOG} from './market-catalog.mjs';
import {normalizeShopData} from './ported/data/shops/shop-data.mjs';
export function existingMarketShopData(){return normalizeShopData({Currency:0,Items:Object.entries(MARKET_CATALOG).filter(([,v])=>Number.isSafeInteger(v.buy)&&v.buy>=0).map(([id,v])=>({Id:id,ItemId:id,Price:v.buy,AvailableStock:-1,CustomFields:{'couplefit.origin':'MARKET_CATALOG'}})),CustomFields:{'couplefit.currency':'existing-farm-coins','couplefit.artAvailable':'false'}});}
export function marketPurchaseEntry(itemId){return existingMarketShopData().Items.find(i=>i.ItemId===itemId)??null;}
