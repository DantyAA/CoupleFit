# TV.cs：频道、节目回调与真实天气/菜谱计划

完整读取本地 `StardewValley.Objects/TV.cs` **707行、28187字节**，SHA-256 `24bc6d473ff941e53d73793d12d47f807dfb0cea130d10101c4f8c8e59fb398d`。**25个构造器/方法、6常量、4字段（含静态weekToRecipeMap）**全部映射。用户本地反编译参考，不称开源授权；没有复制节目表、菜谱目录、台词、Fish/Location目录或图集。

新增 `game/ported/objects/tv.mjs`；不改主端/store/台账。先调查并复用现Furniture纯快照、Item qualifiedId、WorldDate的日期推进/weekday/ordinal，天气由已存在天气宿主提供权威forecast与日期修正；真实ItemRegistry/Parsed资料由provider提供给渔讯显示。节目只补源特有channel callback和筛选，不引入另一天气系统、配方账本或库存。原TemporaryAnimatedSprite/光源以主题VM/配置意图表示，无原贴图默认可用。

## 稳定 API 与所有权

- `createSourceTV({baseState?|itemId?,tile?},p) → {state,intents}`：真实Furniture或createBaseFurniture(...)，复用createFurnitureState；state增加currentChannel=0/screen=null/screenOverlay=null。`newSourceTVCopy`仅重新构造同ItemId/tile，未复制正在播的节目。
- `checkTVAction(state,{who,justCheckingForActivity},p) → {state,value,channels,intents}`：返回question dialogue及callback token `selectChannel`，不注册global函数。频道按真实日期/邮件/stat条件出现；probe只true，不生成节目或改物品。
- `selectTVChannel(state,{who,answer},p)`：green-rain特殊屏优先（包括answer Leave）；否则token选择Weather/Fortune/Livin'/The/???/Fishing。screen只为动画描述，dialogue与afterDialogues callback为意图；70907灯为真实配置意图，宿主需使用现light renderer/texture。
- `proceedTVScene(state,p) → {state,intents,player?,team?,runtime?}`：按screenOverlay sentinel推进一次，最终关机清屏/移灯。外界callback必须使用最新TV revision，不能重放旧screen=null快照来重复发物或改邮件。
- `turnOffTV`清三状态及removeLightSources70907。没有擅自创建玩家可拥有光源。
- 天气：`tvTomorrowForecast/tvWeatherForecast/weatherId`、`tvIslandWeatherForecast`、`setTVWeatherOverlay(state,{island?,weatherId?},p)`复用WorldDate.advanceGameDate。实际 `isMasterGame/weatherForTomorrow/netWeatherForTomorrow/getWeatherModificationsForDate/getWeatherForLocation('Island')`必需，不以随机模拟天气替换已有天气账本。provider返回location weather的`weatherForTomorrow`字段。
- 菜谱：`tvWeeklyRecipe(p) → {dialogues,player,team,runtime,intents}`；`tvWeeklyRecipeEntry(data,id,p)`只在未知真实recipe时增加player.cookingRecipes[name]=0。必须与真实玩家学习记录同事务保存；learnCookingRecipe意图为通知/提交计划，不得再把state与意图各执行一次加两份。
- `runtime={weekToRecipeMap:null|record}`显式承接源静态缓存，独立于每台TV状态。`team.lastDayQueenOfSauceRerunUpdated/queenOfSauceRerunWeek`单独返回，root须按团队同锁保存。静态地图不应每台TV分别随机重建。
- `tvFishingInfo/tvSanitizedFishingLocation`真正消费有序Fish表与LocationData.Fish/SpawnFish条件、当前季节与registry显示名；不将当前鱼塘概率目录伪装成原节目数据。
- `tvView`先baseFurnitureDraw，然后真实`updateSprite(sprite,currentGameTime)→{sprite,intents}`与屏幕/overlay的主题VM。没有sprite provider明确失败，不能假装屏幕已活动。

### 主要真实 provider

`p.date={year,season,day}`采用项目WorldDate（autumn映射原Fall），daysPlayed为实际UInt32；`p.player`为真实当前玩家投影（mailReceived/cookingRecipes/isMale/dailyLuck/team.sharedDailyLuck），checkAction的who可与本机player不同。loadString/parseText没有默认原文。每日随机 `createDaySaveRandom()→{nextInt(min,max)}`、全局randomInt(min,max)、getAllFarmers()真实数组快照、getCookingChannelData()/getTipChannelData()、getCookingRecipeDisplayName来自真实目录。空缺目录不偷偷发source配方。

天气需isGreenRainingHere、isGreenRainDay(rawTomorrowDay,currentSeason)、hasOrWillReceiveMail、loadFestivalData/formatTime；Fish需getFishData/getLocationsData/getLocationByName/checkConditions/getItemData/getSeasonNameFromNumber/getTimeOfDayString。???频道需真实createItem('(O)103')与同事务世界/邮件副作用；没有provider不假造任务物品。

## 全成员映射

|源行|源成员|可执行对应与关键分支|
|---|---|---|
|14–24|6频道常量|`TV_CHANNELS`：custom1/weather2/fortune3/tips4/cooking5/fishing6；source特殊9999/666按分支保留|
|26–31|currentChannel/screen/screenOverlay/static weekToRecipeMap|前三为TV state；static表由外部runtime快照承接，不假全局缓存|
|33–35|TV()|`createSourceTV`默认真实baseFurniture provider|
|37–40|TV(itemId,tile)|同函数itemId路径；复用Furniture状态，GetOne不带节目|
|43–80|checkForAction(who,checking)|`checkTVAction`：probe、Weather/Fortune、Mon/Thu tips、Sun料理、Wed>7重播、Fall26/doves/mail诅咒、pamNewChannel渔讯、Leave、question+Halt|
|83–86|GetOneNew()|`newSourceTVCopy`真实Furniture构造provider|
|88–143|selectChannel(who,answer)|`selectTVChannel`：绿雨强制9999；按首token各频道；screen主题sprite元数据与原位置/scale/depth；???音乐与偏移；afterDialogues token；已选频道>0灯70907配置|
|146–167|getFortuneTellerOpening()|`tvFortuneOpening`，全局randomInt0..4及真实player.isMale分支；LoadString仅键|
|169–172|getWeatherChannelOpening()|`tvWeatherOpening`，真实loadString|
|174–181|getScreenSizeModifier()|`tvScreenSize`，1468/2326为4，否则2|
|183–194|getScreenPosition()|`tvScreenPosition`，1466/1468/2326/1680/RetroTV各bounds偏移，未知返回零向量，未擅自为项目未知电视型号造屏位置|
|196–313|proceedToNextScene()|`proceedTVScene`：天气先默认/绿雨屏id776/777→可能Island→off；fortune共享luck大值屏/个人luckoverlay→off；tips/recipe/fishing sentinel两阶段；9999off；666闪光/音/物品103世界计划/mail/off|
|315–321|turnOffTV()|`turnOffTV`，current0/清屏/清overlay/remove70907|
|323–330|setWeatherOverlay(island)|`setTVWeatherOverlay`无weatherId路径，WorldDate实际tomorrow，岛weather或主/客权威forecast+日期修正|
|332–358|setWeatherOverlay(weatherId)|同函数显式ID：Snow/Rain/GreenRain/Wind季节/Storm/Festival/default矩形、帧数/间隔、screen+(3,3)*size、overlay深度|
|360–456|getFishingInfo()|`tvFishingInfo`，skip全年鱼字符串、按LocationData.Fish的boss/season/itemId/GSQ筛选、sanitized地点去重、registry名fallbackraw、第一时间段/天气文字、每4条flush；源不flush尾部保留|
|458–472|getSanitizedFishingLocation(name)|`tvSanitizedFishingLocation`，Town/Forest=River，Beach=Ocean，Mountain=Lake，其他空；不伪造场景|
|474–481|getTodaysTip()|`tvTodaysTip`，daysPlayed%224表键，缺key真实fallback loadString|
|483–514|getRerunWeek()|`tvRerunWeek`，最多32已播周、一次静态映射、真实所有farmer未知周优先、DaySaveRandom选周；无未知从全部周抽，Next(0)沿源可0、外层max1|
|516–542|getWeeklyRecipe()|`tvWeeklyRecipe`，%224/7、整周期周32、Wed团队按当前WorldDate.TotalDays只刷新一次rerun；source捕错回program1，团队/缓存作为纯结果|
|544–559|getWeeklyRecipe(channelData,id)|`tvWeeklyRecipeEntry`，真实recipe display、两句节目文案（来自provider）、已知/未知提示、未知才加0；不发食物或资源|
|561–575|getIslandWeatherForecast()|`tvIslandWeatherForecast`，实际Island tomorrow：Sun随机两文案键/Rain/Storm/其他???；保留WorldDate计算调用|
|577–584|getWeatherForecast()|`tvTomorrowForecast`，真实明日主/客forecast修改后调用ID重载|
|586–640|getWeatherForecast(weatherId)|`tvWeatherForecast`，Festival目录load异常fallback、名字/场地/时间、Snow/Sun全局随机文案键、Rain/GreenRain/Storm/Wind季节分支|
|642–664|setFortuneOverlay(who)|`setTVFortuneOverlay`，个人DailyLuck<-0.07/<-0.02/>0.07/>0.02/default，源overlay矩形/位置/间隔，未知luck明确拒|
|666–691|getFortuneForecast(who)|`tvFortuneForecast`，shared±.12特殊、个人luck阈值、负小luck创建未使用DaySaveRandom并用全局随机、luck恰0最后覆盖提示；不把luck当健康积分|
|693–706|draw(batch,x,y,alpha)|`tvView`，先base，再screen.update+draw，再overlay.update+draw；不以定时器另走程序/重发配方|

## 明确保留的源边界/异常

原FishingInfo只每满4条才加入allDialogues，结束时尾部1..3条不flush；本批保留，不假称每条都会展示。未知TV ItemId的screen position原本为(0,0)，root若要项目通用型号应独立明确适配，不能默称源支持。

天气green-rain预判传dayOfMonth+1/原season，可能是29；真正forecast修正用WorldDate跨月，二者原流程不同。选择频道未无条件清旧screenOverlay，源unknown answer/Leave可能维持旧currentChannel而再加灯，本批不悄改。源???分支邮件Add与物品103须真实权限和同事务幂等，不因生成意图就算发放完成。

本批没有给出原节目或承诺真实NPC/Island场景。实际Furniture点击、主端选择UI、内容本地化/素材、玩家学习、团队重播缓存、多设备CAS、世界掉落/邮件、天气主/客authority及light renderer由现宿主后续接。本模块只读真实依赖并返回纯计划，未触健康账本或现实数据。

## 唯一必要纯证明

一次Node对话生命周期PASS：真实Furniture投影→周日频道选项→自有program1播报→未知projectSoup仅学习0一次且原player不改→screen/overlay VM→下一callback关机移灯→重看已知不再次learn；同链随后winter28天气播报调用现WorldDate跨为year2 spring1（两次forecast/overlay均一致），绿雨接口仍收到原day29/winter→Rain overlay→下一callback off。LoadString/节目文案均显式夹具，不含原目录内容。语法通过，未扩矩阵或浏览器回归。

## 本批正式消费：已有日历天气预报

`game/tv-forecast-host.mjs` 已将 tvTomorrowForecast 接入 main.js 现有日历，不新增HUD按钮。沿用现天气权威与 WorldDate 跨季跨年日期，晴雨文字使用项目自有文案。四季末日期与实际 nextWeather 对照通过，构建通过。这里只接明日天气辅助流程；实际电视家具、频道界面、节目内容、学菜谱与多人节目缓存未接，台账为 partial-runtime-connected。
