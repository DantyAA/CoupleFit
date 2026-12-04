# ShippingMenu.cs 全成员适配

状态：adapter-only，新增 `game/ported/menus/shipping-menu.mjs`。只做已出货快照的分类/报告/动画/确认与真实保存/就绪流程协调，不发钱、不出售物品、不建立销售目录、钱包、时间或健康积分账本。优先复用MoneyDial、Item类型/ID与现Clickable基础；无既有完整consolidateStacks/SaveGameMenu/TemporaryAnimatedSprite时显式provider，不再造一套库存或假保存成功。

真实源：`../StardewValleyDecompiled/Stardew Valley/StardewValley.Menus/ShippingMenu.cs`，937行31651字节，SHA256 `53e83c181bced718c3bf617f5b0e16c790131cfd1ef893819e3241cff8e3b1a1`。19行为（1ctor18方法）、36实例字段、13常量，无属性。反编译可读不等于开源授权；原图/背景/本地化台词不复制，仅sourceRect与真实外部文案provider。

## 全方法逐项

|源行|入口|执行API与保留规则|
|---|---|---|
|111|ctor(IList<Item>)|createShippingMenu(items,p)：parse报告→昨夜无雨选夏夜/none音乐→真实昨日绿雨→源尺寸/俄文64偏移/6分类按钮与可见邻居→冬25日雪橇sprite→真实achievement检查计划→Reposition→clickable列表→effective Snappy默认snap。|
|184|RepositionItems|repositionShippingItems：居中、max1280×920、分类/牌匾/按钮越界回退、可用高度÷68得itemsPerCategoryPage、detail tab clamp；过小无法容一行明确拒绝detail，非除0假成功。|
|233|customSnapBehavior|customShippingSnapBehavior：back103向右且有forward才选102并snap计划；源无其他base调用，不擅补。|
|242|snapToDefaultClickableComponent|snapShippingDefaultComponent：summary选101，detail选103，再实际base snap计划。|
|255|parseItems|parseShippingItems：真实consolidateStacks结果、添加6组/6MoneyDial、只Object及ColoredObject、真实每件sellToStorePrice×stack入报告，ItemsShipped/CropsShipped/collection计划，汇总total与dial起值，rich presence计划；不加余额。|
|297|getCategoryIndexForObject|shippingCategoryIndex：7个特例qualified ID归foraging；SmokedFish/AgedRoe/Roe优先fishing；余按源Category表归0..4。|
|342|getCategoryName|shippingCategoryName：0..5真实loadString源key，其他空串。|
|356|update|updateShippingMenu：完整单次activation、真实save、weather/动画/intro/outro/月底与ambient分支，详见下节。|
|553|getCategorySound|shippingCategorySound：farming首Object实际isAnimalProduct决定cluck/harvest；fish button1、mining hammer、forage leafrustle、other coin、total money、fallback stoneStep。空farming明确源非法依赖，不假造animal。|
|578|applyMovementKey|applyShippingMovementKey：CanReceiveInput时才base导航计划。|
|586|performHoverAction|hoverShippingMenu：源门槛、base；summary ok hover、可见categories源Rect392/402；detail back/forward .5 hover；containsPoint可见性/freeCursorDrag意图保留。|
|615|CanReceiveInput|shippingCanReceiveInput：introTimer>0/save存在/outro任一拒；introTimer==0仍可接输入（源区别于<0）。|
|632|receiveKeyPress|receiveShippingKeyPress：真实menu键与Escape/非gamepad→点击ok/back中心；其他符合条件base；保留输入列表短路顺序。|
|655|receiveGamePadButton|receiveShippingGamePadButton：先base，B detail先退tab再退summary/snap；summary Start/B进入outro，source不可达intro加速else仍保留。|
|692|okClicked|shippingOkClicked：outro=true、fade800、bigDeSelect/none音乐计划，不直接写存档或结束日。|
|700|receiveLeftClick|receiveShippingLeftClick：拒intro/save/outro/saved；base→ok开始outro→可见分类进入detail/snap；月底月亮最多11次，前10 thudStep第11 shadowDie；back退tab/summary、forward翻页。|
|765|showForwardButton|showShippingForwardButton：实际detail组Count>pageSize×(tab+1)，summary调用明确非法源index。|
|770|gameWindowSizeChanged|resizeShippingMenu：真实viewport初始化几何计划+Reposition，不沿旧屏幕扩大账本。|
|776|draw|drawShippingMenu：完整雨/绿雨/晴/冬/月亮/summary/detail/outro/save/mouse VM，详见下节。|

## 全字段/常量

L13/15/17 region_okbutton101/forward102/back103；L19..29六类0..5；L31 timePerIntroCategory500、L33 outroFadeTime800、L35 smokeRate100、L37 categorylabelHeight25→SHIPPING_CONSTANTS。source smokeRate100并非实际update的50ms重置，本适配保留源实际50，不用常量替换。

L39 itemsPerCategoryPage9、L41 currentPage=-1、L43 currentTab0、L45 categories、L47 okButton、L49 forwardButton、L51 backButton、L53 categoryTotals、L55 categoryDials、L57 itemValues、L59 singleItemValues、L61 categoryItems、L63 categoryLabelsWidth512、L65 plusButtonWidth40、L67 itemSlotWidth96、L69 itemAndPlusButtonWidth144、L71 totalWidth656、L73 centerX、L75 centerY、L77 introTimer3500、L79 outroFadeTimer、L81 outroPauseBeforeDateChange、L83 finalOutroTimer、L85 smokeTimer、L87 dayPlaqueY、L89 moonShake=-1、L91 timesPokedMoon、L93 weatherX、L95 outro、L97 newDayPlaque、L99 savedYet、L101 animations、L103 saveGameMenu、L105 _hasFinished、L107 _activated、L109 wasGreenRain→同名state（下划线字段为hasFinished/activated）。

Dictionary<Item,int>以{item,value}记录表达并保留实际Item引用，category列表共享同一只读Item，避免用itemId合并不同品质/风味。MoneyDial/animation/saveMenu实例保留引用，不整页structuredClone丢native句柄。控件导航id仍原source 101..103，源图不捏造成已有图标。

## update完整规则

- base update计划；首次activated发team.endOfNightStatus='shipment'，不是伪造双方ready。hasFinished后必须真实pollForEndOfNewDaySync返回true才exit(false)，绝非自行true。
- 真实updateSaveGameMenu返回quit才清实例并savedYet=true。无provider/实例明确拒绝，不把final timer到期当成功保存。
- weatherX += elapsed.Milliseconds×.03；animations从尾到头真实更新/删过期。
- outro依次fade800→牌匾按ceil(componentMs×.35)下滑到centerY-64→暂停700→newDayPlaque/newRecipe，非冬且真实主实例延时1500播放真实雨/rooster→final2000并清动画；未保存则真实createSaveGameMenu且当帧return；只有savedYet后才扣final，结束后hasFinished，下一步真实同步。
- intro按componentMs×(旧左鼠标按下?3:1)；跨500ms阈值才分类sound、重置该dial current/previous；空类stoneStep；intro<0默认snap/money声并重置total dial。
- intro完成、非月底且非outro：无昨雨才依序消费源RNG。初始随机位置/rows后，四级独立条件概率.001/.0002/.00005/.00001：倒置/普通稀有飞行、dimSlowBird、双排flock、周期飞行。每种interval/loops/sourceRect/motion/alpha/scale/period/shake与RNG顺序完整保存为真实sprite provider descriptor。
- 非月底且非outro不论雨否均烟囱smokeTimer扣componentMs，≤0重置50、actual sprite1000ms/1000loops、色按雨SlateGray/White、alphaFade.0025、负y随机速度/100/4、acceleration(-.001,0)。月底不产烟。
- moonShake>0才扣componentMs。所有计时保留GameTime.Milliseconds分量，不能把1000ms单帧当扣1000（源是0）。

## draw完整分支

雨背景/绿雨双tint、三层云天气X不同速度、冬/非冬前景颜色与水平翻转，真实animations夹在源对应层；晴夜背景/月28月亮shake、第11次脸部total-time眨眼、双段2556前景；绿雨最后叠10%green。alpha保留源未clamp表达，由真实颜色消费器处理。

summary按intro逐500阈值显示6分类：昨天日期牌匾、分类首Item/plus、俄文加宽label、6槽digit背景、实际MoneyDial绘真实categoryTotals、币框、intro≤0才ok。只真实含物组有可点击分类，total仍显示。

detail max1280×920、actual Item draw stack、DisplayName+`x`每件真实价格（源不是数量）、本地化total与getNumberWithCommas、真实SpriteText宽度补` .`点线、最后源超宽减末字符、back/forward。字体宽度不递增明确拒绝，避免空provider造成无限循环；不擅改源信息布局。

outro遮黑/当前或昨日牌匾/真实动画/存后finalfade；真实SaveGameMenu绘制；鼠标是否绘制按effective Snappy/intro/outro规则，并计划透明度1。没有原素材；自有主题消费器必须映射源Rect，不宣称贴图已齐。

## 可消费API与权威约束

`createShippingMenu(items,p)->{state,intents,items:consolidatedSnapshot}`；`parseShippingItems`同shape；事件/update/reposition→{state,intents}；draw另draws。来源items必须已由真实销售事务结算/移交，报告模块不承担或重复执行售出与发钱。

必要provider：

- getShippingContext()->{dayOfMonth,season,language,wasRainingYesterday,snappyMenus,gamepadControls,oldMouseLeftPressed,isMainInstance}，getUIViewport()/getGraphicsViewport()，getFrame()->{elapsedMilliseconds,totalMilliseconds}，isGreenRainDay(day-1,season)真实来源。
- consolidateStacks(items)->独立已合并Item快照（复用实际Item堆叠能力，必须保品质/元数据/数量），sellToStorePrice(item,-1)真实价格，getPreserveType(item)映射源enum，countsForShippedCollection/isAnimalProduct，getItemDisplayName；未知目录或售价不得编造零价/原版价。
- getShippingBatchId()->真实非空已结算批ID。stats/collection/achievement/richpresence计划附effectId，同批重复构造不得重复记账；实际宿主同快照/事务去重。本类parseItems原public方法重调会追加源6组并再次发计划，因此只对同批解析一次，不能每帧重构报告冒充累计销量。stats明确是销量记录，不是钱。
- hasPlayerAchievement/hasFarmerShippedAllItems真实成就查询，缺目录明确未绑定，不白送。
- 复用MoneyDial所需getPlayerMoney/真实rng/合法digit贴图/TemporaryAnimation生命周期；nextInt半开、nextDouble/nextBool；create/update/drawTemporaryAnimation必须实际实现自有动画。不带原图文件。
- create/update/drawSaveGameMenu、pollForEndOfNewDaySync真实保存/同步能力；isRainingHere真实天气；没有这些能力不能完成“就绪/保存”。base导航/exit/music/sound/delayed sound/achievement/stats计划由实际宿主确认执行。
- doesMenuInputContain真实键位绑定、hoverClickableTexture，loadString/getNumberWithCommas/getSpriteTextWidth/getYesterdaysDate/getDateString真实本地化，不复制原台词目录。

未接正式overnight UI/实际SaveGameMenu/team网络同步/源背景图集，因此本批不是新出货系统已上线声明。root已有真实销售钱包不可再消费categoryTotals发钱，stats命令必须依真实batch事务去重，健康积分绝不参与此余额。

## 唯一必要证明

`node /tmp/couplefit-shipping-proof.mjs` PASS：一次合成真实价格快照分类60+80=140、品质/数量保留、source intro→summary/dial→detail→Escape返回→确认outro→实际save provider退出→真实新日同步exit；fixture钱包始终123、没有销售/钱命令。`node --check game/ported/menus/shipping-menu.mjs` PASS。无矩阵，无真实私人健康数据。
