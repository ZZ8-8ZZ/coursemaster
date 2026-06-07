import { httpClient } from './httpClient.js';

/**
 * 列出所有用户
 * @param {Object} params 
 * @param {string} params.query 搜索关键词
 * @param {number} params.page 页码
 * @param {number} params.pageSize 每页数量
 */
export async function listUsers(params = {}) {
  const { data, meta } = await httpClient.get('/users', { params });
  return { data, meta };
}

/**
 * 获取特定用户详情
 * @param {string|number} userId 
 */
export async function getUserDetail(userId) {
  const { data } = await httpClient.get(`/users/${userId}`);
  return data;
}

/**
 * 更新用户信息
 * @param {string|number} userId 
 * @param {Object} payload 
 */
export async function updateUser(userId, payload) {
  const { data } = await httpClient.patch(`/users/${userId}`, payload);
  return data;
}

/**
 * 删除用户
 * @param {string|number} userId 
 */
export async function deleteUser(userId) {
  const { data } = await httpClient.delete(`/users/${userId}`);
  return data;
}

/**
 * 更新用户状态（启用/禁用）
 * @param {string|number} userId 
 * @param {boolean} isActive 
 */
export async function updateUserStatus(userId, isActive) {
  const { data } = await httpClient.patch(`/users/${userId}/status`, { isActive });
  return data;
}

/**
 * 获取 API Key
 */
export async function getApiKey() {
  const { data } = await httpClient.get('/users/me/api-key');
  return data;
}

/**
 * 刷新 API Key
 */
export async function refreshApiKey() {
  const { data } = await httpClient.post('/users/me/api-key/refresh');
  return data;
}
