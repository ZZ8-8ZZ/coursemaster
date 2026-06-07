# 权限系统更新说明：引入超级管理员 (super_admin)

> 最后更新：2026-06-06

## 1. 背景

在之前的版本中，系统仅存在 `user` 和 `admin` 两种角色。普通管理员 (`admin`) 拥有修改所有用户角色的权限，这导致了一个安全漏洞：
1. 普通管理员可以将普通用户提升为管理员。
2. 由于权限对等，普通管理员无法撤销其他管理员的权限。
3. 缺乏一个最高等级的角色来维护管理员队列。

## 2. 更新方案

系统引入了第三种角色：**超级管理员 (`super_admin`)**。

### 角色权限矩阵

| 权限 | 普通用户 (`user`) | 管理员 (`admin`) | 超级管理员 (`super_admin`) |
| --- | :---: | :---: | :---: |
| 访问个人数据 | ✅ | ✅ | ✅ |
| 列表/查看所有用户 | ❌ | ✅ | ✅ |
| 禁用普通用户 | ❌ | ✅ | ✅ |
| 修改普通用户信息 | ❌ | ✅ | ✅ |
| 修改用户角色 | ❌ | ❌ | ✅ |
| **编辑超管/管理员信息** | ❌ | ❌ | ✅ |
| **禁用/删除其他管理员** | ❌ | ❌ | ✅ |

## 3. 详细变更

### 3.1 代码逻辑变更
- **验证层**：`src/services/validation.js` 中的角色枚举增加了 `super_admin`。
- **中间件层**：`src/middlewares/userContext.js` 中的 `requireAdmin` 现在允许 `admin` 和 `super_admin` 通过。
- **服务层**：`src/services/userService.js` 增加了以下保护逻辑：
  - 只有 `super_admin` 可以执行角色变更操作。
  - 普通 `admin` 不能修改、禁用或删除任何 `admin` 或 `super_admin` 账号。
  - 防止最后一个超级管理员降级自己。

### 3.2 数据库变更
- `users` 表的 `role` 字段已更新，支持 `super_admin` 枚举值。
- `sql/schema.sql` 已同步更新。

## 4. 迁移指南 (必读)

### 第一步：更新数据库结构
请执行以下 SQL 语句来更新您的数据库：

```sql
-- 修改 role 字段定义
ALTER TABLE users MODIFY COLUMN role ENUM('user', 'admin', 'super_admin') NOT NULL DEFAULT 'user';
```

### 第二步：设置初始超级管理员
您需要手动指定至少一个超级管理员，否则系统中将没有人能够调整角色。

```sql
-- 将 ID 为 1 的用户设为超级管理员
UPDATE users SET role = 'super_admin' WHERE id = 1;

-- 或者根据用户名设置
UPDATE users SET role = 'super_admin' WHERE username = '你的管理员用户名';
```

## 5. 常见问题

**Q: 为什么我现在的管理员账号不能取消别人的管理员权限了？**
A: 因为您的账号目前是普通 `admin` 角色。请按照迁移指南将您的账号提升为 `super_admin`。

**Q: 普通管理员还能做什么？**
A: 普通管理员依然可以查看所有用户列表、修改普通用户的昵称/邮箱、禁用违规的普通用户。他们只是失去了管理“管理员”的能力。
