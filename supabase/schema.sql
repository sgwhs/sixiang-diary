-- ==========================================================
-- 四象日记 · Supabase 数据库结构
-- 用法：Supabase 控制台 → SQL Editor → 新建查询 → 粘贴执行
-- ==========================================================

create table if not exists public.diary_entries (
  id          uuid primary key default gen_random_uuid(),
  entry_date  date        not null unique,            -- 一天一条
  meals       text        not null default '',        -- 吃了什么
  todos       jsonb       not null default '[]'::jsonb, -- 做了什么：[{id,text,done}]
  thoughts    text        not null default '',        -- 碎碎念
  expenses    jsonb       not null default '[]'::jsonb, -- 记账簿：[{id,amount,cat,note,created_at}]
  mood        text        not null default '',        -- 当天心情
  summary     text        not null default '',        -- 一句话总结
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table  public.diary_entries is '四象日记：一天四个格子';
comment on column public.diary_entries.meals    is '吃了什么';
comment on column public.diary_entries.todos    is '做了什么，JSON 数组';
comment on column public.diary_entries.thoughts is '碎碎念';
comment on column public.diary_entries.expenses is '记账簿，JSON 数组';
comment on column public.diary_entries.mood     is '当天心情 emoji + 文字';

create index if not exists diary_entries_date_idx on public.diary_entries (entry_date desc);

-- 行级安全：开启后靠策略放行
alter table public.diary_entries enable row level security;

-- 作业演示用：允许匿名（浏览器端 anon key）读写
-- 正式上线建议改成登录用户才能读写自己的记录
drop policy if exists "diary anon read"   on public.diary_entries;
drop policy if exists "diary anon write"  on public.diary_entries;
drop policy if exists "diary anon update" on public.diary_entries;
drop policy if exists "diary anon delete" on public.diary_entries;

create policy "diary anon read"   on public.diary_entries for select using (true);
create policy "diary anon write"  on public.diary_entries for insert with check (true);
create policy "diary anon update" on public.diary_entries for update using (true) with check (true);
create policy "diary anon delete" on public.diary_entries for delete using (true);

grant select, insert, update, delete on public.diary_entries to anon;
grant select, insert, update, delete on public.diary_entries to authenticated;

-- 更新时间自动刷新的小触发器
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists diary_touch_updated_at on public.diary_entries;
create trigger diary_touch_updated_at
  before update on public.diary_entries
  for each row execute function public.touch_updated_at();
