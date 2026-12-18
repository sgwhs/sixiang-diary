# 四象日记 · Sì Xiàng Diary

> 把一天，轻轻放进四个格子里。

一个暖色治愈系的轻量日记应用。每天只做一件事：把「吃了什么」「做了什么」「碎碎念」「记账簿」四个格子填一填，一天就被温柔地收好了。

- 纯静态前端（HTML / CSS / 原生 JS），**零构建、零依赖**
- 数据双写：本机 `localStorage` + Supabase（PostgreSQL）云端
- 部署：Vercel（可绑定自己的域名）
- 适合：低代码开发实践结课作品、个人日常记录、轻量记账

---

## 一、四个格子

| 格子 | 位置 | 作用 | 交互 |
| --- | --- | --- | --- |
| 🍚 吃了什么 | 左上 | 早/午/晚/加餐、喝水 | 快捷标签、自由书写、自动保存 |
| 🌿 做了什么 | 右上 | 今天做过的事 | 逐条添加、圈掉打勾、完成进度 |
| 💭 碎碎念 | 左下 | 想说的话、心情 | 横线纸书写、7 种心情表情 |
| 🧾 记账簿 | 右下 | 当天每一笔开销 | 金额 + 分类 + 备注，实时合计 |

其它三个页面：

- **回顾**：月历热力格 + 点击任意一天查看四格内容 + 当月碎碎念便签墙
- **小账本**：本月总额 / 笔数 / 日均 / 花得最多的分类、分类占比条、每日柱状图、账目明细
- **我的**：昵称、记录天数、累计字数、最长连续天数、云端状态、JSON 导出与导入

---

## 二、目录结构

```
sixiang-diary/
├─ index.html              页面骨架（四个视图 + 四个格子）
├─ assets/
│  ├─ css/style.css        暖色治愈系视觉
│  └─ js/
│     ├─ config.js         ★ Supabase 地址与 anon key（唯一需要填的地方）
│     ├─ store.js          本地存储 + Supabase REST 数据层
│     └─ app.js            界面渲染与交互
├─ screenshots/            作品截图（结课报告用）
├─ supabase/schema.sql     建表脚本（含 RLS 策略）
├─ vercel.json             静态站点托管配置
└─ README.md
```

---

## 三、三步跑起来

### 1. 建数据库（Supabase）

1. 打开 [supabase.com](https://supabase.com) 新建一个项目（免费版即可）。
2. 左侧 **SQL Editor → New query**，粘贴 `supabase/schema.sql` 全文，点 **Run**。
3. 左侧 **Project Settings → API**，复制两个值：`Project URL` 与 `anon public` key。

### 2. 填配置

打开 `assets/js/config.js`：

```js
window.SIXIANG_CONFIG = {
  supabaseUrl: "https://xxxx.supabase.co",
  supabaseKey: "eyJhbGciOi...",
  table: "diary_entries",
  version: "1.0.0"
};
```

留空也能用，只是数据仅保存在当前浏览器。

### 3. 部署（Vercel）

- **最简单**：Vercel → Add New → Project → 选择本仓库 → Framework 选 `Other` → Deploy（无需构建命令）。
- **命令行**：`npx vercel --prod`，项目类型选 `Other`，输出目录保持默认。

部署完成后在 Vercel 项目的 **Settings → Domains** 里添加自己的域名（按提示到域名服务商加 CNAME / A 记录）。

---

## 四、数据表说明

`public.diary_entries`：一天一条，`entry_date` 唯一。

| 字段 | 类型 | 含义 |
| --- | --- | --- |
| id | uuid | 主键 |
| entry_date | date | 日期，唯一 |
| meals | text | 吃了什么 |
| todos | jsonb | 做了什么，`[{id,text,done}]` |
| thoughts | text | 碎碎念 |
| expenses | jsonb | 记账，`[{id,amount,cat,note,created_at}]` |
| mood | text | 心情 |
| summary | text | 一句话总结 |
| created_at / updated_at | timestamptz | 时间戳 |

同步规则：打开页面先拉云端全部记录，与本地按 `updated_at` 取较新者合并；本地有而云端没有的会补推上去。

> 安全说明：当前用 anon key + 开放 RLS 策略，方便课程演示与公网访问。正式使用时建议接入 Supabase Auth，把策略改成「只能读写自己的记录」。

---

## 五、后面可以继续做的

- 接入 Supabase Auth：邮箱登录，每人只看到自己的日记
- 日历支持月/年视图切换、按心情筛选
- 记账增加预算提醒、导出 CSV
- PWA：加到手机桌面，离线也能写

---

MIT License · 低代码开发实践结课作品
