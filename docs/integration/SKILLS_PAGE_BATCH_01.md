# SkillsPage.cs：真实技能、职业与角色只读展示

完整读取本地 `Stardew Valley/StardewValley.Menus/SkillsPage.cs`：**677 行 / 32172 字节**，SHA-256 `2a609b0fbf0d5b8c4dd4794e8770da6aa3d556f7660c2e40f003f16d106c83c3`。覆盖 **1构造器+6方法=7行为、12字段、17常量**。用户提供反编译参考不是开源授权；没有复制原职业/技能文案目录、徽章/角色图集或NPC素材。

新增 `game/ported/menus/skills-page.mjs`。先核查现ClickableMenu、ClickableTextureComponent、BuffEffects和技能源数据；直接复用刚交基类构造/组件/鼠标导航/tooltip/textureBox。没有第二技能等级系统，不从BMI、减脂评分或健康积分推导等级；读取真实farmer玩法等级/buffs投影，未修改健康或任何账本。

## API与真实provider

- `createSkillsPage({id,x,y,width,height},p) → {state,intents}`：真实ClickableMenu base初始化；2档职业5/10及5技能，实际CC tracker eligibility。`getProfessionForSkill`在source中即使当前等级未达5/10也调用，宿主不能将未知-1职业伪造为已选择。
- `parseSkillsProfessionDescription(lines,{blurb='',title='',newLine='\n'})`：首行title、余行拼blurb；空列表保留原两个值，不凭空写职业。
- `skillsPageEvent(state,{type:'click'|'rightClick'|'hover'|'snapDefault',x,y,elapsedMilliseconds},p) → {state,intents}`。右击空行为来自source。hover才改变临时角色panel frame/timer、职业高亮，不推进农场/技能数据。time使用source **Milliseconds分量**，不是TotalMilliseconds。
- `skillsPageView(state,p) → {state,view:{plans,readonly:true,skills}}`。提供自有renderer可消费的全部source技能格/职业徽章、角色、CC/房屋/矿层/精通/节日视觉计划；不修改任何真实farmer、mail、货币或技能。
- `getFarmer()`真实只读数据：farmingLevel/miningLevel/foragingLevel/fishingLevel/combatLevel、buffs的FarmingLevel/MiningLevel/ForagingLevel/FishingLevel/CombatLevel、name/bathingClothes/qiGems/houseUpgradeLevel/mailReceived/activeDialogueEvents。构造/hover/view不会覆写它。显示顺序source **0/3/2/1/4**，未把Mining/Fishing索引混同。source的j=5 Luck分支在j<5循环不可达，本适配不凭空增加第6行。
- `getWorldContext()`真实字段：masterCompletedCommunityCenter、masterMailEffective（hasOrWillReceive）、masterMailReceived（已收）、localMailEffective、language、timeOfDay、seasonIndex/season/dayOfMonth/year、isGreenRain、goldenWalnuts、lowestMineLevel、masteryExp、totalGameMilliseconds、finishedJojaRoute。注意Joja绘图用已收信，而ctor/click用effective mail，两者不混同。
- CC provider `requireCommunityCenter()`真实location依赖；`shouldCommunityNoteAppear(area)`、loadString真实项目文案。没有现CC世界时明确缺宿主，不能always true造已解锁徽章。source tracker labels不可读时???、点击不打开。
- 职业 `getProfessionForSkill(skillId,level)` / getProfessionDescription(number) / getProfessionTitle(number) / getSkillDisplayName(index)真实目录；项目自有catalog可供应替代文案。getFarmerTitle真实角色称号，不按BMI生成。
- 渲染 getCursorTexture/getTexture(role:'cursor'|'cursor16'|'objects')/getPortraitBackground/measureSmallText/getTextColor/avatarDrawPlans。`texture:null`明确renderable:false，不偷偷引用原图；sourceTile73/858是纹理映射提示，实际atlas由宿主提供。角色renderer得到完整frame/sourceRect/UIflag/夜色参数，不能用空回调声称角色已上线。
- 房屋烟：真实totalGameMilliseconds，三相位709偏移、负余数旋转/位移与alpha；源高房等级时才显示。最低矿层>120换骷髅层；getStardropsFound真实统计；getMasteryLevel/drawMasteryBar真实MasteryTracker provider，不造exp或升级。
- 冬季礼物头像：`getWinterStarParticipant()`实际选择、loadCharacterWinterTexture真实尝试、失败才用实际npc.spriteTexture；getMugShotSourceRect真实NPCsourceRect，height-5保留。没有NPC能力就明确抛缺provider，而不是假造对方/节日。
- hoverTextView复用刚交基类真实字体/安全区/纹理providers。输入是实际UI像素Int32，页面base导航由父菜单聚合skillAreas/skillBars/trackers后统一处理。

## 原剧情副作用隔离

源第7次点击已完成CC的Junimo会添加 `activatedJungleJunimo` 玩家信件。本模块只增加**临时菜单点击次数**并产生显式 `request-player-mail` intent、两声音；不写真实mail/健康/积分。root若无该原剧情世界可不执行请求，不能把生成intent标成剧情已开启。图中激活外观只根据getFarmer实际mailReceived显示；重复纯旧快照不冒充幂等持久服务。

同理tracker点击只发open-junimo-note{fromGameMenu:true,area,fromThisMenu:true,returnTab:'skills'}；没有假新场景或原任务目录。当前页面是只读玩法投影；所有原世界动作是否执行由真实宿主能力决定。

## 全成员映射

|源行|成员|实现|
|---|---|---|
|12–44|17 region常量|SKILLS_PAGE_REGIONS，special1..9、skull/town key、CC tracker、5 skill area IDs|
|46–68|12字段|state4组件列表、hoverText/Title/professionImage、panel index/timer/rect/frames、timesClickedJunimo|
|70–270|SkillsPage(x,y,w,h)|真实base、panel64/136/128×192、source空specialItems（neighbor空操作无新物）、CC六tracker、职业5/10与导航、5真实skillAreas/等级说明|
|272–287|parseProfessionDescription(ref blurb,ref title,List)|parseSkillsProfessionDescription，title首行、正文换行/空保留|
|289–293|snapToDefaultClickableComponent()|snapDefault，skillAreas非空才base getID0；按source不擅自建组件列表，主菜单需先populate|
|295–322|receiveLeftClick(x,y,playSound)|Junimo严格范围/主玩家CC/Joja/effectiveMail/本地已收信条件，7次点击请求；实际已知tracker才open；sourceplaySound参数未包声音，保留|
|324–326|receiveRightClick|真实source空行为|
|328–374|performHoverAction|tracker label→bar职业正文/title/icon+scale0→area说明优先；panel timer减Milliseconds、index循环0/1/0/2，仅离开重置index不重置timer|
|376–676|draw(batch)|完整分支VM，下面清单|

## draw完整内容

1. 日/夜portrait背景，实际FarmerRenderer UIflag和avatar动画。source白色层bathing可108，夜色叠层却用普通panel frame/sourceRect，保留差异。姓名/称号/分割线真实字体度量。
2. 5×10技能格，source5/10职业里程碑留给实际skillBars；其他每格shadow/填充alpha，末列实际技能等级number；临时buff>0数字绿、0级alpha.75。ru/it不同x布局。
3. 真实职业bar绘制；hover scale0时96×96框及职业图；未知name=-1不弹假职业。specialItems在本source始终空，不假称这些key常量已形成完整物品徽章目录。
4. 实际世界GoldenWalnuts/玩家QiGems数值、单项居中偏移；不发货币。CC Joja/Junimo/未读图，六区域完成徽章、实际completed与Joja route条件及activated图，源各mail分支保留。
5. 房屋level+1/长标签偏移与3相位烟；实际最低矿层/骷髅图；Stardrops0/正值/≥7紫色；实际MasteryExp有值才level/bar和俄文宽度修正，否则locked图。drawMasteryBar属于真实源MasteryTracker虚依赖，不新建精通算法。
6. 季节doodle优先顺序greenRain→married→春13/夏11/秋27/冬25→普通季节；冬季18..24或25日15时前、真实Santa信/年份才实际NPC冬衣头像，冬衣load失败回退npc既有sprite；礼物图。
7. actual hoverText/title通过共用hoverTextView，未复制字体/图集。

## 一次必要证明与状态

唯一综合纯链 PASS：真实fixture等级按0/3/2/1/4职业查询顺序、5/10等级门槛3条职业bar、description解析、hover才推进avatar frame、职业hover icon/tooltip/VM、实际farmer所有字段未改。`node --check` PASS。未追加测试矩阵或浏览器。

**adapter-ready，未正式接角色技能页/原剧情世界。** 现farm技能/职业与房屋/精通/NPC provider不足时不能用BMI、健康评分或默认满级补齐；未改共享存档或发健康积分。项目自有技能catalog可逐个映射真正已有的生产/采集经验，缺少的源系统保持显式未接。图像计划与真实render/音乐素材分开，未把可用sourceRect描述算成已有合法贴图。
