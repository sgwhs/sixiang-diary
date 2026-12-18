/* ==========================================================
   四象日记 · 前端配置
   ----------------------------------------------------------
   前端不保存任何密钥。
   线上（Vercel）默认请求 /api/diary，由后端函数带着环境变量
   SUPABASE_URL / SUPABASE_ANON_KEY 去访问 Supabase。

   只有在你自己电脑上单独调试后端、想绕过 /api 直接连数据库时，
   才把下面 supabaseUrl 和 supabaseKey 填上（本机 localhost 生效）。
   提交代码前记得清空，不要把密钥发到 GitHub。
   ========================================================== */

window.SIXIANG_CONFIG = {
  apiBase: "/api/diary",

  supabaseUrl: "",      // 仅本机调试用，例：https://abcdefghijk.supabase.co
  supabaseKey: "",      // 仅本机调试用，例：sb_publishable_xxxxxxxx

  table: "diary_entries",
  version: "1.1.0"
};
