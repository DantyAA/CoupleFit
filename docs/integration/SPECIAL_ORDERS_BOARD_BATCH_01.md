# SpecialOrdersBoard 第 01 批

完整读取本地 `Stardew Valley/StardewValley.Menus/SpecialOrdersBoard.cs`：359行，SHA-256 `122e679ffe33e05dd75f7080cd55e50bb5f01c52efa600501d0f4782981d17a2`。**1构造器+10方法=11行为成员**。另保留2尺寸常量、boardType/leftOrder/rightOrder、两个按钮、requester索引；原Texture2D依赖仅作为VM依赖记录。来源沿用本地反编译审计，不称为开源，无复制原贴图或剧情文本。

产物 `game/ported/quests/special-orders-board.mjs`。先调查现有模块，直接复用 special-order 的 updateAvailableSpecialOrders/名称描述解析/日期/岛屿判断，不另写订单生成、资格、随机、期限或奖励规则。现有菜单缺两选一公告板，新增纯输入适配与主题无关VM。

## 宿主契约

- `createSpecialOrdersBoard({boardType='',team,viewport,snappyMenus=false},p)`→`{state,team,intents}`。team须有availableSpecialOrders/acceptedSpecialOrderTypes/specialOrders/completedSpecialOrders数组。构造先复用updateAvailableSpecialOrders(type,false)，依该核心实际所需注入最新日期/数据/eligibility/确定性RNG等；不会自带原订单数据。provider loadString/measureText 生成真实接受按钮几何。
- `updateSpecialOrdersBoardButtons(state,team)` 对源语义：不存在订单或已接受同类型则隐藏；不擅自把源只隐藏逻辑改为重新显示。
- `dispatchSpecialOrdersBoard(state,event,p)`→同shape，event为accept(side left/right)、leftClick坐标、rightClick、close、resize、hover、snap、updateButtons。每次必须给最新p.team；接单源门为可见按钮，目标额外检查fresh accepted类型锁防旧DOM重放。订单资格/期限筛选由已有updateAvailable核心处理，不把页面先前eligibility当作多人权限授权。
- 接受将类型加入team副本，按序发newArtifact、addSpecialOrder{questKey,generationSeed}、globalChatInfo。**未执行addSpecialOrder意图不代表已创建正式活动订单**；宿主必须将类型锁与依seed创建实际订单同快照CAS，失败一起回滚，不能只锁住类型。此模块不发物/币，也不伪造NPC、登录玩家或共享团队权限。
- rightClick始终bigDeSelect并退出；close是基类关闭意图，不取消任何已接任务；源无主动“取消订单”按钮。resize重建公告板并保留boardType，复用同构造刷新逻辑。snap默认ID0，原四向-99998表示自动邻居依赖。
- hover仅questOfTheDay存在且未accepted时改变左右按钮scale1/1.5，放大时Cowboy_gunshot；这个看似无关的源条件明确保留，没有改成当前订单状态。
- `specialOrderBoardDetails(state,order,team,p)`→{order,view}；`getSpecialOrdersBoardView(state,p)`→{state,view}。名称/描述缓存交回state；真实parseText/measureText/font依赖缺失明确异常。描述512宽，超400高以float32每次减0.05直至scale<=0.25，再按512/scale重排。主题绘制不复制原背景。
- `getSpecialOrderRequesterPortrait(name)`仅返回源索引/来源矩形依赖，renderable=false；原ChatBox贴图没有假称已下载或授权。38姓名索引保留首个匹配（重复Baby同源）。

## 全成员表

| 源行 | 签名 | 可执行对应 / 分界 |
|---:|---|---|
|38|SpecialOrdersBoard(string)|createSpecialOrdersBoard；updateAvailable、同类型左右顺序、源1352×792几何、按钮尺寸、声音/snappy intent|
|84|UpdateButtons()|updateSpecialOrdersBoardButtons；null/类型锁隐藏|
|101|snapToDefaultClickableComponent()|dispatch snap→ID0与snapCursor|
|107|gameWindowSizeChanged(Rectangle,Rectangle)|dispatch resize→base大小改变、新构造、replaceActiveMenu意图|
|113|receiveRightClick(int,int,bool)|dispatch rightClick→声音+exit|
|119|receiveLeftClick(int,int,bool)|dispatch leftClick/accept→源左优先/右else、类型锁、按seed接单意图、chat、隐藏按钮|
|148|GetOrderType()|getSpecialOrdersBoardType|
|153|performHoverAction(int,int)|dispatch hover；源questOfTheDay条件、scale和声音|
|173|draw(SpriteBatch)|getSpecialOrdersBoardView；遮罩0/.75、Qi背景行、island标记、chooseOne、按钮/鼠标显示规则；真实纹理绘制未接|
|220|GetPortraitForRequester(string)|getSpecialOrderRequesterPortrait；null/未找到返回null；首索引矩形|
|236|DrawQuestDetails(SpriteBatch,SpecialOrder,int)|specialOrderBoardDetails；dehighlight/语言字体/名称/重复完成图标/缩放文本/日期/奖励类型分支|

### Details关键分支

按source扫描进行中的active order与当前boardType的available订单匹配，发现同一key则只高亮当前所选条目；无匹配但类型已接受时两条都灰。普通textColor，Qi白色，灰时alpha0.25、无shadow；韩语small字体，其余dialogue。灰条目不显示期限/奖励。正常项保留daysLeft及源单复数翻译键。Qi显示首个GemsReward，普通显示首个ObjectReward.objectInstance；**普通board不擅自显示现金或发放任何奖励**。原物品和奖券图依赖标记artAvailable=false。

背景/岛屿盖章、物品/头像、字体与精确像素绘制由真实宿主提供。本VM保留语义和源主几何，不将源Texture2D引用冒充可用素材，原DrawQuestDetails所有精细光影/图标坐标不是本项目实际美术验收。

## 一次必要证明与实际边界

单纯链PASS：已有同类型两订单→选择右边保留seed→生成addSpecialOrder意图并隐藏两按钮→使用旧左按钮state但最新team也不能重复接受→右键关闭；原team不变，没有生成物品/经营币或虚假活动订单。未堆测试矩阵。

当前为 **可执行输入/VM适配已交付，正式公告板宿主尚未接**；未修改共享台账/main/store，未commit。多人权限、真实add order事务、NPC/字体/原图资源、基类全部键盘/手柄输入和实际渲染仍须宿主，不声称完整公告板已上线。适配不会改动健康评分或健康数据。
