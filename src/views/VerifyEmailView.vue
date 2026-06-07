<script setup>
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAppStore } from '../stores/appStore';
import { 
  ShieldCheck, 
  Bell, 
  Loader2,
  Book,
  Mail,
  ChevronLeft
} from 'lucide-vue-next';

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();

const loading = ref(true);
const success = ref(false);
const mounted = ref(false);

onMounted(async () => {
  setTimeout(() => { mounted.value = true; }, 50);
  
  const token = route.query.token;
  
  // 如果 URL 中没有 token
  if (!token) {
    // 检查是否是访问的 verify-success.html 别名路径
    if (window.location.pathname.includes('verify-success.html')) {
      loading.value = false;
      success.value = true;
      return;
    }
    
    loading.value = false;
    success.value = false;
    appStore.authStatus.error = '缺少验证令牌';
    return;
  }

  // 如果有 token，则执行验证逻辑
  const result = await appStore.verifyEmail(token);
  success.value = result;
  loading.value = false;
});

const goToLogin = () => {
  router.push('/auth');
};

const goToRegister = () => {
  router.push({ path: '/auth', query: { mode: 'register' } });
};
</script>

<template>
  <div class="min-h-screen flex items-center justify-center p-3.5 sm:p-6 lg:p-8 relative overflow-hidden">
    <div class="absolute inset-0 bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100"></div>
    
    <div class="relative z-10 w-full max-w-md mx-auto">
      <div
        class="w-full rounded-3xl overflow-hidden shadow-xl bg-white border border-slate-200/80 p-8 lg:p-12 text-center"
        :class="{ 'animate-slide-up': mounted }"
        style="opacity: 0; animation-fill-mode: forwards"
      >
        <div class="flex items-center justify-center gap-2.5 mb-8">
          <div class="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/20">
            <Book :size="20" />
          </div>
          <span class="text-slate-800 font-bold text-lg tracking-tight uppercase">CourseMaster</span>
        </div>

        <div v-if="loading" class="space-y-6 py-8">
          <div class="flex justify-center">
            <Loader2 :size="48" class="text-primary animate-spin" />
          </div>
          <div class="space-y-2">
            <h3 class="text-xl font-bold text-slate-800">正在验证您的邮箱</h3>
            <p class="text-sm text-slate-400">请稍候，我们正在处理您的请求...</p>
          </div>
        </div>

        <div v-else class="space-y-6">
          <div v-if="success" class="space-y-6">
            <div class="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-2">
              <ShieldCheck :size="40" class="text-emerald-500" />
            </div>
            <div class="space-y-2">
              <h3 class="text-2xl font-bold text-slate-800">验证成功</h3>
              <p class="text-sm text-slate-400 leading-relaxed">
                您的邮箱已成功验证！<br/>现在可以登录系统管理您的课程了。
              </p>
            </div>
            <button
              type="button"
              class="w-full py-3 rounded-xl bg-primary text-white font-semibold text-sm shadow-lg shadow-primary/25 transition-all hover:bg-primary/90 hover:-translate-y-0.5 active:translate-y-0"
              @click="goToLogin"
            >
              立即登录
            </button>
          </div>

          <div v-else class="space-y-6">
            <div class="w-20 h-20 bg-rose-100 rounded-full flex items-center justify-center mx-auto mb-2">
              <Bell :size="40" class="text-rose-500" />
            </div>
            <div class="space-y-2">
              <h3 class="text-2xl font-bold text-slate-800">验证失败</h3>
              <p class="text-sm text-slate-400 leading-relaxed">
                {{ appStore.authStatus.error || '验证链接可能已失效或过期' }}
              </p>
            </div>
            <div class="space-y-3 pt-4">
              <button
                type="button"
                class="w-full py-3 rounded-xl bg-primary text-white font-semibold text-sm shadow-lg shadow-primary/25 transition-all hover:bg-primary/90 hover:-translate-y-0.5 active:translate-y-0"
                @click="goToLogin"
              >
                返回登录
              </button>
              <button
                type="button"
                class="w-full py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 font-medium text-sm transition-all hover:bg-slate-100"
                @click="goToRegister"
              >
                重新注册
              </button>
            </div>
          </div>
        </div>
      </div>
      
      <p class="text-center text-slate-400 text-xs mt-8">
        &copy; {{ new Date().getFullYear() }} CourseMaster. All rights reserved.
      </p>
    </div>
  </div>
</template>

<style scoped>
@keyframes slide-up {
  from {
    opacity: 0;
    transform: translateY(24px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-slide-up {
  animation: slide-up 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
</style>
