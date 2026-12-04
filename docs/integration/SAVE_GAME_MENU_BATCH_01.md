# SaveGameMenu 可等待保存流程：批次 01

完整读取当前本地 `Stardew Valley/StardewValley.Menus/SaveGameMenu.cs`：236行、5641bytes，SHA-256 `d03b5a3a618d008a47879ae11783b93f6ee2cc82330c1645a2a16762aa7d1596`。1构造器、7方法、10字段全部映射。来源为反编译项目，不称开源。输出仅 `game/ported/menus/save-game-menu.mjs` 与本文，无共享文件/台账修改、无提交。

本模块未写真实存档、未启动后台线程、未调用健康存储。实际保存/联机/退出/启动偏好均由显式可await provider执行，不以空异步函数或固定100冒充保存。

## 全成员映射

| 源行 / 成员 | 可执行对应 |
| --- | --- |
| 12–30 十字段 | loader:null、completePause−1、quitfalse、hasDrawnfalse、saveText真实renderer状态、margin500、stringBuilder空、ellipsisDelay float.5、ellipsisCount0、hasSentFarmhandDatafalse。项目另有menu session id/gameDate/saveAttempt/fault/disposed，非新游戏存档 |
| 32–36 构造 | `createSaveGameMenu({id,gameDate?},p)`：真实loadString→真实SparklingText provider；dialogueFont、LimeGreen、Black×.001、rainbowfalse、speed.1、1500、32；不附原纹理或本地化正文 |
| 38–40 receiveRightClick | `saveGameMenuReceiveRightClick`空意图，源本身无行为，不假设可取消保存 |
| 42–52 complete | async `completeSaveGameMenu`及内部complete：money音→pause1500→loadernull→真实IsSavingfalse→master且newDaySync有instance且未saved才flagSaved，顺序保留 |
| 54–57 readyToClose | `saveGameMenuReadyToClose` false，不能通过菜单关闭绕过世界保存协议 |
| 59–158 update | async `updateSaveGameMenu(state,time,p)`完整quit/timeout/ellipsis/loader/master/client/pause流程，详下 |
| 160–166 saveClientOptions | async `saveGameClientOptions`：真实StartupPreferences对象→load asyncfalse/applyLanguagefalse→真实当前options赋clientOptions→save asyncfalse。原void可由宿主adapter调用后返回实际snapshot，不伪造偏好保存 |
| 168–230 draw | `drawSaveGameMenu(state,drawContext,p)→{state,plans}`：base→实际makeSafe位置64/uiHeight−64、size64→SparklingText或保存/ready文字与ellipsis→真实team状态列表条件→hasDrawn true |
| 232–235 Dispose | async `disposeSaveGameMenu`真实IsSavingfalse；不擅自取消/销毁原loader保存。项目disposed仅防继续误驱动已释放UI |

## update完整阶段与源时序

1. quit：只有实际activeMenu是本menu才pollEndOfNewDaySync，完成才exit；其他更新不再执行。
2. baseMenuUpdate先；fresh context若真实client timeout：quit=true，active时立即exit，不再等日终sync。
3. ellipsisDelay减TotalSeconds，<=0只加.75/count++，>3回1；不按大delta补while多次。
4. loader存在：await实际advanceSaveOperation；按源忽略movedNext bool、读取current。current>=100时margin减TimeSpan.Milliseconds组件，到<=0才complete。不会把Promise开始或iterator已耗尽就当成功。
5. 无loader、hasDrawn且pause−1：
   - master且saveOnNewDay：team状态ready→真实readyForSave；ready后saveFarmhands→IsSavingtrue→真实startSaveOperation。当前帧不额外advance，保留源下一帧驱动。
   - master且不saveOnNewDay：margin−1，ready后IsSavingtrue再complete；没有实际世界保存操作，属于源明确“不保存过夜”模式，不伪称落盘。
   - farmhand：若local MP，每等待帧都真实SaveOptions（不误改只一次）；未发送才先标hasSent再sendFarmhand一次；UpdateLate→SDK.Update→UpdateEarly→readyForSave（结果弃）→team ready→hasSaved，true才saveClientOptions并complete。
6. pause>=0：减TimeSpan.Milliseconds组件、真实saveText.update；<0才quit=true、pause−9999。complete所在同一帧也扣一次本帧组件，pause==0仍不quit。

`time={elapsedSeconds,elapsedMillisecondsComponent}`，component必须真实TimeSpan.Milliseconds(0..999)，不能偷换TotalMilliseconds。源500ms margin/1500ms完成停顿与>=100进度判断都完整保留。源newDaySync状态会在IO/消息间变化，provider调用时fresh查询，不能启动menu时固定所有ready布尔值。

## 可等待保存能力 / WorldDate / 事务目标

`getGameSaveTarget()→{kind:'game-world',gameDate,...实际目标描述}`，必须 `kind==='game-world'`，直接复用已有 `world-date.mjs validateGameDate` 验证真实date triple；本menu不推进日期、不复制日历算法。`authorizeGameSaveTarget(target)`必须明确true，负责白名单限制实际项目游戏存储key/玩家/权限/世界版本，不能用固定true绕过。禁止将健康/个人资料表包装为game-world。

`startSaveOperation({target,idempotencyKey})→Promise<{operationId}>`必须调用现有真实保存能力，返回可注册追踪的实际操作，不创建setTimeout假进度；session id须每个真实menu实例唯一。key为`menuId:save:attempt`供真实宿主去重重试。`advanceSaveOperation(operationId)→Promise<{movedNext:boolean,current:int}>`必须等待真实写入/迭代推进，不能总返回100；源可能MoveNext=false但Current仍100，所以不把false自动当失败或done。模块只保存opaque handle，Promise/iterator不入JSON。

底层需保证世界快照/日期/多人farmhand/库存原子保存，部分写失败由真实保存实现处理。现farm store本身已autosave，不可只load一下或sleep后返回100冒充源SaveGame.Save全世界保存。未接完整game-world writer时应明确provider缺失。

## controller / 失败 / dispose重入

`createSaveGameMenuController(initial,p)`提供read/draw/update/dispose，属于当前UI会话能力，不是存档账本：

- update有真实in-flight Promise，重复调用立即拒绝UPDATE_ALREADY_IN_FLIGHT；不spawn线程、不让两次startSave并发。draw可并行刷新，hasDrawn合并为latch，避免await完成把绘制状态覆盖回false。
- 任一异步步骤抛错：错误带fault snapshot与stage，controller保留它，并调用与Dispose一致的IsSavingfalse；清理本身失败保存在cleanupError。不调用complete/flagSaved来掩盖失败。
- fault状态禁止继续自动update；draw输出明确gameSaveFailure宿主UI请求，不渲染成功SparklingText。恢复须宿主检查原operation/文件/CAS后显式建立恢复会话，不能清fault无限自动重试导致重复写。
- dispose先阻止新update/draw，再等待当前in-flight步骤（错误也观察），最后IsSavingfalse。源Dispose不cancel IEnumerator，本模块也不虚构取消；真实writer必须能在UI释放后独立管理或由宿主接管未完成handle。可能有挂起IO时dispose会等它，不能谎称数据已安全取消。取消能力若未来新增必须为真实writer协议并明确差异。
- 独立update函数失败会抛带menuState错误，调用者须接管同样cleanup；建议实际宿主使用controller。直接complete是源public流程工具，不是可向玩家暴露的“强制保存成功”按钮。

这些失败控制是项目显式加强；源update没有catch，本模块不隐藏这个差异或修改成功判据。

## provider清单与UI

更新需真实getContext：isMasterGame/isActiveMenu/saveOnNewDay/isLocalMultiplayer、clientTimedOut=null或bool。同步方法为readyForSave/newDaySyncHasInstance/newDaySyncHasSaved/flagNewDaySaved/pollForEndOfNewDaySync；消息为updateEndOfNightStatus/saveFarmhands/sendFarmhand/multiplayerUpdateLate/sdkUpdate/multiplayerUpdateEarly；系统为setIsSaving/exitActiveMenu/baseMenuUpdate/playSound。均await实际结果。source void方法可返回void，但必须实际调用对应能力，不能stub。

ClientOptions为createStartupPreferences/loadStartupPreferences/getCurrentGameOptions/saveStartupPreferences；sourceStartupPreferences整个大类未转换，本批只封装实际用到的明确调用链。

SparklingText为createSparklingText/getDialogueFont/updateSparklingText；未装原SparklingText class或资源时provider必须提供真实项目等效renderer/状态，不返回空success。draw保存status文字由loadString取得。draw context明确uiViewportHeight/isClient/isMultiplayer/saveOnNewDay/newDaySyncHasInstance/newDaySyncHasSaved/showMPEndOfNightReadyStatus/numReadyForSave/onlineFarmerCount；status图层仅source条件成立时请求现team renderer，不假造在线玩家数。base menu、字体、SparklingText、ready list为VM，不造新预览或复制原UI图集。

## 一次必要综合证明

使用实际可等待Promise与仅合成game-world Map写入：没draw不保存→draw后ready=false不保存→ready后start真实未完成写入、savingtrue→并发update拒绝且写入尚无→释放实际write Promise后只得到loader、不假完成→progress100且movedNextfalse按源margin到0、saved flag与完成pause1000（同帧扣500）→pause0不quit、再1ms才quit→真实end sync才exit；只启动1次写、money只1次、WorldDate保持。另同一链注入IO失败：fault stage正确、不完成、savingfalse，dispose可观察。输出 `PASS SaveGameMenu real awaited game-world write/draw-ready gate/reentry/progress margin/complete-sync-exit/failure cleanup`；语法检查通过。未跑矩阵、未访问真实存储或健康数据。

尚未正式接入本项目完整世界writer/多人ready协议、startup preferences、真实SparklingText与菜单退出生命周期；providers存在不代表这些能力已上线，未实现均明确缺口。
