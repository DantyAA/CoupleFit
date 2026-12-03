# Sign 标牌展示核心

台账实际状态为pending-analysis，现无对应模块后，完整读取 `../StardewValleyDecompiled/Stardew Valley/StardewValley.Objects/Sign.cs`，135行，SHA-256 `e9a484b4887a26d665b18065d2af0e63d1dd74f74959cdf84856420427854dd4`。新增 `game/ported/objects/sign.mjs`。复用共享Item类/getOne构造复制链、实例克隆和类型识别；没有物品目录/图集/新钱包/存档。来源不是OSS授权。

## 全字段/属性/成员

| 源行 | 成员 | 可执行对应与行为 |
| --- | --- | --- |
| 13/15/17/19/21 | OBJECT1/HAT2/BIG_OBJECT3/RING4/FURNITURE5 | SignDisplayType，全部数值保留 |
| 24 | displayItem NetRef<Item> | 默认null；display-only副本，不是可提款存储槽 |
| 27 | displayType NetInt | 默认0；不会擅自把空牌当OBJECT1 |
| 30 | TypeDefinitionId getter | signTypeDefinitionId()→(BC)，构造state同值 |
| 33 | initNetFields | getSignNetFields，登记displayItem/displayType+base Object描述；isNetworked:false，无Net/XML假同步 |
| 39 | Sign() | createSign(null,{createDefaultObject})；缺真实Object工厂拒绝，非伪造默认尺寸 |
| 43 | Sign(tile,itemId) | createSign({tile,itemId},{createBaseObject})；真实项目Object目录提供底座 |
| 49 | checkForAction(who,justCheckingForActivity) | checkSignForAction(state,event,providers)，详见下节 |
| 96 | draw(spriteBatch,x,y,alpha) | signDrawPlan，先baseObjectDraw意图，再完整displayType图标分支 |
| 127 | ForEachItem(handler) | forEachSignItem：先真实baseForEachItem；false短路；否则实际applyToItemField(displayItem,handler)并返回continue，保留替换/删除后的新字段 |

全源6个构造/方法、5常量、2字段、1行为属性。所有返回新状态/计划，无原Item/玩家/世界对象写入。

## Action契约与数量守恒

```js
checkSignForAction(sign, {
  currentItem: actualHeldItem, isMoving: true,
  justCheckingForActivity:false,
}, {getOne: actualSubclassGetOne});
// → {state,handled,consumed:0,intents}
```

probe只检测CurrentItem非null，**不克隆、不消耗、不发声**。实际当前物品null则false。实际有物品：移动中给`setHaltAfterCheck(false)`；getOne构造展示副本；播放coin；判断Hat→Ring→Furniture→Object.bigCraftable（其它Item默认OBJECT1）。不检查数量，不移除原背包物品；`consumed:0`反映源语义。

getOne可直接注入真实子类实现，或使用共享`sourceItemGetOne`并显式getOneNew/getOneCopyFrom。不得静默以通用JSON clone冒称完整子类构造链；结果必须实际count1。后续保存的displayItem保留品质/颜色/modData等实例信息。`classifyDisplayItem`可供派生类型显式分类并校验1–5；默认已用实际ItemTypeId与已知runtime类型识别Hat/Ring/Furniture，BC按真实bigCraftable标志，不猜未知对象类别。

source展示副本不是奖励。**不能增加到实例bank，也不能开放“拿回标牌物品”按钮**。更换显示不退上一个物品、不消耗新物品，因为一直是标牌内容预览。ForEachItem中出现的展示物品允许世界清理/替换访问，不因此转成可拥有物品。

## 完整绘制分支

所有展示项scaleSize=.75、StackDrawType.Hide、drawShadow=false，display图标透明度不乘入调用alpha；源alpha仅传base.draw。先返回`baseObjectDraw`依赖计划，其后`drawItemInMenu`仍须现实际item renderer/注册表消费，未复制图集或称其已渲染。

共同深度D=`max(0,((y+1)×64−24)/10000)+x×1e−5`，按源Int32/float32顺序；源坐标经真实globalToLocal provider转换。

| 类型 | 阴影位置(x/y像素) | 阴影/深度 | 正片位置 | 正片/深度 |
| --- | --- | --- | --- | --- |
| OBJECT1 | x×64+1,y×64−37 | Black,.45,D+1e−5 | x×64+1,y×64−40 | White,1,D+2e−5 |
| HAT2 | x×64+1,y×64−36 | 同上 | x×64+1,y×64−40 | 同上 |
| BIG_OBJECT3 | 无第二阴影pass | — | x×64,y×64−40 | White,1,D+1e−5 |
| RING4 | x×64−1,y×64−36 | Black,.45,D+1e−5 | x×64−1,y×64−40 | White,1,D+2e−5 |
| FURNITURE5 | x×64,y×64−36 | Black,.45,D+1e−5 | x×64,y×64−40 | White,1,D+2e−5 |

未知displayType或displayItem=null仅画base，不发明默认图标。这里只输出纹理无关计划，正式项目需自有牌面/图标素材；现阶段没有新增粗糙替代贴图。

## ForEachItem依赖与完整性边界

部分核查而非完整转换：`StardewValley.Internal/ForEachItemHelper.cs` 205–265行，重点ApplyToField:224–236，整文件289行，SHA `5d8051799ddfa9fe2de7e14f1050bd590cdd7c40618dd1f7e2fbe07f4f0fc906`。其含PrepareForReplaceWith/子项递归依赖，不在Sign里重造第二套通用遍历器。对应provider：

- `baseForEachItem(state,handler)`→{state,continue:boolean}，真实Object继承流程。
- `applyToItemField(item,handler)`→{item:replacementOrNull,continue:boolean}，实际共用helper语义（不能只调用handler一次就假称嵌套处理全完成）。

完整读10行delegate定义 `StardewValley.Delegates/ForEachItemDelegate.cs`，SHA `d552c9550691d1274e30b3c5e4f85ccc2e6ab4570c7b85175a95f61f5d1e4004`，签名为handler(Item,remove,replaceWith)→bool。未额外新增该源模块/台账计数。缺遍历provider明确拒绝，不以return true伪造完成。

## 最小真实接入建议

当前箱子玩法可先消费**为箱旁标牌选择当前物资图标**：在现交互上下文选手持物品，再由shared锁内读取真实item实例，调用checkSignForAction，把返回的displayItem/displayType写入已拥有的实际标牌实体字段；原库存数量不变。随后现Item renderer按drawItemInMenu消费牌面显示。未拥有/未建造的Sign不能凭此模块免费生成。

本批没有往当前室内目录强塞新家具、没有新增存储key、没有改箱子/摆放事务/UI/台账。正式构造目录、真实Sign实体归属/数量、共享锁、房屋位置、素材与Object基类绘制仍由主端接线。源玩法核心可调用，但当前玩家还不能因此直接摆牌；不标为已上线。

## 唯一必要证明

一次Node纯检查通过：`PASS sign display probe/getOne/count conservation/render/traversal plan`。合成当前手持8个carrot→展示count1，原8不变、consumed0、probe不调用getOne、移动意图及原状态不变；OBJECT阴影/正片坐标155/152、alpha固定.45/1；遍历provider删除展示并返回false短路；JSON元数据往返。未写真实库存或运行矩阵。
