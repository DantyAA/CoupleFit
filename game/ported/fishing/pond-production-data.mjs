export const POND_ROE_ITEM_ID = 'pond_roe';

const disabled = Object.freeze([]);
const roeRules = Object.freeze([
  Object.freeze({species:'silverMinnow', minAdults:2, itemId:POND_ROE_ITEM_ID,
    chance:0.44, minQuantity:1, maxQuantity:2}),
  Object.freeze({species:'goldenCarp', minAdults:3, itemId:POND_ROE_ITEM_ID,
    chance:0.31, minQuantity:2, maxQuantity:3}),
]);

/** Enable the local fish roe rules after the host registers it in its ordinary item catalog. */
export function pondProductionRulesFor(catalog) {
  if (!catalog || !Object.hasOwn(catalog, POND_ROE_ITEM_ID)) return disabled;
  const item = catalog[POND_ROE_ITEM_ID];
  return typeof item?.name === 'string' && item.name.trim() ? roeRules : disabled;
}
