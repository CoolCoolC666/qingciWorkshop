# 青瓷制作工坊·3D重制版

用 Three.js 在网页里重制的青瓷制作工坊：拉坯、刻花、点彩、贴花、泥条弦带、镂空、素烧、多次施釉、装饰工坊与窑火实验都可以玩。

> **项目完整记录（图文版）**：[从「一起玩泥巴」到 qingciWorkshop：一只青瓷瓶的五天开源重制记](https://pcnggp61tm54.feishu.cn/docx/K69ZdFVe3oP96Gx82i8cn5scnYd)

- 在线体验（3D 重制版，飞书/豆包）：<https://pcnggp61tm54.doubao.link/app/app_17mr8zs9nj2>
- 离线可玩包（v1.0.2）：[Releases · 3d-v1.0.2](https://github.com/CoolCoolC666/qingciWorkshop/releases/tag/3d-v1.0.2)
- 数字人文技术小组素材包：[Releases · dh-materials-v1.0.0](https://github.com/CoolCoolC666/qingciWorkshop/releases/tag/dh-materials-v1.0.0)

## 仓库结构

| 目录 / 文件 | 内容 |
| --- | --- |
| `web/` | 2D 经典版页面、脚本、图标与背景；也是 3D 构建的基础 |
| `3d-workshop/` | 3D 重制版：`src/qingci-3d.js`、渲染补丁、构建与生产转换脚本、`package.json` |
| `release-notes/` | 3D 重制版与素材包发布说明 |
| `docs/` | 3D 重制版发布记录与成器卡接入记录 |
| `LICENSE` / `NOTICE.md` | MIT 许可与第三方素材说明 |

## 快速开始

只想玩：从 [3d-v1.0.2](https://github.com/CoolCoolC666/qingciWorkshop/releases/tag/3d-v1.0.2) 下载 `QingciWorkshop-3D-Remake-v1.0.2-offline.zip`，解压后双击根目录 `index.html`，无需联网或本地服务器。

从源码构建：

```bash
cd 3d-workshop
npm install
npm run build        # 生成 assets/js/qingci-3d.js（es2020）
npm run build:xhs    # 生成 ES2017 兼容包（小红书小工具 Chrome61 基线）
```

完整组装顺序（把 `web/` 基础复制进 `3d-workshop/`、打上 `patches/` 补丁、执行 `tools/make_offline.py` 与 `npm run build`）见 [`3d-workshop/README.md`](3d-workshop/README.md)。

## 技术要点

- 瓶子是旋转曲面：Three.js 正交相机 + `LatheGeometry` 在页面内实时生成瓶身，拖动拉坯直接改轮廓顶点。
- 素胎与釉光分离：暖灰褐程序化粗陶颗粒；逐顶点 `aGlaze` 权重让素胎保持哑光，只有实际施釉区域出现釉光。
- 装饰贴合瓶面：刻花、点彩、贴花、泥条弦带、兽面耳挂环、镂空随器形和旋转贴合，不凸起、不脱模。
- 移动端加固：DPR ≤ 1.5、绘制缓冲约 ≤ 200 万像素；页面隐藏暂停渲染；WebGL 上下文丢失或初始化失败自动退回 2D 瓶身。
- 成器卡（2D v1.4.3 / 3D v1.0.2）：2D 与 3D 成器页统一导出 1080×1440 竖版成器卡，含宣纸底、细线框、宋体标题、朱红「珍品」印章、当前瓶身与四栏动态规格；小红书容器调用 `writeTempFile` + `saveImageToPhotosAlbum` 写入相册，浏览器与离线版下载 PNG。制作记录里每条历史作品也可点「保存图片」导出同版式成器卡，与成器页共用同一套保存与提示接口，记录缩略图以相纸卡片呈现并标注制作时间。

## 使用边界

- 代码以 MIT 许可发布；游戏截图、封面、图标和自录录屏为项目原创，可用于课程作业与组内协作。
- 本仓库**不包含**课程内部教师资料（课程图表、教材扫描件、OCR 全文等）；需要时请从课程组获取，不要放入本仓库。
- 素材包里的新华社参考图已随附出处，仅作课堂学习参考；详见 [NOTICE.md](NOTICE.md)。
- 《龙泉青瓷志》等书刊只在代码与文档中引用必要事实，不随仓库分发原书扫描件。

## 更新记录

- 2026-12-27：2D v1.4.3 / 3D v1.0.2 为制作记录增加历史成器卡保存，与成器页共用保存链路；记录缩略图升至 300×384 并兼容旧记录。两版小红书新版本已完成预览确认并提交审核（审核中）。见 [`docs/32-制作记录成器卡保存-20261227.md`](docs/32-制作记录成器卡保存-20261227.md)、[`release-notes/v1.4.3.md`](release-notes/v1.4.3.md) 与 [`release-notes/3d-remake-v1.0.2.md`](release-notes/3d-remake-v1.0.2.md)。
- 2026-12-27：成器卡接入 2D 与 3D 源码，小红书保存改走相册 API；见 [`docs/30-成器卡接入与小红书画廊保存-20261227.md`](docs/30-成器卡接入与小红书画廊保存-20261227.md) 与 [`release-notes/v1.4.2.md`](release-notes/v1.4.2.md)。
- 2026-12-27：3D 版更名为「青瓷制作工坊·3D重制版」，v1.0.1 接入成器卡与保存提示条并重新提交小红书审核；见 [`release-notes/3d-remake-v1.0.1.md`](release-notes/3d-remake-v1.0.1.md) 与 [`docs/31-3D改名与v1.0.1发布记录-20261227.md`](docs/31-3D改名与v1.0.1发布记录-20261227.md)。
