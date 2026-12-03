import {enumValue} from '../wild-trees/schema-utils.mjs';
export const ShopOwnerType=Object.freeze({NamedNpc:0,Any:1,AnyOrNone:2,None:3});
export const normalizeShopOwnerType=value=>enumValue(value,ShopOwnerType,'ShopOwnerType');
