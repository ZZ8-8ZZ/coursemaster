<script setup>
import { computed, ref, onMounted } from 'vue';
import { useAppStore } from '../stores/appStore';
import { useFeedbackStore } from '../stores/feedbackStore';
import { 
  Bell, 
  RefreshCw, 
  RotateCcw, 
  Search, 
  Filter, 
  Info, 
  Send, 
  X, 
  Eye, 
  ArrowRight,
  Clock,
  History
} from 'lucide-vue-next';

const appStore = useAppStore();
const feedbackStore = useFeedbackStore();

const statusFilter = ref('all');
const keyword = ref('');
const showDrawer = ref(false);
const selectedLog = ref(null);
const retryingLogId = ref('');
const isRefreshing = ref(false);

const statusChips = [
  { value: 'all', label: '全部' },
  { value: 'success', label: '成功' },
  { value: 'skipped', label: '跳过' },
  { value: 'error', label: '失败' },
];

const logsMeta = computed(() => appStore.notificationLogsMeta || { loading: false, error: '' });
const logs = computed(() => appStore.notificationLogs || []);

const filteredLogs = computed(() => {
  return logs.value.filter((log) => {
    const statusMatch = statusFilter.value === 'all' || log.status === statusFilter.value;
    const search = keyword.value.trim().toLowerCase();
    const keywordMatch = !search || `${log.courseName || ''} ${log.detail || ''}`.toLowerCase().includes(search);
    return statusMatch && keywordMatch;
  });
});

const statusToneClass = {
  success: 'bg-emerald-50 text-emerald-600',
  skipped: 'bg-amber-50 text-amber-600',
  error: 'bg-rose-50 text-rose-600',
};

const formatDateTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString();
};

const openDetail = (log) => {
  selectedLog.value = log;
  showDrawer.value = true;
};

const closeDrawer = () => {
  showDrawer.value = false;
  selectedLog.value = null;
};

const refreshLogs = async () => {
  isRefreshing.value = true;
  try {
    await appStore.fetchNotificationLogs({ force: true });
    feedbackStore.success('通知日志已刷新');
  } catch (error) {
    feedbackStore.error(error?.message || '刷新通知日志失败');
  } finally {
    isRefreshing.value = false;
  }
};

const handleRetry = async (log) => {
  if (!log) return;
  retryingLogId.value = log.id;
  try {
    const record = await appStore.retryNotification(log.id);
    feedbackStore.success('已重新记录一次通知结果');
    if (showDrawer.value && record) {
      selectedLog.value = record;
    }
  } catch (error) {
    feedbackStore.error(error?.message || '重试失败');
  } finally {
    retryingLogId.value = '';
  }
};

onMounted(() => {
  if (!logsMeta.value.loaded && !logsMeta.value.loading) {
    appStore.fetchNotificationLogs().catch((error) => {
      feedbackStore.error(error?.message || '通知日志加载失败');
    });
  }
  // Ensure courses are loaded to display names
  if (appStore.activeSemester?.id && !appStore.coursesMeta.loadedSemesterId) {
    appStore.fetchCourses({ semesterId: appStore.activeSemester.id }).catch((error) => {
      console.error('加载课程列表失败', error);
    });
  }
});
</script>

<template>
  <section class="space-y-8">
    <div class="glass-card p-6 space-y-6">
      <div class="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <Bell :size="24" />
          </div>
          <div>
            <p class="text-xs font-bold text-slate-400 uppercase tracking-wider">Push Records</p>
            <h2 class="text-2xl font-bold text-slate-900">通知日志中心</h2>
            <p class="text-xs text-slate-400 mt-1">支持状态过滤、关键词检索以及手动重试推送。</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-3">
          <button
            class="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all active:scale-95"
            type="button"
            :class="{ 'opacity-60 cursor-not-allowed': logsMeta.loading || isRefreshing }"
            :disabled="logsMeta.loading || isRefreshing"
            @click="refreshLogs"
          >
            <RefreshCw :size="16" :class="{ 'animate-spin': isRefreshing }" />
            {{ isRefreshing ? '刷新中...' : '刷新日志' }}
          </button>
          <button
            class="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all active:scale-95"
            type="button"
            @click="statusFilter = 'all'; keyword = '';"
          >
            <RotateCcw :size="16" />
            重置筛选
          </button>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <span class="text-xs font-bold text-slate-400 uppercase flex items-center gap-1.5">
          <Filter :size="14" /> 状态过滤：
        </span>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="chip in statusChips"
            :key="chip.value"
            class="px-4 py-1.5 rounded-full text-xs font-bold border transition-all"
            :class="statusFilter === chip.value
              ? 'bg-primary text-white border-primary shadow-md shadow-primary/20'
              : 'text-slate-500 border-slate-200 bg-white hover:border-primary/30'"
            @click="statusFilter = chip.value"
          >
            {{ chip.label }}
          </button>
        </div>
      </div>

      <div class="relative group">
        <Search :size="18" class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-primary transition-colors" />
        <input
          v-model.trim="keyword"
          type="text"
          class="w-full pl-11 pr-24 py-3 rounded-2xl border border-slate-200 bg-white text-sm focus:border-primary focus:ring-4 focus:ring-primary/5 outline-none transition-all"
          placeholder="搜索课程或备注..."
        />
        <span class="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400 bg-slate-50 px-2 py-1 rounded border border-slate-100">ENTER 搜索</span>
      </div>

      <div class="border border-slate-100 rounded-2xl overflow-hidden shadow-sm bg-white">
        <div class="max-h-[50vh] overflow-y-auto custom-scrollbar">
          <table class="min-w-full text-sm table-auto border-collapse">
            <thead class="bg-slate-50 text-[11px] font-bold text-slate-400 uppercase tracking-wider sticky top-0 z-10 border-b border-slate-100">
              <tr>
                <th class="py-4 px-6 text-left">课程名称</th>
                <th class="py-4 px-6 text-left w-24">推送状态</th>
                <th class="py-4 px-6 text-left">执行描述</th>
                <th class="py-4 px-6 text-left w-48">执行时间</th>
                <th class="py-4 px-6 text-right w-44">操作</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-50">
              <tr v-if="logsMeta.loading">
                <td colspan="5" class="py-20 text-center">
                  <div class="flex flex-col items-center gap-3">
                    <RefreshCw :size="32" class="text-primary animate-spin" />
                    <span class="text-sm font-medium text-slate-400">正在同步日志数据...</span>
                  </div>
                </td>
              </tr>
              <tr v-else-if="filteredLogs.length === 0">
                <td colspan="5" class="py-20 text-center">
                  <div class="flex flex-col items-center gap-3 text-slate-300">
                    <History :size="48" class="opacity-20" />
                    <p class="text-sm font-medium">没有找到符合筛选条件的记录</p>
                  </div>
                </td>
              </tr>
              <tr
                v-for="log in filteredLogs"
                :key="log.id"
                class="hover:bg-slate-50/60 transition-colors group"
              >
                <td class="py-4 px-6 font-bold text-slate-800">
                  <div class="truncate max-w-[10rem]" :title="log.courseName">
                    {{ log.courseName || `课程 #${log.courseId ?? '未知'}` }}
                  </div>
                </td>
                <td class="py-4 px-6">
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex whitespace-nowrap" :class="statusToneClass[log.status]">
                    {{ log.status === 'success' ? '成功' : log.status === 'skipped' ? '跳过' : '失败' }}
                  </span>
                </td>
                <td class="py-4 px-6 text-slate-500 text-xs">
                  <div class="truncate max-w-[12rem] lg:max-w-sm" :title="log.detail">
                    {{ log.detail }}
                  </div>
                </td>
                <td class="py-4 px-6 text-slate-400 whitespace-nowrap text-[11px] font-medium">
                  {{ formatDateTime(log.createdAt) }}
                </td>
                <td class="py-4 px-6 text-right">
                  <div class="flex items-center justify-end gap-4">
                    <button 
                      class="flex items-center gap-1.5 text-xs font-bold text-primary hover:text-primary-dark transition-colors whitespace-nowrap shrink-0" 
                      type="button" 
                      @click="openDetail(log)"
                    >
                      <Eye :size="14" /> 详情
                    </button>
                    <button
                      class="flex items-center gap-1.5 text-xs font-bold text-emerald-600 hover:text-emerald-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                      type="button"
                      :disabled="retryingLogId === log.id"
                      @click="handleRetry(log)"
                    >
                      <RefreshCw :size="14" :class="{ 'animate-spin': retryingLogId === log.id }" />
                      {{ retryingLogId === log.id ? '重试中' : '重试' }}
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <Transition name="drawer">
      <div
        v-if="showDrawer && selectedLog"
        class="fixed inset-0 z-40 flex items-end justify-end bg-slate-900/40 backdrop-blur-sm"
        @click.self="closeDrawer"
      >
        <div class="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
          <div class="p-6 border-b border-slate-100 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400">
                <Info :size="20" />
              </div>
              <div>
                <p class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Log Details</p>
                <h3 class="text-xl font-bold text-slate-800">{{ selectedLog.courseName || '未知课程' }}</h3>
              </div>
            </div>
            <button class="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-50 rounded-lg transition" type="button" @click="closeDrawer">
              <X :size="20" />
            </button>
          </div>
          <div class="p-6 space-y-6 flex-1 overflow-y-auto">
            <div class="space-y-2">
              <p class="text-xs font-bold text-slate-400 uppercase">当前状态</p>
              <span class="inline-flex px-3 py-1 rounded-full text-xs font-bold" :class="statusToneClass[selectedLog.status]">
                {{ selectedLog.status === 'success' ? '推送成功' : selectedLog.status === 'skipped' ? '已跳过' : '推送失败' }}
              </span>
            </div>
            <div class="space-y-2">
              <p class="text-xs font-bold text-slate-400 uppercase">执行详情</p>
              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <p class="text-sm text-slate-700 leading-relaxed">{{ selectedLog.detail }}</p>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-6">
              <div class="space-y-2">
                <p class="text-xs font-bold text-slate-400 uppercase flex items-center gap-1.5">
                  <Clock :size="12" /> 创建时间
                </p>
                <p class="text-sm font-semibold text-slate-700">{{ formatDateTime(selectedLog.createdAt) }}</p>
              </div>
              <div class="space-y-2">
                <p class="text-xs font-bold text-slate-400 uppercase flex items-center gap-1.5">
                  <Send :size="12" /> 计划推送
                </p>
                <p class="text-sm font-semibold text-slate-700">{{ formatDateTime(selectedLog.scheduledFor) }}</p>
              </div>
            </div>
            <div class="space-y-2">
              <p class="text-xs font-bold text-slate-400 uppercase">课程编号</p>
              <p class="text-sm font-mono text-slate-500 bg-slate-50 px-3 py-2 rounded-xl inline-block">{{ selectedLog.courseId || '未记录' }}</p>
            </div>
          </div>
          <div class="p-6 border-t border-slate-100 bg-slate-50/50 space-y-3">
            <button
              class="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-primary text-white text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary-dark transition active:scale-95 disabled:opacity-60"
              type="button"
              :disabled="retryingLogId === selectedLog.id"
              @click="handleRetry(selectedLog)"
            >
              <RefreshCw :size="18" :class="{ 'animate-spin': retryingLogId === selectedLog.id }" />
              <span>{{ retryingLogId === selectedLog.id ? '重试中...' : '再次推送该通知' }}</span>
            </button>
            <button class="w-full py-3.5 rounded-2xl bg-white border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 transition active:scale-95" type="button" @click="closeDrawer">
              返回列表
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </section>
</template>

<style scoped>
.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 0.25s ease;
}
.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
}
</style>
