# 从体重目标到每日饮食

原表单要求用户先知道四个结果。现改为先填身体资料和期望日期，再预览热量与营养素并确认。只使用本机当前账号的数据，用户保存前保留旧目标。到期停止使用，更新体重后复算。日界沿用上海时间 05:00。

参考 [OpenNutriTracker](https://github.com/simonoppowa/OpenNutriTracker/blob/main/lib/core/utils/calc/calorie_goal_calc.dart) 的目标体重和每周变化流程（GPL-3.0，Flutter/Dart），以及 [NIDDK](https://www.niddk.nih.gov/health-information/weight-management/body-weight-planner) 的日期规划。SparkyFitness 限非商业使用。未移植第三方代码或素材，直接扩展现有浏览器 ES 模块、日期输入和进度组件。

起始值采用 [Mifflin–St Jeor](https://pubmed.ncbi.nlm.nih.gov/2305711/) 静息估算乘活动系数，含平时训练。每公斤 7700 千卡是粗略线性换算，未模拟代谢适应，不能预测达标日期。默认供能比例 50/20/30 在[成人营养素分配范围](https://www.ncbi.nlm.nih.gov/books/NBK578486/)内。活动系数、比例和限制为产品默认策略，不代表个人医学处方。

限 20–78 岁，当前和目标 BMI 均需至少 18.5。减量取每天 500 千卡、维持量的 20% 和可用余量中最小值，保留静息估算且不低于女 1200、男 1500 千卡。增量最多每天 300 千卡。超出时给出按此规则推算的最早日期，不直接套用极低摄入量。孕期、哺乳期及特殊饮食需求不适用。

验证使用合成数据覆盖减重、维持、增重、日期与体重边界，手机浏览器模拟检查预览、阻止过快变化、保存和刷新恢复。未进行临床验证。
