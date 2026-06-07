import { httpClient } from './httpClient.js';

const BASE_PATH = '/time-slots';

export async function listTimeSlots() {
  const { data } = await httpClient.get(BASE_PATH);
  return data ?? [];
}

export async function createTimeSlot(payload) {
  const { data } = await httpClient.post(BASE_PATH, payload);
  return data;
}

export async function updateTimeSlot(slotId, payload) {
  if (!slotId) {
    throw new Error('缺少节次 ID');
  }
  const { data } = await httpClient.patch(`${BASE_PATH}/${slotId}`, payload);
  return data;
}

export async function deleteTimeSlot(slotId) {
  if (!slotId) {
    throw new Error('缺少节次 ID');
  }
  await httpClient.delete(`${BASE_PATH}/${slotId}`);
}
