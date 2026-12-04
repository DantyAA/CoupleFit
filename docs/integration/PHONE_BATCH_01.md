# Phone / IPhoneHandler / DefaultPhoneHandler 可执行转译：批次 01

## 完整来源

| 完整读取本地源（均相对 StardewValleyDecompiled） | 行 / bytes | SHA-256 |
| --- | --- | --- |
| `Stardew Valley/StardewValley.Objects/Phone.cs` | 245 / 6408 | `124462add2ae69eb4b59efd169ae6099183b5fc952d134d738b70ef052cd1460` |
| `Stardew Valley/StardewValley.Objects/IPhoneHandler.cs` | 27 / 1348 | `c54db1e06a56dea39c17d01927dd39b6fb351368a9ec8184335dbc0e75e2e6f3` |
| `Stardew Valley/StardewValley.Objects/DefaultPhoneHandler.cs` | 457 / 16550 | `21997a9c896f8082ed3ac2e98b7c608139d165bdff7679742a56359deafe9ef4` |
| 直接依赖 `StardewValley.GameData/StardewValley.GameData/IncomingPhoneCallData.cs` | 51 / 3223 | `20f08ffac78f687d560570d0c7eff8d25df435f55e41420360f691289b3f9242` |

三主源共729行/24306bytes；另完整核查51行10字段data依赖。Phone：2构造器、11方法、1属性、2常量、8静态字段。接口：4方法。Default：10方法及嵌套OutgoingCallIds六常量。全部成员有可执行映射，未声称世界/商店/联机/音频引擎完成。

来源是反编译项目，不称开源；仅转源流程，没有拷贝原来电目录、电话号码声音、NPC日程数据、商店库存、剧情文本、音源或贴图。CallIds/本地化key/源分支日期条件属于源代码中的控制参数，不表示项目已具备对应NPC或日程。

新增文件仅 `phone.mjs`、`phone-handler.mjs`、`default-phone-handler.mjs`（均在game/ported/objects）及本文，未改共享宿主/台账、未提交。

## IPhoneHandler 全方法

| 源行 | API / 结果 |
| --- | --- |
| 11 CheckForIncomingCall(Random) | `checkForIncomingCall(rng)→{callId:string|null,rng}`；纯计划显式返回推进的随机状态，替代源可变Random引用 |
| 17 TryHandleIncomingCall(id,out action) | `tryHandleIncomingCall(id)→{handled,action:descriptor|null}`；action是可调度数据，不把JS函数写入存档 |
| 21 GetOutgoingNumbers | `getOutgoingNumbers()→[{callId,text}]`，真实provider结果，不生成号码 |
| 26 TryHandleOutgoingCall | `tryHandleOutgoingCall(id)→{handled,intents}`，不假设商店已打开 |

`createPhoneHandler`严格要求四方法；`checkPhoneHandlerIncoming/tryPhoneHandlerIncoming/getPhoneHandlerOutgoingNumbers/tryPhoneHandlerOutgoing`严格验证结果并复制。handler functions在运行上下文中，不存在phone runtime存档里。

## Phone 全成员与顺序

`createPhoneRuntime`对应源InstanceStatics会话共享字段：`{rng:null,phoneSoundPlaying:false,ringingTimer:0,whichPhoneCall:null,lastRunTick:'-1',lastMinutesElapsedTick:'-1',intervalsToRing:0}`。PhoneHandlers从明确 `p.handlers` 注入，主端应注册真实`createDefaultPhoneHandler`及mod handlers，不另建逐实例列表。原`r`变为可序列化rng状态；tick用规范Int64字符串，避免>2^53精度丢失。多个电话必须共享同一个runtime，不得每台重新创建。

| 源成员/行 | 实现与真实行为 |
| --- | --- |
| 16–38 PhoneHandlers / r / _phoneSoundPlaying / ringingTimer / whichPhoneCall / lastRunTick / lastMinutesElapsedTick / intervalsToRing | 上述共享runtime与明确handlers注入；随机引擎通过provider推进，团队事件不伪装成本地广播 |
| RING_DURATION600 / RING_CYCLE_TIME1800 | `PHONE_RING_DURATION/PHONE_RING_CYCLE_TIME`；声态整个cycle可true，绘制仅timer在0..600之间摇动 |
| 40 TypeDefinitionId | `phoneTypeDefinitionId()`=`(BC)` |
| 42–53 两构造 | `createPhone(null,p)`或position：真实default/baseObject(position,'214')；命名Telephone、Crafting、big/canBeSetDown。214只是source构造参数，项目工厂负责合法映射 |
| 56–73 checkForAction | `checkPhoneForAction`：probe true；先取callId再StopRinging；空来电发showTelephoneMenu；有来电尝试处理，失败才HangUp |
| 78–94 HandleIncomingCall | `handleIncomingPhoneCall`：第一个有效handler action；openBox→freeze500→schedule500ms→真实callsReceived计数+1意图。不能在展示对话后才记次数，原输入player不写 |
| 96–125 updateWhenCurrentLocation | `updatePhone`：非current location直接返回；新tick且eventUp直接返回（无baseupdate）；只在新tick处理ring周期；timer0先phone音与flagtrue，再加整数elapsed，>=1800清timer/flag；其余按源最后baseupdate，同tick不重复响铃 |
| 127–135 DayUpdate | `dayUpdatePhone`：baseDayUpdate必须先应用，再按真实uniqueGameId/daysPlayed createRandom，清ring/call/interval；不重置lastRun/lastMinutes ticks。返回hostApplyOrder明确基类先于返回状态 |
| 138–174 minutesElapsed | `phoneMinutesElapsed`：非master resultfalse且不base调用；按共享tick去重；interval0时按handler顺序检查，首非null设3并fireTeamRingPhoneEvent；其他interval减一至0发null；不擅自把团队事件当本机Ring。baseMinutesElapsed结果由真实基类宿主提供，明确resultProviderRequired |
| 177–180 IsRinging | `isPhoneRinging`返回_soundflag，不误当whichPhoneCall非null |
| 184–196 Ring | `ringPhone`：null/空白停止；有效incoming action才设call/reset timer/flag；无效非空id保持原ring状态，不错误清除已有来电 |
| 199–209 StopRinging | `stopPhoneRinging`清call/timer/interval；只有实际_soundflag true才Immediate stopCue并清flag |
| 212–216 HangUp | `hangUpPhone`先Stop再current-location openBox音 |
| 220–230 GetIncomingCallAction | `getIncomingPhoneCallAction`按handler顺序，第一个handled就返回action（即使null，不继续fallthrough） |
| 232–244 draw | `phoneDrawPlan`：临时隐身为空；先真实baseObject draw，再ParsedItemData sourceRect(1,parentIndex)覆盖；timer>0且<600或shake才x/y两次随机；64×128目的矩形、alpha、源depth保持 |

实例复制、ID与绘制复用公共Item和实际ParsedItemData（getTexture/getSourceRect），无假纹理。音效/基类动作/团队事件都是有序intents，主端需要真实实现。Phone静态会话状态不是第二存档系统，主端可按场景会话保存或丢弃，不触碰健康数据。

## DefaultPhoneHandler 全方法

| 源行/方法 | 可执行 API 与完整流程 |
| --- | --- |
| 17–36 OutgoingCallIds | 六常量AdventureGuild/AnimalShop/Blacksmith/Carpenter/Saloon/SeedShop，仅source业务ID，不复制实际电话号码或商店目录 |
| 39–51 CheckForIncomingCall | `checkDefaultIncomingCall`先唯一base random<.01；依次真实来电表、IgnoreBaseChance、TriggerCondition（带真实location/player/rng）；符合列表用真实Next选一，空列表null且不多消耗选择随机 |
| 54–124 TryHandleIncomingCall | `tryDefaultIncomingCall`：实际表存在、MaxCalls/真实callsReceived、RingCondition、green rain全部检查；成功捕获call snapshot为delayed descriptor，不立刻对话 |
| 同方法的source闭包 | `showDefaultIncomingDialogue`：实际TokenParser；SimpleDialogueSplitBy非空白时split多对话；否则实际getNpc、缺npc警告、FromDisplayName、portrait存在/缺失警告/实际加载、真实clone/placeholder NPC provider，最后Data/IncomingPhoneCalls translationKey与实际文本intent。不复制原NPC sprite或portrait |
| 127–142 GetOutgoingNumbers | `getDefaultOutgoingNumbers`先真实RequireNpc前五显示名，真实邮件含Gil_Telephone或Gil_FlameSpirits才加Marlon；没有NPC/邮件provider不假提供号码 |
| 145–170 TryHandleOutgoingCall | `beginDefaultOutgoingCall`按六ID派发，未知false；既有六入口 `callAdventureGuild/callAnimalShop/callBlacksmith/callCarpenter/callSaloon/callSeedShop`复用此实际流程 |
| 173–202 CallAdventureGuild | dial/freeze4950/delayed连接；连接时fresh读取mailForTomorrow，MarlonRecovery则alreadyrecovering，否则open+afterDialogues；后续fresh itemsLostLastDeath有物品才forceCanMove+真实Recovery商店意图，否则NoDeathItems |
| 205–240 CallAnimalShop | 连接时festival、Marnie真实scheduleKey fall_18/winter_18/Tue/Mon闭店、900..1600营业及1% rare，否则closed；无论营业否均appendafterDialogues查询动物价格/挂断问题 |
| 243–301 CallBlacksmith | festival优先，其次daysLeftForToolUpgrade（1天/多天参数），再winter_16/Fri，再900..1600/rare/closed；后续工具成本/挂断菜单 |
| 304–384 CallCarpenter | festival→真实Town社区工程days>0→实际buildingUnderConstruction/builder.daysUntilBuilt（无builder为0）→summer_18/Tue/900..1700/rare/closed；后续stock，houseUpgradeLevel<3才housecost，另buildingcost与hangup |
| 387–421 CallSaloon | festival→1200..2400且fall_4须>=1700；实际dishOfTheDay有无与rare/闭店变体；最后直接captured location HangUp，不误加afterDialogues菜单 |
| 424–456 CallSeedShop | fresh dayOfMonth→真实shortDayName，festival优先，CommunityCenter可达或非Wed且900..1700才open/rare，否则closed；后续seedstock/hangup问题 |

阶段API：`beginDefaultOutgoingCall`产生source dial/freeze4950与 `{type:'defaultPhoneOutgoingConnected',callId,locationId}`；定时器到期才调用 `completeDefaultOutgoingCall`读取最新世界；afterDialogues触发时才调用 `completeDefaultPhoneAfterDialogues`读取最新player。禁止启动拨号时把原日程/施工/stock结果算死。菜单与挂断沿源捕获locationId；Guild source使用当前location拨号音且Recovery商店真实宿主另执行。

问题菜单给 `createQuestionDialogue` 意图：promptKey、questionKey telephone、responses源key及localizationKey。主端可消费到现有问题/列表UI，不新增一套独立预览。stock/toolcost/buildingcost回答的实际商店/建筑流程属于真实location answerDialogueAction，不在此source三个文件内；没有provider就不声称已能查询价格/开店。

## 直接数据依赖：IncomingPhoneCallData 全十字段

`normalizeIncomingPhoneCallData`显式规范 TriggerCondition/RingCondition/FromNpc/FromPortrait/FromDisplayName/Dialogue/SimpleDialogueSplitBy 默认null，IgnoreBaseChance默认false，MaxCalls默认1，CustomFields默认null（实际string字典）。保留显式null、空字符串与负MaxCalls，负数<0才无限；不生成任何原来电条目。CustomFields只保留，不给其虚构行为。

## 关键 provider 契约

- `p.handlers` 是上面四方法对象数组；Default由`createDefaultPhoneHandler(p)`形成闭包。
- `createRandom(uniqueGameId,daysPlayed)→rngState`；Default `randomNextDouble(rng)→{value,rng}`、`randomNext(rng,min,max)→{value,rng}`；TriggerCondition provider返回 `{value:boolean,rng}`，显式保存GSQ随机消耗；RingCondition不传rng时返回boolean。不能以Math.random假代原种子算法。
- Default实际数据：`getIncomingPhoneCalls` Map/record；`getPlayer`，callsReceived record/Map、mailReceived/mailForTomorrow/itemsLostLastDeath数组、daysLeftForToolUpgrade/houseUpgradeLevel整数；`getCurrentLocation/getCurrentLocationIdentity`；`isGreenRainingHere/checkConditions`；`getNpc/requireNpc`真实scheduleKey允许null；`getWorldPhoneContext`提供实际时钟/节庆/Town工程/buildingUnderConstruction/builderData/dishOfTheDay/dayOfMonth。不能把缺provider当false或默认stock0。
- 文本/头像：`parseTokenText`、`assetExists/loadTexture`、`createDialogueNpcCopy/createDialogueNpcPlaceholder`；placeholder的源spriteDependency只是明确依赖，不附原sprite。
- `worldRandomNextDouble`是营业rare的真实Game1.random流，与来电seed RNG不同，不能混为一套。
- Phone `getLocalPlayerCallCount`，draw `getDataOrErrorItem/globalToLocal/randomNext`，真实基类 Object/音频/调度/afterDialogues/团队事件由intents消费者执行。`getWorldPhoneContext`不得含私人健康测试数据。

## 一条必要综合证明

合成provider链复用真实ParsedItemData：Default来电随机选中、maxCalls限制与六可拨名单 → master minutes用>2^53的Int64 ticks去重并发team event → 显式Ring →500ms实际ringtimer/flag/绘制VM → 接听先停cue再schedule500、计数意图但原player不修改 → 延迟simple对话split → Carpenter4950ms回调按新施工2天优先于Tue闭店 → afterDialogues房屋等级2有四选项 → Guild恢复流程只有真实shopprovider意图 →未知号码false。通过：`PASS Phone handler/default incoming/RNG/team-event/tick/ring/pickup/Parsed draw/delayed fresh building/menu plans`。三个模块语法检查通过；未跑矩阵或新增浏览器预览。

## 尚未接入与宿主顺序

本批纯流程没有安装项目NPC、IncomingPhoneCalls数据、原shop目录、网络团队ringEvent、真正拨号/phone cue、调度器/afterDialogues、phone214项目工厂/放置家具、正式玩家callsReceived持久化或base Object分钟结果。主端必须将每个callback对应玩家/地点/会话鉴权，并在真实世界锁/CAS内更新；计数、ring runtime、世界事件不可被重复消费。DayUpdate先base后返回rng重置的顺序有明确hostApplyOrder，不可反过来触发源基类。未假称永久能力、音源或商店已上线。
