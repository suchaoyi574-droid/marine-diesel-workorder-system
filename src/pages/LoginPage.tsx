import React, { useState } from 'react';
import {
  AlertCircle,
  Anchor,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
  Wrench,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_LOGIN_PRESETS } from '../utils/auth';

export const LoginPage: React.FC = () => {
  const { dbStatus, login } = useApp();

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showMobileIntro, setShowMobileIntro] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!username.trim()) {
      setErrorMsg('请输入登录账号（工号、姓名或 admin）。');
      return;
    }
    if (!password) {
      setErrorMsg('请输入登录密码。');
      return;
    }
    setSubmitting(true);
    try {
      const res = await login(username.trim(), password, rememberMe);
      if (!res.ok) {
        setErrorMsg(res.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const applyPreset = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row marine-canvas">
      {/* 左侧海工深海蓝数字驾驶舱品牌面板（移动端折叠在登录表单下方，确保手机首屏立即可登录） */}
      <div className="order-2 lg:order-1 lg:w-[52%] xl:w-[56%] bg-gradient-to-br from-[#040c1a] via-[#0a1b36] to-[#0f2b52] text-white p-5 sm:p-8 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        {/* 精密海工网格 + 柔和海洋极光光晕 */}
        <div className="pointer-events-none absolute inset-0 marine-hero-grid opacity-95" />
        <div className="pointer-events-none absolute -top-28 -left-24 w-96 h-96 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -right-24 w-[420px] h-[420px] rounded-full bg-sky-500/20 blur-3xl" />

        {/* 顶部品牌 */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 lg:w-12 lg:h-12 rounded-2xl bg-gradient-to-br from-sky-400/30 to-cyan-500/10 border border-sky-300/40 flex items-center justify-center text-sky-200 shadow-lg shadow-sky-950/50 backdrop-blur-sm shrink-0">
              <Anchor className="w-5 h-5 lg:w-6 lg:h-6" />
            </div>
            <div>
              <div className="text-base lg:text-lg font-bold tracking-tight flex items-center gap-2">
                船用柴油机维修工单管理系统
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-sky-400/20 text-sky-200 border border-sky-300/30">
                  v2.4
                </span>
              </div>
              <div className="text-[11px] font-mono text-sky-300/90 tracking-wide mt-0.5">
                MARINE DIESEL SMART MAINTENANCE &amp; TRAINING SUITE
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowMobileIntro((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-[11px] text-sky-200 shrink-0"
          >
            {showMobileIntro ? '收起简介' : '平台简介'}
            {showMobileIntro ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* 中部核心介绍（移动端默认折叠，桌面端始终展开） */}
        <div
          className={`relative z-10 my-6 lg:my-9 space-y-6 max-w-xl ${
            showMobileIntro ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.08] border border-sky-300/25 text-xs text-sky-100 backdrop-blur-md shadow-sm">
            <span
              className={`w-2 h-2 rounded-full ${
                dbStatus.mode === 'sqlite'
                  ? 'bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]'
                  : 'bg-sky-400 shadow-[0_0_8px_#38bdf8]'
              }`}
            />
            {dbStatus.mode === 'sqlite'
              ? '已连接本地 SQLite 数据库服务（支持局域网多人协同与实时推送）'
              : '公开演示 / 离线本地模式（数据仅存当前浏览器，支持离线使用）'}
          </div>

          <h1 className="text-3xl lg:text-[40px] font-extrabold leading-[1.18] tracking-tight">
            面向远洋船舶主力柴油机的
            <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-teal-200 bg-clip-text text-transparent block mt-1.5">
              全生命周期智维调度与实训平台
            </span>
          </h1>

          <p className="text-sm text-slate-300/95 leading-relaxed">
            集成三型主力船用柴油机三级台账、108 项四级联动故障知识库、按资质自动派工、每事件动态 SVG 流程图、跨端秒级派工推送与 5 本权威教材在线练习考核系统。
          </p>

          {/* 三型在管主机高质感卡片条 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              { name: 'MAN B&W 6G60ME', power: '11,850 kW', tag: '低速电控二冲程' },
              { name: 'Wärtsilä 6L46F', power: '7,200 kW', tag: '中速四冲程' },
              { name: 'MTU 20V 4000', power: '4,300 kW', tag: '高速共轨顺序增压' },
            ].map((eng) => (
              <div
                key={eng.name}
                className="rounded-xl bg-white/[0.07] hover:bg-white/[0.11] transition border border-white/15 px-3 py-2.5 backdrop-blur-sm"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-sky-200">
                  <Cpu className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span className="truncate">{eng.name}</span>
                </div>
                <div className="text-xs font-mono font-semibold text-white mt-1">
                  {eng.power}
                </div>
                <div className="text-[10px] text-slate-300/80 mt-0.5">
                  {eng.tag}
                </div>
              </div>
            ))}
          </div>

          {/* 4 项工程特性玻璃卡片 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {[
              {
                icon: ShieldCheck,
                title: '三类角色 RBAC 严密控权',
                desc: '管理员 / 维修主管 / 维修人员多页独立会话与菜单隔离',
              },
              {
                icon: Wrench,
                title: '实时派工推送与专属流程图',
                desc: '派工秒级推送「属于我」提醒，每单自带决策与 SOP 流程图',
              },
              {
                icon: Database,
                title: 'SQLite 持久存储 + 离线双模',
                desc: '12 张关系表 ACID 事务存储，同时兼容免环境单文件双击运行',
              },
              {
                icon: CheckCircle2,
                title: '权威教材精讲与在线刷题考核',
                desc: '内置 5 本航海教材与原厂手册 36 题，支持模拟机考与错题本',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl bg-white/[0.06] border border-white/10 hover:border-sky-400/30 transition p-3.5 flex items-start gap-3 backdrop-blur-sm"
                >
                  <div className="w-8 h-8 rounded-lg bg-sky-400/15 border border-sky-300/20 flex items-center justify-center text-sky-300 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">
                      {feat.title}
                    </div>
                    <div className="text-[11px] text-slate-300/90 mt-0.5 leading-snug">
                      {feat.desc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 底部版权与架构标注 */}
        <div className="relative z-10 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
          <span>MD-WOMS · 船用柴油机智能运维与技能培训平台</span>
          <span className="font-mono text-sky-300/80">
            {dbStatus.mode === 'sqlite'
              ? `SQLite DB · ${dbStatus.dbSizeKB ?? 0} KB · SSE LIVE`
              : 'Standalone Local Auth Ready'}
          </span>
        </div>
      </div>

      {/* 右侧洁净高质感登录表单面板（手机端置顶显示在首屏，无需下滚 1500px） */}
      <div className="order-1 lg:order-2 flex-1 flex items-center justify-center p-4 sm:p-8 lg:p-10">
        <div className="w-full max-w-md space-y-4 sm:space-y-6 animate-page-in">
          <div className="bg-white/95 backdrop-blur-xl rounded-3xl border border-slate-200/90 shadow-2xl shadow-navy-900/10 p-5 sm:p-8 space-y-5 relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-navy-800 via-sky-500 to-cyan-400" />
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200/80 px-3 py-1 rounded-full">
                  <Lock className="w-3.5 h-3.5" />
                  统一身份认证登录
                </div>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                    dbStatus.mode === 'sqlite'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {dbStatus.mode === 'sqlite'
                    ? 'SQLite 联机服务'
                    : '演示环境 · 仅存本浏览器'}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-3 tracking-tight">
                船用柴油机运维工作台
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                请输入您的工号（如 <code className="font-mono text-navy-700 bg-slate-100 px-1 py-0.5 rounded">ST-02</code>）、姓名或快捷账号（<code className="font-mono text-navy-700 bg-slate-100 px-1 py-0.5 rounded">admin</code>）及密码
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                data-testid="login-error"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-3 flex items-start gap-2.5 text-xs text-rose-800"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed font-medium">{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-username"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  登录账号（工号 / 姓名 / 用户名）
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="login-username"
                    data-testid="login-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="例如：admin、ST-02、王工"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  登录密码
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="login-password"
                    data-testid="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="请输入登录密码"
                    className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/25 focus:border-sky-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
                    aria-label={showPassword ? '隐藏密码' : '显示密码'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-navy-800 focus:ring-sky-500"
                  />
                  7 天内保持登录状态
                </label>
                <span className="text-slate-400">
                  连续输错 5 次自动锁定
                </span>
              </div>

              <button
                type="submit"
                data-testid="login-submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-navy-800 via-navy-700 to-sky-700 hover:from-navy-700 hover:to-sky-600 disabled:from-slate-400 disabled:to-slate-400 text-white text-sm font-bold shadow-lg shadow-navy-900/20 hover:shadow-xl hover:-translate-y-0.5 transition-all"
              >
                {submitting ? '正在验证身份...' : '安全登录系统'}
              </button>
            </form>

            {/* 演示账号一键填充区 */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  演示环境快捷体验账号（点击填入）
                </span>
                <span className="text-[11px] text-slate-400">
                  全员 ST-01~ST-15 均可登录
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {DEMO_LOGIN_PRESETS.map((preset) => (
                  <button
                    key={preset.employeeNo}
                    type="button"
                    data-testid={`preset-${preset.username}`}
                    onClick={() => applyPreset(preset.username, preset.password)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 hover:border-sky-300 hover:bg-sky-50/50 text-xs transition text-left"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border whitespace-nowrap ${preset.roleColor}`}
                      >
                        {preset.label}
                      </span>
                      <span className="font-medium text-slate-800 truncate">
                        {preset.name}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 shrink-0">
                      {preset.username} / {preset.password}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
