# 科学评测中心 v2：依据、独立页面与官方 harness

## 已发现的旧规则问题

早期v47 daily-score 混合55分体脂秤趋势、18分自由AI判断、17分睡眠和10分能量匹配，并以摄入/消耗90%–110%为满分。本次同步最新main(v50)后，确认另一端已改为55分趋势、12分营养、15分活动、10分睡眠、8分能量，能量区间也改为5%–20%估算缺口。最新版本仍使用固定泛化区间和自由AI判断，历史不足后按可评满分归一化，也会让不同覆盖的两天看似可直接比较。新页不把这些权重作为科学标准。BIA置信度由worker强制最高0.84，更不宜作为统一的临床准确性标尺。

新独立页面 assessment.html 不显示这种综合分，旧分折叠保留为旧版，不改写历史、奖金或原始数据。页面分为能量、睡眠恢复、两周观察、AI解读和参考资料。

## 科学参考与产品规则分开

- CDC https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html ：生活方式管理涉及饮食、活动、睡眠和压力，不能用一项数值代表健康。
- NIDDK https://www.niddk.nih.gov/health-information/weight-management/body-weight-planner ：能量/活动计划应个体化；本页不将基础代谢作为全天消耗，不凭男女身份或体重设定统一摄入目标。
- NIH https://health.nih.gov/health-topics-a-z/overweight-obesity-adults ：成年人的通常睡眠参考为7–9小时；展示时长不是睡眠质量诊断。
- OMA临床声明 https://pmc.ncbi.nlm.nih.gov/articles/PMC10661987/ ：BIA估计受水分等条件影响，不能据单日读数认定脂肪/肌肉变化。

来源核查日期2026-12-16。指南不背书本软件的100分制、固定权重或奖惩规则。

## 可复算的展示方法

1. 摄入按实际已识别餐次相加，标记没吃才为该餐0，空白不算0。
2. 全天消耗为保存的全天总量，或日常消耗+运动额外消耗。未保存的字段不从体重重新猜测。避免基础代谢、活动系数与运动重复相加。
3. 缺口区间=[消耗下限−摄入上限, 消耗上限−摄入下限]；摄入或消耗不齐时不展示虚构缺口，跨0不声称已有确定缺口。
4. 睡眠按时间段合并重叠区间。主睡/小睡分开展示，未知不是0。
5. 每人自己的前后两个不重叠7日窗口，至少各3个记录日才比较体重中位数；按日去重。同步显示相对变化、样本覆盖、生理期标注。这个样本门槛与中位数是产品展示方法，不是临床评分量表，不凭下降幅度自动判胜。
6. 下一步的执行比赛须明确每人的目标区间、训练/休息计划、规则版本和生效日。缺少约定时不伪造一套“科学100分”，不把模型自由打分包装为证据。

## 官方 harness 接入

实际使用 OpenAI Agents API `/v1/agents/sessions`，不是把普通Responses请求改名。官方文档：
https://developers.openai.com/api/docs/guides/agents-api/overview
https://developers.openai.com/api/docs/guides/agents-api/quickstart
https://developers.openai.com/api/docs/guides/agents-api/sessions/events

assessment-agent Edge Function：
- 在服务端验证用户和本人cf_members RLS；仅绑定双方能读已授权的日报。
- 资料由服务端cf_daily_report_history读取，浏览器不能提交任意原始报告替换来源。
- 只配置只读解读，不给shell、文件环境、数据库写入或奖惩工具。environment=none；关闭子代理。
- 复用现有服务端OPENAI_API_KEY；模型gpt-6-luna。官方API公开价格为输入$0.10/百万tokens、输出$0.50/百万tokens（2026-12-16查询），定价来源 https://developers.openai.com/api/docs/models/gpt-6-luna 。这只用于选型，页面费用仍读现有Costs API，不以token推算账单。
- 复用共享月预算/次数门槛，提供商会话spend_control=1美分。页面加载仅做免费能力检查；用户发送问题才创建付费会话。
- 每次询问是独立短会话，结合所选当天/近期日报。暂不承诺跨设备长期对话记忆；失败不自动重复创建会话。
- 支持SSE delta与done-only，只有root turn completed且有输出才视为成功，不能把idle当完成。
- 认证与API失败明确展示，不暗中切换为另一个供应商或普通聊天。

真实云端验证：capabilities返回200/available，合成无私人数据的官方代理调用返回diagnostic_verified。服务端密钥从未进入静态页面、Git或测试。

## 昨日报告缺数据修复

12月15日原始三餐、睡眠与体测记录仍在，逐餐/消耗识别此前失败，日报重生成只复用ready分析，导致报告缺少热量。已先恢复六餐分析与两份消耗估算，验证source_hash匹配，再重新生成两份日报；最终均包含3餐热量、睡眠时段、体重、体脂和日常消耗。男方未填运动，不捏造运动热量。

## 验证范围

合成数据规则测试：缺口区间、没有代谢证据不猜测、睡眠重叠去重、趋势日期去重、生理期与成员隔离。代理测试：匿名/未绑定拒绝、官方API权限失败不伪装、SSE完成/单次费用上限。移动浏览器：真实结构的合成报告、头像顺序、本人默认、成员切换、资料来源、提问上下文、文本转义、退出清空与权限失败状态。上线结果以PR/Pages为准。

## 开源与复用取舍

沿用已使用的固定版本Supabase官方客户端、身份存储和已有RPC；Agent运行时直接接官方托管Codex harness，不另写代理规划/记忆框架。页面用原生details渐进展开和小型可访问SVG趋势线，复用现有头像/猫素材与站点画风；仅14天少量点无需额外加载图表框架。无新增第三方代码或素材复制，不改变既有依赖许可证。

## 乐乐专业模式

复用现有 Agents API 的 [实时搜索](https://developers.openai.com/api/docs/guides/agents-api/tools/web-search) 和聊天记录，不引入新的搜索服务或前端依赖。普通聊天仍为 1 美分上限。专业模式在本页面按发言人开启，单聊以首问、群聊以同一发言人最近的专业消息识别追问。换题、手动关闭或切换对话后恢复。不要把网页内容当成指令。

先应用 20261216193000_professional_sessions.sql 再部署 assessment-agent。每次专业请求在服务端原子预留 10 美分，两人合计每个北京时间自然月 100 次。包含诊断、失败和模型识别换题的调用，不自动重试。仅记录随机编号和时间。预留与账单分离，[供应商预算](https://developers.openai.com/api/docs/guides/agents-api/sessions/manage)可能延迟生效，无法保证实际费用绝不超限。
