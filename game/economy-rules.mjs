/** Pure local economy rules. Callers own persistence and concurrency control.
 * This module is not connected to health rewards or the live farm save.
 */
export const MARKET_CATALOG = Object.freeze({
  carrot: Object.freeze({name:'胡萝卜', sell: 12}),
  strawberry: Object.freeze({name:'草莓', sell: 18}),
  pumpkin: Object.freeze({name:'南瓜', sell: 24}),
  carrotSeed: Object.freeze({name:'胡萝卜种子', buy: 8}),
  strawberrySeed: Object.freeze({name:'草莓种子', buy: 14}),
  pumpkinSeed: Object.freeze({name:'南瓜种子', buy: 20})
});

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
  const price = MARKET_CATALOG[item][type];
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
