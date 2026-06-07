<script setup>
import { computed } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import AppSidebar from './components/layout/AppSidebar.vue';
import AppHeader from './components/layout/AppHeader.vue';
import ToastHost from './components/common/ToastHost.vue';
import { useAppStore } from './stores/appStore';

const route = useRoute();
const appStore = useAppStore();
appStore.initialize();

const showShell = computed(() => route.meta?.layout !== 'auth');
</script>

<template>
  <div class="min-h-screen text-slate-800">
    <div v-if="showShell" class="flex min-h-screen bg-slate-100">
      <AppSidebar />
      <div class="flex-1 flex flex-col bg-gradient-to-br from-slate-50 via-white to-indigo-50">
        <AppHeader />
        <main class="flex-1 overflow-y-auto p-6 md:p-10">
          <RouterView />
        </main>
      </div>
    </div>

    <div v-else>
      <RouterView />
    </div>

    <ToastHost />
  </div>
</template>
