# CraftingRecipe 逐成员与纯扣料计划，第 1 批

2026-12-04。完整读取 `Stardew Valley/StardewValley/CraftingRecipe.cs`，580行，SHA-256 `a721201cf0fe9948908b5f8b00805ad86b9cfc0bf1ca6c2f4eb2850a6aaba60d`。来源为本地反编译项目，不是开源授权。复用实际workshop/kitchen目录、共享Item clone/split、显式ItemRegistry/库存provider；不复制原Data/recipes、不新增计数库存或钱包。

目标 `game/ported/crafting/crafting-recipe.mjs`；自有目录宿主 `game/crafting-recipe-host.mjs`。本批未改farm/main/machine/catalog/实例bank，正式事务接线由root完成。

## 逐成员覆盖

| 源行号/成员 | 可执行目标/状态 |
| --- | --- |
| 16 wild_seed_special_category；19–37 index常量 | specialCraftingIngredient及CRAFTING_SOURCE_INDICES，保留-777/字段索引 |
| 40–70 name/DisplayName/description/craftingRecipes/cookingRecipes/recipeList/itemToProduce/bigCraftable/isCookingRecipe/timesCrafted/numberProducedPerCraft | createRecipeDefinition对应完整数据；recipeList用有序键值pair避免category键顺序改变及prototype污染；共享目录是显式provider，不加载原Data |
| 72 InitShared | initRecipeCatalogs；真实loadCraftingRecipes/loadCookingRecipes注入，无全局覆盖 |
| 80/88 两构造器 | parseCraftingRecipe；默认cooking目录是否含key；cooking优先再crafting，否则真实Torch fallback（缺Torch明确拒）；解析斜杠/原料及产物pair，所有产物共用最后一次输出份额（忠实源）；bigCraftable bool、token名称/首产物名称描述、次数、Crab Pot职业7特殊材料规则保留 |
| 150 getIndexOfMenuView | recipeMenuItemId，首产物或-1 |
| 159 doesFarmerHaveIngredientsInInventory | hasRecipeIngredients，显式背包/extra及可选真实countItems provider，无隐藏Game1.player |
| 182 drawMenuView | recipeMenuDrawPlan输出itemId/scale4/shadow意图；没有假SpriteBatch绘制 |
| 190 GetItemData | recipeItemData，useFirst或真实rng随机选择，BC/O限定前缀；registry必须存在 |
| 196 createItem | createRecipeItem，真实registry创建指定份额；QI_COOKING标记保留orderData，源context-tags dirty通知未接 |
| 207 isThereSpecialIngredientRule | specialCraftingIngredient，-777只匹配O495/496/497/498；未导入这些物品目录或赠物 |
| 216 consumeIngredients | planConsumeIngredients，背包倒序→额外容器顺序/各自倒序，消费完整实例，额外容器移除空堆时压缩null槽，背包保留null |
| 278 DoesFarmerHaveAdditionalIngredientsInInventory | hasAdditionalIngredients，依次检查指定pair |
| 301 ItemMatchesForCrafting | itemMatchesForCrafting：null→category字符串→-777→真实registry QualifiedItemId；不凭未知ID猜category |
| 323 ConsumeAdditionalIngredients | planConsumeAdditionalIngredients，额外recipe pairs逆序复用同消费流程 |
| 389/402 getCraftableCount两重载 | recipeCraftableCountFromChests/recipeCraftableCount，Object才计数、ID/category/特殊匹配、份额整除min、无原料返回-1；不把该UI估算当原子扣料 |
| 440 getCraftCountText | recipeCraftCountText，cooking按首输出recipesCooked、crafting按name次数；无次数null；翻译注入 |
| 457 getDescriptionHeight | recipeDescriptionHeight，显式measureWrappedText/headingHeight；原每原料36+21布局计算 |
| 462 drawRecipeDescription | recipeDescriptionPlan：描述/每原料name、spriteId、required、bag/container count、sufficient意图；完整原字体/纹理/Korean偏移/像素绘制未接 |
| 509 getNumberOfIngredients | recipeIngredientCount |
| 514 getSpriteIndexFromRawIndex | recipeIngredientSpriteId，源-1..-6/-777对应代表ID，其余原样；只是ID映射不是原贴图 |
| 539 getNameFromIndex | recipeIngredientName，category翻译key或真实registry display/error名称，未知负类??? |
| 576 LogParseError | constructor解析缺字段调用logParseError provider；没有伪造Game1 logger |

## 守恒适配与明确差异

源consumeIngredients不自带不足回滚，可能部分扣料；本纯计划默认不足抛CRAFTING_INGREDIENTS_INSUFFICIENT，先clone全部输入，调用者可以显式allowPartial读取源式partial计划。这是安全差异，不能先保存部分消耗。源ConsumeAdditionalIngredients对背包直接减Stack，计划统一用共享split保持份额守恒，不保留临时负Stack。

无效/负数/重复原料及非正制作份额由definition拒绝；不是在未知坏数据下静默产生免费产物。parse需要token翻译时缺provider明确拒，不冒充已翻译。未知category、世界职业/known recipe/特殊订单等由调用者注入，不能从schema猜。

## 自有目录/正式接线契约

existingCraftingRecipe('workshop'|'kitchen',id)只投影真实WORKSHOP_RECIPES/KITCHEN_RECIPES，ingredients/input amount/product/output均读现目录。保留inventorySource、station/days及processingRequired=true，不能拿createItem绕过机器加工或厨房清洗/切配/烹煮/装盘。

existingRecipeMaterialRequirements返回真实[{itemId,count}]；planExistingRecipeCountConsumption(kind,id,counts,{quantity})返回新counts、consumed，不构造虚假实例、不保存镜像。counts来源必须是相应真实farm/animal/exploration/fishery库存，宿主在统一锁内fresh读后一次保存。existingRecipeKnown要求明确hasKnownRecipe boolean provider，不默认所有配方已学。existingRecipeOutputData只提供已知名称/ID，未知description/texture明确不可用，无假图集。

实例库存消费由planConsumeIngredients提供完整item记录（quality、flavor、color、modData与未知metadata保留），root决定目标bank/count路由并与制作物提交一次事务。此批仅pure计划，没有另一钱包或持久化操作。

## 唯一必要证明

一次共享Item实例+现目录合成链PASS：背包倒序消费两堆并从容器补1，余容器品质及metadata保留；不足9份失败且原对象JSON不变；真实workshop2草莓扣为0、kitchen2胡萝卜扣为0；-777匹配、source raw recipe名称解析。未跑矩阵/浏览器，未把pure计划声称已正式接完全部制作功能。
