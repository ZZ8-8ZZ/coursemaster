import { httpClient } from './httpClient.js';

const BASE_PATH = '/tag-templates';
const allowedTagTypes = new Set([
  'normal',
  'warning',
  'danger',
  'blue',
  'amber',
  'rose',
  'emerald',
  'violet',
  'indigo',
  'slate',
]);

const normalizeTagType = (type) => {
  const normalized = typeof type === 'string' ? type.trim().toLowerCase() : '';
  if (allowedTagTypes.has(normalized)) {
    return normalized;
  }
  if (normalized === 'success' || normalized === 'green') {
    return 'emerald';
  }
  if (normalized === 'info' || normalized === 'primary') {
    return 'blue';
  }
  if (normalized === 'error') {
    return 'rose';
  }
  return 'blue';
};

export async function listTagTemplates(params = {}) {
  const { data } = await httpClient.get(BASE_PATH, {
    params: {
      search: params.search,
      type: params.type,
    },
  });
  return data ?? [];
}

export async function createTagTemplate(payload) {
  if (!payload?.label || !payload.label.trim()) {
    throw new Error('标签名称不能为空');
  }
  const { data } = await httpClient.post(BASE_PATH, {
    label: payload.label.trim(),
    type: normalizeTagType(payload.type),
    description: payload.description?.trim() || '',
  });
  return data;
}

export async function updateTagTemplate(tagId, payload) {
  if (!tagId) {
    throw new Error('缺少标签模板 ID');
  }
  const body = {};
  if (typeof payload?.label === 'string' && payload.label.trim()) {
    body.label = payload.label.trim();
  }
  if (payload?.type) {
    body.type = normalizeTagType(payload.type);
  }
  if (typeof payload?.description === 'string') {
    body.description = payload.description.trim();
  }
  if (Object.keys(body).length === 0) {
    throw new Error('缺少需要更新的字段');
  }
  const { data } = await httpClient.patch(`${BASE_PATH}/${tagId}`, body);
  return data;
}

export async function deleteTagTemplate(tagId) {
  if (!tagId) {
    throw new Error('缺少标签模板 ID');
  }
  await httpClient.delete(`${BASE_PATH}/${tagId}`);
}
