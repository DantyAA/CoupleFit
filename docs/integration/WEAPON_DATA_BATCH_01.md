# Weapons 数据及现有草场镰刀投影，第 1 批

2026-12-04。复用既有 schema helpers、GenericSpawnItemData、草场纯核心及已收费镰刀权威字段，无新战斗系统/钱包/库存。来源是本地反编译项目，不代表开源授权；本批没有原版武器数据表或美术。

## 完整来源目录

根 `StardewValley.GameData/StardewValley.GameData.Weapons/` 实际 2 文件，146 行，均全文读取：

| 源文件 | 行数 | SHA-256 | 可执行目标 |
| --- | ---: | --- | --- |
| WeaponData.cs | 80 | 7c3ed703703848143dc25700add40ff5c99b0cbf119ca4e38c3938ef5af1cfd2 | game/ported/data/weapons/weapon-data.mjs |
| WeaponProjectile.cs | 66 | 27e0161fcc34488fffca259304b09bf7c7dead5cb7fa7a4fc3d40aae9bacc6f0 | game/ported/data/weapons/weapon-projectile.mjs |

数据类无方法/构造器，完整覆盖 20+15 字段：

- WeaponData：Name/DisplayName/Description/Texture/Projectiles/CustomFields=null；MinDamage/MaxDamage/Speed/Precision/Defense/Type/AreaOfEffect/SpriteIndex=0；Knockback=1；MineBaseLevel/MineMinLevel=-1；CritChance=.02；CritMultiplier=3；CanBeLostOnDeath=true。
- WeaponProjectile：Id/Item=null；Damage=10；Explodes=false；Bounces=0；MaxDistance=4；Velocity=10；RotationVelocity=32；TailLength=1；FireSound/BounceSound/CollisionSound=''；MinAngleOffset/MaxAngleOffset=0；SpriteIndex=11。Item 非 null 时完整委托已有 GenericSpawnItemData，Projectiles 保留 null 与空数组区别。

源 Type 等 int 不是新限制枚举；遵循 Int32 校验，不将文档说明代替未知数据值。未从说明脑补怪物伤害、距离或物品获取。

## 真实薄接

`game/weapon-data-host.mjs` 的 existingGrassScytheData 只投影此前草场已有工具签名：Type=0、itemId='47'、isScythe=true；这不是新查到的原版镰刀配置。MinDamage 等只是源 schema 默认占位，availability.combat/texture/projectiles=false，CustomFields 同样标记未知，未接 ItemQuery 武器目录。

`game/grass-farm-bridge.mjs` 仅将原 `g.scythe ? {kind:'melee',weaponType:0,itemId:'47',isScythe:true} : null` 替换为 grassScytheTool(g.scythe)。此工具 Type 现在实际消费规范数据；所有动物 capability 转发、购入 15 经营币、持有权、草场采集、草种/干草库存与共享农场事务保持既有流程。host 不授予镰刀，不接受调用者伪造武器级别。

本批并未接入 WeaponProjectile 实际发射/碰撞/反弹/声音、MeleeWeapon 动作/战斗、怪物/矿洞掉落、武器贴图或死亡掉落。只是两个完整数据 schema 和既有镰刀的正式签名投影，不能记作完整武器系统。

## 必要验证

仅一次 Node smoke：20/15 字段数量及默认、嵌套 projectile→GenericSpawn、非法 Type 拒绝、host 输出与原镰刀对象深相等、未持有返回 null；正式 grass bridge 模块成功加载。未扩展矩阵或跑全套。
