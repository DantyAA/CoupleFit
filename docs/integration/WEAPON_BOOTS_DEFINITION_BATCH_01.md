# WeaponDataDefinition / BootsDataDefinition 可执行类型provider

2026-12-04。完整读取2真实源文件及关联ArgUtility.Get/GetInt、MeleeWeapon.IsScythe、Game1标准sourceRect公式；只复用现Parsed/Base/WeaponData schema，不造原武器或鞋目录。

| 文件 | 行数 | SHA256 | 本批成员 |
| --- | --- | --- | --- |
| WeaponDataDefinition.cs | 107 | 3e6e0e794e4819390af58a26210f25c454425926c35db5f0358c62fd62448c52 | 7可调用+2行为属性 |
| BootsDataDefinition.cs | 102 | a6e321dde8508ddd9445d512a58c31aa328fd70bf2d126f0143be2793bb95d93 | 8可调用+2行为属性 |

新增 `game/ported/items/weapon-data-definition.mjs` 与 `boots-data-definition.mjs`，不改registry/main/farm/machine/现catalog。当前真实项目只有 `existingGrassScytheData()` 47规则，且明确combat/texture/projectiles unavailable；没有真实Boots表。本批factory可供root注册已存在条目，正式注册和获得途径另记，不把测试合成装备标成真实内容。

## Weapon 逐成员

| 源行/签名 | 源语义/真实依赖 | 实现 |
| --- | --- | --- |
| 15 Identifier /18 StandardDescriptor | `(W)` / `W` | Base lowerCamel/Pascal双属性 |
| 21 GetAllIds() | Game1.weaponData.Keys | entries/getWeaponData provider实时键，不默认塞原版全部武器 |
| 27 Exists(string) | null→false；真实字典ContainsKey | 同源；unknown不冒充已存在 |
| 37 GetData(string) | 查WeaponData；缺null；Parsed字段SpriteIndex/Texture/Name/Token DisplayName/Description；scythe类-99其余-98；ObjectType null/RawData保留 | normalizeWeaponData复用已交schema；createParsedItemData真实消费，isScythe默认真实源判断；Token字符串需parseText，已是普通字面名可直接用 |
| 48 GetSourceRect(data,texture,index) | null参数抛错；Game1标准16×16图公式 | source16PixelItemRect；需真实texture宽度，不依据默认SpriteIndex凭空宣称有图 |
| 62 CreateItem(data) | null抛错；ID32/33/34为Slingshot，其他MeleeWeapon | createSlingshot/createMeleeWeapon构造provider；缺失明确拒绝，不造带0伤害/假技能的完整武器 |
| 82 GetRawData(string) | null/未知null；真实WeaponData引用 | provider数据经既有normalizeWeaponData验证/补源schema默认；返回解析记录，不声称默认值是实测combat |
| 94 GetSpriteIndex(itemId,string[] fields) | ArgUtility.GetInt字段15；>=0优先，否则int.TryParse(itemId)，失败-1 | legacyDefinitionSpriteIndex；该遗留方法完整实现，但GetData现代路径仍用data.SpriteIndex，不擅自串错 |

MeleeWeapon.cs:512 IsScythe实际接受47/53/66以及(W)前缀三者；helper保留这些判断不代表本项目已注册53/66。项目当前真实47来自现grass-scythe规则，所有权仍由农场paid工具账本判断，类型工厂不白送工具。

## Boots 逐成员

| 源行/签名 | 源语义/依赖 | 实现 |
| --- | --- | --- |
| 13 Identifier /16 StandardDescriptor | `(B)` / `B` | 双命名 |
| 19 GetAllIds() | GetDataSheet.Keys | entries/getBootsData；缺真实表时空目录 |
| 25 Exists(string) | null false，其余ContainsKey | 不把未知鞋当已实现 |
| 35 GetData(string) | slash字段：sprite经GetSpriteIndex；texture字段9否则Maps\\springobjects；name0/displayName6/description1；category-97，raw字段数组 | createParsedItemData；空字符串texture不是null，按源保留，不强行回退；name空白fallback仍走Parsed的真实本地化provider |
| 46 GetSourceRect(data,texture,index) | null保护，16×16标准图 | 复用weapon模块导出的几何helper，无第二套tile算法 |
| 60 CreateItem(data) | new Boots(ItemId) | createBoots真实构造provider；缺构造明确拒绝，不仅伪造一张可穿戴卡 |
| 70 GetDataSheet() | DataLoader.Boots(Game1.content) | getBootsData同步provider或entries；不擅自读取未知Data/Boots内容 |
| 77 GetRawData(string) | null/未知null，raw.Split('/') | string slash记录；类型错误拒绝，不把自有对象字段猜成旧表 |
| 89 GetSpriteIndex(itemId,fields) | 字段8>=0覆盖，否则numeric ItemId，失败-1 | 同源helper，支持命名自定义ID+真实override |

ArgUtility.cs:284 Get默认allowBlank=true，**不trim原字符串**；GetInt:560才使用int.TryParse（可含首尾空白和正负号）。实现保留这个区别，没有把鞋名/描述/纹理的空格偷偷清除。int32边界与geometry乘法溢出明确拒绝，避免错误atlas绕回；JS负零归零以等同C# int。

Game1.cs:15400 sourceRect公式为 `x=(index*16)%texture.Width; y=trunc(index*16/texture.Width)*16`，并非先把宽度/16取整再当列数。非16整倍数atlas也按真实源公式；未知真实宽度拒绝。无实际纹理provider，Parsed.getRenderInfo.renderable=false，源Maps路径只保留为元数据。

## 冻结API

```js
const weapon = createWeaponDataDefinition({
  entries:{'47':existingGrassScytheData().data}, // 或getWeaponData()->Map/object
  createMeleeWeapon:(id,parsed)=>actualInstance,
  createSlingshot:(id,parsed)=>actualInstance,
  parseText, isScythe,                       // 可覆盖真实宿主
  getUnnamedItemName,getErrorItemName,       // 沿Parsed/Base
  assetExists,loadTexture,logError,
  getErrorTexture,getErrorTextureName,getErrorSourceRect,
});
const boots = createBootsDataDefinition({
  entries:{}, // 或getBootsData()->真实Data/Boots slash字典
  createBoots:(id,parsed)=>actualInstance,
  ...sameParsedProviders,
});
```

默认没有entries即空目录。所有标准方法lowerCamel/Pascal兼容；保护方法GetRawData/GetSpriteIndex/GetDataSheet也提供对应桥。GetErrorData保留完整派生definition身份，不把武器错误metadata误绑成另一个基类实例。ParsedItemCache沿Base Map，不新增自动缓存改变source.GetData行为。

## 唯一必要证明

`/tmp/couplefit-weapon-boots-proof.log`：真实existing47仅1条、分类-99、无图不可渲染、缺真实Melee构造拒绝；同一次纯合成链验证Slingshot32/普通武器两构造分支、source非整列atlas计算、legacy字段15/8覆盖与numeric fallback、鞋slash原空白保留、默认atlas不等于可渲染、默认真实Boots目录为空、错误metadata派生身份正确。Slingshot/Boots条目明确synthetic，不是新增真实装备或获得途径；没有新钱包/资产/浏览器矩阵。
