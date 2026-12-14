# SuperSmashKart

[English](README.md) · **简体中文**

SuperSmashKart 是一款用 Three.js 制作的 3D 网页卡丁车游戏。选一名车手，在棕榈湾赛道漂移过弯、抢道具、争夺第一。支持单人与电脑对战，也可以在 ShortGame 和朋友联机。

[在 ShortGame 游玩](https://shortgame.ai/g/supersmashkart)

![在棕榈湾赛道漂移的画面](docs/screenshots/drift-sparks.png)

## 游戏玩法

- 选择 **8 名车手**之一和 50cc、100cc 或 150cc 排量。各车手的速度、加速、操纵和重量不同。手动和智能转向都由玩家控制油门、漂移方向和道具。
- 入弯时按住漂移键并打方向，松开后按蓄力档位获得**漂移加速**。发车倒计时末段踩油门可触发起步加速。在跳台腾空时按漂移键做特技，落地时也能获得加速。
- **双道具栏**可以储存两个道具。长按道具键可把香蕉、绿壳或红壳拖在车尾，挡住从后方来袭的道具，松开后使用。
- 单人模式与 7 名电脑车手比赛。登录 ShortGame 后可创建私人房间、用房间码加入好友，或按排量和转向方式快速匹配。**联机最多 8 名车手**，私人房间满员后由房主发车。
- 首位车手冲线后开始 **10 秒完赛倒计时**，到时未冲线的车手记为 DNF。

游戏面向桌面浏览器，使用 16:9 横屏，支持键盘和标准手柄。界面随浏览器语言显示简体中文或英文。

## 操作

| 动作 | 键盘 | 标准手柄 |
| --- | --- | --- |
| 加速 | W / ↑ | A / RT |
| 刹车、倒车 | S / ↓ | B / LT |
| 转向 | A、D / ←、→ | 左摇杆 |
| 漂移、腾空特技 | 空格 / 右 Shift | RB / X |
| 使用道具 | E / X / 左 Shift | LB / Y |
| 回头看 | C | 按下左或右摇杆 |
| 暂停单人比赛 | Esc / P | Start |

| 车手选择 | 完赛结算 |
| --- | --- |
| ![车手选择界面](docs/screenshots/racer-selection.png) | ![比赛结算和车手排名](docs/screenshots/race-results.png) |

## 本地运行

安装 Node.js 后，在仓库根目录启动静态服务器。浏览器需要通过 jsDelivr 加载 Three.js 0.170.0。

```bash
git clone https://github.com/MoLing14725/SuperSmashKart.git
cd SuperSmashKart
npx --yes http-server@14.1.1 -a 127.0.0.1 -p 8080 -c-1
```

启动后打开浏览器即可体验单人比赛。[本地游戏](http://127.0.0.1:8080/)

本地联机预览与 ShortGame 导出步骤见[联机开发指南](server/README.md)。

## 开发文档

- [项目架构](ARCHITECTURE.md)介绍比赛流程、渲染和联机同步。
- [联机开发指南](server/README.md)包含 ShortGame 导出、本地联机预览和测试命令。

## 署名与许可

SuperSmashKart 基于 BridgeMind 的 Turbo Kart Rally 开发。[上游项目](https://github.com/bridge-mind/turbo-kart-rally) · [MIT 许可证和原项目版权声明](LICENSE)

字体许可位于 [assets/fonts](assets/fonts)，材质来源见[材质署名](assets/material-lab/ATTRIBUTION.md)。
