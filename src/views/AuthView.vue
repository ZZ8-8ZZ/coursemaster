<script setup>
import { ref, reactive, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAppStore } from '../stores/appStore';
import { useFeedbackStore } from '../stores/feedbackStore';
import { 
  Book, 
  ShieldCheck, 
  Bell, 
  Tag, 
  User, 
  Fingerprint, 
  Lock, 
  Eye, 
  EyeOff, 
  Link, 
  ChevronLeft, 
  Mail,
  Loader2,
  LogIn,
  UserPlus
} from 'lucide-vue-next';

const userAgreementUrl = import.meta.env.VITE_USER_AGREEMENT_URL ?? '#';
const privacyPolicyUrl = import.meta.env.VITE_PRIVACY_POLICY_URL ?? '#';

const router = useRouter();
const appStore = useAppStore();
const feedbackStore = useFeedbackStore();

const mode = ref('login');
const loginForm = reactive({ username: '', password: '' });
const registerForm = reactive({ email: '', password: '', username: '', displayName: '' });
const forgotForm = reactive({ email: '', code: '', newPassword: '' });
const loginLoading = ref(false);
const registerLoading = ref(false);
const forgotLoading = ref(false);
const showPassword = ref(false);
const forgotShowPassword = ref(false);
const currentView = ref('form');
const mounted = ref(false);
const forgotStep = ref(1);
const forgotCountdown = ref(0);
let countdownTimer = null;

const currentUsername = computed({
  get: () => mode.value === 'login' ? loginForm.username : registerForm.username,
  set: (v) => {
    if (mode.value === 'login') loginForm.username = v;
    else registerForm.username = v;
  },
});

const currentPassword = computed({
  get: () => mode.value === 'login' ? loginForm.password : registerForm.password,
  set: (v) => {
    if (mode.value === 'login') loginForm.password = v;
    else registerForm.password = v;
  },
});

const formTitle = computed(() => {
  if (currentView.value === 'forgot') return forgotStep.value === 1 ? '找回密码' : '重置密码';
  if (currentView.value === 'verify_sent') return '验证邮件已发送';
  return mode.value === 'login' ? '欢迎回来' : '创建新账户';
});

const formSubtitle = computed(() => {
  if (currentView.value === 'forgot') return forgotStep.value === 1 ? '输入注册时的邮箱地址' : '输入验证码并设置新密码';
  if (currentView.value === 'verify_sent') return '请检查您的收件箱以激活账户';
  return mode.value === 'login' ? '登录以管理你的课程表' : '注册后即可开始使用';
});

onMounted(() => {
  setTimeout(() => { mounted.value = true; }, 50);

  // 处理从验证失败页面点击“重新注册”跳转回来的情况
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('mode') === 'register') {
    mode.value = 'register';
  }
});

const resetAuthStatus = () => {
  appStore.authStatus = { error: '', success: '' };
};

const safeTrim = (value) => value?.trim() ?? '';
const clearSensitiveFields = () => {
  loginForm.password = '';
  registerForm.password = '';
  forgotForm.newPassword = '';
};

const toggleMode = () => {
  mode.value = mode.value === 'login' ? 'register' : 'login';
  resetAuthStatus();
  clearSensitiveFields();
  showPassword.value = false;
};

const goToForgot = () => {
  currentView.value = 'forgot';
  forgotStep.value = 1;
  resetAuthStatus();
};

const backToLogin = () => {
  currentView.value = 'form';
  mode.value = 'login';
  forgotStep.value = 1;
  resetAuthStatus();
  clearSensitiveFields();
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
    forgotCountdown.value = 0;
  }
};

const handleLogin = async () => {
  const username = safeTrim(loginForm.username);
  if (!username || !loginForm.password) {
    feedbackStore.error('请输入用户名与密码');
    return;
  }
  if (loginLoading.value) return;

  loginLoading.value = true;
  try {
    const success = await appStore.loginUser({ username, password: loginForm.password });
    if (success) {
      feedbackStore.success('登录成功');
      router.push('/dashboard');
    } else {
      feedbackStore.error(appStore.authStatus.error || '登录失败，请检查账户信息');
    }
  } catch (error) {
    feedbackStore.error(error?.message || '登录失败，请稍后再试');
  } finally {
    loginLoading.value = false;
    loginForm.password = '';
  }
};

const handleRegister = async () => {
  const email = safeTrim(registerForm.email);

  if (!email) {
    feedbackStore.error('请输入邮箱地址');
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    feedbackStore.error('请输入有效的邮箱地址');
    return;
  }
  if (!registerForm.password || registerForm.password.length < 6) {
    feedbackStore.error('密码至少 6 位');
    return;
  }
  if (registerLoading.value) return;

  registerLoading.value = true;
  try {
    const redirectUrl = window.location.origin + '/verify-success.html';
    const success = await appStore.registerUser({
      email,
      password: registerForm.password,
      redirect: redirectUrl,
    });
    if (success) {
      feedbackStore.success(appStore.authStatus.success || '注册成功，请查收邮件验证');
      currentView.value = 'verify_sent';
    } else {
      feedbackStore.error(appStore.authStatus.error || '注册失败，请稍后重试');
    }
  } catch (error) {
    feedbackStore.error(error?.message || '注册失败，请稍后再试');
  } finally {
    registerLoading.value = false;
    registerForm.password = '';
  }
};

const handleSsoLogin = () => {
  appStore.redirectToSso();
};

const startCountdown = () => {
  forgotCountdown.value = 60;
  countdownTimer = setInterval(() => {
    forgotCountdown.value--;
    if (forgotCountdown.value <= 0) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }, 1000);
};

const handleSendCode = async () => {
  const email = safeTrim(forgotForm.email);
  if (!email) {
    feedbackStore.error('请输入邮箱地址');
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    feedbackStore.error('请输入有效的邮箱地址');
    return;
  }
  if (forgotLoading.value || forgotCountdown.value > 0) return;

  forgotLoading.value = true;
  try {
    await appStore.sendForgotPasswordCode(email);
    feedbackStore.success('验证码已发送至您的邮箱');
    forgotStep.value = 2;
    startCountdown();
  } catch (error) {
    // 处理邮箱不存在的情况，根据 API 定义 404 为邮箱未注册
    const errorMessage = error?.message || '发送验证码失败，请稍后重试';
    feedbackStore.error(errorMessage);
  } finally {
    forgotLoading.value = false;
  }
};

const handleResetPassword = async () => {
  const email = safeTrim(forgotForm.email);
  const code = safeTrim(forgotForm.code);
  const newPassword = forgotForm.newPassword;

  if (!code) {
    feedbackStore.error('请输入验证码');
    return;
  }
  if (!newPassword || newPassword.length < 6) {
    feedbackStore.error('新密码至少 6 位');
    return;
  }
  if (forgotLoading.value) return;

  forgotLoading.value = true;
  try {
    await appStore.resetPasswordWithCode({ email, code, newPassword });
    feedbackStore.success('密码重置成功，请使用新密码登录');
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    forgotForm.email = '';
    forgotForm.code = '';
    forgotForm.newPassword = '';
    forgotStep.value = 1;
    backToLogin();
  } catch (error) {
    feedbackStore.error(error?.message || '密码重置失败，请稍后重试');
  } finally {
    forgotLoading.value = false;
  }
};

const handleKeydown = (e) => {
  if (e.key === 'Enter') {
    if (currentView.value === 'form') {
      if (mode.value === 'login') {
        handleLogin();
      } else {
        handleRegister();
      }
    } else if (currentView.value === 'forgot') {
      if (forgotStep.value === 1) {
        handleSendCode();
      } else {
        handleResetPassword();
      }
    }
  }
};
</script>

<template>
  <div
    class="min-h-screen flex items-center justify-center p-3.5 sm:p-6 lg:p-8 relative overflow-hidden"
    @keydown="handleKeydown"
  >
    <div class="absolute inset-0 bg-gradient-to-br from-slate-100 via-blue-50 to-indigo-100"></div>
    <div class="absolute inset-0 overflow-hidden pointer-events-none">
      <div class="absolute -top-40 -right-40 w-80 h-80 bg-primary/10 rounded-full blur-3xl animate-pulse-slow"></div>
      <div class="absolute -bottom-32 -left-32 w-96 h-96 bg-indigo-200/30 rounded-full blur-3xl animate-pulse-slow delay-1000"></div>
      <div class="absolute top-1/3 left-1/4 w-64 h-64 bg-violet-200/20 rounded-full blur-3xl animate-float"></div>
      <div class="absolute bottom-1/4 right-1/3 w-48 h-48 bg-sky-200/20 rounded-full blur-3xl animate-float delay-2000"></div>
    </div>

    <div class="relative z-10 w-full max-w-4xl mx-auto">
      <div
        class="w-full rounded-2xl sm:rounded-3xl overflow-hidden shadow-lg sm:shadow-xl bg-white border border-slate-200/80"
        :class="{ 'animate-slide-up': mounted }"
        style="opacity: 0; animation-fill-mode: forwards"
      >
        <div class="grid md:grid-cols-5 min-h-[500px] md:min-h-[560px]">
          <!-- 左侧信息面板 - 移动端优化 -->
          <div class="md:col-span-2 relative p-6 sm:p-8 lg:p-10 flex flex-col justify-between bg-gradient-to-br from-primary via-indigo-600 to-indigo-700">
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

            <p class="relative text-white/30 text-[10px] sm:text-xs mt-6 md:mt-8">&copy; {{ new Date().getFullYear() }} CourseMaster</p>
          </div>

            <!-- 右侧表单面板 - 移动端优化 -->
          <div class="md:col-span-3 p-8 lg:p-12 flex flex-col justify-center bg-white">
            <!-- 1. 主表单视图 (登录/注册) -->
            <div v-if="currentView === 'form'" class="w-full max-w-sm mx-auto space-y-8">
              <div class="flex items-center justify-between">
                <div class="space-y-1">
                  <h3 class="text-2xl font-bold text-slate-800">{{ formTitle }}</h3>
                  <p class="text-sm text-slate-400 font-medium">{{ formSubtitle }}</p>
                </div>
                <button
                  type="button"
                  class="text-xs text-primary hover:text-primary/80 font-bold transition-colors px-3 py-1.5 rounded-xl hover:bg-primary/5 border border-slate-200 hover:border-primary/30"
                  @click="toggleMode"
                >
                  {{ mode === 'login' ? '去注册' : '去登录' }}
                </button>
              </div>

              <div class="space-y-5">
                <!-- 注册特有字段：邮箱 -->
                <div v-if="mode === 'register'" class="space-y-2">
                  <label class="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider">邮箱地址</label>
                  <div class="relative mt-1.5 sm:mt-2">
                    <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <Mail :size="18" class="text-slate-300" />
                    </div>
                    <input
                      v-model="registerForm.email"
                      type="email"
                      autocomplete="email"
                      class="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-300 text-base sm:text-sm focus:outline-none focus:border-primary/60 focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all"
                      placeholder="您的常用邮箱 (必填)"
                    />
                  </div>
                </div>

                <div v-if="mode === 'login'">
                  <label class="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    用户名 / 邮箱
                  </label>
                  <div class="relative mt-1.5 sm:mt-2">
                    <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <svg class="w-4 h-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                      </svg>
                    </div>
                    <input
                      v-model="currentUsername"
                      type="text"
                      autocomplete="username"
                      class="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-300 text-base sm:text-sm focus:outline-none focus:border-primary/60 focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all"
                      placeholder="输入用户名或邮箱"
                    />
                  </div>
                </div>

                <div>
                  <label class="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider">密码</label>
                  <div class="relative mt-1.5 sm:mt-2">
                    <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <svg class="w-4 h-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </div>
                    <input
                      v-model="currentPassword"
                      :type="showPassword ? 'text' : 'password'"
                      autocomplete="current-password"
                      class="w-full pl-10 pr-12 py-2.5 sm:py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-300 text-base sm:text-sm focus:outline-none focus:border-primary/60 focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all"
                      :placeholder="mode === 'login' ? '输入密码' : '至少 6 位'"
                    />
                    <button
                      type="button"
                      class="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-300 hover:text-slate-500 transition-colors"
                      @click="showPassword = !showPassword"
                    >
                      <svg v-if="!showPassword" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      <svg v-else class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    </button>
                  </div>
                  <div v-if="mode === 'login'" class="flex justify-end mt-2">
                    <button type="button" class="text-[10px] sm:text-xs text-slate-400 hover:text-primary transition-colors" @click="goToForgot">
                      忘记密码？
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                class="group w-full py-2.5 sm:py-3 rounded-xl bg-primary text-white font-semibold text-sm shadow-lg shadow-primary/25 transition-all hover:bg-primary/90 hover:shadow-primary/40 md:hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                :disabled="mode === 'login' ? loginLoading : registerLoading"
                @click="mode === 'login' ? handleLogin() : handleRegister()"
              >
                <svg
                  v-if="(mode === 'login' && loginLoading) || (mode === 'register' && registerLoading)"
                  class="animate-spin h-4 w-4"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                  <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>{{ mode === 'login' ? (loginLoading ? '正在登录...' : '登录') : (registerLoading ? '正在注册...' : '注册并登录') }}</span>
              </button>

              <div class="relative flex items-center gap-4 my-4 sm:my-6">
                <div class="flex-1 h-px bg-slate-200"></div>
                <span class="text-[10px] sm:text-xs text-slate-300 whitespace-nowrap uppercase tracking-wider">或</span>
                <div class="flex-1 h-px bg-slate-200"></div>
              </div>

              <button
                type="button"
                class="group w-full py-2.5 sm:py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 font-medium text-sm transition-all hover:bg-slate-100 hover:border-slate-300 hover:text-slate-800 md:hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-3"
                @click="handleSsoLogin"
              >
                <svg class="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 group-hover:text-primary transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
                </svg>
                <span class="text-xs sm:text-sm">统一身份认证登录</span>
              </button>

              <p class="text-[10px] sm:text-xs text-slate-300 text-center mt-2 sm:mt-4 px-4">
  登录即表示您同意<a :href="userAgreementUrl" target="_blank" class="text-primary hover:text-primary/80 transition-colors underline underline-offset-4">《用户协议》</a>和<a :href="privacyPolicyUrl" target="_blank" class="text-primary hover:text-primary/80 transition-colors underline underline-offset-4">《隐私政策》</a>
</p>
            </div>

            <!-- 2. 找回密码视图 -->
            <div v-else-if="currentView === 'forgot'" class="space-y-5 sm:space-y-6">
              <div class="flex items-center gap-3">
                <button
                  type="button"
                  class="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all"
                  @click="forgotStep === 1 ? backToLogin() : (forgotStep = 1)"
                >
                  <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <div>
                  <h3 class="text-xl sm:text-2xl font-bold text-slate-800">{{ formTitle }}</h3>
                  <p class="text-xs sm:text-sm text-slate-400 mt-0.5">{{ formSubtitle }}</p>
                </div>
              </div>

              <div v-if="forgotStep === 1" class="space-y-4">
                <div>
                  <label class="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider">邮箱地址</label>
                  <div class="relative mt-1.5 sm:mt-2">
                    <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <svg class="w-4 h-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <input
                      v-model="forgotForm.email"
                      type="email"
                      autocomplete="email"
                      class="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-300 text-base sm:text-sm focus:outline-none focus:border-primary/60 focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all"
                      placeholder="输入注册时的邮箱"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  class="w-full py-2.5 sm:py-3 rounded-xl bg-primary text-white font-semibold text-sm shadow-lg shadow-primary/25 transition-all hover:bg-primary/90 hover:shadow-primary/40 md:hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  :disabled="forgotLoading || forgotCountdown > 0"
                  @click="handleSendCode"
                >
                  <svg
                    v-if="forgotLoading"
                    class="animate-spin h-4 w-4"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>{{ forgotLoading ? '正在发送...' : (forgotCountdown > 0 ? `${forgotCountdown} 秒后重新发送` : '发送验证码') }}</span>
                </button>

                <p class="text-[10px] sm:text-xs text-slate-300 text-center">
                  验证码将发送至您的邮箱，请注意查收
                </p>
              </div>

              <div v-else class="space-y-4">
                <div>
                  <label class="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider">验证码</label>
                  <div class="relative mt-1.5 sm:mt-2">
                    <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <svg class="w-4 h-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </div>
                    <input
                      v-model="forgotForm.code"
                      type="text"
                      maxlength="6"
                      inputmode="numeric"
                      pattern="[0-9]*"
                      class="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-300 text-base sm:text-sm focus:outline-none focus:border-primary/60 focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all tracking-widest"
                      placeholder="输入 6 位验证码"
                    />
                  </div>
                </div>

                <div>
                  <label class="text-[10px] sm:text-xs font-semibold text-slate-400 uppercase tracking-wider">新密码</label>
                  <div class="relative mt-1.5 sm:mt-2">
                    <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                      <svg class="w-4 h-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </div>
                    <input
                      v-model="forgotForm.newPassword"
                      :type="forgotShowPassword ? 'text' : 'password'"
                      autocomplete="new-password"
                      class="w-full pl-10 pr-12 py-2.5 sm:py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-300 text-base sm:text-sm focus:outline-none focus:border-primary/60 focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all"
                      placeholder="至少 6 位"
                    />
                    <button
                      type="button"
                      class="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-300 hover:text-slate-500 transition-colors"
                      @click="forgotShowPassword = !forgotShowPassword"
                    >
                      <svg v-if="!forgotShowPassword" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      <svg v-else class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div class="flex justify-between items-center">
                  <button type="button" class="text-[10px] sm:text-xs text-primary hover:text-primary/80 font-medium transition-colors" @click="handleSendCode" :disabled="forgotCountdown > 0">
                    {{ forgotCountdown > 0 ? `${forgotCountdown} 秒后重新发送` : '重新发送验证码' }}
                  </button>
                </div>

                <button
                  type="button"
                  class="w-full py-2.5 sm:py-3 rounded-xl bg-primary text-white font-semibold text-sm shadow-lg shadow-primary/25 transition-all hover:bg-primary/90 hover:shadow-primary/40 md:hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  :disabled="forgotLoading"
                  @click="handleResetPassword"
                >
                  <svg
                    v-if="forgotLoading"
                    class="animate-spin h-4 w-4"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>{{ forgotLoading ? '正在重置...' : '重置密码' }}</span>
                </button>
              </div>
            </div>

            <!-- 3. 验证邮件发送成功视图 -->
            <div v-else-if="currentView === 'verify_sent'" class="w-full max-w-sm mx-auto space-y-8 text-center">
              <div class="space-y-3">
                <div class="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Mail :size="32" class="text-primary" />
                </div>
                <h3 class="text-2xl font-bold text-slate-800">{{ formTitle }}</h3>
                <p class="text-sm text-slate-400 font-medium leading-relaxed">
                  我们已向 <span class="text-slate-800 font-bold">{{ registerForm.email }}</span> 发送了一封验证邮件。<br/>
                  请点击邮件中的链接以激活您的账户。
                </p>
              </div>

              <div class="space-y-4 pt-4">
                <button
                  type="button"
                  class="w-full py-2.5 sm:py-3 rounded-xl bg-primary text-white font-semibold text-sm shadow-lg shadow-primary/25 transition-all hover:bg-primary/90 hover:shadow-primary/40 md:hover:-translate-y-0.5 active:translate-y-0"
                  @click="backToLogin"
                >
                  返回登录
                </button>
                <p class="text-[10px] sm:text-xs text-slate-300">
                  没收到邮件？请检查垃圾邮件箱或稍后重试
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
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

@keyframes pulse-slow {
  0%, 100% {
    opacity: 0.4;
    transform: scale(1);
  }
  50% {
    opacity: 0.6;
    transform: scale(1.05);
  }
}

@keyframes float {
  0%, 100% {
    transform: translateY(0) translateX(0);
  }
  33% {
    transform: translateY(-15px) translateX(10px);
  }
  66% {
    transform: translateY(8px) translateX(-5px);
  }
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

.delay-1000 {
  animation-delay: 1s;
}

.delay-2000 {
  animation-delay: 2s;
}

input::placeholder {
  color: rgba(148, 163, 184, 0.8);
}

input:-webkit-autofill,
input:-webkit-autofill:hover,
input:-webkit-autofill:focus {
  -webkit-box-shadow: 0 0 0px 1000px #f8fafc inset;
  -webkit-text-fill-color: #1e293b;
  transition: background-color 5000s ease-in-out 0s;
}
</style>
