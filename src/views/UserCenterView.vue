<script setup>
import { reactive, watch, computed, ref, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { useAppStore } from '../stores/appStore';
import { useFeedbackStore } from '../stores/feedbackStore';
import { getApiKey, refreshApiKey } from '../services/userService';

import { 
  User, 
  Mail, 
  Fingerprint, 
  Calendar, 
  BookOpen, 
  Bell, 
  Key, 
  Eye, 
  EyeOff, 
  AlertTriangle, 
  Edit3, 
  Flag, 
  MapPin, 
  Trash2,
  RefreshCw,
  Copy,
  LogOut,
  Save,
  Lock,
  ShieldCheck
} from 'lucide-vue-next';

const router = useRouter();
const appStore = useAppStore();
const feedbackStore = useFeedbackStore();

const profileForm = reactive({
  displayName: appStore.currentUser?.displayName || '',
  username: appStore.currentUser?.username || '',
  email: appStore.currentUser?.email || '',
});

const emailForm = reactive({
  email: appStore.currentUser?.email || '',
  code: '',
});
const emailStep = ref(1);
const emailCountdown = ref(0);
let emailCountdownTimer = null;

const passwordForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
});

const semesterDrafts = reactive({});

const semesters = computed(() => appStore.semesters);

watch(
  () => appStore.currentUser,
  (user) => {
    if (!user) return;
    profileForm.displayName = user.displayName;
    profileForm.username = user.username;
    profileForm.email = user.email || '';
    emailForm.email = user.email || '';
  },
  { immediate: true }
);

const ensureSemesterDraft = (semester) => {
  if (!semesterDrafts[semester.id]) {
    semesterDrafts[semester.id] = {
      semesterName: semester.semesterName,
      totalWeeks: semester.totalWeeks,
      currentWeek: semester.currentWeek,
      startDate: semester.startDate ? new Date(semester.startDate).toISOString().split('T')[0] : '',
    };
  }
  return semesterDrafts[semester.id];
};

const isUpdatingProfile = ref(false);

const saveProfile = async () => {
  if (isUpdatingProfile.value) return;
  
  isUpdatingProfile.value = true;
  try {
    await appStore.updateProfile({ displayName: profileForm.displayName });
    feedbackStore.success('个人信息已更新');
  } catch (error) {
    feedbackStore.error(error.message || '更新个人信息失败');
  } finally {
    isUpdatingProfile.value = false;
  }
};

const isUpdatingEmail = ref(false);
const isChangingPassword = ref(false);

const startEmailCountdown = () => {
  emailCountdown.value = 60;
  emailCountdownTimer = setInterval(() => {
    emailCountdown.value--;
    if (emailCountdown.value <= 0) {
      clearInterval(emailCountdownTimer);
      emailCountdownTimer = null;
    }
  }, 1000);
};

const handleSendEmailCode = async () => {
  if (!emailForm.email?.trim()) {
    feedbackStore.error('请输入邮箱地址');
    return;
  }
  if (emailForm.email === appStore.currentUser?.email) {
    feedbackStore.info('邮箱未变更');
    return;
  }

  isUpdatingEmail.value = true;
  try {
    await appStore.sendBindEmailCode(emailForm.email);
    feedbackStore.success('验证码已发送至新邮箱');
    emailStep.value = 2;
    emailForm.code = '';
    startEmailCountdown();
  } catch (error) {
    feedbackStore.error(error.message || '发送验证码失败');
  } finally {
    isUpdatingEmail.value = false;
  }
};

const handleVerifyEmailCode = async () => {
  if (!emailForm.code?.trim()) {
    feedbackStore.error('请输入验证码');
    return;
  }

  isUpdatingEmail.value = true;
  try {
    const result = await appStore.verifyBindEmailCode(emailForm.code);
    feedbackStore.success('邮箱变更成功');
    if (emailCountdownTimer) {
      clearInterval(emailCountdownTimer);
      emailCountdownTimer = null;
    }
    emailStep.value = 1;
    emailForm.code = '';
    if (result?.email) {
      emailForm.email = result.email;
      profileForm.email = result.email;
    }
  } catch (error) {
    feedbackStore.error(error.message || '验证码无效或已过期');
  } finally {
    isUpdatingEmail.value = false;
  }
};

const resetEmailStep = () => {
  emailStep.value = 1;
  emailForm.code = '';
  if (emailCountdownTimer) {
    clearInterval(emailCountdownTimer);
    emailCountdownTimer = null;
    emailCountdown.value = 0;
  }
};

const handleChangePassword = async () => {
  if (!passwordForm.oldPassword || !passwordForm.newPassword) {
    feedbackStore.error('请填写完整密码信息');
    return;
  }
  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    feedbackStore.error('两次输入的新密码不一致');
    return;
  }
  if (passwordForm.newPassword.length < 6) {
    feedbackStore.error('新密码至少 6 位');
    return;
  }

  isChangingPassword.value = true;
  try {
    await appStore.changePassword({
      oldPassword: passwordForm.oldPassword,
      newPassword: passwordForm.newPassword,
    });
    feedbackStore.success('密码修改成功');
    passwordForm.oldPassword = '';
    passwordForm.newPassword = '';
    passwordForm.confirmPassword = '';
  } catch (error) {
    feedbackStore.error(error.message || '修改密码失败');
  } finally {
    isChangingPassword.value = false;
  }
};

const saveSemesterDraft = async (semesterId) => {
  const draft = semesterDrafts[semesterId];
  if (!draft) return;
  try {
    await appStore.updateSemester(semesterId, draft);
    feedbackStore.success('学期信息已更新');
  } catch (error) {
    feedbackStore.error(error?.message || '学期更新失败');
  }
};

const deleteSemester = async (semesterId) => {
  if (semesters.value.length <= 1) {
    feedbackStore.error('至少需要保留一个学期');
    return;
  }
  
  const target = semesters.value.find(s => s.id === semesterId);
  const confirmMsg = target 
    ? `确定要删除学期「${target.semesterName}」吗？该操作将同时删除该学期下的所有课程，且不可恢复。`
    : '确定要删除该学期吗？该操作将同时删除该学期下的所有课程，且不可恢复。';
    
  if (!window.confirm(confirmMsg)) {
    return;
  }

  try {
    await appStore.removeSemester(semesterId);
    delete semesterDrafts[semesterId];
    feedbackStore.success('学期已删除');
  } catch (error) {
    feedbackStore.error(error?.message || '删除学期失败');
  }
};

const apiKey = ref('');
const showApiKey = ref(false);
const loadingApiKey = ref(false);

const fetchApiKey = async () => {
  loadingApiKey.value = true;
  try {
    const data = await getApiKey();
    apiKey.value = data.apiKey || '';
  } catch (error) {
    console.error('获取 API Key 失败:', error);
  } finally {
    loadingApiKey.value = false;
  }
};

const handleRefreshApiKey = async () => {
  if (!window.confirm('确定要刷新 API Key 吗？旧的 API Key 将立即失效。')) return;
  
  loadingApiKey.value = true;
  try {
    const data = await refreshApiKey();
    apiKey.value = data.apiKey;
    feedbackStore.success('API Key 已刷新');
  } catch (error) {
    feedbackStore.error(error?.message || '刷新 API Key 失败');
  } finally {
    loadingApiKey.value = false;
  }
};

const handleCopyApiKey = () => {
  if (!apiKey.value) return;
  navigator.clipboard.writeText(apiKey.value);
  feedbackStore.success('API Key 已复制到剪贴板');
};

onMounted(() => {
  fetchApiKey();
});

onBeforeUnmount(() => {
  if (emailCountdownTimer) {
    clearInterval(emailCountdownTimer);
    emailCountdownTimer = null;
  }
});
</script>

<template>
  <section class="space-y-8">
    <div class="glass-card overflow-hidden">
      <div class="h-24 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent"></div>
      <div class="px-6 pb-6 -mt-12">
        <div class="flex flex-col md:flex-row md:items-end gap-4 md:gap-6">
          <div class="w-24 h-24 rounded-3xl bg-white p-1.5 shadow-xl shadow-primary/10">
            <div class="w-full h-full rounded-[20px] bg-gradient-to-br from-primary to-primary-dark text-white flex items-center justify-center text-3xl font-bold shadow-inner">
              {{ profileForm.displayName?.slice(0, 1) || 'U' }}
            </div>
          </div>
          <div class="flex-1 pb-1">
            <h3 class="text-2xl font-bold text-slate-800 flex items-center gap-2">
              {{ profileForm.displayName || '未命名用户' }}
              <span class="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-wider">PRO</span>
            </h3>
            <div class="flex flex-wrap gap-x-4 gap-y-1 mt-2">
              <div class="flex items-center gap-1.5 text-xs text-slate-500">
                <Fingerprint :size="14" class="opacity-70" />
                <span>{{ profileForm.username }}</span>
              </div>
              <div class="flex items-center gap-1.5 text-xs text-slate-500">
                <Mail :size="14" class="opacity-70" />
                <span>{{ profileForm.email }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="grid gap-4 mt-8 grid-cols-1 sm:grid-cols-3">
          <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 group hover:bg-white hover:shadow-md transition-all">
            <div class="flex items-center gap-3 mb-2">
              <div class="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                <Calendar :size="16" />
              </div>
              <p class="text-xs font-medium text-slate-500">已创建学期</p>
            </div>
            <p class="text-2xl font-bold text-slate-800 ml-11">{{ appStore.semesters.length }}</p>
          </div>
          <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 group hover:bg-white hover:shadow-md transition-all">
            <div class="flex items-center gap-3 mb-2">
              <div class="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center">
                <BookOpen :size="16" />
              </div>
              <p class="text-xs font-medium text-slate-500">当前学期课程</p>
            </div>
            <p class="text-2xl font-bold text-slate-800 ml-11">{{ appStore.courses.length }}</p>
          </div>
          <div class="p-4 rounded-2xl bg-slate-50 border border-slate-100 group hover:bg-white hover:shadow-md transition-all">
            <div class="flex items-center gap-3 mb-2">
              <div class="w-8 h-8 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center">
                <Bell :size="16" />
              </div>
              <p class="text-xs font-medium text-slate-500">提醒日志</p>
            </div>
            <p class="text-2xl font-bold text-slate-800 ml-11">{{ appStore.notificationLogs.length }}</p>
          </div>
        </div>
      </div>
    </div>

    <div class="glass-card p-6 space-y-6">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-1.5 h-6 bg-primary rounded-full"></div>
          <h3 class="text-xl font-bold text-slate-800">个人信息</h3>
        </div>
        <span class="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded-md uppercase tracking-tight">个人信息 / personal information</span>
      </div>
      <div class="grid gap-6 md:grid-cols-2">
        <div class="space-y-2">
          <label class="text-sm font-semibold text-slate-600 flex items-center gap-2">
            <User :size="16" class="text-primary" /> 显示名称
          </label>
          <input 
            v-model="profileForm.displayName" 
            type="text" 
            placeholder="设置您的昵称"
            class="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all outline-none" 
          />
        </div>
        <div class="space-y-2 opacity-80">
          <label class="text-sm font-semibold text-slate-600 flex items-center gap-2">
            <Fingerprint :size="16" class="text-slate-400" /> 用户ID
          </label>
          <input 
            :value="profileForm.username" 
            type="text" 
            disabled 
            class="w-full px-4 py-3 rounded-xl border border-slate-100 bg-slate-50 text-slate-500 cursor-not-allowed" 
          />
        </div>
      </div>
      <div class="flex flex-wrap gap-3 pt-2">
        <button 
          class="flex items-center gap-2 px-8 py-3 rounded-xl bg-primary text-white text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary-dark transition active:scale-95 disabled:opacity-50" 
          @click="saveProfile"
          :disabled="isUpdatingProfile"
        >
          <Save :size="16" v-if="!isUpdatingProfile" />
          <RefreshCw :size="16" class="animate-spin" v-else />
          {{ isUpdatingProfile ? '正在保存...' : '保存更改' }}
        </button>
        <button 
          class="flex items-center gap-2 px-8 py-3 rounded-xl bg-rose-50 text-rose-500 text-sm font-bold hover:bg-rose-100 transition active:scale-95" 
          @click="appStore.logout(); router.push('/auth');"
        >
          <LogOut :size="16" />
          退出登录
        </button>
      </div>
    </div>

    <div class="glass-card p-6 space-y-8">
      <!-- 头部标题 -->
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-1.5 h-6 bg-primary rounded-full"></div>
          <h3 class="text-xl font-bold text-slate-800">账号安全</h3>
        </div>
        <span class="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded-md uppercase tracking-tight">账号安全 / Account Security</span>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-10">
        <!-- 左侧：修改邮箱 -->
        <div class="flex flex-col h-full">
          <div class="flex items-center gap-2 text-sm font-bold text-slate-700 mb-6">
            <Mail :size="16" class="text-primary" />
            <span>修改绑定邮箱</span>
            <span v-if="emailStep === 2" class="ml-auto text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">验证码已发送</span>
          </div>
          
          <div class="flex-1 flex flex-col justify-between">
            <div class="space-y-3">
              <div class="relative">
                <Mail :size="16" class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  v-model="emailForm.email" 
                  type="email" 
                  placeholder="请输入新的邮箱地址"
                  :disabled="emailStep === 2"
                  class="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all outline-none text-sm disabled:bg-slate-50 disabled:text-slate-500" 
                />
              </div>
              <div v-if="emailStep === 2" class="relative group">
                <ShieldCheck :size="16" class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  v-model="emailForm.code" 
                  type="text" 
                  maxlength="6"
                  placeholder="请输入 6 位验证码"
                  class="w-full pl-11 pr-24 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all outline-none font-mono text-sm"
                  @keyup.enter="handleVerifyEmailCode"
                />
                <button 
                  class="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50"
                  :class="emailCountdown > 0 || isUpdatingEmail ? 'text-slate-400' : 'text-primary hover:bg-primary/10'"
                  @click="handleSendEmailCode"
                  :disabled="emailCountdown > 0 || isUpdatingEmail"
                >
                  {{ emailCountdown > 0 ? `${emailCountdown}s` : '重新发送' }}
                </button>
              </div>
              <p class="text-[11px] text-slate-400 leading-relaxed px-1">
                {{ emailStep === 2 ? '验证码已发送至新邮箱，10 分钟内有效' : '邮箱用于登录、找回密码，错误的邮箱可能导致账号丢失' }}
              </p>
            </div>
            
            <div class="pt-6">
              <button 
                v-if="emailStep === 1"
                class="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-primary text-white text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary-dark transition active:scale-95 disabled:opacity-50"
                @click="handleSendEmailCode"
                :disabled="isUpdatingEmail"
              >
                <Mail :size="16" v-if="!isUpdatingEmail" />
                <RefreshCw :size="16" class="animate-spin" v-else />
                {{ isUpdatingEmail ? '正在发送...' : '发送验证码' }}
              </button>
              <div v-else class="flex gap-3">
                <button 
                  class="flex-[2] flex items-center justify-center gap-2 py-3 rounded-xl bg-primary text-white text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary-dark transition active:scale-95 disabled:opacity-50"
                  @click="handleVerifyEmailCode"
                  :disabled="isUpdatingEmail"
                >
                  <ShieldCheck :size="16" v-if="!isUpdatingEmail" />
                  <RefreshCw :size="16" class="animate-spin" v-else />
                  {{ isUpdatingEmail ? '验证中...' : '完成绑定' }}
                </button>
                <button 
                  class="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-100 text-slate-600 text-sm font-bold hover:bg-slate-200 transition active:scale-95"
                  @click="resetEmailStep"
                >
                  取消
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 右侧：修改密码 -->
        <div class="flex flex-col h-full">
          <div class="flex items-center gap-2 text-sm font-bold text-slate-700 mb-6">
            <Lock :size="16" class="text-primary" />
            <span>修改登录密码</span>
          </div>

          <div class="flex-1 flex flex-col justify-between">
            <div class="space-y-3">
              <div class="relative">
                <Key :size="16" class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  v-model="passwordForm.oldPassword" 
                  type="password" 
                  placeholder="请输入当前密码"
                  class="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all outline-none text-sm" 
                />
              </div>
              <div class="relative">
                <Lock :size="16" class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  v-model="passwordForm.newPassword" 
                  type="password" 
                  placeholder="至少6位新密码"
                  class="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all outline-none text-sm" 
                />
              </div>
              <div class="relative">
                <ShieldCheck :size="16" class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  v-model="passwordForm.confirmPassword" 
                  type="password" 
                  placeholder="再次输入新密码"
                  class="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all outline-none text-sm" 
                />
              </div>
            </div>
            
            <div class="pt-6">
              <button 
                class="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-primary text-white text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary-dark transition active:scale-95 disabled:opacity-50"
                @click="handleChangePassword"
                :disabled="isChangingPassword"
              >
                <ShieldCheck :size="16" v-if="!isChangingPassword" />
                <RefreshCw :size="16" class="animate-spin" v-else />
                {{ isChangingPassword ? '正在修改...' : '修改密码' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="glass-card p-6 space-y-6">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-1.5 h-6 bg-amber-400 rounded-full"></div>
          <h3 class="text-xl font-bold text-slate-800">API 调用 (外部)</h3>
        </div>
        <span class="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded-md uppercase">外部调用 / EXTERNAL ACCESS</span>
      </div>
      
      <div class="space-y-4">
        <div class="space-y-2">
          <label class="text-sm font-semibold text-slate-600 flex items-center gap-2">
            <Key :size="16" class="text-amber-500" /> API Key
          </label>
          <div class="flex flex-col sm:flex-row gap-3">
            <div class="relative flex-1 group">
              <input 
                :type="showApiKey ? 'text' : 'password'" 
                :value="apiKey" 
                readonly
                class="w-full px-4 py-3.5 rounded-xl border border-slate-200 bg-slate-50 font-mono text-sm pr-12 group-hover:border-slate-300 transition-colors"
                placeholder="未生成 API Key"
              />
              <button 
                @click="showApiKey = !showApiKey"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-2 rounded-lg hover:bg-slate-100 transition"
                title="切换显示/隐藏"
              >
                <Eye v-if="showApiKey" :size="18" />
                <EyeOff v-else :size="18" />
              </button>
            </div>
            <div class="flex gap-2">
              <button 
                class="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-slate-100 text-slate-600 text-sm font-bold hover:bg-slate-200 transition active:scale-95 disabled:opacity-50"
                @click="handleCopyApiKey"
                :disabled="!apiKey"
              >
                <Copy :size="16" />
                复制
              </button>
              <button 
                class="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-amber-50 text-amber-600 text-sm font-bold hover:bg-amber-100 transition active:scale-95 disabled:opacity-50"
                @click="handleRefreshApiKey"
                :disabled="loadingApiKey"
              >
                <RefreshCw :size="16" :class="{ 'animate-spin': loadingApiKey }" />
                {{ loadingApiKey ? '刷新中...' : '刷新 Key' }}
              </button>
            </div>
          </div>
        </div>
        
        <div class="p-4 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-100/50 flex gap-3">
          <AlertTriangle :size="20" class="text-amber-600 shrink-0" />
          <div class="space-y-1">
            <p class="text-xs font-bold text-amber-800">安全提示</p>
            <p class="text-[11px] text-amber-700/80 leading-relaxed font-medium">
              API Key 具有与您账户等同的课程查询权限。请勿在客户端 JavaScript 或任何公开代码中直接暴露该 Key。
            </p>
          </div>
        </div>
      </div>
    </div>

    <div class="glass-card p-6 space-y-6">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-1.5 h-6 bg-indigo-500 rounded-full"></div>
          <h3 class="text-xl font-bold text-slate-800">学期管理</h3>
        </div>
        <span class="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded-md uppercase">学期设置 / Semester Settings</span>
      </div>
      <div class="grid gap-4">
        <div
          v-for="semester in semesters"
          :key="semester.id"
          class="group rounded-2xl bg-slate-50/50 border border-slate-100 p-4 md:p-5 hover:bg-white hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-300"
        >
          <div class="flex flex-col lg:flex-row lg:items-end gap-5">
            <div class="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div class="space-y-1.5 md:col-span-2 lg:col-span-1">
                <label class="text-[11px] font-bold text-slate-400 uppercase tracking-wider ml-1">学期名称</label>
                <div class="relative">
                  <Edit3 :size="14" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    v-model="ensureSemesterDraft(semester).semesterName"
                    type="text"
                    class="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all outline-none text-sm font-semibold text-slate-700"
                  />
                </div>
              </div>
              <div class="space-y-1.5">
                <label class="text-[11px] font-bold text-slate-400 uppercase tracking-wider ml-1">总周数</label>
                <div class="relative">
                  <Flag :size="14" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    v-model.number="ensureSemesterDraft(semester).totalWeeks"
                    type="number"
                    min="1"
                    class="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all outline-none text-sm font-semibold text-slate-700"
                  />
                </div>
              </div>
              <div class="space-y-1.5">
                <label class="text-[11px] font-bold text-slate-400 uppercase tracking-wider ml-1">当前周</label>
                <div class="relative">
                  <MapPin :size="14" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    v-model.number="ensureSemesterDraft(semester).currentWeek"
                    type="number"
                    min="1"
                    class="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all outline-none text-sm font-semibold text-slate-700"
                  />
                </div>
              </div>
              <div class="space-y-1.5">
                <label class="text-[11px] font-bold text-slate-400 uppercase tracking-wider ml-1">开学日期</label>
                <div class="relative">
                  <Calendar :size="14" class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    v-model="ensureSemesterDraft(semester).startDate"
                    type="date"
                    class="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 transition-all outline-none text-sm font-semibold text-slate-700"
                  />
                </div>
              </div>
            </div>
            <div class="flex gap-2 lg:w-48">
              <button
                class="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-bold shadow-lg shadow-primary/10 hover:bg-primary-dark transition active:scale-95"
                @click="saveSemesterDraft(semester.id)"
              >
                <Save :size="14" />
                保存
              </button>
              <button
                class="px-4 py-2.5 rounded-xl bg-rose-50 text-rose-500 text-xs font-bold hover:bg-rose-100 transition active:scale-95"
                @click="deleteSemester(semester.id)"
                title="删除学期"
              >
                <Trash2 :size="14" />
              </button>
            </div>
          </div>
        </div>
        
        <div v-if="semesters.length === 0" class="py-12 text-center bg-slate-50 rounded-3xl border border-dashed border-slate-200">
          <span class="text-4xl block mb-4">Empty</span>
          <p class="text-sm font-medium text-slate-400">当前暂无学期记录，请在课程管理中创建新学期。</p>
        </div>
      </div>
    </div>
  </section>
</template>
