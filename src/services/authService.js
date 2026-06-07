import { httpClient } from './httpClient.js';

const SSO_LOGIN_URL = import.meta.env.VITE_SSO_LOGIN_URL ?? '/api/v1/auth/sso/login';

export function buildSsoLoginUrl(redirectUrl) {
  const url = new URL(SSO_LOGIN_URL, window.location.origin);
  if (redirectUrl) {
    url.searchParams.set('redirect', redirectUrl);
  }
  return url.toString();
}

export async function login(payload) {
  const normalizedPayload = {
    username: payload?.username?.trim(),
    password: payload?.password,
  };
  if (!normalizedPayload.username || !normalizedPayload.password) {
    throw {
      message: '用户名与密码不能为空',
      status: 422,
    };
  }

  const { data } = await httpClient.post('/auth/login', normalizedPayload);
  return data;
}

export async function register(payload) {
  const normalizedPayload = {
    email: payload?.email?.trim(),
    password: payload?.password,
    username: payload?.username?.trim() || undefined,
    displayName: payload?.displayName?.trim() || undefined,
    redirect: payload?.redirect,
  };

  if (!normalizedPayload.email || !normalizedPayload.password) {
    throw {
      message: '邮箱与密码不能为空',
      status: 422,
    };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(normalizedPayload.email)) {
    throw {
      message: '请输入有效的邮箱地址',
      status: 422,
    };
  }

  if (normalizedPayload.password.length < 6) {
    throw {
      message: '密码至少 6 位',
      status: 422,
    };
  }

  const { data } = await httpClient.post('/auth/register', normalizedPayload);
  return data;
}

export async function fetchCurrentUser() {
  const { data } = await httpClient.get('/users/me');
  return data;
}

export async function forgotPassword(email) {
  if (!email?.trim()) {
    throw { message: '请输入邮箱地址', status: 422 };
  }
  const { data } = await httpClient.post('/auth/forgot-password', { email: email.trim() });
  return data;
}

export async function resetPassword({ email, code, newPassword }) {
  if (!email?.trim() || !code?.trim() || !newPassword) {
    throw { message: '请填写完整的重置信息', status: 422 };
  }
  if (newPassword.length < 6) {
    throw { message: '新密码至少 6 位', status: 422 };
  }
  const { data } = await httpClient.post('/auth/reset-password', {
    email: email.trim(),
    code: code.trim(),
    newPassword,
  });
  return data;
}

/**
 * 验证邮箱
 */
export async function verifyEmail(token) {
  if (!token) {
    throw { message: '验证令牌不能为空', status: 422 };
  }
  const { data } = await httpClient.get('/auth/verify-email', {
    params: { token }
  });
  return data;
}

/**
 * 修改密码 (登录状态下)
 */
export async function changePassword({ oldPassword, newPassword }) {
  if (!oldPassword || !newPassword) {
    throw { message: '请填写旧密码和新密码', status: 422 };
  }
  if (newPassword.length < 6) {
    throw { message: '新密码至少 6 位', status: 422 };
  }
  const { data } = await httpClient.post('/auth/change-password', {
    oldPassword,
    newPassword,
  });
  return data;
}

/**
 * 绑定或修改邮箱 - 第一步：发送验证码至新邮箱
 */
export async function bindEmail(email) {
  if (!email?.trim()) {
    throw { message: '请输入有效的邮箱地址', status: 422 };
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    throw { message: '请输入有效的邮箱地址', status: 422 };
  }
  const { data } = await httpClient.post('/auth/bind-email', {
    email: email.trim(),
  });
  return data;
}

/**
 * 绑定或修改邮箱 - 第二步：提交验证码完成邮箱变更
 */
export async function verifyBindEmail(code) {
  if (!code?.trim()) {
    throw { message: '请输入验证码', status: 422 };
  }
  const { data } = await httpClient.post('/auth/verify-bind-email', {
    code: code.trim(),
  });
  return data;
}
