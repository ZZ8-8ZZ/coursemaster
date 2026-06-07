<script setup>
import { reactive, ref, computed, watch, onMounted } from 'vue';
import StatusBadge from '../components/common/StatusBadge.vue';
import { useAppStore } from '../stores/appStore';
import { useFeedbackStore } from '../stores/feedbackStore';
import { 
  Plus, 
  Search, 
  Calendar, 
  ChevronLeft, 
  ChevronRight, 
  RotateCcw, 
  X, 
  Pencil, 
  Trash2, 
  Save, 
  Settings2,
  Filter,
  ArrowUpDown,
  MoreVertical,
  Edit3,
  Flag,
  MapPin
} from 'lucide-vue-next';

const appStore = useAppStore();
const feedbackStore = useFeedbackStore();

const showCourseDrawer = ref(false);
const showSemesterModal = ref(false);
const editingCourseId = ref(null);
const editingSemesterId = ref(null);
const filterTag = ref('all');
const courseKeyword = ref('');
const dayFilter = ref('all');
const periodFilter = ref('all');
const courseListSort = ref('schedule');
const courseSubmitting = ref(false);
const deletingCourseId = ref('');

const courseForm = reactive({
  name: '',
  teacher: '',
  location: '',
  dayOfWeek: 1,
  startPeriod: 1,
  endPeriod: 1,
  tagName: '上课',
  tagType: 'normal',
  weekPattern: 'all',
  weekStart: 1,
  weekEnd: 18,
  tagTemplateId: null,
  tagTemplateIds: [],
  customWeekRanges: [],
});

const defaultSemesterFormValues = () => ({
  semesterName: '',
  totalWeeks: 18,
  currentWeek: 1,
  startDate: '',
});
const semesterForm = reactive(defaultSemesterFormValues());
const semesterSubmitting = ref(false);
const resetSemesterForm = () => {
  Object.assign(semesterForm, defaultSemesterFormValues());
};

const selectedWeek = ref(appStore.activeSemester?.currentWeek || 1);

const hasActiveSemester = computed(() => Boolean(appStore.activeSemester));
const isCourseLoading = computed(() => {
  if (!appStore.activeSemester?.id) {
    return appStore.coursesMeta.loading;
  }
  return (
    appStore.coursesMeta.loading && appStore.coursesMeta.loadedSemesterId === appStore.activeSemester.id
  );
});
const courseLoadError = computed(() => appStore.coursesMeta.error);

const totalWeeks = computed(() => {
  if (!appStore.activeSemester) {
    return 18;
  }
  const parsed = Number(appStore.activeSemester.totalWeeks);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 18;
});

const weeksOptions = computed(() => {
  if (!hasActiveSemester.value) return [];
  return Array.from({ length: totalWeeks.value }, (_, index) => index + 1);
});

const clampWeekWithinSemester = (week) => {
  const safeTotal = totalWeeks.value || 1;
  if (!Number.isFinite(week)) return 1;
  return Math.min(Math.max(week, 1), safeTotal);
};

const ensureCoursesLoaded = (semesterId, { force = false } = {}) => {
  if (!semesterId) {
    return Promise.resolve();
  }
  if (!force && appStore.coursesMeta.loadedSemesterId === semesterId && !appStore.coursesMeta.error) {
    return Promise.resolve();
  }
  return appStore.fetchCourses({ semesterId, force }).catch((error) => {
    console.error('课程加载失败', error);
    feedbackStore.error(error?.message || '课程加载失败');
    throw error;
  });
};

watch(
  () => appStore.activeSemester?.id,
  (semesterId) => {
    if (hasActiveSemester.value) {
      const current = Number(appStore.activeSemester.currentWeek) || 1;
      selectedWeek.value = clampWeekWithinSemester(current);
    } else {
      selectedWeek.value = 1;
    }
    if (semesterId) {
      ensureCoursesLoaded(semesterId);
    }
  },
  { immediate: true }
);

watch(
  () => appStore.activeSemester?.totalWeeks,
  () => {
    selectedWeek.value = clampWeekWithinSemester(selectedWeek.value);
  }
);

onMounted(() => {
  if (appStore.currentUserId && !appStore.semestersMeta.loading && !appStore.semestersMeta.loaded) {
    appStore.fetchSemesters().catch((error) => {
      feedbackStore.error(error?.message || '学期列表加载失败');
    });
  }
  if (appStore.currentUserId && !appStore.tagTemplatesMeta.loading && !appStore.tagTemplatesMeta.loaded) {
    appStore.fetchTagTemplates().catch((error) => {
      feedbackStore.error(error?.message || '标签模板加载失败');
    });
  }
});

const canGoPrevWeek = computed(() => selectedWeek.value > 1);
const canGoNextWeek = computed(() => selectedWeek.value < totalWeeks.value);
const isViewingCurrentWeek = computed(
  () => hasActiveSemester.value && selectedWeek.value === Number(appStore.activeSemester.currentWeek)
);

const stepWeek = (offset) => {
  if (!hasActiveSemester.value) return;
  selectedWeek.value = clampWeekWithinSemester((selectedWeek.value || 1) + offset);
};

const jumpToCurrentWeek = () => {
  if (!hasActiveSemester.value) return;
  selectedWeek.value = clampWeekWithinSemester(Number(appStore.activeSemester.currentWeek) || 1);
};

const dayOptions = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

const weekDates = computed(() => {
  const activeSemester = appStore.activeSemester;
  if (!activeSemester || !activeSemester.startDate) {
    return [];
  }
  
  // Try parsing the date. We expect YYYY-MM-DD or ISO string.
  let start;
  if (typeof activeSemester.startDate === 'string') {
    // Replace any hyphens with slashes for better cross-browser compatibility
    // if the date is just YYYY-MM-DD
    const dateStr = activeSemester.startDate.includes('T') 
      ? activeSemester.startDate 
      : activeSemester.startDate.replace(/-/g, '/');
    start = new Date(dateStr);
  } else {
    start = new Date(activeSemester.startDate);
  }

  if (isNaN(start.getTime())) {
    console.warn('无效的学期开始日期:', activeSemester.startDate);
    return [];
  }
  
  // Normalize start to the Monday of the week containing startDate
  // getDay(): 0 is Sunday, 1 is Monday, ..., 6 is Saturday
  const day = start.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const baseMonday = new Date(start);
  baseMonday.setDate(start.getDate() + diffToMonday);
  
  // Calculate the date of the first day of the selected week
  const weekOffset = (selectedWeek.value || 1) - 1;
  const targetMonday = new Date(baseMonday);
  targetMonday.setDate(baseMonday.getDate() + weekOffset * 7);
  
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(targetMonday);
    d.setDate(d.getDate() + i);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  });
});

const dayFilterOptions = [{ label: '全部日期', value: 'all' }, ...dayOptions.map((label, index) => ({ label, value: String(index + 1) }))];
const periodFilterOptions = [
  { label: '全部时段', value: 'all' },
  { label: '上午 1-4 节', value: 'morning' },
  { label: '下午 5-8 节', value: 'afternoon' },
  { label: '晚上 9 节以后', value: 'evening' },
];
const courseSortOptions = [
  { label: '按课表顺序', value: 'schedule' },
  { label: '按课程名称', value: 'name' },
  { label: '按授课教师', value: 'teacher' },
];
const tagFilterOptions = [
  { label: '全部', value: 'all' },
  { label: '上课', value: 'normal' },
  { label: '调课', value: 'warning' },
  { label: '停课', value: 'danger' },
];
const tagFilterLabelMap = {
  all: '全部',
  normal: '上课',
  warning: '调课',
  danger: '停课',
};
const findDayLabelByValue = (value) => {
  if (value === 'all') return '';
  const option = dayFilterOptions.find((item) => item.value === value);
  return option?.label || '';
};
const findPeriodLabelByValue = (value) => {
  if (value === 'all') return '';
  const option = periodFilterOptions.find((item) => item.value === value);
  return option?.label || '';
};

const normalizeTypeForFilter = (type) => {
  if (type === 'warning' || type === 'amber') return 'warning';
  if (type === 'danger' || type === 'rose') return 'danger';
  if (type === 'emerald') return 'emerald';
  return 'normal';
};

const isCourseVisibleInWeek = (course, targetWeek) => {
  const activeSemester = appStore.activeSemester;
  if (!activeSemester) {
    return true;
  }
  const totalWeeksInSemester = Number(activeSemester.totalWeeks) || 18;
  const inspectedWeek = Math.min(
    Math.max(Number(targetWeek) || Number(activeSemester.currentWeek) || 1, 1),
    totalWeeksInSemester
  );
  const pattern = course.weekPattern || 'all';
  const rangeStart = Number(course.weekStart) || 1;
  const rangeEnd = Number(course.weekEnd) || totalWeeksInSemester;
  const withinRange = inspectedWeek >= rangeStart && inspectedWeek <= rangeEnd;
  if (pattern === 'odd') {
    return inspectedWeek % 2 === 1 && withinRange;
  }
  if (pattern === 'even') {
    return inspectedWeek % 2 === 0 && withinRange;
  }
  if (pattern === 'custom') {
    const customStart = Number(course.weekStart) || rangeStart;
    const customEnd = Number(course.weekEnd) || rangeEnd;
    return inspectedWeek >= customStart && inspectedWeek <= customEnd;
  }
  return withinRange;
};

const filteredCourses = computed(() => {
  const targetWeek = selectedWeek.value;
  return appStore.courses.filter((course) => {
    if (!isCourseVisibleInWeek(course, targetWeek)) {
      return false;
    }
    if (filterTag.value === 'all') {
      return true;
    }
    return normalizeTypeForFilter(course.tagType) === filterTag.value;
  });
});

const normalizedKeyword = computed(() => courseKeyword.value.trim().toLowerCase());

const filteredCourseList = computed(() => {
  const keyword = normalizedKeyword.value;
  const selectedDay = dayFilter.value;
  const selectedPeriod = periodFilter.value;
  return filteredCourses.value.filter((course) => {
    const matchesDay = selectedDay === 'all' || course.dayOfWeek === Number(selectedDay);
    const matchesPeriod =
      selectedPeriod === 'all' ||
      (selectedPeriod === 'morning' && course.startPeriod <= 4) ||
      (selectedPeriod === 'afternoon' && course.startPeriod >= 5 && course.startPeriod <= 8) ||
      (selectedPeriod === 'evening' && course.startPeriod >= 9);
    const matchesKeyword =
      !keyword ||
      [course.name, course.teacher, course.location, course.tagName]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(keyword));
    return matchesDay && matchesPeriod && matchesKeyword;
  });
});

const sortedCourseList = computed(() => {
  const sortKey = courseListSort.value;
  const list = [...filteredCourseList.value];
  if (sortKey === 'name') {
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }
  if (sortKey === 'teacher') {
    return list.sort((a, b) => (a.teacher || '').localeCompare(b.teacher || ''));
  }
  return list.sort((a, b) => {
    if (a.dayOfWeek !== b.dayOfWeek) {
      return a.dayOfWeek - b.dayOfWeek;
    }
    if (a.startPeriod !== b.startPeriod) {
      return a.startPeriod - b.startPeriod;
    }
    return a.name.localeCompare(b.name);
  });
});

const courseListStats = computed(() => ({
  total: filteredCourses.value.length,
  visible: filteredCourseList.value.length,
}));

const isCourseListFiltered = computed(
  () =>
    Boolean(courseKeyword.value.trim()) ||
    dayFilter.value !== 'all' ||
    periodFilter.value !== 'all' ||
    courseListSort.value !== 'schedule'
);

const filterSummaryDescription = computed(() => {
  const parts = [`第 ${selectedWeek.value} 周`];
  if (filterTag.value !== 'all') {
    parts.push(`标签：${tagFilterLabelMap[filterTag.value] || filterTag.value}`);
  }
  if (dayFilter.value !== 'all') {
    parts.push(`星期：${findDayLabelByValue(dayFilter.value)}`);
  }
  if (periodFilter.value !== 'all') {
    parts.push(`时段：${findPeriodLabelByValue(periodFilter.value)}`);
  }
  if (courseKeyword.value.trim()) {
    parts.push(`关键词「${courseKeyword.value.trim()}」`);
  }
  return parts.join(' · ');
});

const activeFilterChips = computed(() => {
  const chips = [];
  if (filterTag.value !== 'all') {
    chips.push({ key: 'tag', label: `标签：${tagFilterLabelMap[filterTag.value] || filterTag.value}` });
  }
  if (dayFilter.value !== 'all') {
    chips.push({ key: 'day', label: `星期：${findDayLabelByValue(dayFilter.value)}` });
  }
  if (periodFilter.value !== 'all') {
    chips.push({ key: 'period', label: `时段：${findPeriodLabelByValue(periodFilter.value)}` });
  }
  if (courseKeyword.value.trim()) {
    chips.push({ key: 'keyword', label: `关键词：${courseKeyword.value.trim()}` });
  }
  if (courseListSort.value !== 'schedule') {
    const sortLabel = courseSortOptions.find((item) => item.value === courseListSort.value)?.label || '自定义排序';
    chips.push({ key: 'sort', label: `排序：${sortLabel}` });
  }
  return chips;
});

const canResetAllFilters = computed(() => filterTag.value !== 'all' || isCourseListFiltered.value);

const removeFilterChip = (chipKey) => {
  if (chipKey === 'tag') {
    filterTag.value = 'all';
  } else if (chipKey === 'day') {
    dayFilter.value = 'all';
  } else if (chipKey === 'period') {
    periodFilter.value = 'all';
  } else if (chipKey === 'keyword') {
    courseKeyword.value = '';
  } else if (chipKey === 'sort') {
    courseListSort.value = 'schedule';
  }
};

const tagTemplates = computed(() => appStore.tagTemplates);

const timeSlots = computed(() => appStore.orderedTimeSlots);

const SLOT_HEIGHT = 140;

const getTagTemplate = (value) => tagTemplates.value.find((option) => option.type === value);

const calendarHeight = computed(() => `${Math.max(timeSlots.value.length, 1) * SLOT_HEIGHT}px`);

const slotTrackStyle = computed(() => ({
  gridTemplateRows: `repeat(${Math.max(timeSlots.value.length, 1)}, 1fr)`,
}));

const coursesByDay = computed(() =>
  dayOptions.map((_, index) =>
    filteredCourses.value
      .filter((course) => course.dayOfWeek === index + 1)
      .sort((a, b) => a.startPeriod - b.startPeriod)
  )
);

watch(
  () => courseForm.tagType,
  (newType, oldType) => {
    const nextOption = getTagTemplate(newType);
    if (!nextOption) return;
    const previousOption = getTagTemplate(oldType);
    const shouldReset =
      !courseForm.tagName || (previousOption && courseForm.tagName === previousOption.label);
    if (shouldReset) {
      courseForm.tagName = nextOption.label;
    }
  }
);

const openForCreate = () => {
  if (!hasActiveSemester.value) {
    feedbackStore.error('请先创建学期');
    return;
  }
  editingCourseId.value = null;
  const defaultTemplate = tagTemplates.value[0] || null;
  Object.assign(courseForm, {
    name: '',
    teacher: '',
    location: '',
    dayOfWeek: 1,
    startPeriod: 1,
    endPeriod: 1,
    tagName: defaultTemplate ? defaultTemplate.label : '上课',
    tagType: defaultTemplate ? defaultTemplate.type : 'normal',
    weekPattern: 'all',
    weekStart: appStore.activeSemester?.currentWeek || 1,
    weekEnd: appStore.activeSemester?.totalWeeks || 18,
    tagTemplateId: defaultTemplate ? defaultTemplate.id : null,
    tagTemplateIds: defaultTemplate ? [defaultTemplate.id] : [],
    customWeekRanges: [],
  });
  showCourseDrawer.value = true;
};

const openForEdit = (course) => {
  editingCourseId.value = course.id;
  let tagTemplateId = null;
  if (Array.isArray(course.tagTemplateIds) && course.tagTemplateIds.length > 0) {
    tagTemplateId = course.tagTemplateIds[0];
  } else if (course.tagType) {
    const tplByType = tagTemplates.value.find((tpl) => tpl.type === course.tagType);
    if (tplByType) {
      tagTemplateId = tplByType.id;
    }
  }
  if (!tagTemplateId && tagTemplates.value.length > 0) {
    tagTemplateId = tagTemplates.value[0].id;
  }
  const selectedTemplate = tagTemplates.value.find((tpl) => tpl.id === tagTemplateId) || null;
  Object.assign(courseForm, {
    ...course,
    weekPattern: course.weekPattern || 'all',
    weekStart: course.weekStart || appStore.activeSemester?.currentWeek || 1,
    weekEnd: course.weekEnd || appStore.activeSemester?.totalWeeks || 18,
    tagTemplateId,
    tagTemplateIds: tagTemplateId ? [tagTemplateId] : [],
    tagName: selectedTemplate ? selectedTemplate.label : course.tagName || '上课',
    tagType: selectedTemplate ? selectedTemplate.type : course.tagType || 'normal',
    customWeekRanges: Array.isArray(course.customWeekRanges) ? course.customWeekRanges : [],
  });
  showCourseDrawer.value = true;
};

const addCustomWeekRange = () => {
  const start = courseForm.weekStart || 1;
  const end = courseForm.weekEnd || totalWeeks.value || 18;
  courseForm.customWeekRanges.push({ start, end });
};

const removeCustomWeekRange = (index) => {
  if (index >= 0 && index < courseForm.customWeekRanges.length) {
    courseForm.customWeekRanges.splice(index, 1);
  }
};

const saveCourse = async () => {
  const trimmedName = courseForm.name?.trim();
  if (!trimmedName) {
    feedbackStore.error('请填写课程名称');
    return;
  }
  if (courseSubmitting.value) {
    return;
  }
  courseSubmitting.value = true;
  try {
    const selectedTemplate = tagTemplates.value.find((tpl) => tpl.id === courseForm.tagTemplateId) || null;
    const basePayload = {
      ...courseForm,
      name: trimmedName,
      id: editingCourseId.value,
      semesterId: appStore.activeSemester?.id,
      tagTemplateIds: courseForm.tagTemplateId ? [courseForm.tagTemplateId] : [],
    };
    if (selectedTemplate) {
      basePayload.tagType = selectedTemplate.type;
      basePayload.tagName = selectedTemplate.label;
    }
    const total = totalWeeks.value || 18;
    const hasCustomRanges = basePayload.weekPattern === 'custom' && Array.isArray(courseForm.customWeekRanges) && courseForm.customWeekRanges.length > 0;
    if (hasCustomRanges) {
      const ranges = courseForm.customWeekRanges
        .map((range) => {
          const s = Number(range.start) || basePayload.weekStart || 1;
          const e = Number(range.end) || basePayload.weekEnd || total;
          const start = Math.min(Math.max(1, s), total);
          const end = Math.min(Math.max(start, e), total);
          return { start, end };
        })
        .filter((r) => r.start <= r.end);
      if (ranges.length === 0) {
        await appStore.upsertCourse(basePayload);
      } else {
        for (let i = 0; i < ranges.length; i++) {
          const r = ranges[i];
          const payload = {
            ...basePayload,
            id: editingCourseId.value && i === 0 ? editingCourseId.value : null,
            weekPattern: 'custom',
            weekStart: r.start,
            weekEnd: r.end,
          };
          await appStore.upsertCourse(payload);
        }
      }
      showCourseDrawer.value = false;
      feedbackStore.success(editingCourseId.value ? '课程已拆分并保存' : '课程已创建');
      editingCourseId.value = null;
    } else {
      await appStore.upsertCourse(basePayload);
      showCourseDrawer.value = false;
      feedbackStore.success(editingCourseId.value ? '课程已更新' : '课程已创建');
      editingCourseId.value = null;
    }
  } catch (error) {
    feedbackStore.error(error?.message || '课程保存失败');
  } finally {
    courseSubmitting.value = false;
  }
};

const removeCourse = async (courseId) => {
  if (!courseId || deletingCourseId.value === courseId) {
    return;
  }
  
  const course = appStore.courses.find(c => c.id === courseId);
  const confirmMessage = course 
    ? `确定要删除课程「${course.name}」吗？该操作不可撤销。`
    : '确定要删除该课程吗？该操作不可撤销。';
    
  if (!window.confirm(confirmMessage)) {
    return;
  }

  deletingCourseId.value = courseId;
  try {
    await appStore.deleteCourse(courseId);
    feedbackStore.success('课程已删除');
  } catch (error) {
    feedbackStore.error(error?.message || '课程删除失败');
  } finally {
    deletingCourseId.value = '';
  }
};

const saveSemester = async () => {
  const trimmedName = semesterForm.semesterName?.trim();
  if (!trimmedName) {
    feedbackStore.error('请输入学期名称');
    return;
  }
  if (semesterSubmitting.value) {
    return;
  }
  semesterSubmitting.value = true;
  try {
    if (editingSemesterId.value) {
      await appStore.updateSemester(editingSemesterId.value, { ...semesterForm, semesterName: trimmedName });
      feedbackStore.success('学期更新成功');
    } else {
      await appStore.addSemester({ ...semesterForm, semesterName: trimmedName });
      feedbackStore.success('学期创建成功');
    }
    showSemesterModal.value = false;
    resetSemesterForm();
    editingSemesterId.value = null;
  } catch (error) {
    feedbackStore.error(error?.message || '操作失败');
  } finally {
    semesterSubmitting.value = false;
  }
};

const openSemesterEdit = () => {
  const active = appStore.activeSemester;
  if (!active) {
    feedbackStore.error('未找到活跃学期');
    return;
  }
  editingSemesterId.value = active.id;
  Object.assign(semesterForm, {
    semesterName: active.semesterName,
    totalWeeks: active.totalWeeks,
    currentWeek: active.currentWeek,
    startDate: active.startDate ? new Date(active.startDate).toISOString().split('T')[0] : '',
  });
  showSemesterModal.value = true;
};

const resetSemesterModalState = () => {
  showSemesterModal.value = false;
  resetSemesterForm();
  editingSemesterId.value = null;
};

const describeWeekday = (course) => {
  const index = Number(course.dayOfWeek) - 1;
  return dayOptions[index] || `周${course.dayOfWeek}`;
};

const describeCourseTime = (course) => {
  const startSlot = timeSlots.value.find((slot) => slot.periodOrder === course.startPeriod);
  const endSlot = timeSlots.value.find((slot) => slot.periodOrder === course.endPeriod);
  if (startSlot && endSlot) {
    return `${startSlot.startTime} - ${endSlot.endTime}`;
  }
  return `第 ${course.startPeriod} - ${course.endPeriod} 节`;
};

const describeCourseWeeks = (course) => {
  const pattern = course.weekPattern || 'all';
  const start = course.weekStart;
  const end = course.weekEnd;
  if (pattern === 'odd') return '单周';
  if (pattern === 'even') return '双周';
  if (pattern === 'custom' && start && end) return `${start}-${end} 周`;
  return '全学期';
};

const courseToneClass = {
  normal: 'bg-blue-50 text-blue-900 border-l-4 border-blue-500',
  warning: 'bg-amber-50 text-amber-900 border-l-4 border-amber-500',
  danger: 'bg-rose-50 text-rose-900 border-l-4 border-rose-500',
  emerald: 'bg-emerald-50 text-emerald-900 border-l-4 border-emerald-500',
  neutral: 'bg-slate-50 text-slate-800 border-l-4 border-slate-400',
};

const normalizeCourseTone = (type) => {
  if (type === 'warning' || type === 'amber') return 'warning';
  if (type === 'danger' || type === 'rose') return 'danger';
  if (type === 'normal' || type === 'blue') return 'normal';
  if (type === 'emerald') return 'emerald';
  return 'neutral';
};

const getCourseTone = (type) => courseToneClass[normalizeCourseTone(type)];

const getBadgeTone = (type) => {
  const tone = normalizeCourseTone(type);
  return tone === 'neutral' ? 'slate' : tone;
};

const resolveCourseTags = (course) => {
  if (!Array.isArray(course.tagTemplateIds) || course.tagTemplateIds.length === 0) {
    return [];
  }
  const idSet = new Set(course.tagTemplateIds);
  return tagTemplates.value.filter((tpl) => idSet.has(tpl.id));
};

const getDisplayTagsForCourse = (course) => {
  const linked = resolveCourseTags(course);
  if (linked.length > 0) {
    return linked;
  }
  return [{ id: `${course.id}-primary`, label: course.tagName, type: course.tagType }];
};

const isTagSelectedForCourse = (tagId) => {
  return courseForm.tagTemplateId === tagId;
};

const toggleTagForCourse = (tagId) => {
  if (courseForm.tagTemplateId === tagId) {
    return;
  }
  const selectedTemplate = tagTemplates.value.find((tpl) => tpl.id === tagId) || null;
  courseForm.tagTemplateId = tagId;
  courseForm.tagTemplateIds = [tagId];
  if (selectedTemplate) {
    courseForm.tagType = selectedTemplate.type;
    courseForm.tagName = selectedTemplate.label;
  }
};

const resetCourseListFilters = () => {
  courseKeyword.value = '';
  dayFilter.value = 'all';
  periodFilter.value = 'all';
  courseListSort.value = 'schedule';
  filterTag.value = 'all';
};

const handleSemesterSelectChange = async (event) => {
  const targetId = event.target.value;
  if (!targetId) {
    return;
  }
  try {
    await appStore.setActiveSemester(targetId);
    if (appStore.activeSemester) {
      selectedWeek.value = clampWeekWithinSemester(Number(appStore.activeSemester.currentWeek) || 1);
    }
    await ensureCoursesLoaded(targetId, { force: true });
    feedbackStore.success('已切换学期');
  } catch (error) {
    feedbackStore.error(error?.message || '切换学期失败');
  }
};

const getCourseStyle = (course) => {
  const maxSlots = Math.max(timeSlots.value.length, 1);
  const startIndex = Math.min(Math.max(course.startPeriod - 1, 0), maxSlots - 1);
  const endIndex = Math.min(Math.max(course.endPeriod - 1, startIndex), maxSlots - 1);
  const duration = Math.max(1, endIndex - startIndex + 1);
  const gutter = 12;
  const top = startIndex * SLOT_HEIGHT + gutter / 2;
  const height = duration * SLOT_HEIGHT - gutter;
  return {
    top: `${top}px`,
    height: `${Math.max(44, height)}px`,
  };
};

const handleAddTagTemplate = () => {
  if (!newTag.label.trim()) {
    feedbackStore.error('请输入标签名称');
    return;
  }
  appStore.addTagTemplate({ ...newTag });
  newTag.label = '';
  newTag.type = 'normal';
};

const handleRemoveTagTemplate = (id) => {
  const target = tagTemplates.value.find(tpl => tpl.id === id);
  const confirmMsg = target ? `确定要移除「${target.label}」标签模板吗？` : '确定要移除该标签模板吗？';
  if (window.confirm(confirmMsg)) {
    appStore.removeTagTemplate(id);
    feedbackStore.info('标签模板已移除');
  }
};
</script>

<template>
  <section class="space-y-8">
    <div class="glass-card p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div>
        <p class="text-sm text-slate-500">当前学期</p>
        <h2 class="text-2xl font-bold text-slate-800">{{ appStore.activeSemester?.semesterName || '尚未选择' }}</h2>
        <p class="text-xs text-slate-500 mt-1">切换学期后，课程与时间数据将自动隔离</p>
      </div>
      <div class="flex flex-wrap gap-3 items-center">
        <select
          class="px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm"
          :value="appStore.activeSemester?.id || ''"
          @change="handleSemesterSelectChange"
        >
          <option v-for="sem in appStore.semesters" :key="sem.id" :value="sem.id">{{ sem.semesterName }}</option>
        </select>
        <button class="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-sm hover:bg-slate-50 transition-colors" @click="openSemesterEdit()">
          <Settings2 :size="16" />
          编辑学期
        </button>
        <button class="flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-primary text-primary text-sm hover:bg-primary/5 transition-all" @click="showSemesterModal = true">
          <Plus :size="16" />
          新建学期
        </button>
        <button class="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm shadow-primary/30 shadow-lg hover:bg-primary-dark transition-all" @click="openForCreate()">
          <Plus :size="16" />
          添加课程
        </button>
      </div>
    </div>

    <div class="glass-card p-4 flex flex-col gap-4 text-sm lg:flex-row lg:items-center lg:justify-between">
      <div class="flex flex-wrap gap-2">
        <button
          v-for="option in tagFilterOptions"
          :key="option.value"
          class="flex items-center gap-2 px-4 py-2 rounded-xl border transition-all"
          :class="filterTag === option.value ? 'bg-primary text-white border-primary shadow-md shadow-primary/20' : 'border-slate-200 text-slate-600 hover:border-primary/30'"
          @click="filterTag = option.value"
        >
          <Filter :size="14" v-if="filterTag === option.value" />
          {{ option.label }}
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
        <div class="flex items-center gap-2">
          <span class="text-slate-500 font-semibold flex items-center gap-1.5">
            <Calendar :size="16" /> 查看周次
          </span>
          <select
            v-model.number="selectedWeek"
            class="px-3 py-2 rounded-xl border border-slate-200 bg-white"
            :disabled="!hasActiveSemester || weeksOptions.length === 0"
          >
            <option v-if="!hasActiveSemester" value="1">--</option>
            <option v-for="week in weeksOptions" :key="week" :value="week">第 {{ week }} 周</option>
          </select>
        </div>
        <div class="flex items-center gap-2">
          <button
            class="p-2 rounded-full border border-slate-200 text-slate-600 disabled:opacity-40 hover:bg-slate-50 transition-colors"
            @click="stepWeek(-1)"
            :disabled="!hasActiveSemester || !canGoPrevWeek"
            title="上一周"
          >
            <ChevronLeft :size="18" />
          </button>
          <button
            class="p-2 rounded-full border border-slate-200 text-slate-600 disabled:opacity-40 hover:bg-slate-50 transition-colors"
            @click="stepWeek(1)"
            :disabled="!hasActiveSemester || !canGoNextWeek"
            title="下一周"
          >
            <ChevronRight :size="18" />
          </button>
          <button
            class="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-primary text-primary disabled:opacity-40 hover:bg-primary/5 transition-colors"
            @click="jumpToCurrentWeek"
            :disabled="!hasActiveSemester || isViewingCurrentWeek"
          >
            <RotateCcw :size="14" />
            <span class="text-xs">回到当前周</span>
          </button>
        </div>
        <div class="flex items-center gap-2 text-slate-500">
          <span>正在查看：</span>
          <span class="px-2 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">第 {{ selectedWeek }} 周</span>
          <span v-if="hasActiveSemester" class="px-2 py-1 rounded-full" :class="isViewingCurrentWeek ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-500'">
            当前学期第 {{ appStore.activeSemester?.currentWeek || 0 }} 周
          </span>
        </div>
      </div>
    </div>

    <div class="glass-card overflow-auto">
      <div class="min-w-[960px]">
        <div class="grid grid-cols-8 border-b border-slate-200 bg-slate-50 rounded-t-2xl">
          <div class="p-4 text-center text-xs font-semibold text-slate-400">时间</div>
          <div
            v-for="(dayLabel, index) in dayOptions"
            :key="dayLabel"
            class="p-4 text-center flex flex-col items-center justify-center gap-1"
          >
            <span class="text-sm font-semibold text-slate-600">{{ dayLabel }}</span>
            <span v-if="weekDates[index]" class="text-[10px] text-slate-400 font-medium">
              {{ weekDates[index] }}
            </span>
          </div>
        </div>

        <div class="grid grid-cols-8 divide-x divide-slate-100">
          <div class="bg-slate-50 text-xs text-slate-500">
            <div
              v-for="slot in timeSlots"
              :key="slot.id"
              class="flex flex-col items-center justify-center border-b border-slate-100 last:border-b-0 p-2"
              :style="{ height: `${SLOT_HEIGHT}px` }"
            >
              <span class="font-semibold text-slate-700">第 {{ slot.periodOrder }} 节</span>
              <span class="text-[11px] text-slate-400 mt-1">{{ slot.startTime }} - {{ slot.endTime }}</span>
            </div>
          </div>

          <div class="col-span-7 grid grid-cols-7 relative">
            <div
              v-for="(dayLabel, dayIndex) in dayOptions"
              :key="dayLabel"
              class="relative border-l border-slate-100"
              :style="{ height: calendarHeight }"
            >
              <div class="absolute inset-0 grid pointer-events-none" :style="slotTrackStyle">
                <div
                  v-for="slot in timeSlots"
                  :key="slot.id"
                  class="border-b border-dashed border-slate-200 last:border-b-0"
                ></div>
              </div>

              <div class="relative h-full">
                <div
                  v-for="course in coursesByDay[dayIndex]"
                  :key="course.id"
                  class="absolute left-2 right-2 rounded-xl shadow-sm shadow-slate-200/70 text-xs flex flex-col gap-1 p-2.5 group overflow-hidden"
                  :class="getCourseTone(course.tagType)"
                  :style="getCourseStyle(course)"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-semibold truncate text-[13px]">{{ course.name }}</span>
                  </div>
                  <p class="text-[11px] text-slate-600 truncate">
                    {{ describeCourseWeeks(course) }}
                  </p>
                  <p class="text-[11px] text-slate-500 truncate">
                    {{ course.location || '地点待定' }} · {{ course.teacher || '教师待定' }}
                  </p>
                  <div class="mt-1 flex flex-wrap gap-1 max-h-8 overflow-hidden">
                    <StatusBadge :tone="getBadgeTone(course.tagType)" :label="course.tagName" />
                  </div>
                  <div
                    class="mt-1 flex items-center justify-end gap-2 text-[11px] font-medium opacity-0 translate-y-1 pointer-events-none transition-all duration-150 group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto"
                  >
                    <button
                      class="flex items-center gap-1 px-2 py-1 rounded-full bg-white/70 text-slate-700 hover:bg-white shadow-sm border border-slate-200"
                      @click.stop="openForEdit(course)"
                    >
                      <Pencil :size="10" />
                      编辑
                    </button>
                    <button
                      class="flex items-center gap-1 px-2 py-1 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 shadow-sm border border-rose-200 disabled:opacity-60 disabled:cursor-not-allowed"
                      :disabled="deletingCourseId === course.id"
                      @click.stop="removeCourse(course.id)"
                    >
                      <Trash2 :size="10" />
                      {{ deletingCourseId === course.id ? '删除中…' : '删除' }}
                    </button>
                  </div>
                </div>

                <div
                  v-if="coursesByDay[dayIndex].length === 0"
                  class="absolute inset-0 flex items-center justify-center text-[11px] text-slate-300"
                >
                  暂无课程
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div
        v-if="isCourseLoading"
        class="p-6 text-center text-sm text-slate-500 border-t border-dashed border-slate-200"
      >
        正在加载课程数据…
      </div>
      <div
        v-else-if="courseLoadError"
        class="p-6 text-center text-sm text-rose-500 border-t border-dashed border-rose-200"
      >
        课程加载失败：{{ courseLoadError }}
      </div>
      <div
        v-else-if="filteredCourses.length === 0"
        class="p-6 text-center text-sm text-slate-400 border-t border-dashed border-slate-200"
      >
        当前筛选条件下暂无课程，点击右上角按钮添加。
      </div>
    </div>

    <div class="glass-card p-6 space-y-5">
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p class="text-sm text-slate-500">课程列表</p>
          <h3 class="text-xl font-semibold text-slate-800">当前筛选结果</h3>
          <p class="text-xs text-slate-500 mt-1">
            {{ courseListStats.visible }} / {{ courseListStats.total }} 门课程 · {{ filterSummaryDescription || '暂无筛选条件' }}
          </p>
        </div>
        <div class="flex flex-wrap gap-3 w-full lg:w-auto">
          <div class="relative flex-1 min-w-[200px]">
            <Search :size="16" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              v-model.trim="courseKeyword"
              type="text"
              placeholder="搜索课程 / 教师 / 地点"
              class="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 placeholder:text-slate-400 focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all"
            />
          </div>
          <select
            v-model="dayFilter"
            class="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 min-w-[150px] focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all"
          >
            <option v-for="option in dayFilterOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
          <select
            v-model="periodFilter"
            class="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 min-w-[160px] focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all"
          >
            <option v-for="option in periodFilterOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
          <div class="relative min-w-[150px]">
            <ArrowUpDown :size="14" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              v-model="courseListSort"
              class="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all"
            >
              <option v-for="option in courseSortOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
          </div>
          <button
            type="button"
            class="flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all"
            :class="canResetAllFilters ? 'border-primary text-primary hover:bg-primary/5' : 'border-slate-200 text-slate-400 cursor-not-allowed'"
            :disabled="!canResetAllFilters"
            @click="resetCourseListFilters"
          >
            <RotateCcw :size="16" />
            重置筛选
          </button>
        </div>
      </div>

      <div
        v-if="activeFilterChips.length"
        class="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-50/80 px-4 py-3 border border-dashed border-slate-200"
      >
        <span class="text-xs text-slate-500 flex items-center gap-1.5">
          <Filter :size="12" /> 已应用：
        </span>
        <button
          v-for="chip in activeFilterChips"
          :key="chip.key"
          class="px-3 py-1 rounded-full bg-white text-xs text-slate-600 border border-slate-200 flex items-center gap-2 hover:border-primary hover:text-primary transition-all group"
          @click="removeFilterChip(chip.key)"
        >
          <span>{{ chip.label }}</span>
          <X :size="10" class="text-slate-400 group-hover:text-primary" />
        </button>
      </div>

      <div class="overflow-auto rounded-2xl border border-slate-100">
        <table class="min-w-full text-sm">
          <thead class="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
            <tr>
              <th class="text-left font-semibold px-4 py-3">课程信息</th>
              <th class="text-left font-semibold px-4 py-3">授课安排</th>
              <th class="text-left font-semibold px-4 py-3">标签</th>
              <th class="text-right font-semibold px-4 py-3">操作</th>
            </tr>
          </thead>
          <tbody v-if="sortedCourseList.length > 0 && !isCourseLoading">
            <tr
              v-for="course in sortedCourseList"
              :key="course.id"
              class="border-t border-slate-100 hover:bg-slate-50/60 transition-colors"
            >
              <td class="px-4 py-4">
                <div class="flex flex-col gap-1">
                  <span class="font-semibold text-slate-900">{{ course.name }}</span>
                  <p class="text-xs text-slate-500">
                    {{ course.teacher || '教师待定' }} · {{ course.location || '地点待定' }}
                  </p>
                </div>
              </td>
              <td class="px-4 py-4 text-xs text-slate-600">
                <p>{{ describeWeekday(course) }} · {{ describeCourseTime(course) }}</p>
                <p class="mt-1 text-slate-400">{{ describeCourseWeeks(course) }}</p>
              </td>
              <td class="px-4 py-4">
                <div class="flex flex-wrap gap-1">
                  <StatusBadge
                    v-for="tag in getDisplayTagsForCourse(course)"
                    :key="`${course.id}-${tag.id}`"
                    :tone="getBadgeTone(tag.type)"
                    :label="tag.label"
                  />
                </div>
              </td>
              <td class="px-4 py-4">
                <div class="flex justify-end gap-2 text-xs">
                  <button
                    class="px-3 py-1.5 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50"
                    @click="openForEdit(course)"
                  >
                    编辑
                  </button>
                  <button
                    class="px-3 py-1.5 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-60 disabled:cursor-not-allowed"
                    :disabled="deletingCourseId === course.id"
                    @click="removeCourse(course.id)"
                  >
                    {{ deletingCourseId === course.id ? '删除中…' : '删除' }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr>
              <td colspan="4" class="px-6 py-8 text-center text-sm">
                <span v-if="isCourseLoading" class="text-slate-500">课程数据加载中…</span>
                <span v-else-if="courseLoadError" class="text-rose-500">课程加载失败：{{ courseLoadError }}</span>
                <span v-else class="text-slate-400">未找到符合条件的课程，请调整筛选条件。</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <Transition name="slide">
      <div v-if="showCourseDrawer" class="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-end z-40">
        <div class="w-full max-w-md h-full bg-white shadow-2xl p-6 overflow-y-auto">
          <div class="flex items-center justify-between mb-6">
            <h3 class="text-xl font-semibold">{{ editingCourseId ? '编辑课程' : '新建课程' }}</h3>
            <button class="text-slate-400 hover:text-slate-600 transition-colors p-1" @click="showCourseDrawer = false">
              <X :size="20" />
            </button>
          </div>

          <div class="space-y-4">
            <div>
              <label class="text-xs font-semibold text-slate-500">课程名称</label>
              <input v-model="courseForm.name" type="text" class="w-full mt-1 px-4 py-3 rounded-xl border border-slate-200" />
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="text-xs font-semibold text-slate-500">授课教师</label>
                <input v-model="courseForm.teacher" type="text" class="w-full mt-1 px-4 py-3 rounded-xl border border-slate-200" />
              </div>
              <div>
                <label class="text-xs font-semibold text-slate-500">上课地点</label>
                <input v-model="courseForm.location" type="text" class="w-full mt-1 px-4 py-3 rounded-xl border border-slate-200" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label class="text-xs font-semibold text-slate-500">星期</label>
                <select v-model.number="courseForm.dayOfWeek" class="w-full mt-1 px-4 py-3 rounded-xl border border-slate-200">
                  <option v-for="(label, index) in dayOptions" :key="label" :value="index + 1">{{ label }}</option>
                </select>
              </div>
              <div>
                <label class="text-xs font-semibold text-slate-500">节次 (起止)</label>
                <div class="flex items-center gap-2 mt-1">
                  <input v-model.number="courseForm.startPeriod" type="number" min="1" class="w-full px-3 py-3 rounded-xl border border-slate-200" />
                  <span class="text-slate-400">-</span>
                  <input v-model.number="courseForm.endPeriod" type="number" :min="courseForm.startPeriod" class="w-full px-3 py-3 rounded-xl border border-slate-200" />
                </div>
              </div>
            </div>
            <div>
              <label class="text-xs font-semibold text-slate-500">教学周设置</label>
              <div class="mt-2 grid grid-cols-3 gap-3 text-xs">
                <label class="flex items-center gap-2">
                  <input type="radio" value="all" v-model="courseForm.weekPattern" />
                  <span>全学期</span>
                </label>
                <label class="flex items-center gap-2">
                  <input type="radio" value="odd" v-model="courseForm.weekPattern" />
                  <span>单周</span>
                </label>
                <label class="flex items-center gap-2">
                  <input type="radio" value="even" v-model="courseForm.weekPattern" />
                  <span>双周</span>
                </label>
              </div>
              <div class="mt-2" v-if="courseForm.weekPattern === 'custom'">
                <div class="flex items-center gap-2 text-xs">
                  <span class="text-slate-500">范围</span>
                  <input v-model.number="courseForm.weekStart" type="number" min="1" class="w-20 px-2 py-1 rounded-lg border border-slate-200" />
                  <span class="text-slate-400">-</span>
                  <input v-model.number="courseForm.weekEnd" type="number" :min="courseForm.weekStart" class="w-20 px-2 py-1 rounded-lg border border-slate-200" />
                  <span class="text-slate-500">周</span>
                </div>
                <div class="mt-3 space-y-2">
                  <div class="flex items-center justify-between">
                    <p class="text-xs text-slate-500">自定义周次列表</p>
                    <button type="button" class="flex items-center gap-1 px-2 py-1 rounded-full border border-primary text-primary text-[11px] hover:bg-primary/5" @click="addCustomWeekRange">
                      <Plus :size="10" /> 添加周次
                    </button>
                  </div>
                  <div v-for="(range, index) in courseForm.customWeekRanges" :key="index" class="flex items-center gap-2 text-xs">
                    <span class="text-slate-500">范围</span>
                    <input v-model.number="range.start" type="number" min="1" class="w-20 px-2 py-1 rounded-lg border border-slate-200" />
                    <span class="text-slate-400">-</span>
                    <input v-model.number="range.end" type="number" :min="range.start" class="w-20 px-2 py-1 rounded-lg border border-slate-200" />
                    <span class="text-slate-500">周</span>
                    <button type="button" class="flex items-center gap-1 px-2 py-1 rounded-full border border-rose-200 text-rose-600 text-[11px] hover:bg-rose-50" @click="removeCustomWeekRange(index)">
                      <Trash2 :size="10" /> 删除
                    </button>
                  </div>
                </div>
              </div>
              <div class="mt-2 text-xs text-slate-400 flex items-center gap-2">
                <label class="flex items-center gap-2">
                  <input type="radio" value="custom" v-model="courseForm.weekPattern" />
                  <span>自定义周次</span>
                </label>
              </div>
            </div>

            <div class="mt-4">
              <label class="text-xs font-semibold text-slate-500">标签</label>
              <div class="mt-2 flex flex-wrap gap-2">
                <button
                  v-for="option in tagTemplates"
                  :key="option.id"
                  type="button"
                  class="flex items-center gap-1 px-3 py-1.5 rounded-full border text-[11px] transition-all duration-150"
                  :class="isTagSelectedForCourse(option.id)
                    ? [
                        'shadow-sm text-white',
                        (option.type === 'normal' || option.type === 'blue') && 'bg-blue-600 border-blue-600',
                        (option.type === 'warning' || option.type === 'amber') && 'bg-amber-500 border-amber-500',
                        (option.type === 'danger' || option.type === 'rose') && 'bg-rose-500 border-rose-500',
                        option.type === 'emerald' && 'bg-emerald-500 border-emerald-500',
                        option.type === 'violet' && 'bg-violet-500 border-violet-500',
                        option.type === 'indigo' && 'bg-indigo-500 border-indigo-500',
                        option.type === 'slate' && 'bg-slate-600 border-slate-600',
                      ]
                    : [
                        'bg-white/70 text-slate-600',
                        (option.type === 'normal' || option.type === 'blue') && 'border-blue-200 text-blue-700',
                        (option.type === 'warning' || option.type === 'amber') && 'border-amber-200 text-amber-700',
                        (option.type === 'danger' || option.type === 'rose') && 'border-rose-200 text-rose-700',
                        option.type === 'emerald' && 'border-emerald-200 text-emerald-700',
                        option.type === 'violet' && 'border-violet-200 text-violet-700',
                        option.type === 'indigo' && 'border-indigo-200 text-indigo-700',
                        option.type === 'slate' && 'border-slate-200 text-slate-700',
                      ]"
                  @click="toggleTagForCourse(option.id)"
                >
                  <span
                    class="inline-block w-2 h-2 rounded-full"
                    :class="{
                      'bg-blue-400': option.type === 'normal' || option.type === 'blue',
                      'bg-amber-400': option.type === 'warning' || option.type === 'amber',
                      'bg-rose-400': option.type === 'danger' || option.type === 'rose',
                      'bg-emerald-400': option.type === 'emerald',
                      'bg-violet-400': option.type === 'violet',
                      'bg-indigo-400': option.type === 'indigo',
                      'bg-slate-500': option.type === 'slate',
                    }"
                  />
                  <span class="truncate max-w-[96px]">{{ option.label }}</span>
                </button>
              </div>
            </div>
            <div class="flex gap-3 pt-4">
              <button class="flex-1 py-3 rounded-xl bg-slate-100 text-slate-600" @click="showCourseDrawer = false">取消</button>
              <button
                class="flex-1 py-3 rounded-xl bg-primary text-white disabled:opacity-60 disabled:cursor-not-allowed"
                :disabled="courseSubmitting"
                @click="saveCourse"
              >
                {{ courseSubmitting ? '保存中…' : '保存' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <Transition name="fade">
      <div v-if="showSemesterModal" class="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-40 p-4">
        <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200">
          <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 class="text-xl font-bold text-slate-800">{{ editingSemesterId ? '编辑学期' : '新建学期' }}</h3>
            <button class="text-slate-400 hover:text-slate-600 p-1 hover:bg-slate-100 rounded-lg transition" @click="resetSemesterModalState">
              <X :size="20" />
            </button>
          </div>
          <div class="p-6 space-y-4">
            <div class="space-y-1.5">
              <label class="text-xs font-bold text-slate-500 uppercase tracking-wider">学期名称</label>
              <div class="relative">
                <Edit3 :size="16" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
                <input v-model="semesterForm.semesterName" type="text" class="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all" placeholder="例如：2025 春季学期" />
              </div>
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div class="space-y-1.5">
                <label class="text-xs font-bold text-slate-500 uppercase tracking-wider">总周数</label>
                <div class="relative">
                  <Flag :size="16" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
                  <input v-model.number="semesterForm.totalWeeks" type="number" min="1" class="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all" />
                </div>
              </div>
              <div class="space-y-1.5">
                <label class="text-xs font-bold text-slate-500 uppercase tracking-wider">当前周</label>
                <div class="relative">
                  <MapPin :size="16" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
                  <input v-model.number="semesterForm.currentWeek" type="number" min="1" class="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all" />
                </div>
              </div>
            </div>
            <div class="space-y-1.5">
              <label class="text-xs font-bold text-slate-500 uppercase tracking-wider">开学日期 (第一周周一)</label>
              <div class="relative">
                <Calendar :size="16" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
                <input v-model="semesterForm.startDate" type="date" class="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all" />
              </div>
              <p class="text-[10px] text-slate-400 mt-1">设置后将在课表顶部显示日期</p>
            </div>
          </div>
          <div class="px-6 py-4 bg-slate-50 border-t border-slate-100 flex gap-3">
            <button class="flex-1 py-3 rounded-xl bg-white border border-slate-200 text-slate-600 font-bold text-sm hover:bg-slate-50 transition-colors" @click="resetSemesterModalState">取消</button>
            <button
              class="flex-1 py-3 rounded-xl bg-primary text-white font-bold text-sm shadow-lg shadow-primary/20 hover:bg-primary-dark transition active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              :disabled="semesterSubmitting"
              @click="saveSemester"
            >
              <Save :size="18" v-if="!semesterSubmitting" />
              <span>{{ semesterSubmitting ? '保存中…' : (editingSemesterId ? '保存更改' : '创建学期') }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </section>
</template>

<style scoped>
.slide-enter-active,
.slide-leave-active {
  transition: transform 0.3s ease, opacity 0.3s ease;
}
.slide-enter-from,
.slide-leave-to {
  transform: translateX(100%);
  opacity: 0;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
