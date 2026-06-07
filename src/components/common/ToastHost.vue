<script setup>
import { storeToRefs } from 'pinia';
import { useFeedbackStore } from '../../stores/feedbackStore';
import { markRaw } from 'vue';
import { 
  CheckCircle, 
  AlertCircle, 
  Info, 
  AlertTriangle 
} from 'lucide-vue-next';

const feedbackStore = useFeedbackStore();
const { toasts } = storeToRefs(feedbackStore);

const tone = {
  success: {
    border: 'border-emerald-400',
    icon: markRaw(CheckCircle),
    text: 'text-emerald-600',
  },
  error: {
    border: 'border-rose-400',
    icon: markRaw(AlertCircle),
    text: 'text-rose-600',
  },
  info: {
    border: 'border-sky-400',
    icon: markRaw(Info),
    text: 'text-sky-600',
  },
  warning: {
    border: 'border-amber-400',
    icon: markRaw(AlertTriangle),
    text: 'text-amber-600',
  },
};
</script>

<template>
  <div class="fixed top-4 right-4 z-[60] space-y-3 max-w-sm">
    <TransitionGroup name="toast">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="glass-card border-l-4 p-4 shadow-lg"
        :class="tone[toast.type || 'info'].border"
      >
        <div class="flex items-start gap-3">
          <div class="shrink-0" :class="tone[toast.type || 'info'].text">
            <component :is="tone[toast.type || 'info'].icon" :size="20" />
          </div>
          <div class="flex-1">
            <p class="text-sm font-semibold" :class="tone[toast.type || 'info'].text">
              {{ toast.title }}
            </p>
            <p class="text-xs text-slate-600 mt-1">{{ toast.message }}</p>
          </div>
          <button class="text-xs text-slate-400 hover:text-slate-600" @click="feedbackStore.removeToast(toast.id)">
            关闭
          </button>
        </div>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.25s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(40px);
}
</style>
