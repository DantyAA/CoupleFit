# CosmeticPlant.cs：装饰草本裁切与植物 VM

完整读取源 `Stardew Valley/StardewValley.TerrainFeatures/CosmeticPlant.cs`：**90 行 / 3191 字节**，SHA-256 `8be8e3c417bcd2c1a7dbab0f8ed8ef643145796b44bf409b111168c419fd7dc9`。覆盖 **2 构造器 + 6 override 方法、3 Net字段**。源继承 **Grass**，不是直接 TerrainFeature。未复制原植物图集或目录，用户本地反编译参考不称开源授权。

新增 `game/ported/world/cosmetic-plant.mjs`。先调查现 Grass、garden-scene-layer、grass-scene；复用真实 Grass base snapshot 与 Item metadata clone、掉落请求契约。源装饰草本具有独立的小碰撞框/图集/裁切规则，不能拿玩家种花或饲草 hay 收割直接冒充。

## API / 真实依赖

- `createCosmeticPlant({which?,baseState?},p) → {state,intents}`：默认调用真实默认 Grass 构造；有 which 调真实 Grass(which,1)。`createBaseGrass({which:null|byte,numberOfWeeds:null|1})` 必须返回实际 base 状态，不回调装饰 loadSprite（由本模块执行一次）。source 转 byte 保留 `which&255`，不将源任意byte限制为现createGrass目录1..7。已有类型1..7可用 createGrass adapter，0/8..255需实际 Grass 宿主扩展，不能谎报目录支持。baseState显式提供则不造新实体/产权。
- `initCosmeticPlantNetFields(p)` 调实际 initBaseGrassNetFields，再追加 flipped/xOffset/yOffset 注册计划；不是假Net对象。
- `loadCosmeticPlantSprite` 两次实际 global RNG Next(-2,3)*4 与 Next(-2,1)*4；有which构造后再NextBool，随机顺序保留。默认构造不随机加载。
- `cosmeticPlantBoundingBox(state)` 返回source64单位 `{x:tile.x*64+16,y:(tile.y+1)*64-12,width:8,height:8}`。
- `hitCosmeticPlant(state,{tool,explosion=0,tile=state.tile},p) → {state,value,removeRequested,drops,intents}`。实际工具 `{kind:'melee',weaponType,upgradeLevel}`；club(type2)拒绝，其他melee或爆炸才摇动/切草。upgrade3特殊伤3，其余level+1；爆炸max(1,explosion+2-Next(2))。未毁只state+碎屑请求；毁掉 value/removeRequested true，宿主同事务删实体并入账，模块未声称world已移除。
- 实际 `getLocationId(state)` / `getSeedContext(state)→{uniqueGameId,currentMineLevel,localPlayerTimesReachedMineBottom}`；`createRandom(uniqueGameId,tile.x*7,tile.y*11,mineLevel,timesBottom)→{nextDouble,nextInt}`。uniqueGameId保真实Int64/宿主RNG语义，不转不安全JS数。
- 掉落按源**三个独立顺次NextDouble**：<.005 O114×1；else <.01 resource4×Next(1,2)；else <.02 resource92×Next(2,4)。不是将三个概率合成一次加权抽取。`createDropItem(id,count,type)` 必须真实Registry/资源映射，4不能当作O4，实际为resource煤；92沿源默认资源映射成对应物品。metadata clone保真。drop.item.count 与 drop.count 是同一份数量说明，**不可相乘或重复发放**。
- `cosmeticPlantTextureName()` 只保源资源身份字符串，不带任何原贴图；`cosmeticPlantView(state,{getTexture,globalToLocal})` 产实际texture-token/位置/sourceRect/旋转/anchor/scale/flip/depth，缺真实图返回renderable:false。项目自有图集需许可并可消费相同16×24切片布局，或由宿主明确适配自己的纹理UV。
- 摇动复用 Grass state `maxShake/shakeRate/shakeRotation/shakeLeft/needsUpdate`；之后由实际Grass tick推进，不加另一计时器。CosmeticPlant源无新增日更新/成长/采集库存规则，不把单纯装饰伪装成玩家花田。

## 全成员图

|源行|成员|实现|
|---|---|---|
|13–14|flipped:NetBool XML flipped|state.flipped 默认false、带which构造globalNextBool|
|16–20|xOffset/yOffset NetInt XML属性|state.xOffset/yOffset默认0，loadSprite设置|
|22–24|CosmeticPlant()|真实Grass()依赖；无额外随机|
|26–30|CosmeticPlant(which):base(which,1)|byte转换、一次virtual loadSprite偏移、weeds1、flip随机|
|32–36|initNetFields()|真实base注册+3字段计划|
|38–42|getBoundingBox()|8×8小框，源cast截断保留|
|44–47|textureName()|source资源身份常量，不复制atlas|
|49–53|loadSprite()|两次Next偏移，x[-8,8]、y[-8,0]|
|55–82|performToolAction(tool,explosion,tile)|全部工具/爆炸/毁坏/三段seeded掉落分支，shake state和真实world/drop请求|
|84–89|draw(batch)|真实texture/globalToLocal，sourceRect grassType×16,0,16,24；白色、旋转、origin8,23、scale4、flipX、source bbox深度|

## 当前场景消费建议（只读）

1. `game/grass-scene.mjs` 已用 Grass tick 推动摆动，可供装饰层复用同shake字段；需要单独decorative实例目录，不能写进真实牧草 ledger（否则会被动物啃食/hay流程误当饲草）。
2. `game/garden-scene-layer.mjs` 已按depth组织花卉/花箱，可旁挂自有野生观赏草叶VM；保留玩家植物种子/浇水/剪花账本，不以CosmeticPlant随机切草覆盖种花。
3. `game/main.js` 当前花卉context与玩家田块分别由flowerAt/gardenIntent驱动。装饰裁切实际接入必须先指定哪些世界实例可裁切及其revision；击打同事务删除+掉落，不能靠draw切换可见性冒充持久删除。

## 验证与缺口

一次综合纯链 PASS：真实现createGrass type2 base→随机偏移/flip→8×8框→club拒绝→实际五元seed context→裁切毁坏/完整metadata掉落计划→输入未改→缺图renderable false。`node --check` PASS。未扩大矩阵或浏览器测试。

状态 **可执行 adapter，当前场景尚未正式接入**。缺真实原目录/许可图集、世界实体ID/revision/原子删除、资源/物品注册、全源byte范围Grass宿主、真实NetFields同步；不提供空函数假装依赖已经实现。继承Grass的原碰撞/更新由现base规则或明确宿主消费，未重复写Grass全套。JS Number不做每步C#float位级舍入。未改共享文件、台账或提交。
