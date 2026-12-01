import type {
  AuthSessionInfo,
  LoginAuditLog,
  Personnel,
} from '../types';
import { formatTimestamp } from './stateMachine';

export const AUTH_SESSION_KEY = 'marine_diesel_woms_auth_session_v1';
export const LOCAL_PASSWORDS_KEY = 'marine_diesel_woms_local_passwords_v1';
export const LOCAL_LOGIN_LOGS_KEY = 'marine_diesel_woms_login_logs_v1';

export const DEMO_LOGIN_PRESETS = [
  {
    label: '系统管理员',
    name: '陈工（轮机长）',
    username: 'admin',
    employeeNo: 'ST-01',
    password: 'admin123',
    roleColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    label: '维修主管',
    name: '李工（机务主管）',
    username: 'ST-02',
    employeeNo: 'ST-02',
    password: '123456',
    roleColor: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    label: '高级维修',
    name: '王工（维修班长）',
    username: 'ST-03',
    employeeNo: 'ST-03',
    password: '123456',
    roleColor: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    label: '中级维修',
    name: '张工（维修工程师）',
    username: 'ST-06',
    employeeNo: 'ST-06',
    password: '123456',
    roleColor: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  {
    label: '初级维修',
    name: '赵工（实习轮机员）',
    username: 'ST-11',
    employeeNo: 'ST-11',
    password: '123456',
    roleColor: 'bg-slate-100 text-slate-700 border-slate-200',
  },
];

/**
 * 纯 JS 同步加盐哈希（兼容 file:// 离线模式与无 crypto.subtle 的非 HTTPS 局域网）
 */
export function hashPasswordSync(password: string, salt: string): string {
  const input = `${salt}::md-woms-v2::${password}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function getDefaultUsername(person: Personnel): string {
  if (person.id === 'ST-01' || person.role === 'admin') return 'admin';
  return person.employeeNo;
}

export function getDefaultPassword(person: Personnel): string {
  return person.id === 'ST-01' || person.role === 'admin'
    ? 'admin123'
    : '123456';
}

function loadLocalPasswordMap(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(LOCAL_PASSWORDS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalPasswordMap(map: Record<string, string>) {
  try {
    window.localStorage.setItem(LOCAL_PASSWORDS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function loadStoredSession(): AuthSessionInfo | null {
  try {
    // 优先读取当前标签页独立会话 (sessionStorage)，支持同浏览器多标签页登录不同角色实时联调
    const raw =
      window.sessionStorage.getItem(AUTH_SESSION_KEY) ||
      window.localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSessionInfo;
    if (!parsed?.token || !parsed?.userId) return null;
    if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() < Date.now()) {
      clearStoredSession();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSessionInfo) {
  try {
    const serialized = JSON.stringify(session);
    // 始终写入当前标签页 sessionStorage 隔离本页身份
    window.sessionStorage.setItem(AUTH_SESSION_KEY, serialized);
    if (session.rememberMe) {
      window.localStorage.setItem(AUTH_SESSION_KEY, serialized);
    } else {
      window.localStorage.removeItem(AUTH_SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

export function clearStoredSession() {
  try {
    window.sessionStorage.removeItem(AUTH_SESSION_KEY);
    window.localStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // ignore
  }
}

export function loadLocalLoginLogs(): LoginAuditLog[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_LOGIN_LOGS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendLocalLoginLog(entry: Omit<LoginAuditLog, 'id' | 'timestamp'>): LoginAuditLog {
  const full: LoginAuditLog = {
    ...entry,
    id: `AUTHLOG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    timestamp: formatTimestamp(),
  };
  try {
    const next = [full, ...loadLocalLoginLogs()].slice(0, 50);
    window.localStorage.setItem(LOCAL_LOGIN_LOGS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return full;
}

export function matchPersonnelByIdentifier(
  personnel: Personnel[],
  identifier: string
): Personnel | undefined {
  const kw = identifier.trim().toLowerCase();
  if (!kw) return undefined;
  return personnel.find((p) => {
    const defaultUser = getDefaultUsername(p).toLowerCase();
    return (
      defaultUser === kw ||
      p.employeeNo.toLowerCase() === kw ||
      p.id.toLowerCase() === kw ||
      p.name.toLowerCase() === kw
    );
  });
}

export function verifyLocalLogin(
  personnel: Personnel[],
  username: string,
  password: string,
  rememberMe: boolean
):
  | { ok: true; user: Personnel; session: AuthSessionInfo; log: LoginAuditLog }
  | { ok: false; message: string; log: LoginAuditLog } {
  const cleanUser = username.trim();
  const matched = matchPersonnelByIdentifier(personnel, cleanUser);

  if (!matched) {
    const log = appendLocalLoginLog({
      username: cleanUser || '(空)',
      success: false,
      message: '账号不存在，请核对工号、姓名或快捷账号',
    });
    return { ok: false, message: '账号不存在，请核对工号（如 ST-02）或快捷账号（如 admin）。', log };
  }

  if (!matched.active) {
    const log = appendLocalLoginLog({
      username: cleanUser,
      userId: matched.id,
      userName: matched.name,
      roleLabel: matched.roleLabel,
      success: false,
      message: '账号已被系统管理员停用，拒绝登录',
    });
    return {
      ok: false,
      message: `账号【${matched.name}】已被系统管理员停用，请联系管理员启用后再登录。`,
      log,
    };
  }

  const pwdMap = loadLocalPasswordMap();
  const expectedHash =
    pwdMap[matched.id] || hashPasswordSync(getDefaultPassword(matched), matched.id);
  const actualHash = hashPasswordSync(password, matched.id);

  if (actualHash !== expectedHash) {
    const log = appendLocalLoginLog({
      username: cleanUser,
      userId: matched.id,
      userName: matched.name,
      roleLabel: matched.roleLabel,
      success: false,
      message: '密码校验失败',
    });
    return { ok: false, message: '密码错误，请重新输入（默认管理员 admin123，员工 123456）。', log };
  }

  const ttlMs = (rememberMe ? 7 * 24 : 24) * 3600 * 1000;
  const session: AuthSessionInfo = {
    token: `LOCAL-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    userId: matched.id,
    username: getDefaultUsername(matched),
    expiresAt: new Date(Date.now() + ttlMs).toISOString(),
    rememberMe,
    authSource: 'local',
  };
  saveStoredSession(session);

  const log = appendLocalLoginLog({
    username: cleanUser,
    userId: matched.id,
    userName: matched.name,
    roleLabel: matched.roleLabel,
    success: true,
    message: '本地离线认证登录成功',
  });
  return { ok: true, user: matched, session, log };
}

export function changeLocalPassword(
  user: Personnel,
  oldPassword: string,
  newPassword: string
): { ok: boolean; message: string } {
  if (newPassword.length < 6) {
    return { ok: false, message: '新密码长度不能少于 6 位。' };
  }
  const pwdMap = loadLocalPasswordMap();
  const expectedHash =
    pwdMap[user.id] || hashPasswordSync(getDefaultPassword(user), user.id);
  if (hashPasswordSync(oldPassword, user.id) !== expectedHash) {
    return { ok: false, message: '当前原密码输入不正确。' };
  }
  pwdMap[user.id] = hashPasswordSync(newPassword, user.id);
  saveLocalPasswordMap(pwdMap);
  return { ok: true, message: '密码修改成功，下次登录请使用新密码。' };
}

export function resetLocalPassword(user: Personnel): { ok: boolean; message: string } {
  const pwdMap = loadLocalPasswordMap();
  const def = getDefaultPassword(user);
  pwdMap[user.id] = hashPasswordSync(def, user.id);
  saveLocalPasswordMap(pwdMap);
  return {
    ok: true,
    message: `已将【${user.name}】的登录密码重置为默认密码：${def}`,
  };
}
