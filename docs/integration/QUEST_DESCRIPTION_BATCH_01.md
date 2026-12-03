# Quest DescriptionElement 与本地ref/list值语义，第 1 批

2026-12-04。完整读取 `Stardew Valley/StardewValley.Quests/` 三个来源文件，153行，未改quest/activity/main/store/台账。来源为用户本地反编译内容，不是开源授权。

| 文件 | 行数 | SHA-256 |
| --- | ---: | --- |
| DescriptionElement.cs | 110 | 611f5cd07d6732af779b4c68852635fba5937c66734128e2d6ca8973cb137b9f |
| NetDescriptionElementList.cs | 26 | 5f06fbf747cb9d626960881f1c79451ce4cbfd3309de227c934ee7ac9746178a |
| NetDescriptionElementRef.cs | 17 | 9f63905922305310c137e99da97ac7e0d40485bfe684bd9b58e717f2d38a88ce |

目标单模块 `game/ported/quests/description-element.mjs`。已调查现公共模块：没有可直接复用此专用LoadString多态替换的token resolver；本源不调用TokenParser，因此不引入另一任意模板解析器。字符串与占位格式交给宿主已有loadString(key,...args)。

## 逐成员覆盖

| 来源成员 | 可执行映射/边界 |
| --- | --- |
| DescriptionElement 12 serializer | 未伪造XmlSerializer；原Character/Item多态XML需真实编解码provider，不在此批 |
| 20 translationKey / 24 substitutions | createDescriptionElement返回同名字段，保留数组元素引用；不修改原替换参数 |
| 27 NetFields | 未提供Netcode；本模块只有本机值语义 |
| 31 无参构造 | createDescriptionElement()等价key=''、substitutions=[] |
| 39 key/params构造 | createDescriptionElement(key,...values)，key可null；建立新参数数组但不clone每个value |
| 47 loadDescriptionElement | loadDescriptionElement完整类型分支：空白key=''；嵌套Description递归；Object经真实registry显示名；Monster源专门翻译；NPC经真实name provider；其他值原样传给LoadString |
| 97–108 0/1/2/3/更多参数分发 | JS varargs同一provider保留实际参数个数，不在模块先字符串化；零参数Dialogue.cs.7/.8才将所有slash替成空格、只TrimStart(' ')，保留尾空格 |
| NetDescriptionElementList 8 无参 | NetDescriptionElementList()，空本地values |
| 12 IEnumerable构造 | 复制容器并保留原DescriptionElement引用，null元素允许；不克隆元素 |
| 17 capacity构造 | 指定容量不创建空slots，count仍0；JS capacity为本地分配意图，不假NetList内存结构 |
| 22 Add(string key) | add/Add(string)创建DescriptionElement(key)；另接受element/null作为继承Add值语义薄适配；不是literal显示文本 |
| NetDescriptionElementRef 7 无参 | NetDescriptionElementRef()默认value=null |
| 12 value构造 | ref保留传入element身份；value/Value读写同一对象；XML Serializer赋值尚未实现 |

模块导出 create/load/isDescriptionElement、NetDescriptionElementList/Ref及create别名；list提供count/Count、get/set、toArray、iterator，引用不变、只复制外部数组容器。NetList/NetExtendableRef其余网络delta、版本、事件、序列化、冲突和宿主权威不在本批，isNetworked恒false以明确没有联机能力，不能因类名带Net标记联机已完成。

## 源特殊行为与provider契约

- classifySubstitution(value)可显式返回object/monster/npc/value；嵌套Description优先；默认识别项目现Object/ColoredObject/Furniture物品，以及明确标记Monster/NPC。不会把所有Item（如Tool）都当Object转换名称。
- object需要getItemData(qualifiedId)，无qualified ID时需要qualifyItemId；支持真实ParsedItemData DisplayName/displayName。未知物品没有名称则拒绝，不发明物品。
- NPC需要getNpcDisplayName(npc.name)。Monster为Frost Jelly选 `Strings\\StringsFromCSFiles:SlayMonsterQuest.cs.13772`，其他选 `Data\\Monsters:{name}`，最终取翻译最后slash段。
- 源Monster英文分支曾临时加s，但后面无条件再次翻译并覆盖，因此最终**没有s**；本模块忠实保留两次翻译及最终结果，没有自称修复原文语法。没有原版怪物目录/任务内容被引入。
- 缺loadString/registry/name provider明确抛错；不把缺文本吞为空串。对对象递归环或深度256以上明确拒绝，替代源栈溢出，是安全边界差异。
- root的正式quest host可直接createDescriptionElement(自有key,...真实值)，用已有本地化字符串表实现loadString；不要将未经授权的原Data文本填入项目。无翻译表时应保持未接，不让key原样冒充正式中文描述。

## 唯一必要证明

一次合成链PASS：嵌套描述、真实Object registry显示名、Monster翻译末段及两次调用、NPC显示名拼成最终文本，原替换引用不变；Dialogue零参数slash/仅去前空格；空白key不需provider；list容量4但count0，Add(key)创建元素，ref/list均保留同一element身份与修改可见，isNetworked=false。未做新测试矩阵，不宣称任务引擎/Netcode已接入。
