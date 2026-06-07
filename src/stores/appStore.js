import { defineStore } from 'pinia';
import { 
  login as loginApi, 
  register as registerApi, 
  fetchCurrentUser, 
  buildSsoLoginUrl, 
  forgotPassword as forgotPasswordApi, 
  resetPassword as resetPasswordApi,
  verifyEmail as verifyEmailApi,
  changePassword as changePasswordApi,
  bindEmail as bindEmailApi,
  verifyBindEmail as verifyBindEmailApi
} from '../services/authService.js';
import { setApiToken, clearApiToken } from '../services/httpClient.js';
import {
  listSemesters,
  createSemester as createSemesterApi,
  updateSemester as updateSemesterApi,
  deleteSemester as deleteSemesterApi,
  activateSemester as activateSemesterApi,
} from '../services/semesterService.js';
import {
  listCourses as listCoursesApi,
  createCourse as createCourseApi,
  updateCourse as updateCourseApi,
  deleteCourse as deleteCourseApi,
} from '../services/courseService.js';
import {
  listTagTemplates as listTagTemplatesApi,
  createTagTemplate as createTagTemplateApi,
  updateTagTemplate as updateTagTemplateApi,
  deleteTagTemplate as deleteTagTemplateApi,
} from '../services/tagTemplateService.js';
import {
  listTimeSlots as listTimeSlotsApi,
  createTimeSlot as createTimeSlotApi,
  updateTimeSlot as updateTimeSlotApi,
  deleteTimeSlot as deleteTimeSlotApi,
} from '../services/timeSlotService.js';
import { getBarkSettings as getBarkSettingsApi, updateBarkSettings as updateBarkSettingsApi } from '../services/barkService.js';
import { listNotificationLogs as listNotificationLogsApi, createNotificationLog as createNotificationLogApi } from '../services/notificationService.js';
import {
  listAppVersions as listAppVersionsApi,
  createAppVersion as createAppVersionApi,
  updateAppVersion as updateAppVersionApi,
  deleteAppVersion as deleteAppVersionApi,
} from '../services/appVersionService.js';
import {
  listUsers as listUsersApi,
  updateUser as updateUserApi,
  deleteUser as deleteUserApi,
  updateUserStatus as updateUserStatusApi,
} from '../services/userService.js';
import { sendBarkNotification } from '../services/barkPushService.js';

const STORAGE_KEY = 'coursepush-app-state';

const defaultTimeSlots = () => [
  { id: generateId('slot'), periodOrder: 1, startTime: '08:00', endTime: '08:45' },
  { id: generateId('slot'), periodOrder: 2, startTime: '08:55', endTime: '09:40' },
  { id: generateId('slot'), periodOrder: 3, startTime: '10:00', endTime: '10:45' },
  { id: generateId('slot'), periodOrder: 4, startTime: '10:55', endTime: '11:40' },
];

const allowedSemesterStatuses = new Set(['draft', 'published', 'archived']);

const TIME_VALUE_PATTERN = /^(\d{1,2})(?::?)(\d{2})(?::(\d{2}))?$/;
const MS_PER_MINUTE = 60000;

const normalizeTimeString = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const match = trimmed.match(TIME_VALUE_PATTERN);
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return null;
  }
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
};

const timeStringToMinutes = (value) => {
  const normalized = normalizeTimeString(value);
  if (!normalized) {
    return null;
  }
  const [hours, minutes] = normalized.split(':').map((part) => Number(part));
  return hours * 60 + minutes;
};

const allowedTagTemplateTypes = new Set([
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

const clampNumber = (value, minValue, maxValue) => {
  if (!Number.isFinite(value)) {
    return minValue;
  }
  if (value < minValue) {
    return minValue;
  }
  if (value > maxValue) {
    return maxValue;
  }
  return value;
};

const createDefaultBarkSettings = () => ({
  enabled: false,
  barkKey: '',
  remindMinutesBefore: 15,
  updatedAt: null,
});

const normalizeBarkSettingsRecord = (settings) => {
  if (!settings) {
    return createDefaultBarkSettings();
  }
  const minutes = Number(settings.remindMinutesBefore);
  return {
    enabled: Boolean(settings.enabled),
    barkKey: settings.barkKey?.trim() || '',
    remindMinutesBefore: clampNumber(
      Number.isFinite(minutes) ? minutes : 15,
      5,
      240,
    ),
    updatedAt: settings.updatedAt ?? null,
  };
};

const cleanBarkSettingsPayload = (payload = {}) => {
  const normalized = {
    enabled: Boolean(payload.enabled),
    barkKey: payload.barkKey?.trim() || '',
    remindMinutesBefore: clampNumber(Number(payload.remindMinutesBefore) || 15, 5, 240),
  };
  if (normalized.enabled && !normalized.barkKey) {
    throw new Error('开启推送需提供 Bark Key');
  }
  return normalized;
};

const allowedNotificationStatuses = new Set(['success', 'skipped', 'error']);

const normalizeNotificationStatus = (value) => {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (allowedNotificationStatuses.has(normalized)) {
      return normalized;
    }
  }
  return 'skipped';
};

const normalizeNotificationLogRecord = (log) => {
  if (!log) {
    return null;
  }
  return {
    id: log.id ?? log.logId ?? generateId('log'),
    courseId: log.courseId ?? log.course_id ?? null,
    courseName: log.courseName ?? log.course_name ?? log.courseTitle ?? log.course ?? '',
    status: normalizeNotificationStatus(log.status),
    detail: log.detail?.trim() || '无详细信息',
    scheduledFor: log.scheduledFor ?? log.scheduled_for ?? null,
    createdAt: log.createdAt ?? log.created_at ?? new Date().toISOString(),
  };
};

const normalizeNotificationLogList = (list) => {
  if (!Array.isArray(list)) {
    return [];
  }
  return list
    .map((item) => normalizeNotificationLogRecord(item))
    .filter(Boolean)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
};

const getNormalizedWeekdayFromDate = (date) => {
  const jsDay = date.getDay();
  return jsDay === 0 ? 7 : jsDay;
};

const getDateForCurrentWeekday = (dayOfWeek, referenceDate = new Date()) => {
  const normalizedWeekday = normalizeWeekday(dayOfWeek);
  const referenceWeekday = getNormalizedWeekdayFromDate(referenceDate);
  const base = new Date(referenceDate);
  base.setHours(0, 0, 0, 0);
  base.setDate(base.getDate() + (normalizedWeekday - referenceWeekday));
  return base;
};

const buildCourseStartDateInCurrentWeek = (course, slot, referenceDate = new Date()) => {
  const targetDate = getDateForCurrentWeekday(course.dayOfWeek, referenceDate);
  return startTimeToDate(targetDate, slot.startTime);
};

const isCourseScheduledThisWeek = (course, currentWeek) => {
  const normalizedWeek = Number(currentWeek) || 1;
  const pattern = (course.weekPattern || 'all').toLowerCase();
  if (pattern === 'odd') {
    return normalizedWeek % 2 === 1;
  }
  if (pattern === 'even') {
    return normalizedWeek % 2 === 0;
  }
  if (pattern === 'custom') {
    const startWeek = Number(course.weekStart) || normalizedWeek;
    const endWeek = Number(course.weekEnd) || startWeek;
    return normalizedWeek >= startWeek && normalizedWeek <= endWeek;
  }
  return true;
};

const BARK_ICON_URL = 'https://s3.bmp.ovh/imgs/2025/11/10/b4003aabede24cd8.png';

const buildReminderMessage = (course, slot) => {
  const title = course.name?.trim() || '课程提醒';
  const subtitle = course.location?.trim() || '教室未设置';
  const start = slot.startTime ?? '--:--';
  const end = slot.endTime ?? '';
  const timeRange = end ? `${start} - ${end}` : start;
  const teacher = course.teacher?.trim() || '教师未设置';
  const body = `时间：${timeRange}\n教师：${teacher}`;
  return {
    title,
    subtitle,
    body,
  };
};

const normalizeSemesterStatusValue = (value, fallback = 'draft') => {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (allowedSemesterStatuses.has(normalized)) {
      return normalized;
    }
  }
  return fallback;
};

const createDataset = () => ({
  semesters: [],
  courses: [],
  timeSlots: defaultTimeSlots(),
  tagTemplates: [],
  bark: createDefaultBarkSettings(),
  notificationLogs: [],
});

const loadFromStorage = () => {
  const fallbackState = { currentUser: null, currentUserId: null, token: null, dataByUser: {} };
  if (typeof window === 'undefined') {
    return fallbackState;
  }
  try {
    const cached = window.localStorage.getItem(STORAGE_KEY);
    if (!cached) {
      return fallbackState;
    }
    const parsed = JSON.parse(cached);
    return {
      currentUser: parsed.currentUser || null,
      currentUserId: parsed.currentUserId || null,
      token: parsed.token || null,
      dataByUser: parsed.dataByUser || {},
    };
  } catch (error) {
    console.warn('无法从本地存储读取数据', error);
    return fallbackState;
  }
};

const persistToStorage = (payload) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (error) {
    console.warn('无法写入本地存储', error);
  }
};

const normalizeWeekday = (dayOfWeek) => {
  const normalized = ((dayOfWeek % 7) + 7) % 7;
  return normalized === 0 ? 7 : normalized;
};

const startTimeToDate = (baseDate, startTime) => {
  const [hours, minutes] = startTime.split(':').map((item) => Number(item));
  const date = new Date(baseDate);
  date.setHours(hours, minutes, 0, 0);
  return date;
};

const ensureDataset = (state, userId) => {
  if (!state.dataByUser[userId]) {
    state.dataByUser[userId] = createDataset();
  }
  const dataset = state.dataByUser[userId];
  if (!dataset.bark) {
    dataset.bark = createDefaultBarkSettings();
  }
  ensureNotificationLogCollection(dataset);
  return dataset;
};

const normalizeSemesterRecord = (semester) => {
  if (!semester) {
    return null;
  }
  const normalized = {
    ...semester,
    id: semester.id ?? semester.semesterId ?? generateId('sem'),
    semesterName: semester.semesterName?.trim() || '未命名学期',
    totalWeeks: Number(semester.totalWeeks) || 18,
    currentWeek: Number(semester.currentWeek) || 1,
    startDate: semester.startDate || semester.schoolStartDate || semester.school_start_date || null,
    isActive:
      typeof semester.isActive === 'boolean'
        ? semester.isActive
        : Number(semester.isActive) === 1 || String(semester.status).toLowerCase() === 'active',
    status: semester.status ?? (semester.isActive ? 'active' : 'inactive'),
  };
  return normalized;
};

const normalizeSemesterList = (list) => {
  if (!Array.isArray(list)) {
    return [];
  }
  const normalized = list.map(normalizeSemesterRecord).filter(Boolean);
  if (normalized.length > 0 && !normalized.some((item) => item.isActive)) {
    normalized[0].isActive = true;
  }
  return normalized;
};

const toSemesterKey = (value) => String(value ?? '');

const cleanSemesterPayload = (payload = {}) => {
  const result = {};
  if (payload.semesterName !== undefined) {
    const trimmed = String(payload.semesterName).trim();
    if (trimmed) {
      result.semesterName = trimmed;
    }
  }
  if (payload.totalWeeks !== undefined) {
    const total = Number(payload.totalWeeks);
    if (Number.isFinite(total) && total > 0) {
      result.totalWeeks = total;
    }
  }
  if (payload.currentWeek !== undefined) {
    const week = Number(payload.currentWeek);
    if (Number.isFinite(week) && week > 0) {
      result.currentWeek = week;
    }
  }
  if (payload.isActive !== undefined) {
    result.isActive = Boolean(payload.isActive);
  }
  if (payload.startDate !== undefined) {
    result.startDate = payload.startDate;
    result.school_start_date = payload.startDate;
    result.schoolStartDate = payload.startDate;
  }
  if (payload.status !== undefined) {
    const normalizedStatus = String(payload.status).trim().toLowerCase();
    if (allowedSemesterStatuses.has(normalizedStatus)) {
      result.status = normalizedStatus;
    }
  }
  return result;
};

const syncSemestersToDataset = (store, semesters) => {
  if (!store.currentUserId) {
    return;
  }
  const dataset = ensureDataset(store, store.currentUserId);
  dataset.semesters = semesters;
};

const getSemestersFromDataset = (store) => {
  if (!store.currentUserId) {
    return [];
  }
  const dataset = ensureDataset(store, store.currentUserId);
  if (!Array.isArray(dataset.semesters)) {
    dataset.semesters = [];
  }
  return dataset.semesters;
};

const markActiveSemester = (semesters, semesterId) => {
  const activeKey = toSemesterKey(semesterId);
  semesters.forEach((semester, index) => {
    const isActive = activeKey ? toSemesterKey(semester.id) === activeKey : index === 0;
    semester.isActive = isActive;
    semester.status = isActive ? 'active' : 'inactive';
  });
};

const ensureActiveSemesterPresence = (semesters) => {
  if (!Array.isArray(semesters) || semesters.length === 0) {
    return;
  }
  if (!semesters.some((semester) => semester.isActive)) {
    markActiveSemester(semesters, semesters[0].id);
  }
};

const upsertSemesterInCollection = (semesters, record) => {
  const targetKey = toSemesterKey(record.id);
  const index = semesters.findIndex((item) => toSemesterKey(item.id) === targetKey);
  if (index >= 0) {
    semesters[index] = { ...semesters[index], ...record };
  } else {
    semesters.push(record);
  }
  ensureActiveSemesterPresence(semesters);
};

const removeSemesterFromCollection = (semesters, semesterId) => {
  const targetKey = toSemesterKey(semesterId);
  const index = semesters.findIndex((item) => toSemesterKey(item.id) === targetKey);
  if (index === -1) {
    return;
  }
  const [removed] = semesters.splice(index, 1);
  if (removed?.isActive) {
    ensureActiveSemesterPresence(semesters);
  }
};

const createSemestersMeta = () => ({
  loading: false,
  loaded: false,
  error: '',
});

const createCoursesMeta = () => ({
  loading: false,
  error: '',
  loadedSemesterId: null,
});

const createTagTemplatesMeta = () => ({
  loading: false,
  loaded: false,
  error: '',
});

const createTimeSlotsMeta = () => ({
  loading: false,
  loaded: false,
  error: '',
});

const createBarkMeta = () => ({
  loading: false,
  loaded: false,
  saving: false,
  error: '',
});

const createNotificationLogsMeta = () => ({
  loading: false,
  loaded: false,
  error: '',
  limit: 50,
});

const createAppVersionsMeta = () => ({
  loading: false,
  loaded: false,
  error: '',
  lastPlatform: null,
});

const createUsersMeta = () => ({
  loading: false,
  loaded: false,
  error: '',
  page: 1,
  pageSize: 20,
  total: 0,
});

const normalizeCourseRecord = (course) => {
  if (!course) {
    return null;
  }
  const normalized = {
    ...course,
    id: course.id ?? generateId('course'),
    semesterId: course.semesterId,
    name: course.name?.trim() || '未命名课程',
    teacher: course.teacher || '',
    location: course.location || '',
    dayOfWeek: Number(course.dayOfWeek) || 1,
    startPeriod: Number(course.startPeriod) || 1,
    endPeriod: Number(course.endPeriod) || Number(course.startPeriod) || 1,
    weekPattern: course.weekPattern || 'all',
    weekStart: Number(course.weekStart) || 1,
    weekEnd: Number(course.weekEnd) || Number(course.weekStart) || 18,
    tagType: course.tagType || 'normal',
    tagName: course.tagName || '上课',
    tagTemplateIds: Array.isArray(course.tagTemplateIds) ? course.tagTemplateIds : [],
  };
  return normalized;
};

const normalizeCourseList = (list) => {
  if (!Array.isArray(list)) {
    return [];
  }
  return list
    .map(normalizeCourseRecord)
    .filter(Boolean)
    .sort((a, b) => {
      if (a.dayOfWeek !== b.dayOfWeek) {
        return a.dayOfWeek - b.dayOfWeek;
      }
      return a.startPeriod - b.startPeriod;
    });
};

const syncCoursesToDataset = (store, courses, semesterId) => {
  if (!store.currentUserId) {
    return;
  }
  const dataset = ensureDataset(store, store.currentUserId);
  const incoming = Array.isArray(courses) ? normalizeCourseList(courses) : [];
  
  // 保持一个全局课程缓存，以便在通知日志中显示旧学期的课程名称
  if (!Array.isArray(dataset.courses)) {
    dataset.courses = [];
  }
  
  // 移除当前学期旧的课程数据（如果已经存在），然后添加新的
  if (semesterId) {
    dataset.courses = dataset.courses.filter(c => c.semesterId !== semesterId);
  }
  dataset.courses.push(...incoming);
  dataset.courses = normalizeCourseList(dataset.courses);

  store.coursesMeta = {
    loading: false,
    error: '',
    loadedSemesterId: semesterId ?? null,
  };
};

const upsertCourseInDataset = (store, record) => {
  if (!store.currentUserId) {
    return;
  }
  const dataset = ensureDataset(store, store.currentUserId);
  const index = dataset.courses.findIndex((item) => item.id === record.id);
  if (index >= 0) {
    dataset.courses[index] = { ...dataset.courses[index], ...record };
  } else if (!record.semesterId || !store.coursesMeta.loadedSemesterId || record.semesterId === store.coursesMeta.loadedSemesterId) {
    dataset.courses.push(record);
  }
  dataset.courses = normalizeCourseList(dataset.courses);
};

const removeCourseFromDataset = (store, courseId) => {
  if (!store.currentUserId) {
    return;
  }
  const dataset = ensureDataset(store, store.currentUserId);
  dataset.courses = dataset.courses.filter((course) => course.id !== courseId);
};

const allowedWeekPatterns = new Set(['all', 'odd', 'even', 'custom']);

const parsePositiveInteger = (value) => {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  const intValue = Math.trunc(parsed);
  return intValue > 0 ? intValue : null;
};

const normalizeTagTemplateType = (value) => {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (allowedTagTemplateTypes.has(normalized)) {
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

const toTagTemplateKey = (value) => {
  const parsed = parsePositiveInteger(value);
  if (parsed) {
    return parsed;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed) {
      return trimmed;
    }
  }
  return value ?? '';
};

const normalizeTagTemplateRecord = (template) => {
  if (!template) {
    return null;
  }
  const normalizedId = toTagTemplateKey(template.id ?? template.tagTemplateId ?? generateId('tag'));
  return {
    id: normalizedId || generateId('tag'),
    label: template.label?.trim() || template.tagName?.trim() || '未命名标签',
    type: normalizeTagTemplateType(template.type ?? template.tagType),
    description: template.description?.trim() || '',
  };
};

const normalizeTagTemplateList = (list) => {
  if (!Array.isArray(list)) {
    return [];
  }
  return list
    .map(normalizeTagTemplateRecord)
    .filter(Boolean)
    .sort((a, b) => a.label.localeCompare(b.label));
};

const syncTagTemplatesToDataset = (store, templates) => {
  if (!store.currentUserId) {
    return;
  }
  const dataset = ensureDataset(store, store.currentUserId);
  dataset.tagTemplates = Array.isArray(templates) ? templates : [];
};

const upsertTagTemplateInDataset = (store, template) => {
  if (!store.currentUserId) {
    return;
  }
  const normalized = normalizeTagTemplateRecord(template);
  if (!normalized) {
    return;
  }
  const dataset = ensureDataset(store, store.currentUserId);
  if (!Array.isArray(dataset.tagTemplates)) {
    dataset.tagTemplates = [];
  }
  const targetKey = toTagTemplateKey(normalized.id);
  const index = dataset.tagTemplates.findIndex((item) => toTagTemplateKey(item.id) === targetKey);
  if (index >= 0) {
    dataset.tagTemplates[index] = { ...dataset.tagTemplates[index], ...normalized };
  } else {
    dataset.tagTemplates.push(normalized);
  }
  dataset.tagTemplates.sort((a, b) => a.label.localeCompare(b.label));
};

const removeTagTemplateFromDataset = (store, templateId) => {
  if (!store.currentUserId) {
    return;
  }
  const dataset = ensureDataset(store, store.currentUserId);
  if (!Array.isArray(dataset.tagTemplates)) {
    dataset.tagTemplates = [];
  }
  const targetKey = toTagTemplateKey(templateId);
  dataset.tagTemplates = dataset.tagTemplates.filter((tpl) => toTagTemplateKey(tpl.id) !== targetKey);
  if (Array.isArray(dataset.courses)) {
    dataset.courses.forEach((course) => {
      if (Array.isArray(course.tagTemplateIds)) {
        course.tagTemplateIds = course.tagTemplateIds.filter((id) => toTagTemplateKey(id) !== targetKey);
      }
    });
  }
};

const normalizeTimeSlotRecord = (slot) => {
  if (!slot) {
    return null;
  }
  const normalizedId = slot.id ?? slot.slotId ?? generateId('slot');
  const periodOrder = Number(slot.periodOrder) || 1;
  const startTime = normalizeTimeString(slot.startTime) || '08:00';
  const endTime = normalizeTimeString(slot.endTime) || '08:45';
  const label = slot.label?.trim() || `第${periodOrder}节`;
  return {
    id: normalizedId,
    periodOrder,
    startTime,
    endTime,
    label,
  };
};

const normalizeTimeSlotList = (list) => {
  if (!Array.isArray(list)) {
    return [];
  }
  return list
    .map(normalizeTimeSlotRecord)
    .filter(Boolean)
    .sort((a, b) => a.periodOrder - b.periodOrder);
};

const syncTimeSlotsToDataset = (store, timeSlots) => {
  if (!store.currentUserId) {
    return;
  }
  const dataset = ensureDataset(store, store.currentUserId);
  dataset.timeSlots = Array.isArray(timeSlots) ? normalizeTimeSlotList(timeSlots) : [];
};

const upsertTimeSlotInDataset = (store, slot) => {
  if (!store.currentUserId) {
    return;
  }
  const dataset = ensureDataset(store, store.currentUserId);
  if (!Array.isArray(dataset.timeSlots)) {
    dataset.timeSlots = [];
  }
  const index = dataset.timeSlots.findIndex((item) => item.id === slot.id);
  if (index >= 0) {
    dataset.timeSlots[index] = { ...dataset.timeSlots[index], ...slot };
  } else {
    dataset.timeSlots.push(slot);
  }
  dataset.timeSlots.sort((a, b) => a.periodOrder - b.periodOrder);
};

const MAX_NOTIFICATION_LOGS = 150;

const ensureNotificationLogCollection = (dataset) => {
  if (!Array.isArray(dataset.notificationLogs)) {
    dataset.notificationLogs = [];
  }
  return dataset.notificationLogs;
};

const syncNotificationLogsToDataset = (store, logs) => {
  if (!store.currentUserId) {
    return;
  }
  const dataset = ensureDataset(store, store.currentUserId);
  dataset.notificationLogs = normalizeNotificationLogList(logs);
};

const prependNotificationLogToDataset = (store, log) => {
  if (!store.currentUserId) {
    return;
  }
  const dataset = ensureDataset(store, store.currentUserId);
  const normalized = normalizeNotificationLogRecord(log);
  if (!normalized) {
    return;
  }
  ensureNotificationLogCollection(dataset);
  dataset.notificationLogs.unshift(normalized);
  if (dataset.notificationLogs.length > MAX_NOTIFICATION_LOGS) {
    dataset.notificationLogs = dataset.notificationLogs.slice(0, MAX_NOTIFICATION_LOGS);
  }
};

const removeTimeSlotFromDataset = (store, slotId) => {
  if (!store.currentUserId) {
    return;
  }
  const dataset = ensureDataset(store, store.currentUserId);
  if (!Array.isArray(dataset.timeSlots)) {
    dataset.timeSlots = [];
  }
  dataset.timeSlots = dataset.timeSlots.filter((slot) => slot.id !== slotId);
};

const detectTimeSlotConflict = (timeSlots, candidate) => {
  if (!Array.isArray(timeSlots)) {
    return '';
  }
  const candidateStart = timeStringToMinutes(candidate.startTime);
  const candidateEnd = timeStringToMinutes(candidate.endTime);
  if (candidateStart === null || candidateEnd === null) {
    return '';
  }
  for (const slot of timeSlots) {
    if (!slot || slot.id === candidate.id) {
      continue;
    }
    const slotStart = timeStringToMinutes(slot.startTime);
    const slotEnd = timeStringToMinutes(slot.endTime);
    if (slotStart === null || slotEnd === null) {
      continue;
    }
    const overlap = Math.max(slotStart, candidateStart) < Math.min(slotEnd, candidateEnd);
    if (overlap) {
      return `与第 ${slot.periodOrder} 节时间重叠`;
    }
  }
  return '';
};

const cleanTimeSlotPayload = (payload = {}) => {
  const periodOrder = Number(payload.periodOrder);
  if (!Number.isFinite(periodOrder) || periodOrder <= 0) {
    throw new Error('节次序号必须为正整数');
  }
  const startTime = normalizeTimeString(payload.startTime);
  const endTime = normalizeTimeString(payload.endTime);
  if (!startTime || !endTime) {
    throw new Error('请提供合法的起止时间');
  }
  const startMinutes = timeStringToMinutes(startTime);
  const endMinutes = timeStringToMinutes(endTime);
  if (startMinutes === null || endMinutes === null || startMinutes >= endMinutes) {
    throw new Error('结束时间必须晚于开始时间');
  }
  return {
    id: payload.id ?? null,
    periodOrder,
    startTime,
    endTime,
    label: payload.label?.trim() || `第${periodOrder}节`,
  };
};

const normalizeTagTemplateIdList = (maybeIds, fallbackId) => {
  const normalized = [];
  const pushId = (value) => {
    if (value === undefined || value === null) {
      return;
    }
    const parsed = parsePositiveInteger(value);
    if (parsed) {
      normalized.push(parsed);
      return;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed) {
        normalized.push(trimmed);
      }
    }
  };
  if (Array.isArray(maybeIds)) {
    maybeIds.forEach(pushId);
  }
  if (normalized.length === 0) {
    pushId(fallbackId);
  }
  return normalized;
};

const cleanCoursePayload = (payload = {}, activeSemester) => {
  const sanitized = { ...payload };
  sanitized.id = payload.id ?? null;
  sanitized.semesterId = payload.semesterId ?? activeSemester?.id ?? null;
  sanitized.name = payload.name?.trim() || '';
  sanitized.teacher = payload.teacher?.trim() || '';
  sanitized.location = payload.location?.trim() || '';

  const parsedDay = Number(payload.dayOfWeek);
  sanitized.dayOfWeek = Number.isFinite(parsedDay) ? Math.min(Math.max(parsedDay, 1), 7) : 1;

  const parsedStart = Number(payload.startPeriod);
  const startPeriod = Number.isFinite(parsedStart) && parsedStart > 0 ? parsedStart : 1;
  const parsedEnd = Number(payload.endPeriod);
  const endPeriod = Number.isFinite(parsedEnd) && parsedEnd >= startPeriod ? parsedEnd : startPeriod;
  sanitized.startPeriod = startPeriod;
  sanitized.endPeriod = endPeriod;

  const semesterTotalWeeks = Number(activeSemester?.totalWeeks) || 18;
  const semesterCurrentWeek = Number(activeSemester?.currentWeek) || 1;
  const normalizedPattern = typeof payload.weekPattern === 'string' ? payload.weekPattern.toLowerCase() : 'all';
  sanitized.weekPattern = allowedWeekPatterns.has(normalizedPattern) ? normalizedPattern : 'all';

  const parsedWeekStart = Number(payload.weekStart);
  const parsedWeekEnd = Number(payload.weekEnd);
  let weekStart = Number.isFinite(parsedWeekStart) && parsedWeekStart > 0 ? parsedWeekStart : semesterCurrentWeek;
  let weekEnd = Number.isFinite(parsedWeekEnd) && parsedWeekEnd >= weekStart ? parsedWeekEnd : Math.max(weekStart, semesterTotalWeeks);
  weekStart = Math.min(Math.max(1, weekStart), semesterTotalWeeks);
  weekEnd = Math.min(Math.max(weekStart, weekEnd), semesterTotalWeeks);
  if (sanitized.weekPattern !== 'custom') {
    weekStart = 1;
    weekEnd = semesterTotalWeeks;
  }
  sanitized.weekStart = weekStart;
  sanitized.weekEnd = weekEnd;

  const normalizedTemplateIds = normalizeTagTemplateIdList(payload.tagTemplateIds, payload.tagTemplateId);
  sanitized.tagTemplateIds = normalizedTemplateIds;
  sanitized.tagTemplateId = normalizedTemplateIds[0] ?? null;

  sanitized.tagType = payload.tagType || 'normal';
  sanitized.tagName = payload.tagName || '上课';

  return sanitized;
};

export const useAppStore = defineStore('app', {
  state: () => ({
    initialized: false,
    currentUser: null,
    currentUserId: null,
    token: null,
    dataByUser: {},
    authStatus: { error: '', success: '' },
    lastReminderRun: null,
    semestersMeta: createSemestersMeta(),
    coursesMeta: createCoursesMeta(),
    tagTemplatesMeta: createTagTemplatesMeta(),
    timeSlotsMeta: createTimeSlotsMeta(),
    barkMeta: createBarkMeta(),
    notificationLogsMeta: createNotificationLogsMeta(),
    appVersionsMeta: createAppVersionsMeta(),
    appVersions: [],
    users: [],
    usersMeta: createUsersMeta(),
  }),
  getters: {
    dataset(state) {
      if (!state.currentUserId) return null;
      return ensureDataset(state, state.currentUserId);
    },
    semesters() {
      return getSemestersFromDataset(this);
    },
    activeSemester() {
      return this.semesters.find((sem) => sem.isActive) || null;
    },
    courses() {
      if (!this.dataset || !this.activeSemester) return [];
      return this.dataset.courses.filter((course) => course.semesterId === this.activeSemester.id);
    },
    orderedTimeSlots() {
      if (!this.dataset) return [];
      return [...this.dataset.timeSlots].sort((a, b) => a.periodOrder - b.periodOrder);
    },
    barkSetting() {
      return this.dataset ? this.dataset.bark : { enabled: false, barkKey: '', remindMinutesBefore: 15 };
    },
    notificationLogs() {
      if (!this.dataset) return [];
      const logs = this.dataset.notificationLogs.slice(0, 50);
      const courses = this.dataset.courses || [];
      return logs.map((log) => {
        // 如果日志中没有名称，但有 ID，则尝试从已加载的课程列表中查找名称
        if (!log.courseName && log.courseId) {
          const course = courses.find((c) => String(c.id) === String(log.courseId));
          if (course) {
            return { ...log, courseName: course.name };
          }
        }
        return log;
      });
    },
    tagTemplates() {
      return this.dataset ? this.dataset.tagTemplates : [];
    },
  },
  actions: {
    initialize() {
      if (this.initialized) return;
      const payload = loadFromStorage();
      this.currentUser = payload.currentUser;
      this.currentUserId = payload.currentUserId;
      this.token = payload.token;
      this.dataByUser = payload.dataByUser;

      // Re-normalize loaded data to ensure new fields are present
      if (this.currentUserId && this.dataByUser[this.currentUserId]) {
        const dataset = this.dataByUser[this.currentUserId];
        if (Array.isArray(dataset.semesters)) {
          dataset.semesters = dataset.semesters.map(normalizeSemesterRecord).filter(Boolean);
        }
      }

      this.semestersMeta = createSemestersMeta();
      this.coursesMeta = createCoursesMeta();
      this.tagTemplatesMeta = createTagTemplatesMeta();
      this.timeSlotsMeta = createTimeSlotsMeta();
      this.appVersionsMeta = createAppVersionsMeta();
      if (this.currentUserId && this.token) {
        setApiToken(this.token);
        ensureDataset(this, this.currentUserId);
        this.fetchSemesters().catch((error) => console.error('加载学期数据失败', error));
        this.fetchTagTemplates().catch((error) => console.error('加载标签模板失败', error));
        this.fetchTimeSlots().catch((error) => console.error('加载节次数据失败', error));
        this.fetchBarkSettings().catch((error) => console.error('加载 Bark 设置失败', error));
        this.fetchNotificationLogs().catch((error) => console.error('加载通知日志失败', error));
      }
      this.initialized = true;
    },
    persist() {
      persistToStorage({
        currentUser: this.currentUser,
        currentUserId: this.currentUserId,
        token: this.token,
        dataByUser: this.dataByUser,
      });
    },
    async fetchSemesters({ force = false } = {}) {
      if (!this.currentUserId) {
        this.semestersMeta = createSemestersMeta();
        return [];
      }
      if (this.semestersMeta.loading) {
        return getSemestersFromDataset(this);
      }
      if (this.semestersMeta.loaded && !force) {
        return getSemestersFromDataset(this);
      }
      this.semestersMeta = {
        ...this.semestersMeta,
        loading: true,
        error: '',
      };
      try {
        const response = await listSemesters();
        const normalized = normalizeSemesterList(response);
        if (normalized.length > 0 && !normalized.some((semester) => semester.isActive)) {
          const fallbackId = normalized[0].id;
          await activateSemesterApi(fallbackId);
          markActiveSemester(normalized, fallbackId);
        }
        ensureActiveSemesterPresence(normalized);
        syncSemestersToDataset(this, normalized);
        this.semestersMeta = {
          loading: false,
          loaded: true,
          error: '',
        };
        this.persist();
        const active = normalized.find((semester) => semester.isActive) || normalized[0];
        if (active?.id) {
          this.fetchCourses({ semesterId: active.id, force: true }).catch((error) =>
            console.error('加载课程数据失败', error),
          );
        }
        return normalized;
      } catch (error) {
        this.semestersMeta = {
          loading: false,
          loaded: false,
          error: error?.message || '学期数据加载失败',
        };
        throw error;
      }
    },
    async fetchCourses({ semesterId, force = false } = {}) {
      const targetSemesterId = Number(semesterId || this.activeSemester?.id);
      if (!this.currentUserId || !targetSemesterId) {
        this.coursesMeta = createCoursesMeta();
        if (this.currentUserId) {
          const dataset = ensureDataset(this, this.currentUserId);
          dataset.courses = [];
        }
        return [];
      }
      if (!force && this.coursesMeta.loadedSemesterId === targetSemesterId && !this.coursesMeta.error) {
        return this.courses;
      }
      this.coursesMeta = {
        ...this.coursesMeta,
        loading: true,
        error: '',
      };
      try {
        const response = await listCoursesApi({ semesterId: targetSemesterId });
        const normalized = normalizeCourseList(response);
        syncCoursesToDataset(this, normalized, targetSemesterId);
        this.persist();
        return normalized;
      } catch (error) {
        this.coursesMeta = {
          ...this.coursesMeta,
          loading: false,
          error: error?.message || '课程加载失败',
        };
        throw error;
      }
    },
    async fetchTagTemplates({ force = false } = {}) {
      if (!this.currentUserId) {
        this.tagTemplatesMeta = createTagTemplatesMeta();
        return [];
      }
      if (this.tagTemplatesMeta.loading) {
        return this.tagTemplates;
      }
      if (this.tagTemplatesMeta.loaded && !force && !this.tagTemplatesMeta.error) {
        return this.tagTemplates;
      }
      this.tagTemplatesMeta = {
        loading: true,
        loaded: false,
        error: '',
      };
      try {
        const response = await listTagTemplatesApi();
        const normalized = normalizeTagTemplateList(response);
        syncTagTemplatesToDataset(this, normalized);
        this.tagTemplatesMeta = {
          loading: false,
          loaded: true,
          error: '',
        };
        this.persist();
        return normalized;
      } catch (error) {
        this.tagTemplatesMeta = {
          loading: false,
          loaded: false,
          error: error?.message || '标签模板加载失败',
        };
        throw error;
      }
    },
    async fetchTimeSlots({ force = false } = {}) {
      if (!this.currentUserId) {
        this.timeSlotsMeta = createTimeSlotsMeta();
        return [];
      }
      if (this.timeSlotsMeta.loading) {
        return this.orderedTimeSlots;
      }
      if (this.timeSlotsMeta.loaded && !force && !this.timeSlotsMeta.error) {
        return this.orderedTimeSlots;
      }
      this.timeSlotsMeta = {
        loading: true,
        loaded: false,
        error: '',
      };
      try {
        const response = await listTimeSlotsApi();
        const normalized = normalizeTimeSlotList(response);
        syncTimeSlotsToDataset(this, normalized);
        this.timeSlotsMeta = {
          loading: false,
          loaded: true,
          error: '',
        };
        this.persist();
        return normalized;
      } catch (error) {
        this.timeSlotsMeta = {
          loading: false,
          loaded: false,
          error: error?.message || '节次加载失败',
        };
        throw error;
      }
    },
    async fetchBarkSettings({ force = false } = {}) {
      if (!this.currentUserId) {
        this.barkMeta = createBarkMeta();
        if (this.dataset) {
          this.dataset.bark = createDefaultBarkSettings();
        }
        return this.dataset?.bark ?? createDefaultBarkSettings();
      }
      if (this.barkMeta.loading) {
        return this.dataset?.bark ?? createDefaultBarkSettings();
      }
      if (this.barkMeta.loaded && !force && !this.barkMeta.error) {
        return this.dataset?.bark ?? createDefaultBarkSettings();
      }
      this.barkMeta = {
        ...this.barkMeta,
        loading: true,
        error: '',
      };
      try {
        const response = await getBarkSettingsApi();
        const record = normalizeBarkSettingsRecord(response);
        if (this.dataset) {
          this.dataset.bark = record;
        }
        this.barkMeta = {
          loading: false,
          loaded: true,
          saving: false,
          error: '',
        };
        this.persist();
        return record;
      } catch (error) {
        this.barkMeta = {
          loading: false,
          loaded: false,
          saving: false,
          error: error?.message || 'Bark 配置加载失败',
        };
        throw error;
      }
    },
    async fetchNotificationLogs({ force = false, limit } = {}) {
      if (!this.currentUserId) {
        this.notificationLogsMeta = createNotificationLogsMeta();
        if (this.dataset) {
          this.dataset.notificationLogs = [];
        }
        return [];
      }
      if (this.notificationLogsMeta.loading) {
        return this.notificationLogs;
      }
      const effectiveLimit = Number(limit) || this.notificationLogsMeta.limit || 50;
      if (this.notificationLogsMeta.loaded && !force && !this.notificationLogsMeta.error) {
        return this.notificationLogs;
      }
      this.notificationLogsMeta = {
        loading: true,
        loaded: false,
        error: '',
        limit: effectiveLimit,
      };
      try {
        const response = await listNotificationLogsApi({ limit: effectiveLimit });
        const normalized = normalizeNotificationLogList(response);
        syncNotificationLogsToDataset(this, normalized);
        this.notificationLogsMeta = {
          loading: false,
          loaded: true,
          error: '',
          limit: effectiveLimit,
        };
        this.persist();
        return normalized;
      } catch (error) {
        this.notificationLogsMeta = {
          loading: false,
          loaded: false,
          error: error?.message || '通知日志加载失败',
          limit: effectiveLimit,
        };
        throw error;
      }
    },
    async registerUser(payload) {
      this.authStatus = { error: '', success: '' };
      try {
        const result = await registerApi(payload);
        // 注册成功后不再自动登录，因为需要邮箱验证
        this.authStatus.success = result?.message || '注册成功，请查收邮件并完成邮箱验证';
        return true;
      } catch (error) {
        this.authStatus.error = error?.message || '注册失败，请稍后重试';
        return false;
      }
    },
    async verifyEmail(token) {
      try {
        const result = await verifyEmailApi(token);
        this.authStatus.success = result?.data?.message || '邮箱验证成功，请登录';
        return true;
      } catch (error) {
        this.authStatus.error = error?.message || '邮箱验证失败，令牌可能已过期';
        return false;
      }
    },
    async loginUser(payload) {
      this.authStatus = { error: '', success: '' };
      try {
        const result = await loginApi(payload);
        const profile = result?.user ?? result;
        const token = result?.token ?? null;
        this.hydrateUser(profile, token);
        this.authStatus.success = '登录成功';
        return true;
      } catch (error) {
        this.authStatus.error = error?.message || '用户名或密码错误';
        return false;
      }
    },
    redirectToSso() {
      const redirectUrl = import.meta.env.VITE_APP_BASE_URL ?? window.location.origin;
      window.location.href = buildSsoLoginUrl(redirectUrl + '/login-success.html');
    },
    async handleSsoCallback(token) {
      this.authStatus = { error: '', success: '' };
      if (!token) {
        this.authStatus.error = 'SSO 登录失败：缺少令牌';
        return false;
      }
      try {
        this.token = token;
        setApiToken(token);
        const profile = await fetchCurrentUser();
        this.hydrateUser(profile, token);
        this.authStatus.success = 'SSO 登录成功';
        return true;
      } catch (error) {
        clearApiToken();
        this.token = null;
        this.authStatus.error = error?.message || 'SSO 登录失败，请稍后重试';
        return false;
      }
    },
    async sendForgotPasswordCode(email) {
      try {
        await forgotPasswordApi(email);
        return true;
      } catch (error) {
        throw new Error(error?.message || '发送验证码失败，请稍后重试');
      }
    },
    async resetPasswordWithCode({ email, code, newPassword }) {
      try {
        await resetPasswordApi({ email, code, newPassword });
        return true;
      } catch (error) {
        throw new Error(error?.message || '密码重置失败，请稍后重试');
      }
    },
    async refreshCurrentUser() {
      if (!this.currentUserId) return null;
      try {
        const profile = await fetchCurrentUser();
        this.hydrateUser(profile, this.token);
        return profile;
      } catch (error) {
        this.authStatus.error = error?.message || '获取用户信息失败';
        throw error;
      }
    },
    async fetchAppVersions({ platform, force = false } = {}) {
      if (!this.currentUserId) {
        this.appVersionsMeta = createAppVersionsMeta();
        this.appVersions = [];
        return [];
      }
      if (this.appVersionsMeta.loading) {
        return this.appVersions;
      }
      
      // 如果已经加载过，且平台没变，且不需要强制刷新，则直接返回
      if (this.appVersionsMeta.loaded && this.appVersionsMeta.lastPlatform === platform && !force) {
        return this.appVersions;
      }
      
      this.appVersionsMeta = {
        ...this.appVersionsMeta,
        loading: true,
        error: '',
      };
      try {
        const response = await listAppVersionsApi({ platform });
        this.appVersions = Array.isArray(response) ? response : [];
        this.appVersionsMeta = {
          loading: false,
          loaded: true,
          error: '',
          lastPlatform: platform,
        };
        return this.appVersions;
      } catch (error) {
        this.appVersionsMeta = {
          loading: false,
          loaded: false,
          error: error?.message || '版本记录加载失败',
          lastPlatform: null,
        };
        throw error;
      }
    },
    async createAppVersion(payload) {
      try {
        const result = await createAppVersionApi(payload);
        await this.fetchAppVersions({ platform: payload.appPlatform, force: true });
        return result;
      } catch (error) {
        throw error;
      }
    },
    async updateAppVersion(versionId, payload) {
      try {
        const result = await updateAppVersionApi(versionId, payload);
        // 如果 payload 中没有 appPlatform，我们需要知道这个版本原本属于哪个平台来刷新列表
        // 或者简单地刷新当前已加载的平台（如果有的话）
        const platform = payload.appPlatform;
        await this.fetchAppVersions({ platform, force: true });
        return result;
      } catch (error) {
        throw error;
      }
    },
    async deleteAppVersion(versionId) {
      try {
        // 先找到要删除的版本属于哪个平台，以便后续刷新
        const version = this.appVersions.find(v => v.id === versionId);
        const platform = version?.appPlatform;
        
        const result = await deleteAppVersionApi(versionId);
        await this.fetchAppVersions({ platform, force: true });
        return result;
      } catch (error) {
        throw error;
      }
    },
    async fetchUsers({ query, page, pageSize, force = false } = {}) {
      if (!this.currentUserId) {
        this.usersMeta = createUsersMeta();
        this.users = [];
        return [];
      }
      if (this.usersMeta.loading && !force) {
        return this.users;
      }
      
      this.usersMeta.loading = true;
      this.usersMeta.error = '';
      
      try {
        const { data, meta } = await listUsersApi({ query, page, pageSize });
        this.users = Array.isArray(data) ? data : [];
        this.usersMeta = {
          loading: false,
          loaded: true,
          error: '',
          page: meta?.page || page || 1,
          pageSize: meta?.pageSize || pageSize || 20,
          total: meta?.total || 0,
        };
        return this.users;
      } catch (error) {
        this.usersMeta.loading = false;
        this.usersMeta.error = error?.message || '加载用户列表失败';
        throw error;
      }
    },
    async updateUser(userId, payload) {
      try {
        const result = await updateUserApi(userId, payload);
        const index = this.users.findIndex(u => u.id === userId);
        if (index !== -1) {
          this.users[index] = { ...this.users[index], ...result };
        }
        return result;
      } catch (error) {
        throw error;
      }
    },
    async deleteUser(userId) {
      try {
        await deleteUserApi(userId);
        this.users = this.users.filter(u => u.id !== userId);
      } catch (error) {
        throw error;
      }
    },
    async changeUserStatus(userId, isActive) {
      try {
        const result = await updateUserStatusApi(userId, isActive);
        const index = this.users.findIndex(u => u.id === userId);
        if (index !== -1) {
          this.users[index] = { ...this.users[index], isActive };
        }
        return result;
      } catch (error) {
        throw error;
      }
    },
    hydrateUser(profile, token) {
      const normalizedId = profile?.id ?? profile?.userId ?? null;
      this.currentUser = profile ?? null;
      this.currentUserId = normalizedId;
      this.token = token ?? null;
      this.semestersMeta = createSemestersMeta();
      this.coursesMeta = createCoursesMeta();
      this.tagTemplatesMeta = createTagTemplatesMeta();
      this.timeSlotsMeta = createTimeSlotsMeta();
      this.appVersionsMeta = createAppVersionsMeta();
      if (this.currentUserId && this.token) {
        ensureDataset(this, this.currentUserId);
        setApiToken(this.token);
        this.fetchSemesters({ force: true }).catch((error) => console.error('加载学期数据失败', error));
        this.fetchTagTemplates({ force: true }).catch((error) => console.error('加载标签模板失败', error));
        this.fetchTimeSlots({ force: true }).catch((error) => console.error('加载节次数据失败', error));
        this.fetchBarkSettings({ force: true }).catch((error) => console.error('加载 Bark 设置失败', error));
        this.fetchNotificationLogs({ force: true }).catch((error) => console.error('加载通知日志失败', error));
      } else {
        clearApiToken();
      }
      this.persist();
    },
    logout() {
      this.currentUser = null;
      this.currentUserId = null;
      this.token = null;
      this.semestersMeta = createSemestersMeta();
      this.coursesMeta = createCoursesMeta();
      this.tagTemplatesMeta = createTagTemplatesMeta();
      this.timeSlotsMeta = createTimeSlotsMeta();
      this.barkMeta = createBarkMeta();
      this.notificationLogsMeta = createNotificationLogsMeta();
      this.appVersionsMeta = createAppVersionsMeta();
      this.appVersions = [];
      clearApiToken();
      this.persist();
    },
    async updateProfile(updates) {
      if (!this.currentUserId || !this.currentUser) return;
      try {
        const result = await updateUserApi('me', updates);
        this.currentUser = {
          ...this.currentUser,
          ...result,
        };
        this.persist();
      } catch (error) {
        console.error('更新个人信息失败:', error);
        throw error;
      }
    },
    async changePassword({ oldPassword, newPassword }) {
      try {
        await changePasswordApi({ oldPassword, newPassword });
        return true;
      } catch (error) {
        throw new Error(error?.message || '修改密码失败');
      }
    },
    async sendBindEmailCode(email) {
      try {
        await bindEmailApi(email);
        return true;
      } catch (error) {
        throw new Error(error?.message || '发送验证码失败');
      }
    },
    async verifyBindEmailCode(code) {
      try {
        const result = await verifyBindEmailApi(code);
        if (this.currentUser && result) {
          this.currentUser.email = result.email || this.currentUser.email;
          if (result.emailVerified !== undefined) {
            this.currentUser.emailVerified = result.emailVerified;
          }
          this.persist();
        }
        return result;
      } catch (error) {
        throw new Error(error?.message || '验证码无效或已过期');
      }
    },
    async addSemester(payload) {
      if (!this.currentUserId) {
        throw new Error('请先登录后再创建学期');
      }
      const cleaned = cleanSemesterPayload(payload);
      if (!cleaned.semesterName) {
        throw new Error('学期名称不能为空');
      }
      cleaned.totalWeeks = cleaned.totalWeeks || 18;
      cleaned.currentWeek = cleaned.currentWeek || 1;
      const semesters = getSemestersFromDataset(this);
      const shouldBeActive = cleaned.isActive ?? semesters.length === 0;
      const resolvedStatus = normalizeSemesterStatusValue(
        cleaned.status,
        shouldBeActive ? 'published' : 'draft',
      );
      const response = await createSemesterApi({
        semesterName: cleaned.semesterName,
        totalWeeks: cleaned.totalWeeks,
        currentWeek: cleaned.currentWeek,
        isActive: shouldBeActive,
        status: resolvedStatus,
        startDate: cleaned.startDate,
        school_start_date: cleaned.startDate,
      });
      let record = normalizeSemesterRecord(response);
      if (shouldBeActive && !record.isActive) {
        await activateSemesterApi(record.id);
        record = { ...record, isActive: true, status: 'active' };
      }
      upsertSemesterInCollection(semesters, record);
      if (record.isActive) {
        markActiveSemester(semesters, record.id);
        this.fetchCourses({ semesterId: record.id, force: true }).catch((error) =>
          console.error('加载课程数据失败', error),
        );
      }
      this.persist();
      return record;
    },
    async setActiveSemester(semesterId) {
      if (!semesterId) {
        return;
      }
      await activateSemesterApi(semesterId);
      const semesters = getSemestersFromDataset(this);
      markActiveSemester(semesters, semesterId);
      this.persist();
      this.fetchCourses({ semesterId, force: true }).catch((error) =>
        console.error('加载课程数据失败', error),
      );
    },
    async updateSemesterWeeks({ currentWeek, totalWeeks }) {
      if (!this.activeSemester) return null;
      return this.updateSemester(this.activeSemester.id, { currentWeek, totalWeeks });
    },
    async updateSemester(semesterId, payload) {
      if (!semesterId) {
        return null;
      }
      const cleaned = cleanSemesterPayload(payload);
      if (Object.keys(cleaned).length === 0) {
        return null;
      }
      const response = await updateSemesterApi(semesterId, cleaned);
      const record = normalizeSemesterRecord(response);
      const semesters = getSemestersFromDataset(this);
      upsertSemesterInCollection(semesters, record);
      if (record.isActive) {
        markActiveSemester(semesters, record.id);
        this.fetchCourses({ semesterId: record.id, force: true }).catch((error) =>
          console.error('加载课程数据失败', error),
        );
      }
      this.persist();
      return record;
    },
    async removeSemester(semesterId) {
      if (!semesterId) {
        return;
      }
      const semesters = getSemestersFromDataset(this);
      const target = semesters.find((item) => toSemesterKey(item.id) === toSemesterKey(semesterId));
      const removedWasActive = target?.isActive;
      await deleteSemesterApi(semesterId);
      removeSemesterFromCollection(semesters, semesterId);
      if (removedWasActive && semesters.length > 0) {
        const nextId = semesters[0].id;
        await activateSemesterApi(nextId);
        markActiveSemester(semesters, nextId);
        this.fetchCourses({ semesterId: nextId, force: true }).catch((error) =>
          console.error('加载课程数据失败', error),
        );
      } else {
        ensureActiveSemesterPresence(semesters);
        if (this.activeSemester?.id) {
          this.fetchCourses({ semesterId: this.activeSemester.id, force: true }).catch((error) =>
            console.error('加载课程数据失败', error),
          );
        }
      }
      this.persist();
    },
    async upsertCourse(coursePayload) {
      if (!this.currentUserId) {
        throw new Error('请先登录后再操作课程');
      }
      if (!this.activeSemester?.id) {
        throw new Error('请先创建并激活学期');
      }
      const normalizedPayload = cleanCoursePayload(coursePayload, this.activeSemester);
      if (!normalizedPayload.name) {
        throw new Error('课程名称不能为空');
      }
      normalizedPayload.semesterId = normalizedPayload.semesterId ?? this.activeSemester.id;

      const requestPayload = {
        semesterId: normalizedPayload.semesterId,
        name: normalizedPayload.name,
        teacher: normalizedPayload.teacher,
        location: normalizedPayload.location,
        dayOfWeek: normalizedPayload.dayOfWeek,
        startPeriod: normalizedPayload.startPeriod,
        endPeriod: normalizedPayload.endPeriod,
        weekPattern: normalizedPayload.weekPattern,
        weekStart: normalizedPayload.weekStart,
        weekEnd: normalizedPayload.weekEnd,
        tagType: normalizedPayload.tagType,
        tagName: normalizedPayload.tagName,
        tagTemplateIds: normalizedPayload.tagTemplateIds,
      };

      let response;
      if (normalizedPayload.id) {
        response = await updateCourseApi(normalizedPayload.id, requestPayload);
      } else {
        response = await createCourseApi(requestPayload);
      }

      const recordResponse = normalizeCourseRecord(response);
      const record =
        recordResponse ||
        normalizeCourseRecord({ ...requestPayload, id: normalizedPayload.id || generateId('course') }) ||
        null;
      if (!record) {
        throw new Error('课程数据解析失败');
      }
      record.semesterId = record.semesterId ?? normalizedPayload.semesterId;
      upsertCourseInDataset(this, record);
      this.persist();
      return record;
    },
    async deleteCourse(courseId) {
      if (!this.currentUserId) {
        throw new Error('请先登录后再操作课程');
      }
      if (!courseId) {
        throw new Error('缺少课程 ID');
      }
      await deleteCourseApi(courseId);
      removeCourseFromDataset(this, courseId);
      this.persist();
    },
    async saveTimeSlot(slotPayload) {
      if (!this.currentUserId) {
        throw new Error('请先登录后再配置节次');
      }
      const cleaned = cleanTimeSlotPayload(slotPayload);
      const dataset = ensureDataset(this, this.currentUserId);
      const duplicate = dataset.timeSlots.find(
        (slot) => slot.id !== cleaned.id && slot.periodOrder === cleaned.periodOrder,
      );
      if (duplicate) {
        throw new Error(`第 ${cleaned.periodOrder} 节已存在`);
      }
      const conflictMessage = detectTimeSlotConflict(dataset.timeSlots, cleaned);
      if (conflictMessage) {
        throw new Error(conflictMessage);
      }
      const requestPayload = {
        periodOrder: cleaned.periodOrder,
        startTime: cleaned.startTime,
        endTime: cleaned.endTime,
        label: cleaned.label,
      };
      let response;
      if (cleaned.id) {
        response = await updateTimeSlotApi(cleaned.id, requestPayload);
      } else {
        response = await createTimeSlotApi(requestPayload);
      }
      const record =
        normalizeTimeSlotRecord(response) || {
          ...requestPayload,
          id: cleaned.id || generateId('slot'),
        };
      upsertTimeSlotInDataset(this, record);
      this.timeSlotsMeta = {
        ...this.timeSlotsMeta,
        loaded: true,
        error: '',
      };
      this.persist();
      return record;
    },
    async removeTimeSlot(slotId) {
      if (!this.currentUserId) {
        throw new Error('请先登录后再配置节次');
      }
      if (!slotId) {
        throw new Error('缺少节次 ID');
      }
      await deleteTimeSlotApi(slotId);
      removeTimeSlotFromDataset(this, slotId);
      this.persist();
    },
    async importTimeSlots(batchPayload = []) {
      if (!this.currentUserId) {
        throw new Error('请先登录后再导入节次');
      }
      if (!Array.isArray(batchPayload) || batchPayload.length === 0) {
        throw new Error('请提供至少一条节次数据');
      }
      const result = {
        success: [],
        failed: [],
      };
      for (const entry of batchPayload) {
        try {
          const record = await this.saveTimeSlot({
            id: entry.id ?? null,
            periodOrder: entry.periodOrder,
            startTime: entry.startTime,
            endTime: entry.endTime,
            label: entry.label,
          });
          result.success.push(record);
        } catch (error) {
          result.failed.push({
            entry,
            message: error?.message || '导入失败',
          });
        }
      }
      return result;
    },
    async configureBark(settings) {
      if (!this.currentUserId) {
        throw new Error('请先登录后再配置 Bark 推送');
      }
      const cleaned = cleanBarkSettingsPayload(settings);
      this.barkMeta = {
        ...this.barkMeta,
        saving: true,
        error: '',
      };
      try {
        const response = await updateBarkSettingsApi(cleaned);
        const record = normalizeBarkSettingsRecord(response);
        if (this.dataset) {
          this.dataset.bark = record;
        }
        this.barkMeta = {
          loading: false,
          loaded: true,
          saving: false,
          error: '',
        };
        this.persist();
        return record;
      } catch (error) {
        this.barkMeta = {
          ...this.barkMeta,
          saving: false,
          error: error?.message || 'Bark 配置保存失败',
        };
        throw error;
      }
    },
    async addTagTemplate({ type, label, description }) {
      if (!this.currentUserId) {
        throw new Error('请先登录后再创建标签模板');
      }
      const normalizedLabel = label?.trim();
      if (!normalizedLabel) {
        throw new Error('标签名称不能为空');
      }
      const requestPayload = {
        label: normalizedLabel,
        type: normalizeTagTemplateType(type),
        description: description?.trim() || '',
      };
      const response = await createTagTemplateApi(requestPayload);
      const record =
        normalizeTagTemplateRecord(response) || {
          id: generateId('tag'),
          ...requestPayload,
        };
      upsertTagTemplateInDataset(this, record);
      this.tagTemplatesMeta = {
        ...this.tagTemplatesMeta,
        loaded: true,
        error: '',
      };
      this.persist();
      return record;
    },
    async updateTagTemplate(tagId, payload) {
      if (!this.currentUserId) {
        throw new Error('请先登录后再更新标签模板');
      }
      if (!tagId) {
        throw new Error('缺少标签模板 ID');
      }
      const updatePayload = {};
      if (typeof payload?.label === 'string') {
        const trimmed = payload.label.trim();
        if (trimmed) {
          updatePayload.label = trimmed;
        }
      }
      if (payload?.type) {
        updatePayload.type = normalizeTagTemplateType(payload.type);
      }
      if (typeof payload?.description === 'string') {
        updatePayload.description = payload.description.trim();
      }
      if (Object.keys(updatePayload).length === 0) {
        throw new Error('没有可更新的字段');
      }
      const response = await updateTagTemplateApi(tagId, updatePayload);
      const existing = this.tagTemplates.find((tpl) => toTagTemplateKey(tpl.id) === toTagTemplateKey(tagId));
      const record =
        normalizeTagTemplateRecord(response) ||
        (existing
          ? {
              ...existing,
              ...updatePayload,
            }
          : {
              id: toTagTemplateKey(tagId),
              label: updatePayload.label || '未命名标签',
              type: updatePayload.type || 'blue',
              description: updatePayload.description || '',
            });
      upsertTagTemplateInDataset(this, record);
      this.persist();
      return record;
    },
    async removeTagTemplate(tagId) {
      if (!this.currentUserId) {
        throw new Error('请先登录后再删除标签模板');
      }
      if (!tagId) {
        throw new Error('缺少标签模板 ID');
      }
      await deleteTagTemplateApi(tagId);
      removeTagTemplateFromDataset(this, tagId);
      this.persist();
    },
    async recordReminderLog(entry = {}) {
      if (!this.currentUserId || !this.dataset) {
        return null;
      }
      const normalizedStatus = normalizeNotificationStatus(entry.status);
      const detail = entry.detail?.trim() || '无详细信息';
      const payload = {
        courseId: entry.courseId ?? null,
        status: normalizedStatus,
        detail,
        scheduledFor: entry.scheduledFor ?? null,
      };
      const localRecord = {
        id: generateId('log'),
        courseId: payload.courseId,
        courseName: entry.courseName || '',
        status: normalizedStatus,
        detail,
        scheduledFor: payload.scheduledFor,
        createdAt: new Date().toISOString(),
      };
      try {
        const response = await createNotificationLogApi(payload);
        const normalized = normalizeNotificationLogRecord({ ...response, courseName: entry.courseName || '' });
        prependNotificationLogToDataset(this, normalized);
        this.persist();
        return normalized;
      } catch (error) {
        console.error('写入通知日志失败', error);
        prependNotificationLogToDataset(this, localRecord);
        this.persist();
        return localRecord;
      }
    },
    async retryNotification(logId) {
      if (!this.currentUserId) {
        throw new Error('请先登录后再重试通知');
      }
      if (!logId) {
        throw new Error('缺少通知日志 ID');
      }
      const target = this.notificationLogs.find((item) => item.id === logId);
      if (!target) {
        throw new Error('未找到对应的通知记录');
      }
      const courseCandidateById = target.courseId
        ? this.courses.find((course) => String(course.id) === String(target.courseId))
        : null;
      const course = courseCandidateById || this.courses.find((item) => item.name === target.courseName);
      if (!course) {
        throw new Error('课程已不存在或不属于当前学期');
      }
      const slot = this.dataset?.timeSlots?.find((item) => item.periodOrder === course.startPeriod);
      if (!slot) {
        throw new Error('无法匹配课程节次时间');
      }
      const entry = {
        courseId: course.id,
        courseName: course.name,
        scheduledFor: new Date().toISOString(),
      };
      if (!this.dataset?.bark?.enabled) {
        entry.status = 'error';
        entry.detail = '未开启 Bark 推送，无法重试';
        return this.recordReminderLog(entry);
      }
      if (!this.dataset?.bark?.barkKey) {
        entry.status = 'error';
        entry.detail = '缺少 Bark Key，无法重试';
        return this.recordReminderLog(entry);
      }
      try {
        const message = buildReminderMessage(course, slot);
        await sendBarkNotification({
          barkKey: this.dataset.bark.barkKey,
          icon: BARK_ICON_URL,
          ...message,
        });
        entry.status = 'success';
        entry.detail = `已推送 ${slot.startTime} 开课提醒 · ${message.subtitle}`;
      } catch (error) {
        entry.status = 'error';
        entry.detail = error?.message || 'Bark 推送失败';
      }
      return this.recordReminderLog(entry);
    },
    async runReminderScan({ leadMinutes } = {}) {
      if (!this.dataset || !this.activeSemester) return [];
      const remindWindowMinutes = clampNumber(
        Number(leadMinutes ?? this.dataset.bark.remindMinutesBefore) || 15,
        5,
        240,
      );
      const now = new Date();
      const triggered = [];
      const currentWeek = Number(this.activeSemester.currentWeek) || 1;
      for (const course of this.courses) {
        const entryBase = {
          courseId: course.id,
          courseName: course.name,
        };
        if (course.tagType === 'danger') {
          const entry = {
            ...entryBase,
            status: 'skipped',
            detail: '停课课程不推送',
          };
          await this.recordReminderLog(entry);
          triggered.push(entry);
          continue;
        }
        if (!isCourseScheduledThisWeek(course, currentWeek)) {
          const entry = {
            ...entryBase,
            status: 'skipped',
            detail: '当前周未安排该课程',
          };
          await this.recordReminderLog(entry);
          triggered.push(entry);
          continue;
        }
        const startSlot = this.dataset.timeSlots.find((slot) => slot.periodOrder === course.startPeriod);
        if (!startSlot) {
          const entry = {
            ...entryBase,
            status: 'error',
            detail: '无法匹配课程节次时间',
          };
          await this.recordReminderLog(entry);
          triggered.push(entry);
          continue;
        }
        const nextOccurrence = buildCourseStartDateInCurrentWeek(course, startSlot, now);
        const diff = nextOccurrence.getTime() - now.getTime();
        if (diff < 0 || diff > remindWindowMinutes * MS_PER_MINUTE) {
          continue;
        }
        const entry = {
          ...entryBase,
          scheduledFor: nextOccurrence.toISOString(),
        };
        if (!this.dataset.bark.enabled) {
          entry.status = 'error';
          entry.detail = '未开启 Bark 推送';
          await this.recordReminderLog(entry);
          triggered.push(entry);
          continue;
        }
        if (!this.dataset.bark.barkKey) {
          entry.status = 'error';
          entry.detail = '缺少 Bark Key';
          await this.recordReminderLog(entry);
          triggered.push(entry);
          continue;
        }
        try {
          const message = buildReminderMessage(course, startSlot);
          await sendBarkNotification({
            barkKey: this.dataset.bark.barkKey,
            icon: BARK_ICON_URL,
            ...message,
          });
          entry.status = 'success';
          entry.detail = `已推送 ${startSlot.startTime} 开课提醒 · ${message.subtitle}`;
        } catch (error) {
          entry.status = 'error';
          entry.detail = error?.message || 'Bark 推送失败';
        }
        await this.recordReminderLog(entry);
        triggered.push(entry);
      }
      this.lastReminderRun = new Date().toISOString();
      return triggered;
    },
  },
});

function generateId(prefix) {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}
