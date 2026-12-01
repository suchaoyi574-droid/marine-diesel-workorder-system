import React, { useState } from 'react';
import {
  AlertCircle,
  Anchor,
  CheckCircle2,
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
    <div className="min-h-screen flex flex-col lg:flex-row bg-steel-50">
      {/* 左侧海工深海蓝品牌视觉面板 */}
      <div className="lg:w-[52%] xl:w-[55%] bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white p-8 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        {/* 背景精密网格装饰 */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #93c5fd 1px, transparent 1px), linear-gradient(to bottom, #93c5fd 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
        <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-sky-500/15 blur-3xl" />

        {/* 顶部品牌 */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-sky-500/20 border border-sky-400/35 flex items-center justify-center text-sky-300 shadow-lg">
              <Anchor className="w-6 h-6" />
            </div>
            <div>
              <div className="text-lg font-bold tracking-tight">
                船用柴油机维修工单管理系统
              </div>
              <div className="text-xs font-mono text-sky-300">
                MARINE DIESEL WORK ORDER MANAGEMENT · v2.1
              </div>
            </div>
          </div>
        </div>

        {/* 中部核心介绍 */}
        <div className="relative z-10 my-10 space-y-6 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs text-sky-200">
            <span
              className={`w-2 h-2 rounded-full ${
                dbStatus.mode === 'sqlite'
                  ? 'bg-emerald-400 animate-pulse'
                  : 'bg-sky-400'
              }`}
            />
            {dbStatus.mode === 'sqlite'
              ? 'SQLite 关系型数据库实时认证在线（scrypt 哈希 + Token 会话）'
              : '离线安全认证模式就绪（支持免环境双击运行）'}
          </div>

          <h1 className="text-3xl lg:text-4xl font-bold leading-tight tracking-tight">
            面向远洋船舶主力柴油机的
            <span className="text-sky-300 block mt-1">
              全生命周期维修调度与验收平台
            </span>
          </h1>

          <p className="text-sm text-slate-300 leading-relaxed">
            完整覆盖三型主力船用柴油机三级结构台账、108 项四级联动标准故障诊断、15 项核心备件库存预警、按资质等级自动过滤派工、五态确定性状态机防跳步与 RBAC 三级角色权限隔离。
          </p>

          {/* 三型在管主机标签 */}
          <div className="flex flex-wrap gap-2">
            {[
              'MAN B&W 6G60ME-C9.2 · 11850 kW',
              'Wärtsilä 6L46F · 7200 kW',
              'MTU 20V 4000 M93L · 4300 kW',
            ].map((eng) => (
              <span
                key={eng}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/10 text-xs font-mono text-sky-100"
              >
                <Cpu className="w-3.5 h-3.5 text-sky-300" />
                {eng}
              </span>
            ))}
          </div>

          {/* 4 项工程特性 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {[
              {
                icon: ShieldCheck,
                title: '三类角色 RBAC 权限隔离',
                desc: '管理员 / 维修主管 / 维修人员菜单与操作按钮严密控权',
              },
              {
                icon: Wrench,
                title: '按资质等级自动派工过滤',
                desc: '高级/中级/初级故障自动匹配合资格工程师，拦截越级派单',
              },
              {
                icon: Database,
                title: 'SQLite 关系数据库持久存储',
                desc: '11 张关系表事务读写，登录会话与工单审计日志全留痕',
              },
              {
                icon: CheckCircle2,
                title: '五态状态机与试车回退',
                desc: '待派单→已派单→维修中→试车中→已验收，非法跳步自动拦截',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5 flex items-start gap-2.5"
                >
                  <Icon className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-white">
                      {feat.title}
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">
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
          <span>MD-WOMS · 船用柴油机智能运维工单系统</span>
          <span className="font-mono">
            {dbStatus.mode === 'sqlite'
              ? `SQLite DB · ${dbStatus.dbSizeKB ?? 0} KB`
              : 'Standalone Local Auth Ready'}
          </span>
        </div>
      </div>

      {/* 右侧洁净登录表单面板 */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl p-7 sm:p-8 space-y-6">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-full">
                <Lock className="w-3.5 h-3.5" />
                统一身份认证登录
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mt-3">
                欢迎登录运维工作台
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                请输入您的工号（如 <code className="font-mono text-navy-700">ST-02</code>）、姓名或快捷账号（<code className="font-mono text-navy-700">admin</code>）及密码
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
                className="w-full py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 disabled:bg-slate-400 text-white text-sm font-semibold shadow-sm transition"
              >
                {submitting ? '正在验证身份...' : '安全登录系统'}
              </button>
            </form>

            {/* 演示账号一键填充区 */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  三类角色演示账号（点击快速填入）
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
