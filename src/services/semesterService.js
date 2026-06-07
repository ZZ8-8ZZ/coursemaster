import { httpClient } from './httpClient.js';

const BASE_PATH = '/semesters';

export async function listSemesters() {
  const { data } = await httpClient.get(BASE_PATH);
  return data ?? [];
}

export async function createSemester(payload) {
  const { data } = await httpClient.post(BASE_PATH, payload);
  return data;
}

export async function updateSemester(semesterId, payload) {
  if (!semesterId) {
    throw new Error('缺少学期 ID');
  }
  const { data } = await httpClient.patch(`${BASE_PATH}/${semesterId}`, payload);
  return data;
}

export async function deleteSemester(semesterId) {
  if (!semesterId) {
    throw new Error('缺少学期 ID');
  }
  await httpClient.delete(`${BASE_PATH}/${semesterId}`);
}

export async function activateSemester(semesterId) {
  if (!semesterId) {
    throw new Error('缺少学期 ID');
  }
  const { data } = await httpClient.post(`${BASE_PATH}/${semesterId}/activate`);
  return data;
}
