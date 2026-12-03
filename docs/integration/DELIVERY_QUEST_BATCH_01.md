# ItemDeliveryQuest 纯流程，第 1 批

2026-12-04。完整读取本地 `Stardew Valley/StardewValley.Quests/ItemDeliveryQuest.cs`，537行，SHA-256 `46b8c818d40554f125595f8d6c4ba1cd158b6f3d189797b26bb0f932a33b0bdc`。来源不是开源授权；没有原版NPC表、季节物品表、翻译正文或世界场景被导入。

目标 `game/ported/quests/item-delivery-quest.mjs`，复用已有Quest、DescriptionElement、Item clone/split；本批不改它们及store/main/任务台账。正式delivery宿主尚未接，不能记为已能在地图交付。

## 全成员覆盖

| 源行号/成员 | 目标与状态 |
| --- | --- |
| 14 targetMessage；18 target；22 ItemId；26 number；29 parts；32 dialogueparts；36 objective | 同名plain字段（number=1，parts/dialogueparts=[]，objective/target/ItemId/targetMessage=null）；继承createQuestState，subclass=ItemDeliveryQuest、questType=3 |
| 39 无参构造 | createItemDeliveryQuest()，不生成随机任务或物品 |
| 47 target/item构造 | createItemDeliveryQuest({target,itemId},{qualifyItemId})，真实qualification结果null才保留原ID |
| 59 六参数构造 | fields questTitle/questDescription/objectiveKey/returnDialogue；title标_loadedTitle，objective变DescriptionElement，保留完整base状态 |
| 69 initNetFields | 只做字段映射，未伪造NetFields/NetString/NetInt同步或XML |
| 78 GetValidTargetList | validItemDeliveryTargets：所有玩家friendship key并集/配偶集合；CanSocialize及ItemDeliveryQuests条件或Town默认；排除Child；真实getNpc存在/可见 |
| 99 loadQuestInfo（至446） | loadItemDeliveryQuestInfo：已有target不重新抽；无友情/有效target返回原值；抽target→Wizard邮件资格fallback Demetrius→标题→季节crop15%或常规季节物品→-5/-6映射→真实registry实例→source金钱奖励→模板/对话/objective。所有世界数据/RNG/原文本必须provider |
| 448 reloadDescription | reloadItemDeliveryDescription：空描述才loadQuestInfo，parts/dialogueparts顺序拼接Description；无dialogue且有id时真实Quest raw字段9非空回退targetMessage |
| 479 reloadObjective | reloadItemDeliveryObjective，非null objective经Description渲染入_currentObjective |
| 487 checkIfComplete | checkItemDeliveryQuest：未完成、真实NPC IsVillager=true、目标名、准确qualifiedID、单堆足量；probe完全不扣/不完成/不生成模板。少量非probe返回13615不足提示intent；成功full split number→reloadDescription→NPC对话→友情150 daily或255 story→共享questComplete intents |
| 529 GetGoldRewardPerItem | itemDeliveryGoldReward：Object真实Price×3；非Object真实salePrice×1.5f后截断。未知价格明确拒绝，无新wallet/自动支付 |

## 生成模板实际范围

sourceDeliveryTemplate完整实现原loadQuestInfo中的key组合选择，不包含翻译正文：crop的Demetrius/Marnie/Sebastian/普通分支；Cooking的故事/星期文本/Sebastian；edible的背景故事与Demetrius/Marnie/Harvey/Gus；inedible的Emily；普通9组三段；结尾对话通用选择及Wizard/Haley/Sam/Maru/Abigail/Sebastian/Elliott覆盖；moneyReward结尾与objective。samBandName/elliottBookName及对应真实LoadString在故事分支明确要求提供。

需要自有任务叙述时可注入buildTemplate({state,item,target,crop},context)，必须返回真实parts/dialogueparts，缺失不成功。source key常量的存在不意味着拥有原版翻译/NPC/剧情内容。调用者可完全用自有key和现文字provider。

发现源Cooking路径中random<.33已构造parts后，仍无条件访问null questDescriptions.Length（约216–253）；会空引用崩溃。本适配保留已构造的故事parts，跳过该无效数组选择，再继续Sebastian/最终对话，这是明确修正而非隐性省略。其他模板分支按实际source key/RNG流程执行；RNG由nextInt/nextDouble/nextBool或rng注入，不宣称与.NET二进制随机流相同。

## 依赖与宿主契约

- 生成：allFarmers[{friendshipData,spouse}]、characterData（Map或object）、getNpc、checkCondition、当前friendshipData、mailReceived、season/dayOfMonth、RNG、possibleCropsAtThisTime、randomItemFromSeason、qualifyItemId、createItem、objectPrice或已知item.price/salePrice、loadString、npcDisplayName。
- 文本：沿Description需要getItemData/getNpcDisplayName等；本模块将npcDisplayName作为同名显示provider别名，并把生成用的真实NPC副本标为NPC供多态渲染；不修改原NPC。非crop Object模板必须实际Type和Edibility字段（可getObjectData提供），缺失明确拒绝而非编造Cooking/可食属性。
- checkItemDeliveryQuest(state,{npc,item,activeItem?,probe},context)→{state,matches,completed,consumed,remainingItem,intents}。consumed/remainingItem保持品质、颜色、风味和modData。activeItem可显式给真实当前持物；与任务ID不符或不足则拒绝，修正source检测event.item却扣另一个ActiveObject的潜在错扣。宿主必须同事务保存remainingItem与completed，不能应用consumed后再重复消费。
- 与源一致：不跨多个堆凑齐、只交完整number、不额外限制品质、不在probe扣物/加友情/发金币。源number1/number2/monsterName参数与此任务无关，未虚构其用途。
- 日任务共享questComplete需要真实billboardQuestsDone/mailReceived等provider；奖品/邮件/新任务都是intent，缺真实authority不能落实。moneyReward仍待原Quest领取流程，完成时不自动造币或奖励健康积分。
- 本模块提供纯流程，不持久化、不新NPC、不新增任务钱包。完整generation世界分支未浏览器验证，任务地图/关系/邮件联机接线仍未完成。

## 唯一必要证明

一次合成真实交付链PASS：自有NPC+目标3胡萝卜、当前5份品质2/color/modData；probe命中但不消费/无intent/不完成；实际交付只扣3、余2metadata完整，原state/item不变，友情255及Quest完成intent；再次交付已完成任务拒绝；不足probe无对话副作用；真实Object价12对应reward36。没有扩大生成/奖励/浏览器矩阵，不宣称原NPC文本或daily经济已验收。
