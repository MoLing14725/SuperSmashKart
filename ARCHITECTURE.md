# SuperSmashKart 架构

SuperSmashKart 使用 Three.js 0.170.0 和原生 ES 模块。独立入口 [index.html](index.html) 通过 import map 加载渲染库。ShortGame 导出会把需要的 Three.js 文件和资源放入游戏包，导出方法见[联机开发指南](server/README.md)。

## 主要模块

| 模块 | 职责 |
| --- | --- |
| `src/main.js`、`src/rendering.js` | 初始化渲染器，切换标题、Loading、比赛和结算，管理场景生命周期 |
| `src/track.js`、`src/environment.js` | 棕榈湾赛道、场景、加速带、跳台和地面材质 |
| `src/kart.js`、`src/input.js`、`src/ai.js` | 本地驾驶、键盘和手柄输入、电脑车手 |
| `src/models.js`、`src/camera.js` | 车手与赛车模型、特效挂点、追踪相机 |
| `src/items.js`、`src/effects.js`、`src/unity-vfx.js` | 双道具栏、道具表现、漂移与喷射粒子 |
| `src/race.js`、`src/menu.js`、`src/hud.js` | 单人比赛、模式与车手选择、计时和成绩界面 |
| `src/online-race.js`、`src/online-motion.js`、`src/room-code.js` | 线上大厅、客户端预测、远端赛车插值和房间码 |
| `room.server.js`、`account.server.js`、`room.json` | ShortGame 房间规则、车手设置和房间配置 |

## 比赛与资源

单人和联机都在发车前准备赛道、道具和车辆。进场 Loading 至少持续 3 秒，并等待地表贴图、沥青法线和粗糙度贴图、车漆 HDR 与粒子图集。资源等待上限为 8 秒。超时使用本场已就绪的资源，迟到的贴图留给后续比赛。

比赛首位车手冲线后开启 10 秒完赛窗口。单人由 `RaceManager` 判定圈数、名次和完赛，联机由房间状态决定。等待期结束后，尚未冲线的车手记为 DNF。

坐标使用 Y 轴向上，赛道在 XZ 平面上。赛车模型朝 +Z。排气、轮胎和拖挂道具特效通过模型挂点定位。跨模块的比赛通知使用 `src/events.js` 中的事件总线。

## 联机同步

ShortGame 线上房间由 `room.server.js` 计算权威状态。房间每 33 ms 更新一次，赛车物理以每秒 60 步为目标。浏览器预测本车，按服务器快照插值显示其他车辆。联机客户端为比赛 Loading 报告就绪，房间统一进入发车倒计时。

`src/race-rules.js` 与 `src/online-driving.js` 是根据服务器规则生成的浏览器模块。修改共享驾驶规则时，从仓库根目录用 `node tools/online-driving-source.mjs` 更新生成文件，再运行 `node --test server/*.test.mjs` 检查一致性。
