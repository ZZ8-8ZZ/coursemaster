-- 创建数据库（可自定义数据库名，比如叫`notify_system`）
CREATE DATABASE IF NOT EXISTS coursemaster 
DEFAULT CHARSET utf8mb4 
COLLATE utf8mb4_unicode_ci;
-- 1. 用户表 (Users)
-- 实现需求：用户注册登录、数据独立、Bark 推送配置
CREATE TABLE `users` (
    `user_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY COMMENT '用户唯一标识',
    `username` VARCHAR(50) NOT NULL UNIQUE COMMENT '登录用户名',
    `password_hash` VARCHAR(255) NOT NULL COMMENT '加密后的密码',
    `enable_bark` TINYINT(1) DEFAULT 0 COMMENT '是否开启推送: 0-关闭, 1-开启',
    `bark_key` VARCHAR(100) DEFAULT NULL COMMENT 'Bark Key，开启推送时必填',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户基础信息表';

-- 2. 学期表 (Semesters)
-- 实现需求：支持多学期、学期数据隔离、周数配置
CREATE TABLE `semesters` (
    `semester_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `user_id` BIGINT UNSIGNED NOT NULL COMMENT '归属用户',
    `semester_name` VARCHAR(50) NOT NULL COMMENT '学期名称，如：2025春季学期',
    `total_weeks` INT DEFAULT 18 COMMENT '学期总周数',
    `current_week` INT DEFAULT 1 COMMENT '当前教学周',
    `is_active` TINYINT(1) DEFAULT 0 COMMENT '是否为当前默认显示的学期',
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='学期管理表';

-- 3. 作息时间配置表 (Time_Settings)
-- 实现需求：具体上课时间点、节次安排 (跟随学期变动)
CREATE TABLE `time_settings` (
    `time_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `semester_id` BIGINT UNSIGNED NOT NULL COMMENT '归属学期',
    `period_order` INT NOT NULL COMMENT '第几节课，如: 1',
    `start_time` TIME NOT NULL COMMENT '上课时间，如: 08:00:00',
    `end_time` TIME NOT NULL COMMENT '下课时间，如: 08:45:00',
    FOREIGN KEY (`semester_id`) REFERENCES `semesters`(`semester_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='节次时间配置表';

-- 4. 课程表 (Courses)
-- 实现需求：课程增删改查、标签系统、自定义标签
CREATE TABLE `courses` (
    `course_id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    `semester_id` BIGINT UNSIGNED NOT NULL COMMENT '数据隔离核心：课程属于特定学期',
    `name` VARCHAR(100) NOT NULL COMMENT '课程名称',
    `teacher` VARCHAR(50) DEFAULT NULL COMMENT '授课教师',
    `location` VARCHAR(100) DEFAULT NULL COMMENT '上课地点',
    
    -- 排课信息
    `day_of_week` TINYINT NOT NULL COMMENT '星期几: 1-7',
    `start_period` INT NOT NULL COMMENT '开始节次，对应 time_settings.period_order',
    `end_period` INT NOT NULL COMMENT '结束节次',
    
    -- 标签系统 (Req 5)
    `tag_name` VARCHAR(20) DEFAULT '上课' COMMENT '标签文字：上课、停课、调课',
    `tag_type` VARCHAR(20) DEFAULT 'normal' COMMENT '标签类型(用于前端配色)：normal(蓝), danger(红), warning(黄)',
    
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (`semester_id`) REFERENCES `semesters`(`semester_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='课程主表';

-- 索引优化（提升查询性能）
CREATE INDEX `idx_user_semesters` ON `semesters` (`user_id`, `is_active`);
CREATE INDEX `idx_semester_courses` ON `courses` (`semester_id`, `day_of_week`);