# Torch 对象第一批

完整读取本地 `Stardew Valley/StardewValley/Torch.cs`：281行，11926字节，SHA-256 `39f69c0316d6ef5c93e3ff5b10f960a2e603be593cb01d76641ec9cd7b494b18`。**17方法（含4构造器和private updateAshes）、3字段、3常量**全覆盖。只新增 `game/ported/world/torch.mjs` 与本文，不改共享宿主/台账、不提交。

状态：可执行纯状态/真实基类provider协议及渲染意图，**adapter-only**。未给现农场自动摆火把、授予光源或打开厨房，不复制原图集。源码继承Object而不是Tool，实际Tool挥动/耗工具/门灯均不在这个文件；不为凑“完整”虚构这些动作。源码没有本文件内的燃料扣减、持续烧料或寿命耗尽分支，现经济/门灯需求要由对应宿主/源文件处理。

## API / 必须真实的宿主

```js
const torch=createTorch({variant:'item',initialStack:1,itemId:'actual-id'},p);
// variant default / stack(initialStack) / item(initialStack,itemId)
// / index(index,bigCraftable) 对应4源重载
const next=checkTorchForAction(torch,actualActor,{justCheckingForActivity:false},p);
const placed=placeTorch(torch,{location,x,y,who:actualActor},p);
const step=updateTorchWhenCurrentLocation(torch,{elapsedMilliseconds},p);
const frame=torchTileDrawPlan(torch,{x:tileX,y:tileY,alpha:1},p);
```

- `createObjectBase(request)`必需：request为`{constructor:'item',itemId,stack}`或`{constructor:'tile',tile:{x:0,y:0},itemId}`，必须调用实际Object/现物品数据工厂，返回合法Item实例基础字段（含真实bigCraftable/isOn/tileLocation/scale/ParentSheetIndex）。本模块不猜原物品表、价格或属性。`Torch(string,bool)`源码bool形参未使用，真实Object(tile,index)构造决定类型，适配不擅自按bool重写bigCraftable。
- `initializeLightSource(state,tile,location?)`必须实际Object基类光源宿主 → `{state,intents,location?}`；关闭的大物也会按源调用，不能以“调用过”就强行加亮。现已适配`world/light-source.mjs`可由这个provider真实消费，模块不重复写LightSource或选灯半径。
- `baseActionOnPlayerEntry/basePerformRemoveAction/baseUpdateWhenCurrentLocation`提供真实基类执行/纯计划，返回`{state,intents}`；非大物check走`baseCheckForAction(state,who,justChecking)`并明确bool value。移除灯光/实际世界修改要由基类provider落实，本模块不伪造授权。
- `addLocationObject(location,tile,object)`必须实际检查/加入对象表并返回`{location,object,intents?}`；缺结果抛错。provider应返回新snapshot，root和背包数量在同一权威事务保存；不能提前跨key写入后又失败。
- `openCookingPage({x,y,width,height,cooking:true,standaloneMenu:true})`必须真正打开现已适配CraftingPage/实际菜单，返回`{opened:true,intents?}`才承认成功。`centerOnScreen(width,height)`与可选borderWidth（源默认40）来自实际视窗，不造弹框成功。
- `getLocation(state)`返回真实对象位置或null；`isOnScreen(worldPos,256)`实际视窗；`nextDouble`范围[0,1)、`nextInt(min,max)`下含上不含，拒绝无RNG provider。ambient/sound/smoke输出明确待宿主消费intents，不表示已播放。
- 渲染：`getDataOrErrorItem`返回现实际ParsedItemData（getTexture/getSourceRect），`getCursorTexture/getObjectSpriteSheet/globalToLocal/isCurrentLocationOutdoors`提供实际合法纹理/相机；`totalMilliseconds`是实际游戏时间。`getEventDrawContext/isFarm`提供事件地面物显隐；`getBoundingBoxAt/getScale/baseDrawTile/hasBaseTag`走实际Object/Tag/场景规则。big-off路径只调用基类绘制，不强求火焰/halo图集。

`x/y` placement与nonTile draw使用源64单位像素；tile draw使用源格坐标，宿主现48格需明确映射。所有返回snapshot/意图由真实场景/账本在已授权事务中消费，不能按这里value=true就假称扣了背包或灯已渲染。

## 全字段与方法映射

|源行/成员|对应与细节|
|---|---|
|13/15/17 constants|TORCH_CONSTANTS：yVelocity1、yDissapearLevel-100、ashChance.015。源实际灰烬reset判断用.0075，保留未使用常量与真实概率差异|
|19 color|state.color初始0；灰烬更新clamp[-.8,.7]，源本文件draw未使用此色，未擅自加滤镜|
|21 ashes|state.ashes三个初始Zero Vector2，非新库存粒子实体|
|23 smokePuffTimer|初始0，显式毫秒计时|
|25 Torch()|createTorch默认转item93/stack1，实际Object factory必需|
|30 Torch(int)|variant stack，item93，保留initialStack|
|35 Torch(int,string)|variant item，传入真实itemId/stack|
|40 Torch(string,bool)|variant index→Object(Vector2.Zero,index)，不自作使用源码未用的bool|
|46 RecalculateBoundingBox|recalculateTorchBoundingBox，tileLocation先向零转int再×64，64×64方框|
|52 MigrateLegacyItemId|migrateLegacyTorchItemId从parentSheetIndex字符串并清派生qualifiedId|
|58 GetOneNew|createTorchOneNew：非big返回默认Torch93，big返回相同ID的tile重载；额外getOneTorch组合现sourceItemGetOne，最终基类copy/拥有权仍由真实链控制|
|68 actionOnPlayerEntry|torchPlayerEntryPlan先实际base；big且on才addAmbientLocationSound(tile,1)|
|78 checkForAction|checkTorchForAction；非big委托base；big probe直接true无切换；(BC)278实际打开居中880×680默认独立cooking CraftingPage，不切isOn；其他big toggle。开：who非null fireball，再实际initializeLightSource，再ambient1；关：先performRemoveAction，再who非null woodyHit。缺provider不假成功|
|119 placementAction|placeTorch；源x/64,y/64整数截断，big新建同ID且isOn=false，普通新建stack1同ID，真实对象表Add后调用base initializeLightSource，who非null woodyStep。保留源本方法**不扣手持stack**事实，消费由现Item放置调用者同事务处理，不能重复扣/免费复制|
|136 isPassable|torchIsPassable = !bigCraftable|
|141 updateWhenCurrentLocation|updateTorchWhenCurrentLocation先base，实际Location=null立即返回；调用updateAshes(tileX×2000+tileY identifier)，计时器减TotalMilliseconds；到期重置1000，只有(BC)278产生实际位置tile×64+(32,-32)烟意图；源不检查isOn也保留|
|161 updateAshes(int)|updateTorchAshes；identifier源码未使用，不自造确定性RNG。offscreen直接返回；索引2→0，各Y每步减(index+1)×.25；奇数X加sin(旧Y/2π)/2；每个都先消费NextDouble，.0075且Y<-100才随机Next(-1,3)×4×.75、Y0；color按ash0Y/1200漂移clamp|
|184 performRemoveAction|removeTorchAction；先removeAmbient(tile)，big设off，再实际base移除动作；不是仅关一个CSS火焰|
|194 draw(nonTileX,nonTileY,depth,alpha)|torchNonTileDrawPlan；真实Parsed(0,parentIndex)图块Y+8/height半，body白/4倍；cursor火焰7帧100ms、source位置1965、.75透明、3倍、depth+1e-5；PaleGoldenrod halo户外.35/室内.43，scale8+正弦，depth1。源alpha形参未用，不擅自应用全局alpha|
|209 static drawBasicTorch|basicTorchDrawPlan；原sprite source336,48经Y+8/半高，实际objectSpriteSheet；halo scale4+64正弦/50先绘，火焰x相位3204/y49、depth+.0001后绘；仍无原图打包|
|223 draw(tileX,tileY,alpha)|torchTileDrawPlan；事件期间按真实showGroundObjects/IsFarm决定隐藏。普通Parsed半高body、scale.Y>1才实际getScale.Y否则4；bounds中心决定body/fire depth，halo中心高一层；三片ashes按源alpha=.5×(-100-y/2)/-100。big先实际baseDrawTile；off直接结束。on且实际campfire_item标签绘3团火(.0008/.0009/.001深度)；(BC)278额外实际Parsed偏移1图块、height-16、getScale×4与shake随机，alpha仅此overlay使用；其他big绘单团4倍火。全部源相位/矩形为计划，不声称原图存在|

渲染返回实际句柄+position/destination/sourceRect/颜色乘数/深度等计划，未执行原SpriteBatch；影子/光照权威也不在纯draw内。Tool挥动、门灯与持续耗料并非Torch.cs成员，未伪造实现或虚报遗漏为已完成。

## 唯一必要综合证明

`node /tmp/couplefit-torch-proof.mjs` PASS：合成Object factory、实际已有LightSource核心与ParsedItemData；big点亮/关闭/移除，原snapshot不变；确认对象表placement新1但原持有5不自扣（消费待调用者）；(BC)278实际cooking provider确认；灰烬重生/烟计划、原输入不变；nonTile/basic/tile三draw路径齐全。未读私人健康记录、未改材料或物品账本、未复制原图。

`node --check game/ported/world/torch.mjs`通过。未跑矩阵；真实物品获取、放置扣量、对象表/灯/声音执行、材料政策和正式场景仍由相应宿主接入，不据此宣称现世界已新增火把或补光。
