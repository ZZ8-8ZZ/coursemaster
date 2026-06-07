<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-4">
        <div class="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
          <Users :size="24" />
        </div>
        <div>
          <h2 class="text-3xl font-bold text-slate-800">用户管理</h2>
          <p class="text-slate-500 mt-1">管理系统用户信息、角色与状态</p>
        </div>
      </div>
    </div>

    <!-- 搜索与筛选 -->
    <div class="flex flex-col md:flex-row gap-4">
      <div class="relative flex-1 group">
        <Search :size="18" class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors" />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="搜索用户名、显示名称..."
          class="w-full pl-11 pr-4 py-3 rounded-2xl border border-slate-200 focus:ring-4 focus:ring-primary/5 focus:border-primary transition outline-none"
          @keyup.enter="handleSearch"
        />
      </div>
      <button
        @click="handleSearch"
        class="flex items-center justify-center gap-2 px-8 py-3 bg-primary text-white rounded-2xl font-bold shadow-lg shadow-primary/30 hover:bg-primary-dark transition active:scale-95"
      >
        <Search :size="18" />
        搜索用户
      </button>
    </div>

    <!-- 用户列表 -->
    <div class="glass-card overflow-hidden">
      <div v-if="appStore.usersMeta.loading" class="flex justify-center py-12">
        <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>

      <div v-else-if="appStore.users.length === 0" class="p-20 text-center">
        <div class="w-16 h-16 bg-slate-100 text-slate-300 rounded-full flex items-center justify-center mx-auto mb-4">
          <Users :size="32" />
        </div>
        <h3 class="text-lg font-bold text-slate-800">暂无用户记录</h3>
        <p class="text-slate-500 mt-1">没有找到符合查询条件的用户</p>
      </div>

      <div v-else>
        <ScrollContainer max-height="calc(100vh - 420px)" class="border-b border-slate-100">
          <table class="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr class="bg-slate-50/80 backdrop-blur-md text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 sticky top-0 z-10">
                <th class="px-6 py-4">ID</th>
              <th class="px-6 py-4">基本资料</th>
              <th class="px-6 py-4">系统角色</th>
              <th class="px-6 py-4">当前状态</th>
              <th class="px-6 py-4">注册日期</th>
              <th class="px-6 py-4 text-right">管理操作</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-50">
            <tr
              v-for="user in appStore.users"
              :key="user.id"
              class="hover:bg-slate-50/50 transition-colors group"
            >
              <td class="px-6 py-4 text-xs text-slate-400 font-mono">
                #{{ user.id.toString().slice(-6) }}
              </td>
              <td class="px-6 py-4">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center font-bold group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                    {{ user.displayName?.slice(0, 1) || 'U' }}
                  </div>
                  <div>
                    <div class="font-bold text-slate-800">{{ user.displayName }}</div>
                    <div class="flex items-center gap-2 text-[11px] font-medium text-slate-400">
                      <span>@{{ user.username }}</span>
                      <span class="text-slate-200">|</span>
                      <span class="flex items-center gap-1 text-slate-400/80">
                        <Mail :size="10" />
                        {{ user.email || '未绑定邮箱' }}
                      </span>
                    </div>
                  </div>
                </div>
              </td>
              <td class="px-6 py-4">
                <span
                  class="flex items-center gap-1.5 w-fit px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider"
                  :class="{
                    'bg-rose-50 text-rose-600 border border-rose-100': user.role === 'super_admin',
                    'bg-amber-50 text-amber-600 border border-amber-100': user.role === 'admin',
                    'bg-blue-50 text-blue-600 border border-blue-100': user.role === 'user'
                  }"
                >
                  <ShieldCheck :size="12" v-if="user.role === 'super_admin'" />
                  <Shield :size="12" v-else-if="user.role === 'admin'" />
                  <UserCheck :size="12" v-else />
                  {{ 
                    user.role === 'super_admin' ? '超级管理员' : 
                    (user.role === 'admin' ? '管理员' : '普通用户') 
                  }}
                </span>
              </td>
              <td class="px-6 py-4">
                <StatusBadge
                  :label="user.isActive ? '正常' : '禁用'"
                  :tone="user.isActive ? 'success' : 'danger'"
                />
              </td>
              <td class="px-6 py-4 text-xs text-slate-500 font-medium">
                {{ formatDate(user.createdAt) }}
              </td>
              <td class="px-6 py-4 text-right">
                <div class="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    @click="openEditModal(user)"
                    class="p-2 text-slate-400 hover:text-primary hover:bg-primary/10 rounded-lg transition disabled:opacity-30 disabled:cursor-not-allowed active:scale-90"
                    :disabled="!canManageUser(user)"
                    :title="!canManageUser(user) ? '权限不足' : '编辑用户资料'"
                  >
                    <Pencil :size="18" />
                  </button>
                  <button
                    @click="toggleUserStatus(user)"
                    class="p-2 text-slate-400 hover:bg-slate-100 rounded-lg transition disabled:opacity-30 disabled:cursor-not-allowed active:scale-90"
                    :disabled="!canManageUser(user) || String(user.id) === String(appStore.currentUser?.id)"
                    :title="!canManageUser(user) ? '权限不足' : (String(user.id) === String(appStore.currentUser?.id) ? '不能操作自己' : (user.isActive ? '禁用账号' : '启用账号'))"
                  >
                    <Ban v-if="user.isActive" :size="18" class="text-rose-400" />
                    <CheckCircle2 v-else :size="18" class="text-emerald-400" />
                  </button>
                  <button
                    @click="confirmDelete(user)"
                    class="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition disabled:opacity-30 disabled:cursor-not-allowed active:scale-90"
                    :disabled="!canManageUser(user) || String(user.id) === String(appStore.currentUser?.id)"
                    :title="!canManageUser(user) ? '权限不足' : (String(user.id) === String(appStore.currentUser?.id) ? '不能删除自己' : '永久删除用户')"
                  >
                    <Trash2 :size="18" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </ScrollContainer>
    </div>

      <!-- 分页 -->
      <div v-if="appStore.usersMeta.total > 0" class="px-6 py-4 border-t border-slate-100 flex flex-col md:flex-row items-center justify-between gap-4 bg-slate-50/30">
        <div class="flex flex-col sm:flex-row sm:items-center gap-3 order-2 md:order-1">
          <div class="text-xs font-bold text-slate-400 uppercase tracking-widest">
            共 {{ appStore.usersMeta.total }} 名用户 · 第 {{ appStore.usersMeta.page }} / {{ totalPages }} 页
          </div>
          <div class="flex items-center gap-2">
            <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">每页</span>
            <select
              :value="appStore.usersMeta.pageSize"
              @change="handlePageSizeChange"
              class="text-xs font-bold text-slate-500 bg-white border border-slate-200 rounded-lg px-2 py-1 outline-none focus:border-primary transition"
            >
              <option :value="10">10</option>
              <option :value="20">20</option>
              <option :value="50">50</option>
              <option :value="100">100</option>
            </select>
          </div>
        </div>
        
        <div class="flex items-center gap-2 order-1 md:order-2">
          <!-- 上一页 -->
          <button
            :disabled="appStore.usersMeta.page <= 1"
            @click="handlePageChange(appStore.usersMeta.page - 1)"
            class="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-30 transition shadow-sm active:scale-95 text-slate-600"
            title="上一页"
          >
            <ChevronLeft :size="18" />
          </button>

          <!-- 页码列表 -->
          <div class="flex items-center gap-1">
            <template v-for="p in displayedPages" :key="p">
              <button
                v-if="typeof p === 'number'"
                @click="handlePageChange(p)"
                class="w-9 h-9 flex items-center justify-center rounded-xl text-sm font-bold transition active:scale-95"
                :class="appStore.usersMeta.page === p 
                  ? 'bg-primary text-white shadow-lg shadow-primary/30' 
                  : 'text-slate-500 hover:bg-slate-100 border border-transparent hover:border-slate-200'"
              >
                {{ p }}
              </button>
              <span v-else class="px-1 text-slate-300 font-bold">
                {{ p }}
              </span>
            </template>
          </div>

          <!-- 下一页 -->
          <button
            :disabled="appStore.usersMeta.page >= totalPages"
            @click="handlePageChange(appStore.usersMeta.page + 1)"
            class="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-30 transition shadow-sm active:scale-95 text-slate-600"
            title="下一页"
          >
            <ChevronRight :size="18" />
          </button>
        </div>
      </div>
    </div>

    <!-- 编辑用户弹窗 -->
    <div v-if="showEditModal" class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200" @click="closeEditModal"></div>
      <div class="bg-white rounded-3xl shadow-2xl w-full max-w-md relative z-10 overflow-hidden animate-in zoom-in-95 duration-200">
        <div class="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400">
              <User :size="20" />
            </div>
            <h3 class="text-xl font-bold text-slate-800">编辑用户信息</h3>
          </div>
          <button @click="closeEditModal" class="text-slate-400 hover:text-slate-600 p-2 hover:bg-slate-50 rounded-xl transition">
            <X :size="20" />
          </button>
        </div>
        
        <div class="p-6 space-y-6">
          <div class="space-y-1.5">
            <label class="text-xs font-bold text-slate-400 uppercase tracking-wider">UID</label>
            <div class="relative">
              <Fingerprint :size="16" class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" />
              <input
                :value="editingUser?.username"
                type="text"
                disabled
                class="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-100 bg-slate-50 text-slate-400 font-mono text-sm outline-none"
              />
            </div>
          </div>

          <div class="space-y-1.5">
            <label class="text-xs font-bold text-slate-400 uppercase tracking-wider">显示名称</label>
            <div class="relative">
              <User :size="16" class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" />
              <input
                v-model="editForm.displayName"
                type="text"
                :disabled="!canManageUser(editingUser)"
                placeholder="请输入用户显示名称"
                class="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 focus:ring-4 focus:ring-primary/5 focus:border-primary transition outline-none disabled:bg-slate-50 disabled:text-slate-400"
              />
            </div>
          </div>

          <div class="space-y-1.5">
            <label class="text-xs font-bold text-slate-400 uppercase tracking-wider">电子邮箱</label>
            <div class="relative">
              <Mail :size="16" class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" />
              <input
                v-model="editForm.email"
                type="email"
                :disabled="!canManageUser(editingUser)"
                placeholder="请输入用户邮箱地址"
                class="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 focus:ring-4 focus:ring-primary/5 focus:border-primary transition outline-none disabled:bg-slate-50 disabled:text-slate-400"
              />
            </div>
          </div>

          <div class="space-y-1.5">
            <label class="text-xs font-bold text-slate-400 uppercase tracking-wider">用户角色</label>
            <div class="relative">
              <Shield :size="16" class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" />
              <select
                v-model="editForm.role"
                :disabled="!canChangeUserRole(editingUser)"
                class="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 focus:ring-4 focus:ring-primary/5 focus:border-primary transition outline-none appearance-none bg-white disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed"
              >
                <option value="user">普通用户</option>
                <option value="admin">管理员</option>
                <option v-if="editForm.role === 'super_admin'" value="super_admin">超级管理员</option>
              </select>
              <div class="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-300">
                <ChevronDown :size="16" />
              </div>
            </div>
            <div v-if="!canChangeUserRole(editingUser)" class="flex items-center gap-1.5 mt-1.5 px-2 py-1 bg-amber-50 rounded-lg text-amber-600">
              <ShieldAlert :size="12" />
              <p class="text-[10px] font-bold">
                {{ currentUserRole === 'super_admin' ? '系统保护：不可更改自己的角色' : '权限不足：当前权限无法更改角色' }}
              </p>
            </div>
          </div>

          <div class="space-y-3 pt-2">
            <label class="text-xs font-bold text-slate-400 uppercase tracking-wider">账号状态</label>
            <div class="flex items-center gap-4">
              <label 
                class="flex items-center gap-3 cursor-pointer group flex-1"
                :class="{'opacity-50 cursor-not-allowed': !canManageUser(editingUser) || String(editingUser?.id) === String(appStore.currentUser?.id)}"
              >
                <div 
                  class="w-12 h-6 rounded-full relative transition-colors duration-200"
                  :class="editForm.isActive ? 'bg-emerald-500' : 'bg-slate-200'"
                >
                  <div 
                    class="absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform duration-200 shadow-sm"
                    :class="editForm.isActive ? 'translate-x-6' : 'translate-x-0'"
                  ></div>
                  <input 
                    type="checkbox" 
                    v-model="editForm.isActive" 
                    :disabled="!canManageUser(editingUser) || String(editingUser?.id) === String(appStore.currentUser?.id)"
                    class="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed" 
                  />
                </div>
                <span class="text-sm font-bold text-slate-600 group-hover:text-primary transition-colors">
                  {{ editForm.isActive ? '已启用账号' : '已禁用账号' }}
                </span>
              </label>
            </div>
            <div v-if="!canManageUser(editingUser) || String(editingUser?.id) === String(appStore.currentUser?.id)" class="flex items-center gap-1.5 mt-1.5 px-2 py-1 bg-amber-50 rounded-lg text-amber-600">
              <ShieldAlert :size="12" />
              <p class="text-[10px] font-bold">
                {{ String(editingUser?.id) === String(appStore.currentUser?.id) ? '不能禁用自己的账号' : '权限不足：无法更改该用户的状态' }}
              </p>
            </div>
          </div>
        </div>

        <div class="px-6 py-5 bg-slate-50 border-t border-slate-100 flex justify-end gap-3">
          <button
            @click="closeEditModal"
            class="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-500 hover:bg-slate-200 transition active:scale-95"
          >
            取消
          </button>
          <button
            @click="handleUpdateUser"
            :disabled="saving || !canManageUser(editingUser)"
            class="flex items-center gap-2 px-8 py-2.5 bg-primary text-white rounded-xl text-sm font-bold shadow-lg shadow-primary/20 hover:bg-primary-dark transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Check :size="18" v-if="!saving" />
            <RefreshCw :size="18" class="animate-spin" v-else />
            {{ saving ? '正在保存...' : '确定保存' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useAppStore } from '../stores/appStore';
import StatusBadge from '../components/common/StatusBadge.vue';
import ScrollContainer from '../components/common/ScrollContainer.vue';
import { 
  Users, 
  Search, 
  User, 
  ShieldCheck,
  Shield, 
  UserCheck, 
  CheckCircle2, 
  Ban, 
  Pencil, 
  Trash2, 
  X, 
  ChevronLeft, 
  ChevronRight,
  ChevronDown,
  ShieldAlert,
  Check,
  RefreshCw,
  Fingerprint,
  Mail
} from 'lucide-vue-next';

const appStore = useAppStore();

const currentUserRole = computed(() => appStore.currentUser?.role || 'user');

const canManageUser = (targetUser) => {
   if (!targetUser) return false;
   
   const currentId = String(appStore.currentUser?.id || '');
   const targetId = String(targetUser.id || '');

   // 超级管理员可以管理普通管理员和普通用户
   if (currentUserRole.value === 'super_admin') {
     // 超级管理员可以管理除其他超级管理员以外的所有人
     // 如果是自己，可以修改资料但不能禁用/删除自己（由按钮 disabled 逻辑处理）
     return targetUser.role !== 'super_admin' || targetId === currentId;
   }
   
   // 普通管理员只能管理普通用户
   if (currentUserRole.value === 'admin') {
     return targetUser.role === 'user' && targetId !== currentId;
   }
   
   return false;
 };
 
 const canChangeUserRole = (targetUser) => {
   // 只有超级管理员可以更改角色
   if (currentUserRole.value !== 'super_admin') return false;
   
   const currentId = String(appStore.currentUser?.id || '');
   const targetId = String(targetUser?.id || '');

   // 不能更改自己的角色（防止把自己降级导致系统无人管理）
   if (targetId === currentId) return false;
   return true;
 };

const searchQuery = ref('');
const showEditModal = ref(false);
const saving = ref(false);
const editingUser = ref(null);

const editForm = ref({
  displayName: '',
  email: '',
  role: 'user',
  isActive: true
});

const totalPages = computed(() => {
  return Math.ceil(appStore.usersMeta.total / appStore.usersMeta.pageSize) || 1;
});

const displayedPages = computed(() => {
  const current = appStore.usersMeta.page;
  const total = totalPages.value;
  const pages = [];
  
  if (total <= 7) {
    for (let i = 1; i <= total; i++) pages.push(i);
  } else {
    pages.push(1);
    if (current > 4) pages.push('...');
    
    const start = Math.max(2, current - 2);
    const end = Math.min(total - 1, current + 2);
    
    for (let i = start; i <= end; i++) pages.push(i);
    
    if (current < total - 3) pages.push('...');
    pages.push(total);
  }
  
  return pages;
});

const loadUsers = async (page = 1) => {
  try {
    // 强制刷新当前用户信息，确保权限状态是最新的
    appStore.refreshCurrentUser().catch(() => {});
    
    await appStore.fetchUsers({
      query: searchQuery.value,
      page,
      pageSize: appStore.usersMeta.pageSize
    });
  } catch (error) {
    console.error('加载用户列表失败:', error);
  }
};

onMounted(() => {
  loadUsers();
});

const handleSearch = () => {
  loadUsers(1);
};

const handlePageChange = (newPage) => {
  loadUsers(newPage);
};

const handlePageSizeChange = (event) => {
  const newSize = parseInt(event.target.value);
  appStore.usersMeta.pageSize = newSize;
  loadUsers(1);
};

const openEditModal = (user) => {
  editingUser.value = user;
  editForm.value = {
    displayName: user.displayName,
    email: user.email || '',
    role: user.role || 'user',
    isActive: !!user.isActive
  };
  showEditModal.value = true;
};

const closeEditModal = () => {
  showEditModal.value = false;
  editingUser.value = null;
};

const handleUpdateUser = async () => {
  if (!editForm.value.displayName) {
    alert('显示名称不能为空');
    return;
  }

  if (editForm.value.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.value.email)) {
    alert('请输入有效的邮箱地址');
    return;
  }

  saving.value = true;
  try {
    const payload = {
      displayName: editForm.value.displayName,
      email: editForm.value.email || null, // 确保空字符串转为 null，避免验证失败
      role: editForm.value.role,
      isActive: editForm.value.isActive ? 1 : 0 // 将布尔值转为数字 1/0 以适配后端 tinyint
    };
    
    await appStore.updateUser(editingUser.value.id, payload);
    closeEditModal();
  } catch (error) {
    alert(error.message || '更新失败');
  } finally {
    saving.value = false;
  }
};

const toggleUserStatus = async (user) => {
  const action = user.isActive ? '禁用' : '启用';
  if (confirm(`确定要${action}用户 ${user.displayName} 吗？`)) {
    try {
      await appStore.changeUserStatus(user.id, !user.isActive);
    } catch (error) {
      alert(error.message || `${action}失败`);
    }
  }
};

const confirmDelete = async (user) => {
  if (confirm(`确定要删除用户 ${user.displayName} 吗？此操作不可撤销。`)) {
    try {
      await appStore.deleteUser(user.id);
    } catch (error) {
      alert(error.message || '删除失败');
    }
  }
};

const formatDate = (dateStr) => {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};
</script>
