import { defineStore } from 'pinia';

export const useFeedbackStore = defineStore('feedback', {
  state: () => ({
    toasts: [],
  }),
  actions: {
    pushToast({ title, message, type = 'info', duration = 3200 }) {
      const id = crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);
      this.toasts.push({ id, title, message, type });
      setTimeout(() => {
        this.removeToast(id);
      }, duration);
    },
    removeToast(id) {
      this.toasts = this.toasts.filter((toast) => toast.id !== id);
    },
    success(message) {
      this.pushToast({ title: '操作成功', message, type: 'success' });
    },
    error(message) {
      this.pushToast({ title: '操作失败', message, type: 'error', duration: 6000 });
    },
    info(message) {
      this.pushToast({ title: '提示', message, type: 'info' });
    },
  },
});
