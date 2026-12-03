/** Pure local economy rules. Callers own persistence and concurrency control.
 * This module is not connected to health rewards or the live farm save.
 */
import {MARKET_CATALOG} from './market-catalog.mjs';
export {MARKET_CATALOG} from './market-catalog.mjs';
import {marketPurchaseEntry} from './shop-data-host.mjs';

const integer = n => Number.isSafeInteger(n) && n >= 0;
const fail = (code, message) => { const error = new Error(message); error.code = code; throw error; };

/** Return a new snapshot or throw before changing the input. */
export function trade(snapshot, command) {
  if (!snapshot || !integer(snapshot.coins) || !snapshot.inventory || typeof snapshot.inventory !== 'object' || Array.isArray(snapshot.inventory))
    fail('INVALID_STATE', '经营状态无效。');
  if (!command || !['buy','sell'].includes(command.type) || !Object.hasOwn(MARKET_CATALOG, command.item)
      || !Number.isSafeInteger(command.quantity) || command.quantity < 1)
    fail('INVALID_TRADE', '交易参数无效。');
  const {type,item,quantity} = command;
  const price = type==='buy'?marketPurchaseEntry(item)?.Price:MARKET_CATALOG[item].sell;
  if (!integer(price) || !integer(snapshot.inventory[item])) fail('ITEM_UNAVAILABLE', '该物品无法交易。');
  const total = price * quantity;
  if (!Number.isSafeInteger(total)) fail('TRADE_LIMIT', '交易数量过大。');
  const inventory = {...snapshot.inventory};
  let coins = snapshot.coins;
  if (type === 'buy') {
    if (coins < total) fail('INSUFFICIENT_COINS', '经营币不足。');
    if (!Number.isSafeInteger(inventory[item] + quantity)) fail('INVENTORY_LIMIT', '物品数量已达上限。');
    coins -= total; inventory[item] += quantity;
  } else {
    if (inventory[item] < quantity) fail('INSUFFICIENT_ITEMS', '物品数量不足。');
    if (!Number.isSafeInteger(coins + total)) fail('COIN_LIMIT', '经营币数量已达上限。');
    coins += total; inventory[item] -= quantity;
  }
  return {...snapshot, coins, inventory};
}
