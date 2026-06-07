import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router, { setupRouterGuard } from './router';
import { setOnUnauthorized } from './services/httpClient';
import { useAppStore } from './stores/appStore';
import './styles/tailwind.css';

const app = createApp(App);
const pinia = createPinia();

setupRouterGuard(router, pinia);

// 配置 401 自动跳转
setOnUnauthorized(() => {
  const appStore = useAppStore(pinia);
  if (appStore.currentUserId) {
    appStore.logout();
    router.push('/auth');
  }
});

app.use(pinia);
app.use(router);
app.mount('#app');
