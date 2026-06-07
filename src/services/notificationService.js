import { httpClient } from './httpClient.js';

const BASE_PATH = '/notifications/logs';

export async function listNotificationLogs({ limit = 50 } = {}) {
  const { data } = await httpClient.get(BASE_PATH, {
    params: { limit },
  });
  return data ?? [];
}

export async function createNotificationLog(payload) {
  const { data } = await httpClient.post(BASE_PATH, payload);
  return data;
}
