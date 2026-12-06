# CoupleFit 成员注册和双人打卡

已有绑定的账号继续使用原身份。新成员先用自己的邮箱注册并选择身份，验证邮箱后输入专属邀请码。邀请码绑定邮箱和一个空闲身份，只能用一次。两人完成绑定后开始统计每日缺交。

Supabase 的注册确认邮件默认使用链接。若希望注册人能在页面填写验证码，在项目的 Authentication → Email Templates → Confirm signup 模板中添加 `{{ .Token }}`。可保留原有 `{{ .ConfirmationURL }}` 链接，两个入口都会确认同一邮箱。修改后用获授权的邮箱测试注册与重发。

在授权的 Supabase 环境应用迁移后，由管理员为每个空闲身份分别生成邀请码。把示例邮箱改为实际注册邮箱，通过双方约定的私密渠道将邀请码发给对应成员。无需给已有绑定的账号重新生成。

```sql
with invitation as (
  select '男方'::text as role, 'member@example.com'::text as email,
         gen_random_uuid()::text || gen_random_uuid()::text as code
), saved as (
  insert into public.cf_member_invites(role,email,code_hash)
  select role,lower(btrim(email)),sha256(convert_to(code,'UTF8')) from invitation
  returning role
)
select invitation.role, invitation.email, invitation.code
from invitation join saved using(role);
```

成员只修改本人的打卡。双方登录后均可查看已保存的每日记录及关联照片，生理期选填内容也对双方可见。上传后尚未关联到打卡的照片保持仅上传者可读。体重与体脂通过同一个每日必交图片入口记录。
