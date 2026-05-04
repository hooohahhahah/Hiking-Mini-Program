# 徒步旅行系统项目结构

## 整体架构
- 前端：微信小程序 + Vue.js网页端
- 后端：Node.js + Express + MongoDB
- 地图服务：高德地图API

## 目录结构
```
HIKING/
├── miniprogram/          # 微信小程序
│   ├── pages/            # 页面文件
│   │   ├── hiking/       # 徒步模块
│   │   ├── track/        # 轨迹模块
│   │   ├── sos/          # SOS模块
│   │   ├── equipment/    # 装备模块
│   │   └── user/         # 个人中心
│   ├── components/       # 组件
│   ├── utils/            # 工具函数
│   ├── services/         # API服务
│   ├── app.js            # 小程序入口
│   ├── app.json          # 全局配置
│   └── app.wxss          # 全局样式
├── web/                  # 网页端（管理后台）
│   ├── src/              # 源码
│   ├── public/           # 静态资源
│   ├── package.json      # 依赖配置
│   └── vite.config.js    # Vite配置
├── server/               # 后端服务
│   ├── routes/           # 路由
│   ├── models/           # 数据模型
│   ├── controllers/      # 控制器
│   ├── middleware/       # 中间件
│   ├── utils/            # 工具函数
│   ├── app.js            # 后端入口
│   └── package.json      # 依赖配置
└── README.md             # 项目说明
```