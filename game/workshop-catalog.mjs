// CoupleFit game balance, not nutrition or original-game data.
export const WORKSHOP_INGREDIENT_ATTRIBUTES=Object.freeze({strawberry:Object.freeze({edibility:12})});
/** Existing CoupleFit recipes and product economy; one authoritative catalog. */
export const WORKSHOP_RECIPES = Object.freeze({
  aged_roe:Object.freeze({name:'熟成鱼子酱',station:'preserving_jar',ingredient:'pond_roe',source:'fishery',amount:1,product:'aged_roe',output:1,days:2}),
  strawberry_preserve: Object.freeze({name:'草莓蜜饯', station:'preserving_jar', ingredient:'strawberry', amount:2, product:'strawberry_preserve', output:1, days:2}),
  carrot_pickle: Object.freeze({name:'香脆胡萝卜', station:'preserving_jar', ingredient:'carrot', amount:2, product:'carrot_pickle', output:1, days:2}),
  pumpkin_flour: Object.freeze({name:'南瓜粉', station:'mill', ingredient:'pumpkin', amount:1, product:'pumpkin_flour', output:2, days:1}),
  wild_berry_preserve: Object.freeze({name:'野莓蜜饯', station:'preserving_jar', ingredient:'wildBerry', source:'exploration', amount:2, product:'wild_berry_preserve', output:1, days:2}),
  egg_sauce: Object.freeze({name:'香浓蛋酱', station:'preserving_jar', ingredient:'egg', source:'animal', amount:1, product:'egg_sauce', output:1, days:1}),
  fresh_cheese: Object.freeze({name:'鲜奶软酪', station:'preserving_jar', ingredient:'milk', source:'animal', amount:1, product:'fresh_cheese', output:1, days:1}),
  wooden_charm: Object.freeze({name:'木雕小挂饰', station:'craft_bench', ingredient:'driftwood', source:'exploration', amount:4, product:'wooden_charm', output:1, days:1}),
  woven_coaster: Object.freeze({name:'编织杯垫', station:'craft_bench', ingredient:'wildFiber', source:'exploration', amount:4, product:'woven_coaster', output:1, days:1}),
  pebble_ornament: Object.freeze({name:'彩石摆件', station:'craft_bench', ingredient:'pebble', source:'exploration', amount:4, product:'pebble_ornament', output:1, days:1})
});
export const WORKSHOP_STATIONS = Object.freeze({
  preserving_jar:Object.freeze({name:'腌制罐'}),
  mill:Object.freeze({name:'小石磨'}),
  craft_bench:Object.freeze({name:'手作台'})
});
// Prices are island operating coins, never health points. Processed foods are
// picnic provisions for the couple; they are not food for the cat.
export const WORKSHOP_PRODUCTS = Object.freeze({
  aged_roe:Object.freeze({name:'熟成鱼子酱',sell:40,picnic:false}),
  strawberry_preserve:Object.freeze({name:'草莓蜜饯',sell:40,picnic:true}),
  carrot_pickle:Object.freeze({name:'香脆胡萝卜',sell:28,picnic:true}),
  pumpkin_flour:Object.freeze({name:'南瓜粉',sell:16,picnic:false}),
  wild_berry_preserve:Object.freeze({name:'野莓蜜饯',sell:36,picnic:true}),
  egg_sauce:Object.freeze({name:'香浓蛋酱',sell:32,picnic:true}),
  fresh_cheese:Object.freeze({name:'鲜奶软酪',sell:48,picnic:true}),
  wooden_charm:Object.freeze({name:'木雕小挂饰',sell:32,picnic:false}),
  woven_coaster:Object.freeze({name:'编织杯垫',sell:30,picnic:false}),
  pebble_ornament:Object.freeze({name:'彩石摆件',sell:28,picnic:false})
});
