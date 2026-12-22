# TokenPulse · 智价雷达

在同一规格下比较多家供应商的含费报价、交付方式、质保与信用分。覆盖 AI 订阅、API 中转、GPU 算力和 Mac 托管。

当前为静态演示版。商家、价格、评分、实测样本与流量指标均为示例。申诉、收录和投放意向只在浏览器内生成草稿。降价提醒在下次访问时对比本地保存的目录价。

## 本地运行

在仓库根目录执行 `python3 -m http.server 8104 --bind 127.0.0.1`，打开 http://127.0.0.1:8104/ 。页面通过 HTTP 读取 JSON，无需安装前端依赖。

- `#plaza`：比价广场，可按来源、质保、信用和价格过滤供应商。
- `#detail/gpt/all`：查看 ChatGPT Plus 的全部供应商。`#detail/gpt` 默认优先显示有质保的报价。
- `#rankings`：按资源查看样本、趋势与信用分。资源评分与单个供应商的信用分分开维护。
- `#compare`：按选定的供应商和用量计算月费；切换预设会重置手选供应商。

## 更新报价

`products.json` 是规格数组。每项的 `id` 唯一，`cat` 为 `sub`、`api`、`gpu` 或 `mac`。相同规格增加供应商时，向该项的 `offers` 追加一条记录：

```json
{
  "shop": "示例供应商",
  "src": "verified",
  "domain": "14个月",
  "warranty": "30天质保",
  "desc": "本人账号 · 月付直充",
  "fee": 1.5,
  "price": 96.5,
  "credit": 91,
  "safe": true
}
```

`price` 是按该规格 `unit` 计费的人民币到手价，**已含** `fee`。`src` 取 `official`、`verified` 或 `indie`。`safe` 表示满足质保或实测筛选。每个规格至少保留一家供应商；`ad` 单独展示，不参与自然排序。

`app.js` 管理页面、筛选、排行榜与详情。`compare.js` 管理配单和费用计算。更改规格 ID 时同步检查首页快捷入口和配单预设。`index.html`、`styles.css` 和 `pulse.svg` 提供页面结构与视觉样式。
