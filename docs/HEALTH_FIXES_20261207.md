# 健康打卡修复与日报接入（2026-12-07）

从远端 main `b5b8e9fe5bc9c0eabbdaff2d5181361d6d0795d0` 创建隔离工作树处理。原游戏工作树和未提交草稿未改动，单 agent 推进。

## 五个反馈的处理

1. 已保存图片在今日打卡展示查看/删除操作；查看为可关闭的大图，历史缩略图支持点按放大。删除通过服务端按本人、当天、截止时间和预期照片列表核对，只移除目标引用，不覆盖睡眠、说明等其他字段。进入可重试清理队列后，过期页面不能重新挂回该路径。删除本人照片的 Storage policy 不允许删除仍关联打卡的对象。
2. 填充圆弧伪元素继承圆角，补齐 WebKit mask。已检查 iPhone 截图，完成后的三段仍为圆弧。
3. 实况照片按**静态帧**保存，不保存 MOV 或 Live Photo 动画。原生解码优先；不能解码 HEIC 时，动态加载单独分发的 LGPL-3.0 `heic-to@1.6.7`，见素材目录许可及来源。转换在设备完成，输出 JPEG、最长边2560、质量0.88、输出上限8MB；输入上限40MB。原有8MB内的 JPG/PNG/WebP 直接沿用，不重复压缩截图。
4. 用户明确选择 AI 正式日报成功后才清理：报告和源指纹核验、月度缺交结果先提交，随后删除该日原始打卡行并将精确图片路径放入重试队列。Storage API 删除成功才清除队列。失败、模糊、单位冲突、待复核保留原记录与图片；不触及账号、原有健康评分、游戏账本或未被本日报覆盖的旧体测表。历史月度统计从归档报告读取原缺交结果，不把已清理日期改算成缺交。
5. 返回前台、pageshow、online 时合并重连请求，终止 iOS 暂停期间过期的 fetch，限时恢复/刷新会话并验证身份。同一账号保留表单、文件和草稿，仅换号才清空。暂时网络错误不直接注销，不自动重放写入。已用16分钟时间跳跃与失败恢复合成测试验证；不代表已完成真实 iPhone 16分钟后台验收。

## 六项功能的实际边界

- 北京时间23:00截止后，将**已保存**打卡自动加入日报队列；pg_cron每5分钟补偿遗漏。不能读取或上传手机里尚未点击保存的私有草稿。
- Edge Function `daily-health-report` 使用已有服务端 `OPENAI_API_KEY`、Responses API、图像输入与严格JSON schema。只让模型读取实际图片，数字和单位看不清时保留待复核，不臆测热量或补写体测。
- 独立评分复用已有30/30/25/15管理规则及确认接口。AI辅助评分不覆盖本人确认评分，不是医学评分，不按减重幅度加分。减脂复核看前后7日同日样本、骨骼肌、水分和生理期；证据不足只显示待评，不自动判比赛胜负或发300/700奖金。完整个体目标下的7/28日奖金裁判仍不能因此标为完成。
- 日报包含次日四人份三餐、每种食材总克数、步骤、合并买菜清单、活动/恢复、睡眠与生理期/不适适配。依据现有信息提供一般生活安排；身高、年龄、病史、过敏和孕哺等信息不足时，不伪造个体化热量处方。实际模型输出质量仍待API恢复后联调。
- 双方可在记录页按月份查询云端日报和状态；后台队列、失败和待复核可见。旧测评页入口及原表不能等同新日报完成。
- 最多每份日报3次尝试，重试间隔15/30分钟；每天6次、每月100次调用上限，诊断也计数；每次最多3500输出token。余额、使用/消费限额错误停止盲目重试，429临时限流/5xx/网络超时才进行有限重试。次数/输出限制是成本保护，不是美元账单硬上限。

## 验证与线上状态

- 合成浏览器：6项（两浏览器各3项）通过，含原图查看/删除、圆弧、16分钟恢复与草稿、真实HEIC文件转换、日报展示。iPhone截图已查看。
- Node：9项规则、超时恢复、真实worker处理器的合成成功/异常/存储失败/未授权检查通过。
- 隔离PGlite/PostgreSQL：迁移、有效租约、失败/待复核不删、成功归档、月度金额不变、幂等、陌生账号拒绝、服务端权限、费用次数上限、照片删除CAS和防旧图复活检查通过。没有使用真实健康记录作为测试数据。
- 两份迁移已部署，文件版本已对齐实际 Supabase migration history：`20261207014652` / `20261207014727`。第二份首次因不能直接更新cron.job回滚，改为官方cron.alter_job后部署成功；没有以开放表权限绕过。
- `OPENAI_API_KEY` readiness返回configured=true，但两次不含私人数据的正式OpenAI小请求均返回429，尚未验证真实模型识别/日报成功。已告知用户核对API账单和限额；不打印或索要密钥。
- 定时唤醒已启用，AI预算开关暂为false。等待API核对通过后再开启分析；此时不发起真实用户健康数据分析，不因诊断删除原始资料。不能把部署成功写成AI业务已验收。
- main基线的SQL CI成功、全量移动CI已失败（`47674665897`，失败在Run all mobile browser tests）；本次保留原全量测试，另加独立Health regression及真实SQL检查，不降低既有断言。新CI状态以实际run为准。

## 运维

- `cf_daily_report_wake('diagnostic')` 仅管理员/服务端可调用，使用合成文本并计入调用预算，不读取健康记录；无授权的HTTP POST不能触发调用。
- API已恢复时，先在不泄漏凭据的情况下验证一次诊断。再执行 `update public.cf_daily_ai_budget set enabled=true where id;`；既有定时器会消费排队任务。失败重试次数不能重置以绕过预算。
- 暂停分析：将预算enabled置false；暂停调度：使用cron.alter_job(active:=false)。不删除报告、任务、健康数据或账本。

## 复用与依据

沿用原生dialog、Canvas/文件能力和现有Supabase SDK、Storage与数据库事务；调度使用pg_cron/pg_net/Vault，没有另造定时器服务器或第二套库存。HEIC缺口通过成熟解码器补齐，独立模块保留可替换性。对比现有代码后，仅补充本项目的数据事务、身份保护和报告适配。

- https://supabase.com/docs/guides/functions/schedule-functions
- https://github.com/citusdata/pg_cron （通过函数管理job，非直接写受限系统表）
- https://developers.openai.com/api/docs/guides/images-vision
- https://developers.openai.com/api/docs/guides/structured-outputs
- https://developers.openai.com/api/docs/guides/error-codes （额度/消费限额不盲目重试）
- https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html （饮食、活动、睡眠与个人情况的综合支持）
- https://www.who.int/news-room/fact-sheets/detail/healthy-diet （膳食多样性的一般原则；不作为AI个体医学判断的证明）

## 临时使用 DeepSeek，再切回 OpenAI

2026-12-07 用户决定先用 DeepSeek，OpenAI 可用后切回。复用 DeepSeek 官方 Responses API 兼容协议，不新增 SDK 或代理服务。官方资料：https://api-docs.deepseek.com/guides/responses_api/ 、https://api-docs.deepseek.com/guides/vision/ 。模型固定为支持图像的 `deepseek-flash`，严格结构、评分/复核、日/月预算、失败保留源数据均保持不变。402余额不足不重试。未做真实 DeepSeek 联调，不因兼容文档或本地合成测试标记完成。

在 Supabase Edge Function Secrets 设置 `DEEPSEEK_API_KEY` 和 `DAILY_REPORT_PROVIDER=deepseek`。保留原 `OPENAI_API_KEY`。切回时只将 `DAILY_REPORT_PROVIDER` 改为 `openai`；缺少某服务密钥时停止，不自动向另一服务发送私人图片或产生另一服务费用。可选模型环境变量分别为 `DEEPSEEK_REPORT_MODEL` / `DAILY_REPORT_MODEL`，非已验证模型会拒绝调用。密钥必须留在服务端，不能发到聊天/前端/仓库。接口切换不会重置调用预算。

配置完成后先用一次合成诊断验证；成功前AI预算保持关闭，不自动清理原始打卡。明天是否能领到 OpenAI 额度仍以实际账号页面及连通结果为准，不能先行假定成功并定时盲切。

2026-12-07 配置联调发现服务商字段误填了凭据，readiness曾回显无效配置值。已立即部署白名单脱敏：provider仅返回openai/deepseek/unsupported，非白名单model不回显。已提醒撤销误填凭据并更换；不在文档或仓库保存实际值。自动AI开关仍为false。诊断改为独立生成的数字PNG卡，模型必须读对图中数字才能判图像通道验证成功；期望数字不提供在文字提示中，不读取任何用户照片、打卡或触发清理。尚待用户修正服务端配置后做实际联调。

2026-12-07 DeepSeek Secrets修正后，线上readiness确认deepseek/deepseek-flash已配置。受保护的合成PNG诊断请求19返回HTTP200、synthetic_vision_verified，模型正确读出未在文本提示中提供的数字。没有读取用户打卡或私人照片。随后开启AI预算并恢复五分钟定时器，仍受每天6次/月100次/报告最多3次限制。此证据仅确认真实图片输入和结构输出通道，不代表真实饮食、体测与完整日报业务质量已验收。OpenAI仍需实际领取额度后验证再切回。

## 后续收尾：触控与证据对应

定位到移动WebKit点按保存按钮内层span时有pointerdown/up却没有click/submit；将纯装饰文字与图标设为pointer-events:none，点击统一落在原生提交按钮，不使用强制提交或取消浏览器校验。此前失败的iPhone账号切换用例在同一触控操作下通过。注册配对用例改用现行六位配对码和按钮；检查更新从设置页进入；禁用检查针对实际输入控件，不用跨浏览器语义不一致的fieldset匹配。保留原有本地数据、账号隔离与晚到请求断言。Health regression同时运行照片修复及会员流程。

日报新增服务端证据对应检查：没有体脂截图时不采纳模型返回的任何测量值；餐图漏识别或模型编造无图食物时标待复核并保留原图，未证实的食物不写入识别明细；三餐全标没吃不得获得已满足饮食的评分。新增合成检查，14项Node检查通过；规则已部署到Edge Function。完整旧版移动套件仍有与当前登录/导航合同不一致的用例，未删除或跳过这些测试，也不能据此标记全量通过。

组合验证结果：照片修复6项与会员流程8项，共14项移动浏览器检查通过；Node14项通过。iPhone为桌面WebKit模拟环境，仍不等同真实iPhone长时间后台验收。
