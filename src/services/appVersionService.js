import { httpClient } from './httpClient.js';

/**
 * 列出版本记录
 * @param {Object} params 
 * @param {number} params.platform 1: Android, 2: iOS
 */
export async function listAppVersions(params = {}) {
  const { data } = await httpClient.get('/app-versions', { params });
  return data;
}

/**
 * 获取最新版本
 * @param {Object} params 
 * @param {number} params.platform 1: Android, 2: iOS
 */
export async function getLatestAppVersion(params) {
  const { data } = await httpClient.get('/app-versions/latest', { params });
  return data;
}

/**
 * 创建版本记录
 * @param {Object} payload 
 */
export async function createAppVersion(payload) {
  const { data } = await httpClient.post('/app-versions', payload);
  return data;
}

/**
 * 更新版本记录
 * @param {string|number} versionId 
 * @param {Object} payload 
 */
export async function updateAppVersion(versionId, payload) {
  const { data } = await httpClient.patch(`/app-versions/${versionId}`, payload);
  return data;
}

/**
 * 删除版本记录
 * @param {string|number} versionId 
 */
export async function deleteAppVersion(versionId) {
  const { data } = await httpClient.delete(`/app-versions/${versionId}`);
  return data;
}
