import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';
const API_TIMEOUT = Number(import.meta.env.VITE_API_TIMEOUT_MS ?? 10000);

// 不需要发送 Authorization Token 的公开路由
const PUBLIC_ROUTES = [
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/sso/login',
  '/auth/sso/callback',
  '/health'
];

let currentToken = null;
let onUnauthorizedCallback = null;

export const httpClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function setOnUnauthorized(cb) {
  onUnauthorizedCallback = cb;
}

httpClient.interceptors.request.use(
  (config) => {
    const normalizedConfig = { ...config };
    normalizedConfig.headers = normalizedConfig.headers ?? {};

    const url = normalizedConfig.url ?? '';
    const isPublic = PUBLIC_ROUTES.some(route => url.includes(route));

    if (!isPublic && currentToken) {
      normalizedConfig.headers['Authorization'] = `Bearer ${currentToken}`;
    }

    return normalizedConfig;
  },
  (error) => Promise.reject(normalizeNetworkError(error))
);

httpClient.interceptors.response.use(
  (response) => {
    const payload = response?.data;
    const status = response?.status ?? null;
    if (payload?.success === true) {
      return { data: payload.data, meta: payload.meta ?? null };
    }

    if (status >= 200 && status < 300) {
      if (payload === undefined || payload === null) {
        return { data: null, meta: null };
      }
      if (payload?.success === undefined) {
        return { data: payload, meta: null };
      }
    }

    const message = payload?.error?.message ?? '服务器返回未知错误';
    if (status === 401 && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    const normalizedError = {
      message,
      details: payload?.error?.details ?? null,
      status,
    };
    return Promise.reject(normalizedError);
  },
  (error) => {
    const normalized = normalizeNetworkError(error);
    if (normalized.status === 401 && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    return Promise.reject(normalized);
  }
);

export function setApiToken(token) {
  currentToken = token ?? null;
}

export function clearApiToken() {
  currentToken = null;
}

export function getApiToken() {
  return currentToken;
}

function normalizeNetworkError(error) {
  const status = error?.response?.status ?? null;
  const fallbackMessage = typeof error?.message === 'string' ? error.message : '请求失败，请稍后再试';
  const message = error?.response?.data?.error?.message ?? fallbackMessage;
  return {
    message,
    details: error?.response?.data?.error?.details ?? null,
    status,
  };
}
