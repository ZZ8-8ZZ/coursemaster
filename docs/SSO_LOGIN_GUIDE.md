# SSO 登录集成说明文档

本文档旨在说明如何在本系统中配置和使用 **统一登录平台 (SSO)** 进行授权登录。

## 1. 业务流程

系统采用标准的 OAuth 2.0 授权码模式（Authorization Code Grant）：

1.  **引导登录**: 前端跳转或用户点击登录按钮，访问后端的 `/auth/sso/login` 接口。
2.  **平台授权**: 浏览器重定向至 SSO 平台，用户输入账号密码并授权。
3.  **授权回调**: SSO 平台带着 `code` 重定向回后端的 `/auth/sso/callback` 接口。
4.  **令牌交换**: 后端自动使用 `code` 换取 `access_token` 并获取用户信息。
5.  **用户同步**: 后端检查本地数据库，若用户不存在则自动创建，若存在则更新状态。
6.  **登录成功**: 后端将浏览器重定向至前端指定的 `FRONTEND_URL`，并在 URL 参数中携带 `userId` 和 `apiKey`。

## 2. 环境变量配置

在 `.env` 文件中配置以下变量：

```env
# SSO 客户端标识
SSO_CLIENT_ID=your_client_id
# SSO 客户端密钥
SSO_CLIENT_SECRET=your_client_secret

# SSO 平台接口地址
SSO_AUTHORIZE_URL=http://sso-server.com/oauth/authorize
SSO_TOKEN_URL=http://sso-server.com/oauth/token
SSO_USER_INFO_URL=http://sso-server.com/api/userinfo

# 本系统回调地址 (必须在 SSO 平台注册为合法 Redirect URI)
SSO_REDIRECT_URI=http://your-admin-api.com/api/v1/auth/sso/callback

# 登录成功后跳转的前端地址
FRONTEND_URL=http://your-admin-web.com/login-success
```

## 3. 后端接口说明

### 3.1 引导登录入口
-   **URL**: `GET /api/v1/auth/sso/login`
-   **参数**: 
    -   `state` (可选): 随机字符串，用于防止 CSRF 攻击。
-   **行为**: 直接 302 重定向至 SSO 平台授权页。

### 3.2 授权回调接口
-   **URL**: `GET /api/v1/auth/sso/callback`
-   **参数**: 
    -   `code`: SSO 平台传回的授权码。
-   **行为**: 
    -   验证成功：重定向至 `${FRONTEND_URL}?userId=xxx&apiKey=xxx`。
    -   验证失败：返回错误 JSON 或重定向至前端错误页。

## 4. 前端集成建议

### 4.1 发起登录
在前端登录页面，放置一个“统一登录平台登录”按钮，点击后执行：
```javascript
window.location.href = 'http://your-admin-api.com/api/v1/auth/sso/login';
```

### 4.2 处理回调
在前端 `FRONTEND_URL` 对应的页面（如 `/login-success`）中：
1. 从 URL 中解析 `userId` 和 `apiKey`。
2. 将这些信息存入 `localStorage` 或 `Cookie`。
3. 跳转至后台主页。

```javascript
// 示例代码
const params = new URLSearchParams(window.location.search);
const userId = params.get('userId');
const apiKey = params.get('apiKey');

if (userId && apiKey) {
  localStorage.setItem('user_id', userId);
  localStorage.setItem('api_key', apiKey);
  window.location.href = '/dashboard';
} else {
  alert('登录失败，请重试');
  window.location.href = '/login';
}
```

## 5. 安全注意事项

1.  **API Key 安全**: `apiKey` 在 URL 中传输存在被拦截风险。建议生产环境务必使用 **HTTPS**。
2.  **账号同步**: 系统目前通过 `email` 或 `username` 匹配用户。请确保 SSO 平台返回的信息中包含这两个字段之一。
3.  **本地密码**: SSO 登录的用户本地 `password_hash` 会被设置为 `SSO_USER`，无法通过常规密码登录接口进入。
