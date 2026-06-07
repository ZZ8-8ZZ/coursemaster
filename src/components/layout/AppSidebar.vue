<script setup>
import { useRoute, useRouter } from 'vue-router';
import { computed, markRaw } from 'vue';
import { useAppStore } from '../../stores/appStore';
import { 
  LayoutDashboard, 
  BookOpen, 
  Bell, 
  Settings, 
  User, 
  Users, 
  Package,
  LogOut
} from 'lucide-vue-next';

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();

const menuItems = computed(() => {
  const items = [
    { label: '仪表盘', to: '/dashboard', icon: markRaw(LayoutDashboard) },
    { label: '课程管理', to: '/courses', icon: markRaw(BookOpen) },
    { label: '通知日志', to: '/notifications', icon: markRaw(Bell) },
    { label: '系统设置', to: '/settings', icon: markRaw(Settings) },
    { label: '个人中心', to: '/profile', icon: markRaw(User) },
  ];

  if (appStore.currentUser?.role === 'admin' || appStore.currentUser?.role === 'super_admin') {
     items.push(
       { label: '用户管理', to: '/admin/users', icon: markRaw(Users) },
       { label: 'App包管理', to: '/admin/app-versions', icon: markRaw(Package) }
     );
   }

  return items;
});

const activePath = computed(() => route.path);

const logout = () => {
  appStore.logout();
  router.push('/auth');
};
</script>

<template>
  <aside class="hidden lg:flex w-72 bg-white/90 backdrop-blur-xl border-r border-white/70 flex-col shadow-glass z-20 sticky top-0 h-screen">
    <div class="px-6 py-6 border-b border-slate-100 flex items-center gap-3">
      <img src="/favicon.ico" alt="Logo" class="w-10 h-10 rounded-xl shrink-0" />
      <div>
        <p class="text-xs uppercase tracking-[0.3em] text-slate-400">CourseMaster</p>
        <p class="text-2xl font-bold text-slate-800 mt-1">智能课表</p>
      </div>
    </div>

    <div class="px-6 py-5 border-b border-slate-100" v-if="appStore.currentUser">
      <p class="text-sm text-slate-500">欢迎回来</p>
      <p class="text-lg font-semibold text-slate-800">{{ appStore.currentUser.displayName }}</p>
      <div class="flex items-center text-xs text-slate-400 mt-1">
        <span>UID：{{ appStore.currentUser.username }}</span>
        <span class="mx-2">|</span>
        <span>自 {{ new Date(appStore.currentUser.createdAt).toLocaleDateString() }} 起使用</span>
      </div>
    </div>

    <nav class="flex-1 overflow-y-auto px-4 py-6 space-y-2">
      <button
        v-for="item in menuItems"
        :key="item.to"
        class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all active:scale-95"
        :class="activePath === item.to
          ? 'bg-primary text-white shadow-lg shadow-primary/20'
          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'"
        @click="router.push(item.to)"
      >
        <component :is="item.icon" :size="20" :stroke-width="activePath === item.to ? 2.5 : 2" />
        <span>{{ item.label }}</span>
      </button>
    </nav>

    <div class="p-6 border-t border-slate-100">
      <button
        class="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-500 hover:border-rose-100 transition-all active:scale-95"
        @click="logout"
      >
        <LogOut :size="18" />
        退出登录
      </button>
    </div>
  </aside>
</template>
