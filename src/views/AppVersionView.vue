<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-3xl font-bold text-slate-800">App包管理</h2>
        <p class="text-slate-500 mt-1">发布与管理移动端应用版本</p>
      </div>
      <button
        @click="openCreateModal"
        class="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-sm font-semibold shadow-lg shadow-primary/30 hover:bg-primary-dark transition"
      >
        <Plus :size="18" />
        发布新版本
      </button>
    </div>

    <!-- 平台切换 -->
    <div class="flex gap-2 p-1 bg-slate-200/50 rounded-xl w-fit">
      <button
        v-for="p in platforms"
        :key="p.value"
        @click="currentPlatform = p.value"
        class="flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-medium transition"
        :class="currentPlatform === p.value ? 'bg-white text-primary shadow-sm' : 'text-slate-600 hover:text-slate-900'"
      >
        <component :is="p.value === 1 ? Smartphone : Apple" :size="16" />
        {{ p.label }}
      </button>
    </div>

    <!-- 版本列表 -->
    <div v-if="appStore.appVersionsMeta.loading" class="flex justify-center py-12">
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
    </div>
    
    <div v-else-if="appStore.appVersions.length === 0" class="glass-card p-12 text-center">
      <div class="w-16 h-16 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-4">
        <Package :size="32" />
      </div>
      <h3 class="text-lg font-semibold text-slate-800">暂无版本记录</h3>
      <p class="text-slate-500 mt-1">该平台下还没有发布过任何版本</p>
    </div>

    <div v-else class="grid gap-4">
      <div
        v-for="version in sortedVersions"
        :key="version.id"
        class="glass-card p-6 flex items-start justify-between group hover:border-primary/30 transition-colors"
      >
        <div class="flex gap-4">
          <div class="w-12 h-12 rounded-xl bg-slate-50 flex items-center justify-center text-primary">
            <component :is="currentPlatform === 1 ? Smartphone : Apple" :size="24" />
          </div>
          <div>
            <div class="flex items-center gap-2">
              <h4 class="text-lg font-bold text-slate-800">{{ version.versionName }}</h4>
              <span class="text-xs text-slate-400">Code: {{ version.versionCode }}</span>
              <StatusBadge v-if="version.isCurrent" label="当前版本" tone="success" />
              <StatusBadge v-if="version.isForce" label="强制更新" tone="danger" />
            </div>
            <p class="text-sm text-slate-500 mt-1 line-clamp-1">{{ version.downloadUrl }}</p>
            <div class="mt-2 text-sm text-slate-600 bg-slate-50 p-3 rounded-lg whitespace-pre-wrap" v-if="version.updateDesc">
              {{ version.updateDesc }}
            </div>
            <div class="mt-3 flex items-center gap-4 text-xs text-slate-400">
              <span>发布时间: {{ formatDate(version.updateTime) }}</span>
            </div>
          </div>
        </div>
        
        <div class="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            @click="openEditModal(version)"
            class="p-2 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg transition"
            title="编辑"
          >
            <Pencil :size="18" />
          </button>
          <button
            @click="confirmDelete(version)"
            class="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition"
            title="删除"
          >
            <Trash2 :size="18" />
          </button>
        </div>
      </div>
    </div>

    <!-- 发布/编辑弹窗 -->
    <div v-if="showModal" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" @click="closeModal"></div>
      <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg relative z-10 overflow-hidden flex flex-col max-h-[90vh]">
        <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 class="text-xl font-bold text-slate-800">{{ isEditing ? '编辑版本' : '发布新版本' }}</h3>
          <button @click="closeModal" class="text-slate-400 hover:text-slate-600 p-1 hover:bg-slate-100 rounded-lg transition">
            <X :size="20" />
          </button>
        </div>
        
        <div class="p-6 overflow-y-auto space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <label class="text-sm font-semibold text-slate-700">版本名称</label>
              <input
                v-model="form.versionName"
                type="text"
                placeholder="例如: 1.0.0"
                class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary transition outline-none"
              />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-semibold text-slate-700">版本代码 (Code)</label>
              <input
                v-model.number="form.versionCode"
                type="number"
                placeholder="例如: 100"
                class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary transition outline-none"
              />
            </div>
          </div>

          <div class="space-y-1.5">
            <label class="text-sm font-semibold text-slate-700">下载地址</label>
            <input
              v-model="form.downloadUrl"
              type="text"
              placeholder="请输入完整的下载链接"
              class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary transition outline-none"
            />
          </div>

          <div class="space-y-1.5">
            <label class="text-sm font-semibold text-slate-700">更新说明</label>
            <textarea
              v-model="form.updateDesc"
              rows="4"
              placeholder="请输入更新内容说明..."
              class="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary transition outline-none resize-none"
            ></textarea>
          </div>

          <div class="flex gap-6 pt-2">
            <label class="flex items-center gap-2 cursor-pointer group">
              <div class="relative flex items-center justify-center w-5 h-5 rounded border border-slate-300 group-hover:border-primary transition" :class="form.isForce ? 'bg-primary border-primary' : 'bg-white'">
                <Check v-if="form.isForce" class="text-white" :size="12" />
                <input type="checkbox" v-model="form.isForce" class="absolute inset-0 opacity-0 cursor-pointer" />
              </div>
              <span class="text-sm text-slate-600">强制更新</span>
            </label>

            <label class="flex items-center gap-2 cursor-pointer group">
              <div class="relative flex items-center justify-center w-5 h-5 rounded border border-slate-300 group-hover:border-primary transition" :class="form.isCurrent ? 'bg-primary border-primary' : 'bg-white'">
                <Check v-if="form.isCurrent" class="text-white" :size="12" />
                <input type="checkbox" v-model="form.isCurrent" class="absolute inset-0 opacity-0 cursor-pointer" />
              </div>
              <span class="text-sm text-slate-600">设为当前最新版本</span>
            </label>
          </div>
        </div>

        <div class="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
          <button
            @click="closeModal"
            class="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-200 transition"
          >
            取消
          </button>
          <button
            @click="handleSave"
            :disabled="saving"
            class="px-6 py-2 bg-primary text-white rounded-xl text-sm font-semibold shadow-lg shadow-primary/30 hover:bg-primary-dark transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {{ saving ? '保存中...' : '确定' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { useAppStore } from '../stores/appStore';
import StatusBadge from '../components/common/StatusBadge.vue';
import { 
  Plus, 
  Package, 
  Smartphone, 
  Apple, 
  Pencil, 
  Trash2, 
  X, 
  Check 
} from 'lucide-vue-next';

const appStore = useAppStore();

const platforms = [
  { label: 'Android', value: 1 },
  { label: 'iOS', value: 2 }
];

const currentPlatform = ref(1);
const showModal = ref(false);
const isEditing = ref(false);
const saving = ref(false);
const editingId = ref(null);

const form = ref({
  versionName: '',
  versionCode: '',
  downloadUrl: '',
  updateDesc: '',
  isForce: false,
  isCurrent: true
});

const sortedVersions = computed(() => {
  return [...appStore.appVersions].sort((a, b) => b.versionCode - a.versionCode);
});

const loadVersions = async () => {
  try {
    await appStore.fetchAppVersions({ platform: currentPlatform.value });
  } catch (error) {
    console.error('加载版本失败:', error);
  }
};

watch(currentPlatform, () => {
  loadVersions();
});

onMounted(() => {
  loadVersions();
});

const openCreateModal = () => {
  isEditing.value = false;
  editingId.value = null;
  form.value = {
    versionName: '',
    versionCode: '',
    downloadUrl: '',
    updateDesc: '',
    isForce: false,
    isCurrent: true
  };
  showModal.value = true;
};

const openEditModal = (version) => {
  isEditing.value = true;
  editingId.value = version.id;
  form.value = {
    versionName: version.versionName,
    versionCode: version.versionCode,
    downloadUrl: version.downloadUrl,
    updateDesc: version.updateDesc,
    isForce: Boolean(version.isForce),
    isCurrent: Boolean(version.isCurrent)
  };
  showModal.value = true;
};

const closeModal = () => {
  showModal.value = false;
};

const handleSave = async () => {
  if (!form.value.versionName || !form.value.versionCode || !form.value.downloadUrl) {
    alert('请填写完整必填信息');
    return;
  }

  saving.value = true;
  try {
    const payload = {
      ...form.value,
      appPlatform: currentPlatform.value
    };

    if (isEditing.value) {
      await appStore.updateAppVersion(editingId.value, payload);
    } else {
      await appStore.createAppVersion(payload);
    }
    closeModal();
  } catch (error) {
    alert(error.message || '保存失败');
  } finally {
    saving.value = false;
  }
};

const confirmDelete = async (version) => {
  if (confirm(`确定要删除版本 ${version.versionName} 吗？`)) {
    try {
      await appStore.deleteAppVersion(version.id);
    } catch (error) {
      alert(error.message || '删除失败');
    }
  }
};

const formatDate = (dateStr) => {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  return date.toLocaleString();
};
</script>
