/* ==========================================================
   四象日记 · 云端配置
   ----------------------------------------------------------
   把 Supabase 项目的 Project URL 和 anon public key 填进来，
   保存后刷新页面，“我的 → 数据存放”就会显示“云端已连接”。
   留空时应用照常可用，只是数据仅保存在当前浏览器里。
   ========================================================== */

window.SIXIANG_CONFIG = {
  supabaseUrl: "",      // 例：https://abcdefghijk.supabase.co
  supabaseKey: "",      // 例：eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
  table: "diary_entries",
  version: "1.0.0"
};
