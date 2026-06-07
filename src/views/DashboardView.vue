<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue';
import StatusBadge from '../components/common/StatusBadge.vue';
import { useAppStore } from '../stores/appStore';
import { useFeedbackStore } from '../stores/feedbackStore';
import { 
  Book, 
  Calendar, 
  Tags, 
  Send, 
  Activity, 
  Clock, 
  TrendingUp,
  ChevronRight,
  Bell
} from 'lucide-vue-next';

const appStore = useAppStore();
const feedbackStore = useFeedbackStore();

const stats = computed(() => ({
  courseCount: appStore.courses.length,
  semesterCount: appStore.semesters.length,
  barkReady: appStore.barkSetting.enabled && !!appStore.barkSetting.barkKey,
  reminderCount: appStore.notificationLogs.length,
}));

const tagInsights = computed(() => {
  const base = { normal: 0, warning: 0, danger: 0 };
  const normalizeType = (type) => {
    if (type === 'warning' || type === 'amber') return 'warning';
    if (type === 'danger' || type === 'rose') return 'danger';
    return 'normal';
  };
  appStore.courses.forEach((course) => {
    const key = normalizeType(course.tagType);
    base[key] += 1;
  });
  return base;
});

const latestLogs = computed(() => appStore.notificationLogs.slice(0, 6));

const motivationalQuotes = [
  { text: '千里之行，始于足下。', phase: 'start' },
  { text: '不积跬步，无以至千里。', phase: 'start' },
  { text: '良好的开端是成功的一半。', phase: 'start' },
  { text: '坚持就是胜利，学期任务已过半。', phase: 'middle' },
  { text: '行百里者半九十。', phase: 'middle' },
  { text: '锲而不舍，金石可镂。', phase: 'middle' },
  { text: '逆水行舟，不进则退。', phase: 'middle' },
  { text: '宝剑锋从磨砺出，梅花香自苦寒来。', phase: 'late' },
  { text: '山重水复疑无路，柳暗花明又一村。', phase: 'late' },
  { text: '路漫漫其修远兮，吾将上下而求索。', phase: 'late' },
  { text: '学而时习之，不亦说乎？', phase: 'all' },
  { text: '温故而知新，可以为师矣。', phase: 'all' },
  { text: '书山有路勤为径，学海无涯苦作舟。', phase: 'all' },
  { text: '业精于勤，荒于嬉；行成于思，毁于随。', phase: 'all' },
];

const currentQuoteIndex = ref(0);
let quoteInterval = null;

const motivationalQuote = computed(() => {
  if (!appStore.activeSemester) {
    return motivationalQuotes[currentQuoteIndex.value % motivationalQuotes.length];
  }
  
  const { currentWeek, totalWeeks } = appStore.activeSemester;
  const progress = currentWeek / totalWeeks;
  
  let phase;
  if (progress < 0.3) {
    phase = 'start';
  } else if (progress < 0.7) {
    phase = 'middle';
  } else {
    phase = 'late';
  }
  
  const phaseQuotes = motivationalQuotes.filter(
    (quote) => quote.phase === phase || quote.phase === 'all'
  );
  
  const weekIndex = (currentWeek - 1 + currentQuoteIndex.value) % phaseQuotes.length;
  return phaseQuotes[weekIndex];
});

const rotateQuote = () => {
  currentQuoteIndex.value = (currentQuoteIndex.value + 1) % motivationalQuotes.length;
};

onMounted(() => {
  quoteInterval = setInterval(rotateQuote, 30000);
});

onUnmounted(() => {
  if (quoteInterval) {
    clearInterval(quoteInterval);
  }
});

const handleReminderScan = () => {
  const result = appStore.runReminderScan();
  if (!result || result.length === 0) {
    feedbackStore.info('暂无需要推送的课程');
    return;
  }
  const successCount = result.filter((item) => item.status === 'success').length;
  const skipped = result.filter((item) => item.status !== 'success').length;
  feedbackStore.success(`提醒扫描完成：${successCount} 条成功，${skipped} 条跳过/失败`);
};
</script>

<template>
  <section class="space-y-8">
    <div class="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
      <div class="glass-card p-6 border-l-4 border-primary group hover:shadow-xl transition-all">
        <div class="flex items-center justify-between">
          <p class="text-sm text-slate-500">课程数量</p>
          <Book :size="20" class="text-primary opacity-50 group-hover:opacity-100 transition-opacity" />
        </div>
        <p class="text-3xl font-bold text-slate-800 mt-2">{{ stats.courseCount }}</p>
        <p class="text-xs text-slate-400 mt-2">仅展示当前学期</p>
      </div>
      <div class="glass-card p-6 border-l-4 border-emerald-400 group hover:shadow-xl transition-all">
        <div class="flex items-center justify-between">
          <p class="text-sm text-slate-500">学期数量</p>
          <Calendar :size="20" class="text-emerald-400 opacity-50 group-hover:opacity-100 transition-opacity" />
        </div>
        <p class="text-3xl font-bold text-slate-800 mt-2">{{ stats.semesterCount }}</p>
        <p class="text-xs text-slate-400 mt-2">可在课程管理中切换与新增</p>
      </div>
      <div class="glass-card p-6 border-l-4 border-amber-400 group hover:shadow-xl transition-all">
        <div class="flex items-center justify-between mb-3">
          <p class="text-sm text-slate-500">标签分布</p>
          <Tags :size="20" class="text-amber-400 opacity-50 group-hover:opacity-100 transition-opacity" />
        </div>
        <div class="flex gap-2 flex-wrap">
          <StatusBadge label="上课" tone="normal">{{ tagInsights.normal }}</StatusBadge>
          <StatusBadge label="调课" tone="warning">{{ tagInsights.warning }}</StatusBadge>
          <StatusBadge label="停课" tone="danger">{{ tagInsights.danger }}</StatusBadge>
        </div>
      </div>
      <div class="glass-card p-6 border-l-4 group hover:shadow-xl transition-all" :class="stats.barkReady ? 'border-indigo-500' : 'border-rose-400'">
        <div class="flex items-center justify-between">
          <p class="text-sm text-slate-500">Bark 推送状态</p>
          <Send :size="20" :class="stats.barkReady ? 'text-indigo-500' : 'text-rose-400'" class="opacity-50 group-hover:opacity-100 transition-opacity" />
        </div>
        <p class="text-3xl font-bold" :class="stats.barkReady ? 'text-indigo-600' : 'text-rose-500'">
          {{ stats.barkReady ? '已就绪' : '未配置' }}
        </p>
        <p class="text-xs text-slate-400 mt-2">在设置页可配置 Bark Key</p>
      </div>
    </div>

    <div class="grid gap-6 lg:grid-cols-3">
      <div class="glass-card p-6 lg:col-span-2">
        <div class="flex items-center justify-between mb-6">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400">
              <Activity :size="20" />
            </div>
            <div>
              <p class="text-xs font-bold text-slate-400 uppercase tracking-wider">Reminder Logs</p>
              <h3 class="text-xl font-bold text-slate-800">最近推送记录</h3>
            </div>
          </div>
          <button class="flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-xl bg-primary text-white shadow-lg shadow-primary/20 hover:bg-primary-dark transition active:scale-95" @click="handleReminderScan">
            <Clock :size="16" />
            立即扫描提醒
          </button>
        </div>
        <div class="space-y-3 max-h-[360px] overflow-y-auto pr-2 custom-scrollbar">
          <div v-if="latestLogs.length === 0" class="flex flex-col items-center justify-center py-12 text-slate-300">
            <Bell :size="48" class="opacity-20 mb-2" />
            <p class="text-sm">暂无推送记录</p>
          </div>
          <div
            v-for="log in latestLogs"
            :key="log.id"
            class="group border border-slate-100 rounded-2xl px-4 py-3 flex items-start justify-between hover:bg-slate-50 transition-colors"
          >
            <div>
              <p class="text-sm font-bold text-slate-800">{{ log.courseName }}</p>
              <p class="text-[10px] font-medium text-slate-400 mt-0.5">{{ new Date(log.createdAt).toLocaleString() }}</p>
              <p class="text-xs text-slate-500 mt-1.5 leading-relaxed">{{ log.detail }}</p>
            </div>
            <StatusBadge :tone="log.status === 'success' ? 'success' : log.status === 'skipped' ? 'warning' : 'danger'" :label="log.status.toUpperCase()" />
          </div>
        </div>
      </div>

      <div class="glass-card p-6 flex flex-col min-h-[400px]">
        <div class="flex items-center gap-3 mb-8">
          <div class="w-10 h-10 rounded-xl bg-primary/5 flex items-center justify-center text-primary">
            <TrendingUp :size="20" />
          </div>
          <div>
            <p class="text-xs font-bold text-slate-400 uppercase tracking-wider">Semester Progress</p>
            <h3 class="text-lg font-bold text-slate-800">学期进度</h3>
          </div>
        </div>

        <div v-if="appStore.activeSemester" class="flex-1 flex flex-col">
          <!-- 核心进度展示 -->
          <div class="relative flex items-center justify-center py-6">
            <!-- 环形进度背景装饰 -->
            <svg class="w-32 h-32 transform -rotate-90">
              <circle
                cx="64"
                cy="64"
                r="58"
                stroke="currentColor"
                stroke-width="8"
                fill="transparent"
                class="text-slate-100"
              />
              <circle
                cx="64"
                cy="64"
                r="58"
                stroke="currentColor"
                stroke-width="8"
                fill="transparent"
                :stroke-dasharray="364.4"
                :stroke-dashoffset="364.4 - (364.4 * Math.min(100, (appStore.activeSemester.currentWeek / appStore.activeSemester.totalWeeks) * 100)) / 100"
                stroke-linecap="round"
                class="text-primary transition-all duration-1000 ease-out"
              />
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center">
              <span class="text-3xl font-black text-slate-800">{{ Math.round((appStore.activeSemester.currentWeek / appStore.activeSemester.totalWeeks) * 100) }}%</span>
              <span class="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">已完成</span>
            </div>
          </div>

          <div class="mt-8 space-y-6">
            <div>
              <div class="flex items-center justify-between mb-2">
                <h3 class="text-lg font-bold text-slate-800">{{ appStore.activeSemester.semesterName }}</h3>
                <span class="px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[10px] font-bold">进行中</span>
              </div>
              
              <div class="grid grid-cols-2 gap-4">
                <div class="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <p class="text-[10px] font-bold text-slate-400 uppercase">当前 / Current</p>
                  <p class="text-lg font-bold text-slate-700">第 {{ appStore.activeSemester.currentWeek }} 周</p>
                </div>
                <div class="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                  <p class="text-[10px] font-bold text-slate-400 uppercase">剩余 / Remaining</p>
                  <p class="text-lg font-bold text-slate-700">{{ Math.max(0, appStore.activeSemester.totalWeeks - appStore.activeSemester.currentWeek) }} 周</p>
                </div>
              </div>
            </div>

            <div class="space-y-2">
              <div class="flex items-center justify-between text-[11px] font-bold">
                <span class="text-slate-400">学期进度 / Progress</span>
                <span class="text-primary">{{ appStore.activeSemester.currentWeek }} / {{ appStore.activeSemester.totalWeeks }} 周</span>
              </div>
              <div class="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  class="h-full rounded-full bg-gradient-to-r from-primary to-primary-dark shadow-sm transition-all duration-1000"
                  :style="{ width: `${Math.min(100, (appStore.activeSemester.currentWeek / appStore.activeSemester.totalWeeks) * 100)}%` }"
                ></div>
              </div>
            </div>

            <p class="text-[11px] text-slate-400 leading-relaxed italic text-center">
              “ {{ motivationalQuote.text }}”
            </p>
          </div>
        </div>
        <div v-else class="flex-1 flex flex-col items-center justify-center py-12 text-slate-300">
          <Calendar :size="48" class="opacity-20 mb-2" />
          <p class="text-sm">尚未创建学期</p>
        </div>
      </div>
    </div>
  </section>
</template>
