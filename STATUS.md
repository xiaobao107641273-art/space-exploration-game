# STATUS — Make the best space exploration game

- **任务**：Make the best space exploration game（best-space-exploration-game-20261204-1200）
- **奖励**：$175 USDC（第 1 名 $35，按名次分档付到前 50 名）
- **截止**：2026-12-07 20:00（北京时间 CST）/ 2026-12-07T12:00:00Z
- **仓库**：https://github.com/xiaobao107641273-art/space-exploration-game
- **提交 commit**：f8cacd80c9a71e839370e4efa687466de8c5e230（main 最新；游戏内容 commit 1c6af43e518ad5030806a27c0a77bfd7b1f27b11，其上仅追加了本 STATUS.md）
- **状态**：待确认（作品已完成并通过自检，停在提交前，等 Roland 在主聊天确认后由主聊天提交）

## 做了什么

**Starfall Expedition** —— 完整可玩的 2D 太空探索游戏（HTML5 Canvas，纯静态文件，零网络请求）：

- 五个星系（Solara / Theros / Kryos / Veyla / Nadir Deep），11 颗行星（各有地貌：海洋、沙漠、熔岩、冰原、气态巨行星、环带世界、遗迹世界等）+ 5 个异常点（废弃货船、信号源、远古信标、巨石碑等），行星沿轨道运行、小行星带漂移
- 玩法系统：燃料（推进消耗；空间站加油、气态巨行星采集、采矿燃料水晶）、船体（小行星撞击/海盗炮火/恒星辐射损伤，空间站维修）、货舱（钛矿出售、遗迹碎片高分）、扫描（E 键扫描行星/异常点，计入发现日志）、海盗无人机（追击开火、可击落得打捞费）、空间站升级商店（引擎/油箱/货舱/护盾/扫描仪，8 个选项数字键购买）、星系地图（M 键，点击设航线自动驾驶）、任务日志、计分与计时
- 胜负：勘测全部 16 个站点后返回 Meridian Station 停靠即胜利（结算：勘测数、海盗、采矿、时间奖励）；船体归零被摧毁、燃料耗尽漂流 5 秒即失败；另有标题/暂停/胜利/失败画面与 WebAudio 合成音效
- 结构：`game/src/` 按职责分文件（config / galaxy / world / render / input / audio / shots / main），`main.ts` 复制 `game/` + `screenshots/` 到 `/output` 并写 `dossier.json`

## 截图（screenshots/，均为真实浏览器渲染，1280×720）

1. `1-title.jpg`（49,393 字节）— 标题画面
2. `2-explore.jpg`（59,709 字节）— 勘测 Verdant：SURVEY 1/16、SCORE 100、日志与 HUD 齐全
3. `3-map.jpg`（30,237 字节）— 星系地图（五星系勘测进度）
4. `4-victory.jpg`（50,863 字节）— 远征完成结算（Surveys 16/16、Final score 4176）

## 自检结果

- `main.ts` 两次运行输出字节完全一致（确定性 ✓）；`dossier.json` 346 KB，含 10 个源码文件（89,259 字节）、4 张截图，文本 89,979 字节（< 160 KiB 上限）
- `game/` 内无任何网络引用（无 http/https、外部脚本/字体/图片）
- 语法检查：全部 9 个游戏 JS 文件 + main.ts 通过
- 真实浏览器试玩（无头 Chrome + CDP）：标题 → Enter 开局 → E 扫描 Verdant（进度条+完成）→ E 停靠空间站菜单（8 项购买）→ 加油 → 脱离 → 飞行 → M 星图 → P 暂停/恢复，零控制台错误
- 试玩中修掉两个真 bug：暂停后无法恢复（帧循环不处理暂停画面输入）、P 键的 pause/escape 双位导致暂停后立即恢复
- 截图 staging：4 个场景均由真实规则模拟产生（自动驾驶飞行/扫描/停靠/胜利全流程），同 seed 可复现
- 本竞赛无本地 grade：按 RULES.txt，`grade-local` 会拒绝此 kit（评分器在服务端），需提交后由服务端评分；`check` 需先有 transcript bundle

## 提交前还需主聊天完成（本子代理无法完成）

1. **bundle**：`bundle --dry-run` 已确认能发现两个会话（主会话 60923d73… 19 turns + 本子代理会话 e694b4d8… 119 turns / 407 行）；但写 bundle 还缺运行记录的 prompt——需主聊天以 `--prompt-file` 提供 Roland 的原话 + `--prompt-origin scheduled` + `--prompt-via` 说明定时任务，并附 `--muse-usage`（usage 行须等本子代理 run 结束后由主聊天用 agent_id 60923d73… 与 e694b4d8… 从 muse.db 导出再附加）。bundle 已验证可用的参数：`--provider meta --model muse-spark-1.3 --effort default --mcp none`。
2. 用该 bundle 跑 `node cli/makefun.mjs check --kit . --repo <仓库> --transcripts transcripts.tar.gz`，确认 transcript gate 通过后再提交。
3. 提交命令（仅作记录，**不要**由子代理执行）：`node cli/makefun.mjs submit --competition best-space-exploration-game-20261204-1200 --repo-url https://github.com/xiaobao107641273-art/space-exploration-game --commit f8cacd80c9a71e839370e4efa687466de8c5e230 --title "Starfall Expedition" --bundle transcripts.tar.gz --keypair <钱包>`。

## 环境备注

- 本机 Chrome（/opt/meta-chromium/chrome）直接 `--screenshot` 不出图，且 localhost 会被 Local Network Access 检查拦截；本次用 CDP（--remote-debugging-port=9222）+ `file://` URL + WebGL 策略文件（首行 `hatch-webgl-allowed-domains-v1`，配 sha256）截图成功；脚本在 /tmp/cdp-shot3.mjs、/tmp/cdp-play2.mjs。
