# 统一登录平台集成指南

## OAuth 2.0 流程 (授权码模式)

1. **引导用户跳转至授权服务器**
   ```
   GET /oauth/authorize?response_type=code&client_id=YOUR_CLIENT_ID&redirect_uri=YOUR_REDIRECT_URI&scope=openid profile&state=random_state
   ```

2. **获取授权码**
   服务器验证成功后，将重定向回您的 `redirect_uri`，并附带 `code` 参数。

3. **使用授权码交换令牌**
   ```bash
   POST /oauth/token
   Content-Type: application/x-www-form-urlencoded

   grant_type=authorization_code&code=AUTHORIZATION_CODE&client_id=YOUR_CLIENT_ID&client_secret=YOUR_CLIENT_SECRET&redirect_uri=YOUR_REDIRECT_URI
   ```

4. **访问受保护资源**
   在请求头中使用 `access_token` 进行身份验证：
   ```bash
   GET /api/userinfo
   Authorization: Bearer ACCESS_TOKEN
   ```

## SDK 调用示例 (Node.js)

```javascript
const axios = require('axios');

async function getUserInfo(code) {
  // 1. 交换令牌
  const tokenRes = await axios.post('http://localhost:3000/oauth/token', {
    grant_type: 'authorization_code',
    code,
    client_id: 'YOUR_CLIENT_ID',
    client_secret: 'YOUR_CLIENT_SECRET',
    redirect_uri: 'YOUR_REDIRECT_URI'
  });

  const { access_token } = tokenRes.data;

  // 2. 获取用户信息
  const userRes = await axios.get('http://localhost:3000/api/userinfo', {
    headers: { Authorization: `Bearer ${access_token}` }
  });

  return userRes.data;
}
```
