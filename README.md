# 四象日记 · 把一天轻轻放进四个格子里

一个把「一天」拆成四块的日记本：**左上吃了什么、右上做了什么、左下碎碎念、右下记账簿**。
暖色治愈系，一天一条记录，自动保存，可回看月历，可统计花销。

---

## 一、项目结构

```
sixiang-diary/
├── index.html              页面骨架（四方格 / 回顾 / 小账本 / 我的）
├── assets/
│   ├── css/style.css       暖色治愈系样式，2×2 四格布局（窄屏也保持四格）
│   └── js/
│       ├── config.js       前端配置（不含任何密钥）
│       ├── store.js        数据层：本地 localStorage + 云端 Supabase
│       └── app.js          页面渲染与交互
├── api/diary.js            后端函数（Vercel Serverless），用环境变量访问 Supabase
├── supabase/schema.sql     建表（含 RLS 策略参考）
├── screenshots/            作品截图
├── .env.example            环境变量示例（真正的 .env 不提交）
├── .gitignore
└── vercel.json
```

技术栈：原生 HTML / CSS / JavaScript（无需构建、无 npm 依赖）+ Vercel Serverless Function + Supabase(PostgreSQL) + GitHub + Vercel。

数据流向：

```
浏览器 → /api/diary → Vercel 函数（读环境变量）→ Supabase REST → PostgreSQL
```

密钥只存在 Vercel 环境变量里，浏览器和 GitHub 仓库里都看不到。

---

## 二、本地预览

项目是纯静态的，用一个静态服务器打开即可：

```bash
npx serve .
# 或 python -m http.server 5188
```

打开 `http://127.0.0.1:5188/`。
本机预览时默认只使用浏览器本地存储，右上角显示「本地已保存」。

---

## 三、创建 Supabase 数据库

1. 登录 <https://supabase.com>，点 **New Project**
   - Name：`sixiang-diary`
   - Database Password：自己设一个强密码并记下来
   - Region：**Southeast Asia (Singapore)**
   - 等状态变成 Active（1～2 分钟）
2. 左侧 **SQL Editor → New query**，粘贴 `supabase/schema.sql` 的全部内容，点 **Run**
   - 看到 `Success. No rows returned` 即成功
3. 再新建一个查询，跑一遍 RLS 策略（见「四」）
4. 左侧齿轮 **Project Settings → API Keys**，复制两个值：
   - **Project URL**：`https://xxxxxxxx.supabase.co`
   - **Publishable key**：`sb_publishable_xxxxxxxx`
   - ⚠️ 不要复制 `sb_secret_...` 开头的保密密钥

### 数据表 `diary_entries`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| entry_date | date（唯一） | 一天一条 |
| meals | text | 吃了什么 |
| todos | jsonb | 做了什么，`[{id,text,done}]` |
| thoughts | text | 碎碎念 |
| expenses | jsonb | 记账簿，`[{id,amount,cat,note,created_at}]` |
| mood | text | 心情 |
| summary | text | 给今天留一句话 |
| created_at / updated_at | timestamptz | 创建 / 更新时间 |

---

## 四、RLS 策略（关键，不做写不进数据）

Supabase 默认开启行级安全（RLS），会拒绝所有外部读写，必须跑这段：

```sql
alter table diary_entries enable row level security;

create policy "Allow anon read"   on diary_entries for select using (true);
create policy "Allow anon insert" on diary_entries for insert with check (true);
create policy "Allow anon update" on diary_entries for update using (true) with check (true);
create policy "Allow anon delete" on diary_entries for delete using (true);
```

> 这是教学演示用的「任何人可读写」策略。正式上线应改成登录用户只能操作自己的数据。

---

## 五、部署到 Vercel

1. 登录 <https://vercel.com>，**Add New → Project**
2. 导入 GitHub 仓库 `sixiang-diary`（Framework 选 **Other**，不需要构建命令）
3. 在 **Environment Variables** 里逐条添加（名字不要改）：

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | `https://你的项目ID.supabase.co` |
| `SUPABASE_ANON_KEY` | `sb_publishable_你的key` |

4. 点 **Deploy**，1～3 分钟后得到 `https://xxx.vercel.app`
5. 打开网址试一遍：写四个格子 → 刷新 → 数据还在；到 Supabase **Table Editor** 能看到 `diary_entries` 里的新数据

改了环境变量之后要 **Redeploy** 才生效。

---

## 六、绑定自己的域名

Vercel 项目 → **Settings → Domains → Add**，填写域名（例如 `xxx.rangzijigenghao.online`），然后到域名服务商处添加两条解析：

| 类型 | 名称 | 值 |
| --- | --- | --- |
| CNAME | 你填的前缀（如 `sixiang`） | `cname.vercel-dns.com` |
| TXT | `_vercel` | Vercel 页面给出的校验值 |

等 Vercel 显示 Valid Configuration 即可用域名访问。

---

## 七、验收清单

- [ ] 四方格页面能填四块内容，刷新后还在
- [ ] 「做了什么」能加待办、能打勾
- [ ] 「记账簿」空金额点提交会被拦住
- [ ] 「回顾」月历上有记录的日子着色，点开能看详情
- [ ] 「小账本」本月支出 = 各笔之和
- [ ] Supabase Table Editor 能看到 `diary_entries` 数据
- [ ] GitHub 仓库里没有 `.env`、没有任何密钥
- [ ] Vercel 网址能打开，加一条记录后 Supabase 里能看到

---

## 八、常见问题

**Q：页面显示「云端请求失败 500 SUPABASE_NOT_CONFIGURED」**
Vercel 环境变量没配或变量名拼错，检查 `SUPABASE_URL`、`SUPABASE_ANON_KEY`，改完 Redeploy。

**Q：报错 `new row violates row-level security policy`**
RLS 策略没开全，重跑第四章四条 `create policy`。

**Q：报错 `relation "diary_entries" does not exist`**
表没建成功，重跑第三章建表 SQL。

**Q：Vercel 上数据正常，本机预览看不到**
本机预览默认只用本地存储，属于正常现象。

**Q：不小心把 key 传到 GitHub**
立刻去 Supabase 后台轮换（rotate）这个 key，删掉仓库里的文件重新提交，以后 `.env` 必须在 `.gitignore` 里。

---

文档版本 v1.1 · 暖色治愈系 · 四象日记
