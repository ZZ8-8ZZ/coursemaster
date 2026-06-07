import { createRouter, createWebHistory } from 'vue-router';
import { useAppStore } from '../stores/appStore';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/dashboard' },
    {
      path: '/auth',
      component: () => import('../views/AuthView.vue'),
      meta: { layout: 'auth', title: '登录 / 注册' },
    },
    {
      path: '/login-success',
      alias: '/login-success.html',
      component: () => import('../views/SSOCallbackView.vue'),
      meta: { layout: 'auth', title: 'SSO 登录中...' },
    },
    {
      path: '/verify-email',
      alias: '/verify-success.html',
      component: () => import('../views/VerifyEmailView.vue'),
      meta: { layout: 'auth', title: '邮箱验证' },
    },
    {
      path: '/dashboard',
      component: () => import('../views/DashboardView.vue'),
      meta: { requiresAuth: true, title: '仪表盘' },
    },
    {
      path: '/courses',
      component: () => import('../views/CoursesView.vue'),
      meta: { requiresAuth: true, title: '课程管理' },
    },
    {
      path: '/settings',
      component: () => import('../views/SettingsView.vue'),
      meta: { requiresAuth: true, title: '时间与推送设置' },
    },
    {
      path: '/notifications',
      component: () => import('../views/NotificationsView.vue'),
      meta: { requiresAuth: true, title: '通知日志' },
    },
    {
      path: '/profile',
      component: () => import('../views/UserCenterView.vue'),
      meta: { requiresAuth: true, title: '个人中心' },
    },
    {
      path: '/admin/users',
      component: () => import('../views/UserManagementView.vue'),
      meta: { requiresAuth: true, title: '用户管理' },
    },
    {
      path: '/admin/app-versions',
      component: () => import('../views/AppVersionView.vue'),
      meta: { requiresAuth: true, title: 'App包管理' },
    },
    { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
  ],
});

export function setupRouterGuard(appRouter, pinia) {
  appRouter.beforeEach((to, from, next) => {
    const appStore = useAppStore(pinia);

    if (!appStore.initialized) {
      appStore.initialize();
    }

    if (to.meta?.requiresAuth && !appStore.currentUserId) {
      next('/auth');
      return;
    }

    if (to.path === '/auth' && appStore.currentUserId) {
      next('/dashboard');
      return;
    }

    if (to.meta?.title) {
      document.title = `${to.meta.title} · CourseMaster`;
    }

    next();
  });
}

export default router;
