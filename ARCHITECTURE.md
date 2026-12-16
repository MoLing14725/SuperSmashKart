# SuperSmashKart 架构

SuperSmashKart 使用 Three.js 0.170.0 和原生 ES 模块。独立入口 [index.html](index.html) 通过 import map 加载渲染库。ShortGame 导出会把需要的 Three.js 文件和资源放入游戏包，导出方法见[联机开发指南](server/README.md)。

## 主要模块

| 模块 | 职责 |
| --- | --- |
| `src/main.js`、`src/rendering.js` | 初始化渲染器，切换标题、Loading、比赛和结算，管理场景生命周期 |
| `src/track.js`、`src/environment.js` | 赛道采样、碰撞边界、加速带、跳台、地面材质和棕榈湾场景 |
| `src/adventure-layout.js`、`src/adventure-features.js`、`src/adventure-scenery.js` | 云港飞境与珊瑚潮汐的路线、高程、滑翔翼、加速环、水流带和主题场景 |
| `src/world-routes.js`、`src/world-scenery.js`、`src/world-landmarks.js` | 13 条各国主题赛道的控制点、高差、道具配置、环境与地标 |
| `src/world-features.js`、`src/world-props.js` | 动态桥面、道路标识、横穿障碍和灯光信号 |
| `src/menu.js`、`src/world-cards.js` | 选图网格、主题插画、路线轮廓及里程预览 |
| `src/fork.js`、`src/route-deck.js`、`src/venice-deck.js`、`src/giza-deck.js`、`src/alpine-deck.js` | 分岔路面、高差、合流、主题建筑、信号及动态封路 |
| `src/branch-paths.js`、`src/course-map.js` | 分路的几何、坐标投影、选关图和比赛地图 |
| `src/launch-deck.js`、`src/gap-scenery.js` | 飞跃加速板、落地点和断口布景 |
| `src/aqua-kart.js` | 珊瑚潮汐与水城运河的浮筒、潜水侧鳍、螺旋桨和水花、气泡发射点。根据路面和车身高度切换形态，沿用原有碰撞体 |
| `src/kart.js`、`src/input.js`、`src/touch-controls.js`、`src/ai.js` | 本地驾驶、键盘、手柄和多点触控输入、电脑车手 |
| `src/models.js`、`src/camera.js` | 车手与赛车模型、特效挂点、追踪相机 |
| `src/items.js`、`src/effects.js`、`src/unity-vfx.js` | 双道具栏、道具表现、漂移与喷射粒子 |
| `src/coins.js`、`src/coin-visuals.js`、`src/track-position.js` | 赛道金币拾取、道具特效合批、赛道坐标转换 |
| `src/race.js`、`src/menu.js`、`src/hud.js` | 单人比赛、模式与车手选择、计时和成绩界面 |
| `src/online-race.js`、`src/online-motion.js`、`src/room-code.js` | 线上大厅、客户端预测、远端赛车插值和房间码 |
| `room.server.js`、`account.server.js`、`room.json` | ShortGame 房间规则、车手设置和房间配置 |

## 比赛与资源

单人和联机都在发车前准备赛道、道具和车辆。进场 Loading 至少持续 3 秒，并等待地表贴图、沥青法线和粗糙度贴图、车漆 HDR 与粒子图集。资源等待上限为 8 秒。超时使用本场已就绪的资源，迟到的贴图留给后续比赛。

`room.server.js` 中的 `courseLaps(map)` 指定各图的比赛圈数。单人、房间、匹配和菜单共用生成的规则，存档与请求中的旧圈数不会覆盖赛道设置。首位车手冲线后开启 10 秒完赛窗口。等待期结束后，尚未冲线的车手记为 DNF。

坐标使用 Y 轴向上，赛道在 XZ 平面上。赛车模型朝 +Z。排气、轮胎和拖挂道具特效通过模型挂点定位。跨模块的比赛通知使用 `src/events.js` 中的事件总线。

## 联机同步

快速匹配在 `account.server.js` 的 `setup` 中用房间随机源不放回抽取三张地图。本地匹配服务复用同一函数。`room.server.js` 下发 `series`（赛道顺序）、`rounds`（每场按座位记录的积分）及 `staging.ms`。客户端按服务器进度播放抽图和场间积分榜，重连时定位到当前阶段。每场独立加载、倒计时和判定完赛，第三场结束后才提交总分。私人房间仍由房主选图和发车。

除棕榈湾外的 15 条赛道按水平弧长对齐单机和联机的进度。`courseMotion` 根据赛道、进度、横向位置、比赛时间和阶段计算滑翔高度、转向、抓地力、水阻及加速效果。场景、驾驶规则、电脑车手和联机预测共用这些规则。

`nextCourseStage` 根据未弃赛车手的最高圈数决定全场的 `stage`。只要还有车位于变化路段或两端缓冲区，所有车手就继续沿用当前阶段。单机按 `trackT` 判断位置，房间按 `at` 和赛道长度计算进度，联机客户端采用房间下发的阶段。

`src/short-routes.js` 和 `src/grand-routes.js` 用参考图控制点生成赛道。扭转路段由 `src/road-frame.js` 按路程计算横截面角度，路面、护栏与加速带在建模时使用相同的旋转。赛车按所在车道的倾角和纵向坡度放置。绘制时，相机和玩家共用一个刚体变换，绘制后还原，保证物理计算、在线预测和小地图始终使用相同的赛道坐标。

- `WORLD_EVENTS` 为每条各国主题赛道定义 3 个常设机关。`eventCenters` 从 `FORKS` 或 `SECTORS` 读取位置。`SECTORS` 的第二组数据按行驶顺序列出附加机关，三个字符依次对应三个阶段。`-` 表示关闭，`+` 表示开启，`L` 和 `R` 固定左右位置。`eventState` 根据比赛时钟计算机关状态，升降桥绘制和地面采样共用 `bridgeRise`。
- `WORLD_RAMPS` 记录跳台起点、半宽、高度、阶段模式和横向偏移。`activeAt` 判定当前是否启用，省略模式的跳台始终开启。`zoneLane` 调整云港第二段滑翔的金环和珊瑚潮汐的水下海流位置。
- `FORKS` 定义主分岔，`EXTRA_FORKS` 定义额外分岔。额外分岔可以位于主分岔之前，例如吉萨沙海先绕沙丘，再进入墓道。两路共用比赛进度和检查点，各自计算切线、曲率、每单位进度的路程和路面高程。`forkLimits` 限定可通行范围，`deckLift` 提供高程，`litForkPad` 控制分岔加速带。房间源码用 128 偏移编码横向坐标。选关图和小地图通过 `splitCourseMap` 同时绘制分岔、断口和高架。
- `ROAD_WIDTHS` 按赛道进度记录半路宽（米）。`roadHalf` 平滑插值，供路面、护栏、碰撞、房间模拟和地图共用。`ROAD_ISLANDS` 用中心点、米制半径和占单圈比例的半径定义分流岛。花田、樱树、喷泉和方尖碑共用绕行、碰撞和金币规则。`src/median-art.js` 按坡度放置各主题的护圈与指路牌。`src/wind-effects.js` 和 `courseMotion` 使用同一个 `eventState` 计算横风方向和强度。
- `flights(map)` 为两端之间没有路面的飞跃段，`runUp` 根据长度计算加速板的占地，`flightHeight` 计算距离对应的高度。水面与潜水通道由 `ZONES.water` 和 `ZONES.channels` 定义。增加断口时需同步检查分路、加速板、道具箱和机关的位置。

修改 `src/adventure-layout.js` 或 `src/world-routes.js` 的路线或道具布局后，先用 `node tools/generate-courses.mjs .local-tools/three-deps/node_modules/three` 更新房间数据，再按下文更新浏览器模块。加上 `--check` 可以只检查数据是否一致。

ShortGame 线上房间由 `room.server.js` 计算权威状态。房间每 33 ms 更新一次，赛车物理以每秒 60 步为目标。浏览器预测本车，按服务器快照插值显示其他车辆。联机客户端为比赛 Loading 报告就绪，房间统一进入发车倒计时。

金币布局、拾取半径、电脑车手选线和极速倍率写在共享规则区。`APEX_ROWS` 指定各国主题赛道的金币排位置与横向偏移。`coinLayout` 在每个分岔处为两条支路分别布置金币。单人和房间按赛道进度排序后分配相同的金币编号。`coinReady` 记录每个点位下次可拾取的比赛时间，单位为毫秒。联机由房间判定归属，客户端根据拾取、丢失和护盾拦截的累计次数播放反馈。

受击掉落的金币单独存入 `drops`，用负数编号与固定点位区分。`scatterCoins` 记录车手、受击时间和赛道上的落点，`expireDrops` 清理过期金币，`claimDrops` 在拾取时立即移除金币。单机和联机共用这些规则。联机客户端只根据房间快照绘制抛物线和落点，避免重复生成。

首次导出前运行 `npm ci --prefix tools` 安装锁定版本的 Terser。导出时，`tools/build-shortgame.mjs` 先从可读源码提取浏览器规则，再由 `tools/room-source.mjs` 移除注释和多余空白、缩短局部变量名，保留导出名和网络消息字段，检查房间脚本是否在 64 KiB 以内。ShortGame 预览和打包都使用导出目录中的脚本。

`src/race-rules.js` 与 `src/online-driving.js` 是根据服务器规则生成的浏览器模块。修改共享驾驶规则时，从仓库根目录用 `node tools/online-driving-source.mjs` 更新生成文件，再运行 `node --test server/*.test.mjs` 检查一致性。
