# CoupleFit 本地开发

在现有项目继续开发，仅供夫妻两人私人游玩，保留现有 Supabase 与历史数据。

```sh
npm ci
npm run dev
```

打开 `http://127.0.0.1:5173/game/` 查看真实 3D 开发预览；`http://127.0.0.1:5173/index.html` 为旧健康入口，原手机安装 start_url 不改。游戏采用 BabylonJS/core 与 loaders 9.38.1、Vite 6.4.6。狐狸暂作玩家、柴犬作宠物，已有真实 GLB 与骨骼移动；人类情侣角色、实时联机及正式产品完整玩法尚未完成。React/TypeScript UI 是后续方向。

旧入口支持本地记录、多图存储等，并有 Supabase 认证与同步客户端；数据库权限及双人线上端到端能力须按实际测试验收，不能笼统标为“均未实现”，也不能由客户端代码推断已安全上线。奖金基准 7 天/300 元、28 天/700 元，待健康审核和双方确认，不自动结算，无分差公式。

```sh
npx playwright install chromium webkit
npm test
npm run build
```

`npm test` 顺序运行 Node 核心与 Playwright 移动测试。生产产物输出至 `dist/`，构建不等于发布；游戏源模块不能直接用 Python 静态服务或原来仅发布仓库根目录的方式代替 Vite 构建。`npm start` 仅用于旧静态入口。实际部署须核实既有 GitHub Actions 与手机入口，避免未经验证的路径和缓存变化。

素材许可见 `assets/SOURCES.md`；架构与缺口见 `docs/ARCHITECTURE.md`，完整目标见 `docs/PRODUCT_REQUIREMENTS.md`。不要提交私人健康数据、凭证或服务端密钥，测试只使用合成数据。
