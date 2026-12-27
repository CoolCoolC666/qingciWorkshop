# 青瓷制作工坊 · 3D重制版

在 2D 经典五步与装饰工坊玩法之上，用 Three.js 正交 `LatheGeometry` 重制的 3D 青瓷工坊。桥接脚本不改动 2D 的状态机与操作逻辑，只把 `#vaseCanvas` 上的瓶身绘制替换为与 2D 投影严格对齐的 3D 瓶身；陶轮、HUD、工具条、图鉴、制作记录与铜币仍由原工坊脚本负责。

## 目录

- `src/qingci-3d.js`：3D 渲染桥源码（素胚粗陶材质、刻划/点彩/贴花/镂空/耳挂环、WebGL 生命周期加固）。
- `patches/index-3d.patch`、`patches/qingci-app-3d.patch`：在仓库 2D 基础 `web/index.html` 与 `web/assets/js/qingci-app.js` 上叠加 3D 画布、3D 导出与成器卡、6 项修复与桥接事件的补丁。
- `tools/make_offline.py`：把打过补丁的开发态转为正式离线版（标题/眉题改为「3D重制版」、移除测试提示条、新档铜币由 999 改回 0）。
- `tools/build_prod.py`、`tools/qc-storage-preload.js`：把开发目录转换为小红书小工具包的脚本，以及小红书容器 Storage 预加载适配层。
- `assets/` 与 `index.html` 不单独入库；发布时从仓库 `web/` 基础复制到 `3d-workshop/`，打上 `patches/` 两份补丁，再用 esbuild 打包 `src/qingci-3d.js` 后压成 Release 离线包（完整命令见仓库首页“快速开始”）。

## 运行

离线包已把 `index.html` 需要的 `assets/js`、`assets/bg`、`assets/icons` 一并打进 Release 附件 `QingciWorkshop-3D-Remake-v1.0.2-offline.zip`（451,407 B，SHA-256 `bda5b1ecdf0765ffd75c2882fdee26bcbce871f3b3b8e0cf6133ccc18d5a4e87`），解压后根目录直接双击 `index.html` 即可游玩，无需联网或本地服务器。

## 构建

```bash
npm install
npm run build        # 生成 assets/js/qingci-3d.js（es2020，桌面/离线/飞书）
npm run build:xhs    # 生成 ES2017 兼容包（小红书小工具 Chrome61 基线）
```

`qingci-app.js` 由仓库 `web/assets/js/qingci-app.js` 打上 `patches/qingci-app-3d.patch` 得到（包含末尾派发 `qingci3d-bridge-ready` 事件、3D 导出叠加、成器卡与相册保存、制作记录历史成器卡保存、6 项修复与 3D 存档键隔离），再由 `tools/make_offline.py` 做生产转换：`coins: 999` → `coins: 0`、移除 `qcTestBar`、标题眉题改为「3D重制版」。渲染桥监听 `qingci3d-bridge-ready` 或直接启动。

## 3D 渲染要点

- 素胚：暖灰褐泥色 `CLAY=[190,164,142]`，512×512 程序化泥料颗粒（64×64 面片格纹 + 拉坯条带 + 微噪 + 矿物暗点），bump ×3，左上前方主光 + 低环境光，深色口内与素胎唇沿亮圈。
- 施釉：瓶身按 `aGlaze` 顶点属性区分素胎与釉面，未施釉区域保持哑光。
- 装饰：刻划/点彩/贴花/泥条弦带/兽面耳挂环/镂空随器形和旋转贴面。
- 移动端：DPR ≤ 1.5、绘制缓冲约 ≤ 200 万像素；页面隐藏暂停 rAF；WebGL 上下文丢失 / 创建失败 / 渲染异常时自动退回 2D 瓶身渲染。
- 成器卡：1080×1440 竖版成器卡，使用 `#glCanvas3d` 透明瓶身合成；署名「青瓷制作工坊 · 3D 重制版」，眉题 `QINGCI WORKSHOP · 3D`。制作记录每条历史记录也提供「保存图片」，用记录缩略图作为相纸卡片并复用同一套保存与提示接口；旧记录缺 `bellyCm` 时显示「腹径 未记录」。

## 与 2D 原版的关系

2D 正式版独立维护，本仓库 `3d-workshop/` 是 3D 重制版。两者存档键名不同（`qingci3d_workshop_v2` 等），互不影响。