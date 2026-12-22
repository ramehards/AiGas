# AiGas · AI加油站（纯前端 · GitHub Pages）

只做商品展示与引流，不做购买、支付与兑换。下单走微信，手动确认、手动发卡。

仓库：https://github.com/ramehards/AiGas ，上线地址：https://ramehards.github.io/AiGas/

## 文件

- `index.html` — 站点页面，打开后自动读取 `products.json` 渲染商品
- `products.json` — 全部内容都在这里改：商品、价格、微信号、流程、FAQ
- 本 README — 部署与改内容说明

## 改内容：只改 products.json

不用改代码。改价格、加新品、换介绍，都改 `products.json`：

- `site.name`：站名，现在是 `AiGas · AI加油站`
- `site.notice`：页面顶部的提示文案
- `contact.wechat`：**你的微信号，必填**。现在是空的，填上之后页面上的按钮才会亮，点击一键复制微信号
- `contact.telegram`：备用联系方式（现在页面还没用到，留着以后加）
- `products`：每款商品一个对象
  - `badge: "主推"` 的商品显示在“主推商品”区，其他的在“更多商品”区
  - `price` 是页面大字价格，`periods` 是套餐价（1 个月 / 3 个月 / 1 年）
  - `delivery` 到账方式，`warranty` 质保，`highlights` 卖点列表，`note` 补充说明
  - 下架一款商品：把那一项整个删掉就行
- `faq`：常见问题，改问题和答案即可

价格按 2026-12-22 采集的主流代充价（独享充到自己号），卡网最低价没有写进站内，只标主流价，转化更稳。

## 部署到 GitHub Pages（AiGas 仓库已建好）

仓库已经是公开的 `main` 分支，`.github/workflows/static.yml` 已配好，推到 `main` 就自动上线，不用再新建仓库。

网页上传最快（不用 git）：

1. 打开 https://github.com/ramehards/AiGas ，点 **Add file → Upload files**
2. 把 `index.html`、`products.json`、`README.md` 三个文件拖上去（覆盖掉仓库里现有的 `index.html`），点 **Commit changes**
3. 等一两分钟，访问 https://ramehards.github.io/AiGas/ 就能看到
4. 以后改价格：改 `products.json` 重新上传，页面自动更新，不用改代码

注意：直接双击打开本地 `index.html` 看不到商品，因为浏览器不允许本地文件读取 `products.json`。本地预览请在文件夹里跑 `python3 -m http.server` 再用浏览器打开 `http://localhost:8000`。

## 和正式商城的关系

这个站是引流用的简化版，和按 `docs/release.md` 做的正式商城（Next.js + NestJS + Postgres 17 + Caddy）是两条线：引流站先上线接流量，正式商城按内测简单版部署方案继续走。
