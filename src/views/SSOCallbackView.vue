<script setup>
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAppStore } from '../stores/appStore';
import { useFeedbackStore } from '../stores/feedbackStore';
import { 
  Book, 
  ShieldCheck, 
  Bell, 
  Tag, 
  Check, 
  X, 
  Loader2,
  ArrowLeft 
} from 'lucide-vue-next';

const router = useRouter();
const appStore = useAppStore();
const feedbackStore = useFeedbackStore();

const status = ref('loading');
const errorMessage = ref('');

onMounted(async () => {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  const error = params.get('error');

  if (error) {
    status.value = 'error';
    errorMessage.value = decodeURIComponent(error);
    return;
  }

  if (!token) {
    status.value = 'error';
    errorMessage.value = '未收到登录令牌，请重试';
    return;
  }

  try {
    const success = await appStore.handleSsoCallback(token);
    if (success) {
      status.value = 'success';
      feedbackStore.success('SSO 登录成功');
      setTimeout(() => {
        router.replace('/dashboard');
      }, 1200);
    } else {
      status.value = 'error';
      errorMessage.value = appStore.authStatus.error || '登录验证失败';
    }
  } catch (e) {
    status.value = 'error';
    errorMessage.value = e?.message || '登录处理异常，请稍后重试';
  }
});

const goToLogin = () => {
  router.replace('/auth');
};
</script>

<template>
  <div class="min-h-screen flex items-center justify-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
    <div class="absolute inset-0 bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100"></div>
    <div class="absolute inset-0 overflow-hidden pointer-events-none">
      <div class="absolute -top-40 -right-40 w-80 h-80 bg-primary/10 rounded-full blur-3xl animate-pulse-slow"></div>
      <div class="absolute -bottom-32 -left-32 w-96 h-96 bg-indigo-200/30 rounded-full blur-3xl animate-pulse-slow delay-1000"></div>
      <div class="absolute top-1/3 left-1/4 w-64 h-64 bg-violet-200/20 rounded-full blur-3xl animate-float"></div>
      <div class="absolute bottom-1/4 right-1/3 w-48 h-48 bg-sky-200/20 rounded-full blur-3xl animate-float delay-2000"></div>
    </div>

    <div class="relative z-10 w-full max-w-4xl mx-auto">
      <div
        class="w-full rounded-3xl overflow-hidden shadow-xl bg-white border border-slate-200/80 animate-slide-up"
      >
        <div class="grid md:grid-cols-5 min-h-[480px]">
          <div class="md:col-span-2 relative p-8 lg:p-10 flex flex-col justify-between bg-gradient-to-br from-primary via-indigo-600 to-indigo-700">
            <div class="absolute inset-0 opacity-10">
              <svg class="w-full h-full" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" stroke-width="0.5"/>
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#grid)" />
              </svg>
            </div>
            <div class="relative">
              <div class="flex items-center gap-2.5 mb-8">
                <div class="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-white text-lg shadow-inner">
                  <Book :size="20" />
                </div>
                <span class="text-white font-bold text-lg tracking-tight uppercase">CourseMaster</span>
              </div>
              <h2 class="text-2xl lg:text-3xl font-bold text-white leading-tight">
                智能课程管理<br/>与推送系统
              </h2>
              <p class="text-sm text-white/70 mt-4 leading-relaxed max-w-xs font-medium">
                支持多学期课表、可视化时间配置、Bark 推送与智能标签管理。
              </p>
            </div>

            <div class="relative space-y-5 mt-8">
              <div class="flex items-start gap-4 group">
                <div class="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0 group-hover:bg-white/20 transition-all duration-300">
                  <ShieldCheck :size="18" class="text-white" />
                </div>
                <div>
                  <p class="text-white text-sm font-bold">多用户隔离</p>
                  <p class="text-white/50 text-[11px] font-medium mt-0.5">数据独立存储，安全可靠</p>
                </div>
              </div>
              <div class="flex items-start gap-4 group">
                <div class="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0 group-hover:bg-white/20 transition-all duration-300">
                  <Bell :size="18" class="text-white" />
                </div>
                <div>
                  <p class="text-white text-sm font-bold">智能推送</p>
                  <p class="text-white/50 text-[11px] font-medium mt-0.5">课前自动提醒，支持 Bark 推送</p>
                </div>
              </div>
              <div class="flex items-start gap-4 group">
                <div class="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0 group-hover:bg-white/20 transition-all duration-300">
                  <Tag :size="18" class="text-white" />
                </div>
                <div>
                  <p class="text-white text-sm font-bold">标签系统</p>
                  <p class="text-white/50 text-[11px] font-medium mt-0.5">自定义课程标签与分色管理</p>
                </div>
              </div>
            </div>

            <p class="relative text-white/30 text-[10px] font-bold mt-8 uppercase tracking-widest">&copy; {{ new Date().getFullYear() }} CourseMaster</p>
          </div>

          <div class="md:col-span-3 p-8 lg:p-12 flex flex-col justify-center bg-white">
            <div v-if="status === 'loading'" class="space-y-6 text-center">
              <div class="flex justify-center">
                <Loader2 :size="48" class="text-primary animate-spin" />
              </div>
              <div>
                <h3 class="text-xl font-bold text-slate-800">正在验证身份</h3>
                <p class="text-sm text-slate-400 mt-2 font-medium">请稍候，正在处理您的登录请求...</p>
              </div>
            </div>

            <div v-else-if="status === 'success'" class="space-y-6 text-center">
              <div class="flex justify-center">
                <div class="w-20 h-20 rounded-3xl bg-emerald-50 text-emerald-500 flex items-center justify-center animate-bounce-in shadow-lg shadow-emerald-100/50">
                  <Check :size="40" />
                </div>
              </div>
              <div>
                <h3 class="text-2xl font-bold text-slate-800">登录成功</h3>
                <p class="text-sm text-slate-400 mt-2 font-medium">身份验证通过，正在为您准备工作台...</p>
              </div>
            </div>

            <div v-else class="space-y-6 text-center">
              <div class="flex justify-center">
                <div class="w-20 h-20 rounded-3xl bg-rose-50 text-rose-500 flex items-center justify-center animate-bounce-in shadow-lg shadow-rose-100/50">
                  <X :size="40" />
                </div>
              </div>
              <div>
                <h3 class="text-2xl font-bold text-slate-800">登录失败</h3>
                <p class="text-sm text-slate-400 mt-2 font-medium leading-relaxed max-w-xs mx-auto">{{ errorMessage }}</p>
              </div>
              <button
                type="button"
                class="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-primary text-white font-bold text-sm shadow-xl shadow-primary/20 transition-all hover:bg-primary-dark active:scale-95"
                @click="goToLogin"
              >
                <ArrowLeft :size="18" />
                返回登录页
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@keyframes slide-up {
  from { opacity: 0; transform: translateY(24px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes pulse-slow {
  0%, 100% { opacity: 0.4; transform: scale(1); }
  50% { opacity: 0.6; transform: scale(1.05); }
}
@keyframes float {
  0%, 100% { transform: translateY(0) translateX(0); }
  33% { transform: translateY(-15px) translateX(10px); }
  66% { transform: translateY(8px) translateX(-5px); }
}
@keyframes bounce-in {
  0% { opacity: 0; transform: scale(0.5); }
  60% { transform: scale(1.1); }
  100% { opacity: 1; transform: scale(1); }
}
.animate-slide-up {
  animation: slide-up 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
.animate-pulse-slow {
  animation: pulse-slow 6s ease-in-out infinite;
}
.animate-float {
  animation: float 12s ease-in-out infinite;
}
.animate-bounce-in {
  animation: bounce-in 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}
.delay-1000 {
  animation-delay: 1s;
}
.delay-2000 {
  animation-delay: 2s;
}
</style>
