# SuperSmashKart 联机开发指南

## ShortGame 正式联机

在 ShortGame 登录后，从 **开始游戏 → 在线联机** 进入，选择车手和比赛配置，再创建私人房间、输入房间码加入好友，或快速匹配。房主在创建前可从 [16 条赛道](../README.zh-CN.md#赛道)中选图。快速匹配使用棕榈湾赛道。

- 快速匹配使用棕榈湾赛道，固定 2 圈，按排量和转向方式分组。等待 60 秒后，ShortGame 可补充电脑车手。凑齐 8 位车手后进入比赛加载。
- 私人房间使用房主的比赛设置，满 8 位后由房主选择发车。线上版本使用以 `SG-` 开头的 19 字符房间码，同一游戏版本的玩家可用短码加入。完整房间 ID 和邀请链接也可作为输入。
- 进入比赛时，客户端完成 Loading 后向服务器报告就绪。服务器等待真人车手就绪或达到 15 秒上限，再同步发车倒计时。

## 构建与预览

在仓库根目录用 Node.js 22 或更新版本执行以下命令。

```powershell
npm ci --prefix tools
npm install --prefix .local-tools/three-deps --no-save --package-lock=false three@0.170.0
node tools/build-shortgame.mjs .local-tools/shortgame-preview/build .local-tools/three-deps/node_modules/three
node shortgame-adapt/scripts/preview.mjs .local-tools/shortgame-preview/build 8112
```

打开 [ShortGame 本地预览](http://127.0.0.1:8112/)。导出目录包含 `index.html`、`room.json`、`room.server.js` 和 `account.server.js`，以及本地渲染依赖和游戏资产。

## 本地联机服务

用同一个导出目录运行备用服务，可以在本地验证独立房间、匹配和逐个补位的电脑车手。

```powershell
node server/online.mjs --preview .local-tools/shortgame-preview/build 8094
```

打开 [本地联机预览](http://127.0.0.1:8094/)，在不同标签页使用不同的测试账号。访客可玩单人。独立服务的私人房间使用六字符短码，房主可设定 2–8 个席位、赛道和排量，圈数由赛道决定，并可添加电脑车手或踢出选中的车手。独立服务的快速匹配按排量和转向分组，每隔随机 10–30 秒填入一名电脑车手，开赛前新加入的真人优先替换电脑车手。

用以下命令测试房间逻辑、客户端预测和共用赛车规则。

```powershell
node --test server/*.test.mjs
```

## 独立服务部署

部署 `server/online.mjs` 时，需要通过 HTTPS 提供访问，设置 `TKR_SESSION_KEY` 为至少 32 随机字节的 Base64URL 编码，并可用 `TKR_PORT` 指定端口。房间和比赛保存在进程内存中，部署只使用一个实例。在对应的 ShortGame 商店配置中启用 `multiplayer` 和 `externalMultiplayer`。

启动集成在服务器端校验 ShortGame 账户身份以及非访客状态，再调用 `server/session.mjs` 的 `issueSession`，为该账户签发短期凭证。在加载 `src/main.js` 前，将服务地址和客户端凭证注入游戏 iframe。

```js
window.TurboKartOnline = { endpoint: raceServiceHttpsOrigin, token: verifiedSessionToken };
```

启动参数可附带 `room` 房间码。客户端会核对凭证身份与 ShortGame 账户，服务端逐次验证凭证，并以验证过的用户名显示车手名单和排名。
