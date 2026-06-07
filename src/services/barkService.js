import { httpClient } from './httpClient.js';

const BASE_PATH = '/bark';

export async function getBarkSettings() {
  const { data } = await httpClient.get(`${BASE_PATH}/settings`);
  return data ?? null;
}

export async function updateBarkSettings(payload) {
  const { data } = await httpClient.put(`${BASE_PATH}/settings`, payload);
  return data;
}
