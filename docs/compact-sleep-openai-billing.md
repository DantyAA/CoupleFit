# 睡眠紧凑布局、OpenAI 恢复与真实费用（2026-12-08）

## 最终行为

- 主要睡眠起止同一行，小睡同样紧凑排列；保留完整日期、跨夜和自动时长计算。
- 复用浏览器原生 datetime-local 控件，不引入额外日期组件。显示相对日期与时分，点击调用原生时间选择器，键盘仍可编辑。
- 图片分析、每日热量与日报部署固定使用 OpenAI gpt-4.1-mini，复用服务端 OPENAI_API_KEY。部署入口覆盖旧 DAILY_REPORT_PROVIDER / DAILY_REPORT_MODEL；没有其他供应商自动回退。
- 两人共享每日 200 次、每月 6200 次 AI 尝试上限；普通保存不限。原有 ¥30 保守预留保护保留。该保护不是服务商真实账单或绝对扣费保证。
- 去掉页面与旧报告中的“待补充”催填，未提交的测量值仍不捏造，空数值显示破折号。
- 设置页从 OpenAI Costs API 读取指定项目当月 USD 费用，不再把 token 推算/预留数显示成实际收费。UTC 账期、五分钟缓存；服务商可能延迟入账。赠金余额、抵扣与最终付款不在本接口范围内。

## 服务端配置

OPENAI_API_KEY 用于模型推理。OPENAI_ADMIN_KEY 与 OPENAI_PROJECT_ID 用于费用读取，均在 Supabase Edge Functions Secrets，禁止提交值。项目编号必须对应推理密钥所属项目。

- Admin Keys: https://platform.openai.com/settings/organization/admin-keys
- Projects: https://platform.openai.com/settings/organization/projects
- Secrets: https://supabase.com/dashboard/project/uaedhyqvaiazpvfsixqg/functions/secrets

ai-billing 仅允许有效登录且在 cf_members 的成员，或者现有数据库验证的报告调度凭证。未配置、权限失败、API 失败均不返回虚假的 0。费用不含照片/健康数据，请求只传项目与账期。浏览器不接触管理密钥。

## 线上与验证

- meal-feedback v11、daily-energy v12、daily-health-report v31；ai-billing 独立部署。
- 已应用 20261208093036_ai_daily_limit_200.sql；数据库读取确认 200 / 6200；claim 与 worker 验证函数不可由 anon/authenticated 直接调用。
- 2026-12-08 真实 OpenAI 合成图片验证：synthetic_vision_verified。没有使用私人照片或打卡作测试。
- 当日真实 Costs API 返回 ready、USD 0；这仅表示该时刻指定项目已记录费用，不代表后续免费。
- Node 37 项、iPhone WebKit/Android Chromium 相关浏览器 8 项通过。独立 SQL 验证超过旧 50 次仍可调用，达到 200 次拦截、事务回滚。
- 安全检查只有既有 RPC 授权/无直读策略及密码保护提示；本次无新增表直读权限。
- 旧大范围健康浏览器套件在原 main 已存在 8 项选择器/文案/fixture 失败（见前次 PR），未为此弱化测试。

## 缓存

Service Worker couplefit-v37。公开文件发布后核对版本及内容散列。

### 直接展示修正（v38）

去掉外跳账单入口；设置内直接显示金额和更新时间。进入、后台恢复、登录完成触发读取，前台每分钟检查缓存是否到期（成功五分钟、失败十五秒）。失败显示配置/权限/暂不可用状态，不误称尚未配置。双手机浏览器相关四项验证通过。
