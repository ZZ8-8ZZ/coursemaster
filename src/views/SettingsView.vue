<script setup>
import { reactive, watch, computed, ref, onMounted } from 'vue';
import { useAppStore } from '../stores/appStore';
import { useFeedbackStore } from '../stores/feedbackStore';
import { sendBarkNotification } from '../services/barkPushService.js';
import { 
  Settings2, 
  Clock, 
  Tag, 
  Bell, 
  Save, 
  RefreshCw, 
  Plus, 
  Trash2, 
  Upload, 
  RotateCcw, 
  Send, 
  Smartphone,
  ChevronDown,
  ChevronUp,
  Info,
  AlertTriangle,
  Check,
  Zap,
  LayoutGrid
} from 'lucide-vue-next';

const TIME_INPUT_PATTERN = /^(\d{1,2}):(\d{2})$/;

const appStore = useAppStore();
const feedbackStore = useFeedbackStore();

const tagTemplates = computed(() => appStore.tagTemplates);

const tagEditBuffer = reactive({});

const newTagTemplate = reactive({
  type: 'blue',
  label: '',
});

const showTagCreate = ref(false);

const weekForm = reactive({
  currentWeek: appStore.activeSemester?.currentWeek || 1,
  totalWeeks: appStore.activeSemester?.totalWeeks || 18,
});

const barkForm = reactive({
  enabled: appStore.barkSetting.enabled,
  barkKey: appStore.barkSetting.barkKey,
  remindMinutesBefore: appStore.barkSetting.remindMinutesBefore,
});

const barkMeta = computed(() => appStore.barkMeta || { loading: false, loaded: false, saving: false, error: '' });
const barkTesting = ref(false);
const barkBusy = computed(() => barkMeta.value.loading || barkMeta.value.saving);
const barkStatusMeta = computed(() => {
  if (barkMeta.value.error) {
    return { tone: 'error', text: barkMeta.value.error };
  }
  if (barkMeta.value.loading) {
    return { tone: 'pending', text: '正在同步远程配置' };
  }
  if (!barkForm.enabled) {
    return { tone: 'muted', text: '推送已关闭' };
  }
  if (!barkForm.barkKey) {
    return { tone: 'warning', text: '请填写 Bark Key' };
  }
  return { tone: 'success', text: '配置已启用并可用于推送' };
});
const barkUpdatedText = computed(() => {
  const updatedAt = appStore.barkSetting?.updatedAt;
  if (!updatedAt) {
    return '';
  }
  const parsed = new Date(updatedAt);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return parsed.toLocaleString();
});

const timeSlotRows = ref([]);
const showImportPanel = ref(false);
const importText = ref('');
const isImporting = ref(false);
const isRefreshingSlots = ref(false);

const timeSlotsLoading = computed(() => appStore.timeSlotsMeta.loading || isRefreshingSlots.value);
const timeSlotsError = computed(() => appStore.timeSlotsMeta.error);
const visibleTimeSlotRows = computed(() =>
  [...timeSlotRows.value].sort((a, b) => Number(a.periodOrder || 0) - Number(b.periodOrder || 0)),
);
const importPreviewRows = computed(() => parseImportText(importText.value));
const validImportRows = computed(() => importPreviewRows.value.filter((row) => !row.error));
const statusToneClass = {
  success: 'bg-emerald-50 text-emerald-600',
  warning: 'bg-amber-50 text-amber-600',
  error: 'bg-rose-50 text-rose-600',
  pending: 'bg-slate-100 text-slate-600',
  muted: 'bg-slate-100 text-slate-500',
};
const sampleImportText = '1 08:00-08:45 早读巡查\n2 08:55-09:40 数学研讨';

onMounted(() => {
  if (appStore.currentUserId && !appStore.tagTemplatesMeta.loading && !appStore.tagTemplatesMeta.loaded) {
    appStore.fetchTagTemplates().catch((error) => {
      feedbackStore.error(error?.message || '标签模板加载失败');
    });
  }
  if (appStore.currentUserId && !appStore.timeSlotsMeta.loading && !appStore.timeSlotsMeta.loaded) {
    refreshTimeSlots({ silent: true });
  }
});

watch(
  tagTemplates,
  (list) => {
    if (!Array.isArray(list)) {
      return;
    }
    list.forEach((tag) => {
      if (!tagEditBuffer[tag.id]) {
        tagEditBuffer[tag.id] = tag.label;
      }
    });
  },
  { immediate: true, deep: true },
);

watch(
  () => appStore.activeSemester,
  (semester) => {
    if (!semester) return;
    weekForm.currentWeek = semester.currentWeek;
    weekForm.totalWeeks = semester.totalWeeks;
  },
  { immediate: true },
);

watch(
  () => appStore.barkSetting,
  (bark) => {
    barkForm.enabled = bark.enabled;
    barkForm.barkKey = bark.barkKey;
    barkForm.remindMinutesBefore = bark.remindMinutesBefore;
  },
  { deep: true, immediate: true },
);

watch(
  () => appStore.orderedTimeSlots,
  () => {
    syncTimeSlotRowsFromStore();
  },
  { immediate: true, deep: true },
);

const saveWeeks = async () => {
  try {
    await appStore.updateSemesterWeeks({ ...weekForm });
    feedbackStore.success('学期周数已更新');
  } catch (error) {
    feedbackStore.error(error?.message || '更新学期周数失败');
  }
};

async function refreshTimeSlots({ force = false, silent = false } = {}) {
  if (!appStore.currentUserId) return;
  isRefreshingSlots.value = true;
  try {
    await appStore.fetchTimeSlots({ force });
    if (!silent) {
      feedbackStore.success('节次数据已同步');
    }
  } catch (error) {
    feedbackStore.error(error?.message || '同步节次失败');
  } finally {
    isRefreshingSlots.value = false;
  }
}

const generateClientKey = () =>
  `slot_${crypto.randomUUID?.().slice(0, 8) ?? Math.random().toString(36).slice(2, 10)}`;

function syncTimeSlotRowsFromStore() {
  const unsavedRows = timeSlotRows.value.filter((row) => !row.id);
  const mapped = appStore.orderedTimeSlots.map((slot) => ({
    id: slot.id,
    tempKey: slot.id,
    periodOrder: slot.periodOrder,
    startTime: slot.startTime,
    endTime: slot.endTime,
    label: slot.label,
    saving: false,
    deleting: false,
    isNew: false,
  }));
  timeSlotRows.value = [...mapped, ...unsavedRows];
}

const addSlot = () => {
  const nextOrder = getMaxPeriodOrder() + 1;
  timeSlotRows.value.push({
    id: null,
    tempKey: generateClientKey(),
    periodOrder: nextOrder,
    startTime: '',
    endTime: '',
    label: `第${nextOrder}节`,
    saving: false,
    deleting: false,
    isNew: true,
  });
};

const saveBark = async () => {
  try {
    await appStore.configureBark({ ...barkForm });
    feedbackStore.success('Bark 配置已保存');
  } catch (error) {
    feedbackStore.error(error?.message || 'Bark 配置保存失败');
  }
};

const testPush = async () => {
  if (!barkForm.enabled || !barkForm.barkKey) {
    feedbackStore.error('请先开启并填写 Bark Key');
    return;
  }
  barkTesting.value = true;
  try {
    await sendBarkNotification({
      barkKey: barkForm.barkKey,
      title: '推送测试',
      subtitle: 'Coursepush',
      body: `如果你看到这条消息，说明 Bark 推送配置正确！\n时间：${new Date().toLocaleString()}`,
    });
    await appStore.recordReminderLog({
      courseName: '测试提醒',
      status: 'success',
      detail: 'Bark 测试推送已成功发送',
    });
    feedbackStore.success('测试推送已发送，请检查 Bark 应用');
  } catch (error) {
    await appStore.recordReminderLog({
      courseName: '测试提醒',
      status: 'error',
      detail: error?.message || 'Bark 推送失败',
    });
    feedbackStore.error(error?.message || '推送发送失败，请检查 Bark Key');
  } finally {
    barkTesting.value = false;
  }
};

const handleCreateTagTemplate = async () => {
  const trimmed = newTagTemplate.label.trim();
  if (!trimmed) {
    feedbackStore.error('请输入标签名称');
    return;
  }
  try {
    await appStore.addTagTemplate({
      type: newTagTemplate.type,
      label: trimmed,
    });
    newTagTemplate.label = '';
    newTagTemplate.type = 'blue';
    showTagCreate.value = false;
    feedbackStore.success('标签已创建');
  } catch (error) {
    feedbackStore.error(error?.message || '标签创建失败');
  }
};

const handleCancelCreateTagTemplate = () => {
  showTagCreate.value = false;
  newTagTemplate.label = '';
  newTagTemplate.type = 'blue';
};

const handleUpdateTagTemplateLabel = async (tagId) => {
  const current = tagEditBuffer[tagId];
  if (typeof current !== 'string') return;
  const trimmed = current.trim();
  if (!trimmed) {
    feedbackStore.error('标签名称不能为空');
    return;
  }
  try {
    await appStore.updateTagTemplate(tagId, { label: trimmed });
    feedbackStore.success('标签名称已更新');
  } catch (error) {
    const fallback = tagTemplates.value.find((tag) => tag.id === tagId);
    tagEditBuffer[tagId] = fallback?.label || trimmed;
    feedbackStore.error(error?.message || '标签更新失败');
  }
};

const handleUpdateTagTemplateType = async (tagId, nextType) => {
  try {
    await appStore.updateTagTemplate(tagId, { type: nextType });
    feedbackStore.success('标签样式已更新');
  } catch (error) {
    feedbackStore.error(error?.message || '更新标签样式失败');
  }
};

const handleRemoveTagTemplateWithConfirm = async (tagId) => {
  if (typeof window !== 'undefined') {
    const confirmed = window.confirm('删除后将从所有课程中移除该标签，确定继续？');
    if (!confirmed) return;
  }
  try {
    await appStore.removeTagTemplate(tagId);
    delete tagEditBuffer[tagId];
    feedbackStore.success('标签已删除');
  } catch (error) {
    feedbackStore.error(error?.message || '删除标签失败');
  }
};

function getMaxPeriodOrder() {
  return timeSlotRows.value.reduce((max, row) => Math.max(max, Number(row.periodOrder) || 0), 0);
}

function normalizeTimeInput(value) {
  if (typeof value !== 'string') {
    return '';
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }
  const match = trimmed.match(TIME_INPUT_PATTERN);
  if (!match) {
    return '';
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return '';
  }
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return '';
  }
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

function toMinutes(value) {
  const normalized = normalizeTimeInput(value);
  if (!normalized) {
    return null;
  }
  const [hours, minutes] = normalized.split(':').map((part) => Number(part));
  return hours * 60 + minutes;
}

function formatDuration(startTime, endTime) {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (start === null || end === null || end <= start) {
    return '--';
  }
  return `${end - start} 分钟`;
}

const getRowValidationMessage = (targetRow) => {
  const order = Number(targetRow.periodOrder);
  if (!Number.isFinite(order) || order <= 0) {
    return '节次序号必须大于 0';
  }
  const normalizedStart = normalizeTimeInput(targetRow.startTime);
  const normalizedEnd = normalizeTimeInput(targetRow.endTime);
  if (!normalizedStart || !normalizedEnd) {
    return '请填写合法的起止时间';
  }
  if (toMinutes(normalizedStart) >= toMinutes(normalizedEnd)) {
    return '结束时间必须晚于开始时间';
  }
  const duplicate = timeSlotRows.value.find(
    (row) => row !== targetRow && Number(row.periodOrder) === order,
  );
  if (duplicate) {
    return `第 ${order} 节已存在`;
  }
  const conflict = timeSlotRows.value.find((row) => {
    if (row === targetRow) {
      return false;
    }
    const otherStart = toMinutes(row.startTime);
    const otherEnd = toMinutes(row.endTime);
    if (otherStart === null || otherEnd === null) {
      return false;
    }
    return Math.max(otherStart, toMinutes(normalizedStart)) < Math.min(otherEnd, toMinutes(normalizedEnd));
  });
  if (conflict) {
    return `与第 ${conflict.periodOrder} 节时间重叠`;
  }
  return '';
};

const isRowDirty = (row) => {
  if (!row.id) {
    return Boolean(row.startTime || row.endTime || row.label);
  }
  const source = appStore.orderedTimeSlots.find((slot) => slot.id === row.id);
  if (!source) {
    return true;
  }
  return (
    Number(source.periodOrder) !== Number(row.periodOrder) ||
    source.startTime !== row.startTime ||
    source.endTime !== row.endTime ||
    (source.label || '') !== (row.label || '')
  );
};

const getRowStatusMeta = (row) => {
  const validation = getRowValidationMessage(row);
  if (validation) {
    return { tone: 'error', message: validation };
  }
  if (!row.id) {
    return { tone: 'pending', message: row.startTime && row.endTime ? '未保存' : '等待录入' };
  }
  if (isRowDirty(row)) {
    return { tone: 'warning', message: '已修改未保存' };
  }
  return { tone: 'success', message: '已同步' };
};

const removeUnsavedRow = (targetRow) => {
  timeSlotRows.value = timeSlotRows.value.filter((row) => row !== targetRow);
};

const handleResetRow = (row) => {
  if (!row.id) {
    removeUnsavedRow(row);
    return;
  }
  const source = appStore.orderedTimeSlots.find((slot) => slot.id === row.id);
  if (!source) {
    return;
  }
  row.periodOrder = source.periodOrder;
  row.startTime = source.startTime;
  row.endTime = source.endTime;
  row.label = source.label;
};

const handleSaveRow = async (row) => {
  const validation = getRowValidationMessage(row);
  if (validation) {
    feedbackStore.error(validation);
    return;
  }
  row.startTime = normalizeTimeInput(row.startTime);
  row.endTime = normalizeTimeInput(row.endTime);
  row.saving = true;
  try {
    await appStore.saveTimeSlot({
      id: row.id,
      periodOrder: Number(row.periodOrder),
      startTime: row.startTime,
      endTime: row.endTime,
      label: row.label?.trim() || `第${row.periodOrder}节`,
    });
    feedbackStore.success(row.id ? '节次已更新' : '节次已创建');
    if (!row.id) {
      removeUnsavedRow(row);
    }
    await refreshTimeSlots({ force: true, silent: true });
  } catch (error) {
    feedbackStore.error(error?.message || '保存节次失败');
  } finally {
    row.saving = false;
  }
};

const handleDeleteRow = async (row) => {
  if (!row.id) {
    removeUnsavedRow(row);
    return;
  }
  if (typeof window !== 'undefined') {
    const confirmed = window.confirm(`确定删除第 ${row.periodOrder} 节吗？`);
    if (!confirmed) {
      return;
    }
  }
  row.deleting = true;
  try {
    await appStore.removeTimeSlot(row.id);
    feedbackStore.success('节次已删除');
    await refreshTimeSlots({ force: true, silent: true });
  } catch (error) {
    feedbackStore.error(error?.message || '删除节次失败');
  } finally {
    row.deleting = false;
  }
};

function parseImportText(text) {
  const lines = text.split(/\r?\n/);
  const rows = [];
  lines.forEach((raw, index) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      return;
    }
    const match = trimmed.match(/^(\d+)[\s,]+(\d{1,2}:\d{2})\s*[-~]\s*(\d{1,2}:\d{2})(?:[\s,]+(.+))?$/);
    if (!match) {
      rows.push({ line: index + 1, raw: trimmed, error: '格式应为“节次 HH:MM-HH:MM 描述”' });
      return;
    }
    const periodOrder = Number(match[1]);
    const startTime = normalizeTimeInput(match[2]);
    const endTime = normalizeTimeInput(match[3]);
    const label = match[4]?.trim() || `第${periodOrder}节`;
    let error = '';
    if (!Number.isFinite(periodOrder) || periodOrder <= 0) {
      error = '节次序号需为正整数';
    } else if (!startTime || !endTime) {
      error = '时间格式需为 HH:MM';
    } else if (toMinutes(startTime) >= toMinutes(endTime)) {
      error = '结束时间必须晚于开始时间';
    }
    rows.push({
      line: index + 1,
      raw: trimmed,
      periodOrder,
      startTime,
      endTime,
      label,
      error,
    });
  });
  return rows;
}

const handleApplyImport = async () => {
  if (validImportRows.value.length === 0) {
    feedbackStore.error('没有可导入的行');
    return;
  }
  isImporting.value = true;
  try {
    const payload = validImportRows.value.map((row) => ({
      periodOrder: row.periodOrder,
      startTime: row.startTime,
      endTime: row.endTime,
      label: row.label,
    }));
    const result = await appStore.importTimeSlots(payload);
    if (result.success.length > 0) {
      feedbackStore.success(`成功导入 ${result.success.length} 条节次`);
    }
    if (result.failed.length > 0) {
      feedbackStore.error(`有 ${result.failed.length} 条导入失败：${result.failed[0]?.message || '请检查数据'}`);
    }
    if (result.failed.length === 0) {
      importText.value = '';
      showImportPanel.value = false;
    }
    await refreshTimeSlots({ force: true, silent: true });
  } catch (error) {
    feedbackStore.error(error?.message || '批量导入失败');
  } finally {
    isImporting.value = false;
  }
};

const fillImportSample = () => {
  importText.value = sampleImportText;
};
</script>

<template>
  <section class="space-y-8 pb-12">
    <div class="glass-card p-6 space-y-6">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <Settings2 :size="20" />
          </div>
          <div>
            <p class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Semester Config</p>
            <h3 class="text-xl font-bold text-slate-800">学期周数配置</h3>
          </div>
        </div>
        <button class="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary-dark transition active:scale-95" type="button" @click="saveWeeks">
          <Save :size="16" />
          保存更改
        </button>
      </div>
      <div class="grid gap-6 md:grid-cols-2">
        <div class="space-y-2">
          <label class="text-sm font-semibold text-slate-600">当前周数</label>
          <div class="relative">
            <Zap :size="16" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input v-model.number="weekForm.currentWeek" type="number" min="1" class="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all" />
          </div>
        </div>
        <div class="space-y-2">
          <label class="text-sm font-semibold text-slate-600">学期总周数</label>
          <div class="relative">
            <LayoutGrid :size="16" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input v-model.number="weekForm.totalWeeks" type="number" min="1" class="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all" />
          </div>
        </div>
      </div>
    </div>

    <div class="glass-card p-6 space-y-6">
      <div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-amber-400/10 text-amber-500 flex items-center justify-center">
            <Clock :size="20" />
          </div>
          <div>
            <p class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Time Slots</p>
            <h3 class="text-xl font-bold text-slate-800">上课时间设置</h3>
          </div>
        </div>
        <div class="flex flex-wrap gap-3">
          <button
            class="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all active:scale-95 disabled:opacity-40"
            type="button"
            :disabled="timeSlotsLoading"
            @click="refreshTimeSlots({ force: true })"
          >
            <RefreshCw :size="16" :class="{ 'animate-spin': timeSlotsLoading }" />
            {{ timeSlotsLoading ? '同步中...' : '同步云端' }}
          </button>
          <button class="flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-primary text-primary text-sm font-bold hover:bg-primary/5 transition-all active:scale-95" type="button" @click="addSlot">
            <Plus :size="16" />
            添加节次
          </button>
        </div>
      </div>
      
      <div v-if="timeSlotsError" class="p-4 rounded-xl bg-rose-50 border border-rose-100 flex items-center gap-3 text-rose-600">
        <AlertTriangle :size="18" />
        <p class="text-sm font-medium">{{ timeSlotsError }}</p>
      </div>

      <div class="border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
        <div class="overflow-x-auto custom-scrollbar">
          <table class="min-w-full text-sm">
            <thead class="bg-slate-50 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th class="py-4 px-6 text-left w-24">节次</th>
                <th class="py-4 px-6 text-left w-32">开始时间</th>
                <th class="py-4 px-6 text-left w-32">结束时间</th>
                <th class="py-4 px-6 text-left">时长</th>
                <th class="py-4 px-6 text-left">标签名称</th>
                <th class="py-4 px-6 text-left w-32">状态</th>
                <th class="py-4 px-6 text-right w-48">操作</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-50">
              <tr
                v-for="row in visibleTimeSlotRows"
                :key="row.id || row.tempKey"
                class="group transition-colors"
                :class="[
                  getRowStatusMeta(row).tone === 'error' ? 'bg-rose-50/30' : 'bg-white hover:bg-slate-50/50',
                ]"
              >
                <td class="py-3 px-6">
                  <input
                    v-model.number="row.periodOrder"
                    type="number"
                    min="1"
                    class="w-16 px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold focus:border-primary outline-none transition-all"
                  />
                </td>
                <td class="py-3 px-6">
                  <input
                    v-model="row.startTime"
                    type="time"
                    class="px-3 py-2 rounded-xl border border-slate-200 text-sm focus:border-primary outline-none transition-all"
                  />
                </td>
                <td class="py-3 px-6">
                  <input
                    v-model="row.endTime"
                    type="time"
                    class="px-3 py-2 rounded-xl border border-slate-200 text-sm focus:border-primary outline-none transition-all"
                  />
                </td>
                <td class="py-3 px-6 text-slate-500 font-medium">{{ formatDuration(row.startTime, row.endTime) }}</td>
                <td class="py-3 px-6">
                  <input
                    v-model="row.label"
                    type="text"
                    placeholder="输入节次名"
                    class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:border-primary outline-none transition-all"
                  />
                </td>
                <td class="py-3 px-6">
                  <span
                    class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider"
                    :class="statusToneClass[getRowStatusMeta(row).tone]"
                  >
                    <Check v-if="getRowStatusMeta(row).tone === 'success'" :size="10" />
                    <AlertTriangle v-else-if="getRowStatusMeta(row).tone === 'error'" :size="10" />
                    {{ getRowStatusMeta(row).message }}
                  </span>
                </td>
                <td class="py-3 px-6">
                  <div class="flex items-center justify-end gap-2">
                    <button
                      class="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-primary text-white text-[11px] font-bold shadow-md shadow-primary/10 hover:bg-primary-dark transition active:scale-95 disabled:opacity-40"
                      type="button"
                      :disabled="row.saving || timeSlotsLoading"
                      @click="handleSaveRow(row)"
                    >
                      <Save :size="12" />
                      {{ row.saving ? '保存中' : '保存' }}
                    </button>
                    <button
                      class="p-2 rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 transition active:scale-95"
                      type="button"
                      title="重置"
                      @click="handleResetRow(row)"
                    >
                      <RotateCcw :size="14" />
                    </button>
                    <button
                      class="p-2 rounded-xl bg-rose-50 text-rose-500 hover:bg-rose-100 transition active:scale-95 disabled:opacity-40"
                      type="button"
                      title="删除"
                      :disabled="row.deleting"
                      @click="handleDeleteRow(row)"
                    >
                      <Trash2 :size="14" />
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="visibleTimeSlotRows.length === 0">
                <td colspan="7" class="py-12 text-center">
                  <div class="flex flex-col items-center gap-2 text-slate-300">
                    <Clock :size="48" class="opacity-20" />
                    <p class="text-sm font-medium">暂无节次，请点击“添加节次”开始配置。</p>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="space-y-3">
        <button
          class="w-full flex items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 px-4 py-3 text-sm font-bold text-slate-500 hover:border-primary hover:text-primary hover:bg-primary/5 transition-all"
          type="button"
          @click="showImportPanel = !showImportPanel"
        >
          <Upload :size="18" />
          {{ showImportPanel ? '收起批量导入' : '通过文本批量导入节次' }}
          <ChevronDown v-if="!showImportPanel" :size="16" />
          <ChevronUp v-else :size="16" />
        </button>
        
        <Transition name="fade">
          <div
            v-if="showImportPanel"
            class="rounded-3xl border border-dashed border-slate-200 bg-slate-50/50 p-6 space-y-6 animate-in slide-in-from-top-2 duration-300"
          >
            <div class="flex items-start gap-4 p-4 rounded-2xl bg-white/80 border border-slate-100 shadow-sm">
              <div class="w-10 h-10 rounded-xl bg-blue-50 text-blue-500 flex items-center justify-center shrink-0">
                <Info :size="20" />
              </div>
              <div class="space-y-1">
                <p class="text-sm font-bold text-slate-800">导入规则</p>
                <p class="text-xs text-slate-500 leading-relaxed">
                  每行使用“序号 + 空格 + HH:MM-HH:MM + 描述”格式，例如：
                  <code class="ml-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">5 14:00-14:45 晚自习</code>
                </p>
              </div>
            </div>

            <div class="relative group">
              <textarea
                v-model="importText"
                rows="5"
                class="w-full rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm leading-relaxed focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all placeholder:text-slate-300"
                placeholder="在此粘贴节次文本..."
              ></textarea>
              <button 
                class="absolute top-4 right-4 text-[10px] font-bold text-primary hover:underline" 
                type="button" 
                @click="fillImportSample"
              >
                填入示例
              </button>
            </div>

            <div v-if="importPreviewRows.length" class="space-y-3">
              <div class="flex items-center justify-between">
                <p class="text-xs font-bold text-slate-400 uppercase">数据预览 ({{ validImportRows.length }}/{{ importPreviewRows.length }})</p>
                <button class="text-xs font-bold text-rose-500 flex items-center gap-1" type="button" @click="importText = ''">
                  <Trash2 :size="12" /> 清空
                </button>
              </div>
              <div class="max-h-48 overflow-y-auto rounded-2xl border border-slate-100 bg-white">
                <table class="min-w-full text-xs">
                  <thead class="bg-slate-50 text-slate-400 sticky top-0">
                    <tr>
                      <th class="py-2.5 px-4 text-left font-bold w-12">#</th>
                      <th class="py-2.5 px-4 text-left font-bold">内容</th>
                      <th class="py-2.5 px-4 text-right font-bold">状态</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-50">
                    <tr v-for="row in importPreviewRows" :key="row.line" class="group">
                      <td class="py-2.5 px-4 text-slate-400 font-mono">{{ row.line }}</td>
                      <td class="py-2.5 px-4 font-mono text-slate-700">{{ row.raw }}</td>
                      <td class="py-2.5 px-4 text-right">
                        <span
                          class="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold"
                          :class="row.error ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'"
                        >
                          {{ row.error || '就绪' }}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <button
              class="w-full py-4 rounded-2xl bg-primary text-white font-bold text-sm shadow-xl shadow-primary/20 hover:bg-primary-dark transition active:scale-95 disabled:opacity-40 flex items-center justify-center gap-2"
              type="button"
              :disabled="isImporting || validImportRows.length === 0"
              @click="handleApplyImport"
            >
              <Save :size="18" v-if="!isImporting" />
              <RefreshCw :size="18" class="animate-spin" v-else />
              {{ isImporting ? '正在导入数据...' : '执行批量导入' }}
            </button>
          </div>
        </Transition>
      </div>
    </div>

    <div class="glass-card p-6 space-y-6">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-500 flex items-center justify-center">
            <Tag :size="20" />
          </div>
          <div>
            <p class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Tag Templates</p>
            <h3 class="text-xl font-bold text-slate-800">自定义标签库</h3>
          </div>
        </div>
        <button
          class="flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-primary text-primary text-xs font-bold hover:bg-primary/5 transition-all active:scale-95"
          type="button"
          @click="showTagCreate = true"
        >
          <Plus :size="14" />
          新建模板
        </button>
      </div>

      <div class="flex items-start gap-2 p-3 bg-amber-50/50 rounded-xl border border-amber-100/50">
        <div class="mt-0.5 text-amber-500">
          <Info :size="14" />
        </div>
        <p class="text-xs text-amber-600 font-medium">提示：自定义标签不支持 Bark 推送</p>
      </div>
      
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
        <div
          v-for="tag in tagTemplates"
          :key="tag.id"
          class="flex items-center gap-4 border border-slate-100 rounded-2xl px-5 py-4 hover:shadow-lg hover:shadow-slate-100 transition-all bg-white group"
        >
          <div
            class="w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner shrink-0"
            :class="{
              'bg-blue-50 text-blue-600': tag.type === 'normal' || tag.type === 'blue',
              'bg-amber-50 text-amber-600': tag.type === 'warning' || tag.type === 'amber',
              'bg-rose-50 text-rose-600': tag.type === 'danger' || tag.type === 'rose',
              'bg-emerald-50 text-emerald-600': tag.type === 'emerald',
              'bg-violet-50 text-violet-600': tag.type === 'violet',
              'bg-indigo-50 text-indigo-600': tag.type === 'indigo',
              'bg-slate-100 text-slate-700': tag.type === 'slate',
            }"
          >
            <Tag :size="20" />
          </div>
          <div class="flex-1 min-w-0 space-y-2">
            <div class="flex items-center gap-2">
              <input
                v-model="tagEditBuffer[tag.id]"
                @blur="handleUpdateTagTemplateLabel(tag.id)"
                type="text"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold focus:border-primary outline-none transition-all"
              />
              <button
                class="p-2 rounded-xl bg-rose-50 text-rose-500 opacity-0 group-hover:opacity-100 hover:bg-rose-100 transition-all active:scale-95"
                type="button"
                title="删除标签"
                @click="handleRemoveTagTemplateWithConfirm(tag.id)"
              >
                <Trash2 :size="16" />
              </button>
            </div>
            <div class="flex flex-wrap gap-2">
              <button 
                v-for="color in ['blue', 'amber', 'rose', 'emerald', 'violet', 'indigo', 'slate']"
                :key="color"
                @click="handleUpdateTagTemplateType(tag.id, color)"
                class="w-5 h-5 rounded-full border-2 transition-all hover:scale-125"
                :class="[
                  tag.type === color ? 'border-slate-800 scale-110' : 'border-white shadow-sm',
                  color === 'blue' ? 'bg-blue-400' : 
                  color === 'amber' ? 'bg-amber-400' : 
                  color === 'rose' ? 'bg-rose-400' : 
                  color === 'emerald' ? 'bg-emerald-400' : 
                  color === 'violet' ? 'bg-violet-400' : 
                  color === 'indigo' ? 'bg-indigo-400' : 'bg-slate-400'
                ]"
              ></button>
            </div>
          </div>
        </div>
        
        <Transition name="fade">
          <div
            v-if="showTagCreate"
            class="border border-dashed border-primary rounded-2xl px-5 py-4 bg-primary/5 flex flex-col gap-4 animate-in zoom-in-95 duration-200"
          >
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-primary uppercase">新建标签模板</span>
              <button @click="handleCancelCreateTagTemplate" class="text-slate-400 hover:text-slate-600">
                <X :size="16" />
              </button>
            </div>
            <div class="space-y-3">
              <div class="flex flex-wrap gap-2">
                <button 
                  v-for="color in ['blue', 'amber', 'rose', 'emerald', 'violet', 'indigo', 'slate']"
                  :key="color"
                  @click="newTagTemplate.type = color"
                  class="w-6 h-6 rounded-full border-2 transition-all hover:scale-110"
                  :class="[
                    newTagTemplate.type === color ? 'border-slate-800 scale-110' : 'border-white shadow-sm',
                    color === 'blue' ? 'bg-blue-400' : 
                    color === 'amber' ? 'bg-amber-400' : 
                    color === 'rose' ? 'bg-rose-400' : 
                    color === 'emerald' ? 'bg-emerald-400' : 
                    color === 'violet' ? 'bg-violet-400' : 
                    color === 'indigo' ? 'bg-indigo-400' : 'bg-slate-400'
                  ]"
                ></button>
              </div>
              <div class="flex gap-2">
                <input
                  v-model="newTagTemplate.label"
                  type="text"
                  placeholder="标签名称..."
                  class="flex-1 px-4 py-2 rounded-xl border border-slate-200 text-sm focus:border-primary outline-none transition-all"
                  @keyup.enter="handleCreateTagTemplate"
                />
                <button
                  class="px-6 py-2 rounded-xl bg-primary text-white text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary-dark transition active:scale-95 disabled:opacity-40"
                  type="button"
                  :disabled="!newTagTemplate.label.trim()"
                  @click="handleCreateTagTemplate"
                >
                  添加
                </button>
              </div>
            </div>
          </div>
        </Transition>
      </div>
    </div>

    <div class="glass-card p-6 space-y-6">
      <div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
            <Bell :size="20" />
          </div>
          <div>
            <p class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Push Notifications</p>
            <h3 class="text-xl font-bold text-slate-800">Bark 推送配置</h3>
          </div>
        </div>
        <div class="flex flex-col gap-2 md:items-end">
          <button
            class="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary-dark transition active:scale-95 disabled:opacity-50"
            type="button"
            :disabled="barkBusy"
            @click="saveBark"
          >
            <Save :size="18" v-if="!barkMeta.saving" />
            <RefreshCw :size="18" class="animate-spin" v-else />
            {{ barkMeta.saving ? '保存中...' : '保存推送配置' }}
          </button>
          <p v-if="barkUpdatedText" class="text-[10px] font-bold text-slate-400">最近同步：{{ barkUpdatedText }}</p>
        </div>
      </div>

      <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex flex-wrap items-center gap-4">
        <span
          class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider"
          :class="statusToneClass[barkStatusMeta.tone] || 'bg-slate-100 text-slate-500'"
        >
          <Check v-if="barkStatusMeta.tone === 'success'" :size="12" />
          <AlertTriangle v-else-if="barkStatusMeta.tone === 'error' || barkStatusMeta.tone === 'warning'" :size="12" />
          {{ barkStatusMeta.text }}
        </span>
        <span v-if="barkMeta.error" class="text-xs text-rose-500 font-medium">{{ barkMeta.error }}</span>
      </div>

      <div class="flex flex-col gap-6">
        <label class="flex items-center gap-3 cursor-pointer group w-fit">
          <div 
            class="w-12 h-6 rounded-full relative transition-colors duration-200"
            :class="barkForm.enabled ? 'bg-primary' : 'bg-slate-200'"
          >
            <div 
              class="absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform duration-200"
              :class="barkForm.enabled ? 'translate-x-6' : 'translate-x-0'"
            ></div>
            <input
              type="checkbox"
              v-model="barkForm.enabled"
              class="absolute inset-0 opacity-0 cursor-pointer"
              :disabled="barkMeta.loading"
            />
          </div>
          <span class="text-sm font-bold text-slate-700 group-hover:text-primary transition-colors">启用 Bark 实时推送</span>
        </label>

        <div class="grid gap-6 md:grid-cols-2">
          <div class="space-y-2">
            <label class="text-sm font-semibold text-slate-600 flex items-center gap-2">
              <Smartphone :size="16" /> Bark Key
            </label>
            <input
              v-model="barkForm.barkKey"
              type="text"
              placeholder="从 Bark App 获取 Key"
              class="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all disabled:bg-slate-50"
              :disabled="barkMeta.loading"
            />
          </div>
          <div class="space-y-2">
            <label class="text-sm font-semibold text-slate-600 flex items-center gap-2">
              <Clock :size="16" /> 提前提醒（分钟）
            </label>
            <input
              v-model.number="barkForm.remindMinutesBefore"
              type="number"
              min="5"
              class="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all disabled:bg-slate-50"
              :disabled="barkMeta.loading"
            />
          </div>
        </div>

        <div class="flex gap-4 pt-2">
          <button
            class="flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl bg-slate-100 text-slate-600 text-sm font-bold hover:bg-slate-200 transition active:scale-95 disabled:opacity-50"
            type="button"
            :disabled="barkTesting || barkBusy"
            @click="testPush"
          >
            <Send :size="18" v-if="!barkTesting" />
            <RefreshCw :size="18" class="animate-spin" v-else />
            {{ barkTesting ? '正在发送测试...' : '发送测试推送' }}
          </button>
          <button
            class="flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl bg-emerald-50 text-emerald-600 text-sm font-bold hover:bg-emerald-100 transition active:scale-95 disabled:opacity-50"
            type="button"
            :disabled="barkBusy"
            @click="appStore.runReminderScan(); feedbackStore.info('已重新扫描即将推送的课程');"
          >
            <RotateCcw :size="18" />
            手动扫描课程
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
