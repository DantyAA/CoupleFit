# FishPonds 数据逐文件转译

全部读取用户提供的两份源文件，保留 C# 默认值与 nullable 字段。复用本项目已有 schema、校验和 ItemQuery 能力，不引入新引擎或重复计时器。

FishPondData：Id、RequiredTags、Precedence、SpawnTime、ProducedItems、PopulationGates、CustomFields。FishPondReward：RequiredPopulation、Chance、ItemId、MinQuantity、MaxQuantity。

选择器要求全部标签满足，较小 Precedence 优先，相同顺序保留首项。这里只实现数据与选择，不代表完整鱼塘玩法完成；生产、扩容和实际库存由鱼塘宿主继续接线。

- StardewValley.GameData/StardewValley.GameData.FishPonds/FishPondData.cs — SHA256 `625496deead08e4907407848ae59da0ea6be5fc2d3948ae4c1e821e83405fd67`
- StardewValley.GameData/StardewValley.GameData.FishPonds/FishPondReward.cs — SHA256 `e048f45789c1d8888d960345877dfd84ac62536e402f5148cc049cf457376775`
