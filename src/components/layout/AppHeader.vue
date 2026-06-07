<script setup>
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAppStore } from '../../stores/appStore';

const router = useRouter();
const appStore = useAppStore();
const showMobileMenu = ref(false);

const summaryText = computed(() => {
  if (!appStore.activeSemester) return '当前暂无学期';
  return `第 ${appStore.activeSemester.currentWeek} / ${appStore.activeSemester.totalWeeks} 周`;
});

const navItems = computed(() => {
  const items = [
    { label: '仪表盘', to: '/dashboard' },
    { label: '课程', to: '/courses' },
    { label: '通知日志', to: '/notifications' },
    { label: '设置', to: '/settings' },
    { label: '个人中心', to: '/profile' },
  ];

  if (appStore.currentUser?.role === 'admin' || appStore.currentUser?.role === 'super_admin') {
     items.push(
       { label: '用户管理', to: '/admin/users' },
       { label: 'App包管理', to: '/admin/app-versions' }
     );
   }

  return items;
});

const go = (path) => {
  showMobileMenu.value = false;
  router.push(path);
};
</script>

<template>
  <header class="flex items-center justify-between px-4 md:px-8 h-20 border-b border-white/60 bg-white/70 backdrop-blur-xl sticky top-0 z-10">
    <div>
      <p class="text-xs uppercase tracking-[0.4em] text-slate-400">CourseMaster</p>
      <div class="flex items-center gap-3 mt-1">
        <h1 class="text-xl md:text-2xl font-bold text-slate-800">智能课程仪表盘</h1>
        <span class="px-3 py-1 text-xs rounded-full bg-primary/10 text-primary font-semibold">{{ summaryText }}</span>
      </div>
    </div>

    <!-- <div class="hidden md:flex items-center gap-3">
      <button class="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50" @click="router.push('/settings')">
        时间与推送
      </button>
      <button class="px-4 py-2 rounded-xl bg-primary text-white text-sm font-semibold shadow-lg shadow-primary/30" @click="router.push('/courses')">
        + 添加课程
      </button>
    </div> -->

    <div class="md:hidden">
      <button class="p-2 rounded-xl bg-white/70 border border-white/70" @click="showMobileMenu = !showMobileMenu">
        <span class="text-lg">☰</span>
      </button>
    </div>

    <Transition name="fade">
      <div v-if="showMobileMenu" class="absolute top-full right-4 mt-3 w-56 glass-card p-4 space-y-2 max-h-[calc(100vh-6rem)] overflow-y-auto">
        <button
          v-for="item in navItems"
          :key="item.to"
          class="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-slate-100"
          @click="go(item.to)"
        >
          {{ item.label }}
        </button>
        <button class="w-full text-left px-3 py-2 rounded-lg text-sm text-rose-500 hover:bg-rose-50" @click="appStore.logout(); router.push('/auth');">
          退出登录
        </button>
      </div>
    </Transition>
  </header>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
