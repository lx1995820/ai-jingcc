# ai-jingcc · 双刃站位

金铲铲之战 S19 编舞舞者的安卓站位助手，只练亚索和永恩。通过本机血条检测或手动标记，给出己方棋盘、双核落点和备选方案。独立工程，无账号、服务器、网络权限、无障碍服务、游戏内存访问或自动落子。采用本地视觉检测与站位规则排序。未复现、使用或验证 AlphaJCC 的底层算法。

**v1.0.0 测试版**　[下载安卓 APK](https://github.com/lx1995820/ai-jingcc/raw/refs/heads/main/dist/TwinBlade.apk) · [下载单文件离线演示](https://github.com/lx1995820/ai-jingcc/raw/refs/heads/main/dist/TwinBlade.html) · [下载当前源码](https://github.com/lx1995820/ai-jingcc/archive/refs/heads/main.zip)

## 开发与资料索引

| 想做的事 | 入口 |
| --- | --- |
| 了解打法依据、对照实战图、复现四组练习 | [S19 站位研究和资料出处](docs/strategy.md) |
| 修改安卓采集、网页界面或桥接，运行测试 | [开发手册](docs/development.md) |
| 调整评分、换边提示或识别条件 | [站位引擎](web/engine.js) · [跨帧跟踪](web/tracker.js) · [血条识别](android/src/com/twinblade/coach/Vision.java) |
| 查看测试记录和计划，登记新的复盘样本 | [验证记录与迭代清单](docs/validation.md) |

仓库中的 [dist](dist/) 保存可直接体验的构建结果。开发时改 [web](web/) 和 [android](android/) 下的源文件，再按文末命令导出及打包。开发签名私钥与构建缓存只留在本机。

## 安装与第一次使用

1. 将 dist/TwinBlade.apk 传到 Android 8.0 或更高版本手机安装。建议使用已更新的 Android System WebView。安装包使用本地开发签名。浏览器也可直接打开 dist/TwinBlade.html 试摆，浏览器仅支持看图手动标记。
2. 先试「右角空档」练习，切换「换边」确认方向。己方最靠近交战线的一排为 1，后排为 4。每排从左到右 A 至 G。敌方最远的一排记作 1，最靠近交战线为 4。双方各记 28 格。
3. 设置中选 8 人或 9 人、阿狸或卡牌、风险偏好和侦察视角。默认 8 人为盖伦、蕾欧娜、奎桑提、亚索、永恩、佛耶戈、凯隐、阿狸。9 人补奈德丽。建议用默认均衡。对手频繁左右切换，可选「防临场换边」提高分边优先级。
4. 先用一段横屏备战回放。在 App 点「开启实时分析」，按系统提示打开悬浮窗并授权这次屏幕共享。优先只共享回放播放器。若只能共享全屏，切到无关应用前先停止。可以在悬浮窗、通知栏或主界面停止。游戏可能限制第三方实时分析，避免在排位或比赛中使用，具体以游戏规则为准。
5. 进入横屏全屏，拖动小窗顶部放在棋盘外。点「标记」确认敌人在屏幕上半或下半，点「敌在下/上」切换。敌在下时直接照侦察图点，程序将整块棋盘旋转 180° 后给出己方落点，避免再次手动左右翻转。
6. 点「校准」拖动四角和中间区域，让短线对准 7 × 4 各格的血条中心。对准血条而非脚底，保存。上下半场分别保存。分屏、皮肤、画面裁切及棋子高度均会影响识别。血条颜色可在主界面指定。
7. 浮窗默认根据后排分布猜测目标，看到「推测」请核对。点「标记」后直接点缩略图标主 C，点「标主C」依次切换主坦、控制、副 C、前排、后排、擦除。再次点同标签移除。手动编辑会锁定，点「看己方」查看全阵，点「换方案」比较备选。
8. 切回自己棋盘前锁定。锁定时即使对手换边，结果也保持不变。点「继续」重新侦察。未锁定时若推测目标横移至少四列会显示「疑似换边」，不同对手之间也可能触发。程序不会区分自己和不同对手，不会自动识别回合。请自行选择要观察的画面。
9. 无法实时分析时，可在主界面导入横屏截图。安卓端按已保存的校准检测，点击棋格纠正，再查看站位。主界面练习和悬浮窗棋盘相互独立，设置会同步到浮窗。

## 复盘思路

亚索向前突刺，第三次施法围绕当前目标击飞并砸落。永恩连击当前目标和周围最多两人，重击主目标。优先让亚索沿外侧接近目标，永恩错开一列靠近人群。编舞师激活后，前两排开局获得护盾，后两排增伤。双核能否活到关键施法比机械地贴最后排更重要。

| 对手局面 | 推荐起点 | 开战后看什么 |
| --- | --- | --- |
| 主 C 缩角，外侧有缺口 | 盖伦单顶，双核同侧第三排 | 盖伦能否拉住前排，亚索有没有被堵在主坦前 |
| 厚坦、控制封边 | 盖伦和蕾欧娜挡第一轮，双核第二排错列 | 若两人同时被控，重新标控制位置，比较分边 |
| 前排铺满、无明显硬控 | 坦克退至第二排、双核沉底 | 对方会不会走出原位，若拉不开就改护航 |
| 双 C 分角或经常换边 | 亚索跟主要目标，永恩守另一侧 | 单边伤害不足就改回集火 |
| 想复盘特殊单顶 | 激进偏好并标主 C，卡牌单顶还需选择卡牌 | 亚索是否有保命装，卡牌牺牲是否真的换来突破口 |

公开图片里能看到亚索单顶以及双核靠后的两种摆法。这里的触发条件来自推测，缺少整局录像、对方具体装备与服务端战斗数据。卡牌单顶只作实验性对照。传闻中的排名、模拟次数和胜率未独立核实。

## 能力边界

- Android 使用 MediaProjection + ImageReader，每约 270 毫秒最多分析一帧。只找红绿血条和分段明暗特征，按透视近似映射为 28 格，检测 3 到 12 个疑似棋子，要求连续两帧相同。连续空白或持续不稳定会清除旧建议。手动锁定例外。
- 挤压血条、技能特效、已开战和遮挡可能漏检。没有识别英雄身份、星级、装备或同格互换。两名棋子互换时占位不变，需要重新标记。没有对自己棋盘进行自动身份识别，显示的是建议落点。
- 每类比较左右两边、两种侧翼位置与两个前排锚点，共 32 至 48 种布局组合。评分考虑距离、前排密度、控制、首轮压力与双核分离。未模拟实际技能时间、随机仇恨和伤害，不输出胜率。
- 图像只在内存中处理，不存盘、不上传。仅本地保留设置、校准和主页面上一次练习的格位。实时棋盘不会写入历史。
- 电脑端已测试站位、镜像、跨帧稳定、像素格式与血条样例，并以浏览器预览验收小屏。没有安卓真机端到端实测。不同系统的悬浮权限、WebView、共享范围和校准仍需实机确认。

## 资料

- [XemGame 实战截图与分析](https://www.xemgame.com/dtcl-mobile-co-game-thu-dung-ai-leo-thang-len-top-1-rank-tq-chi-spam-yone-yasuo-post579207.html)
- [Inven Global 对传闻可信度和赛事风险的说明](https://www.invenglobal.com/articles/30667/expect-heavy-punishment-riots-tft-esports-head-warns-over-ai-play)
- [S19 亚索](https://app.ali213.net/gl/1828563.html) · [S19 永恩](https://app.ali213.net/gl/1828617.html) · [编舞师](https://jccvvvip.com/jiban/bian-wu-shi)
- [同侧切入与盖伦单顶](https://jinchanchan.fun/articles/f69f35f6-3694-4674-862e-5324b3870f83) · [编舞兄弟运营参考](https://shouyou.3dmgame.com/gl/646641.html)
- [Android 屏幕共享](https://developer.android.com/media/grow/media-projection)

## 本地构建和检查

Windows、JDK 21、Node.js 20+。在克隆或解压后的项目根目录运行。构建脚本会从 Google 下载并校验 Android 35 平台及构建工具，在 .tools 下生成本地测试签名，不修改全局 SDK。换电脑重新生成的密钥无法覆盖原签名版本。源码包不含私钥、SDK、第三方游戏美术或截图。

~~~powershell
node --test tests/engine.test.js tests/tracker.test.js
node tests/export.js
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\build.ps1
~~~

JDK 21 的 bin 已在 PATH 时，可在根目录执行以下检测器测试。

~~~powershell
javac -encoding UTF-8 --release 8 -d build/qa android/src/com/twinblade/coach/Vision.java android/src/com/twinblade/coach/RgbaPixels.java tests/VisionTest.java android/test/com/twinblade/coach/RgbaPixelsTest.java
java -cp build/qa VisionTest
java -cp build/qa com.twinblade.coach.RgbaPixelsTest
~~~
