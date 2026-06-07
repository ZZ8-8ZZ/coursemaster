import { httpClient } from './httpClient.js';

const BASE_PATH = '/courses';

export async function listCourses(params) {
  if (!params?.semesterId) {
    throw new Error('缺少 semesterId');
  }
  const { data } = await httpClient.get(BASE_PATH, {
    params: {
      semesterId: params.semesterId,
      weekNumber: params.weekNumber,
      tagType: params.tagType,
    },
  });
  return data ?? [];
}

export async function createCourse(payload) {
  const { data } = await httpClient.post(BASE_PATH, payload);
  return data;
}

export async function updateCourse(courseId, payload) {
  if (!courseId) {
    throw new Error('缺少课程 ID');
  }
  const { data } = await httpClient.patch(`${BASE_PATH}/${courseId}`, payload);
  return data;
}

export async function deleteCourse(courseId) {
  if (!courseId) {
    throw new Error('缺少课程 ID');
  }
  await httpClient.delete(`${BASE_PATH}/${courseId}`);
}
