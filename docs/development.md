# 双刃站位开发手册

在仓库根目录执行下列命令。只改站位规则和页面时，先跑 Node.js 测试和浏览器预览。调试屏幕共享、悬浮窗和截图识别需要安卓设备。

## 构建与验证

Windows 构建使用 PowerShell、JDK 21、`curl.exe` 和 `tar.exe`。前端测试与导出使用 Node.js 20+，无须安装 npm 包。下面假设 `JAVA_HOME` 指向 JDK 21，也可将 `$twinJdk` 改为本机 JDK 21 根目录。

```powershell
$twinJdk = $env:JAVA_HOME
& "$twinJdk/bin/javac.exe" -version
node --test
node tests/export.js
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\build.ps1 -Jdk "$twinJdk" -Check
```

[构建脚本](../build.ps1)首次下载并校验 Android 35 平台和构建工具，使用 Java 8 目标编译，再执行 D8、对齐和签名验证。`-Check` 将测试包写到 `build/<随机目录>/check.apk`。去掉该参数会生成 `dist/TwinBlade.apk`。网页导出命令生成 `dist/TwinBlade.html`。不要提交 `.tools/` 中的签名文件。跨电脑重新生成的测试签名无法覆盖旧签名安装包。

用同一 JDK 在电脑上验证血条检测和像素转换。

```powershell
$src = 'android/src/com/twinblade/coach'
& "$twinJdk/bin/javac.exe" -encoding UTF-8 --release 8 -d build/qa "$src/Vision.java" "$src/RgbaPixels.java" "$src/Scouting.java" tests/VisionTest.java android/test/com/twinblade/coach/RgbaPixelsTest.java android/test/com/twinblade/coach/ScoutingTest.java
& "$twinJdk/bin/java.exe" -cp build/qa VisionTest
& "$twinJdk/bin/java.exe" -cp build/qa com.twinblade.coach.RgbaPixelsTest
& "$twinJdk/bin/java.exe" -cp build/qa com.twinblade.coach.ScoutingTest
```

### 浏览器联调

[预览页](../tests/preview.html)用同源 iframe 模拟 390 × 844 主界面和浮窗。用以下命令只向本机提供预览页及网页资源，避免公开整个工作目录。按 Ctrl+C 结束。

```powershell
node -e "const fs=require('node:fs');require('node:http').createServer((req,res)=>{const p=req.url.slice(1);if(!/^(web\/[a-z]+\.(html|css|js)|tests\/preview.html)$/.test(p)||!fs.existsSync(p)){res.writeHead(404);return res.end()}res.setHeader('Content-Type',({html:'text/html',js:'application/javascript',css:'text/css'})[p.split('.').pop()]+';charset=utf-8');fs.createReadStream(p).pipe(res)}).listen(49318,'127.0.0.1')"
```

打开 [本地预览](http://127.0.0.1:49318/tests/preview.html)。初始点「右角空档」不应触发侦察。点浮窗「已到对手家」，再点「右角空档 → 标记」，选择左下角主 C，切到「看推荐」。敌在下时该目标应对应 G1。点击「左角空档」，已锁定的建议应保持不变。点「重读」再输入样例，建议应刷新。未锁定时点「无信号」，旧建议应消失。再输入样例并点「回我方」，确认后续输入不会改写推荐。预览仅模拟输入数组，校准按钮为空实现。

## 从屏幕到建议

1. [MainActivity](../android/src/com/twinblade/coach/MainActivity.java) 加载主页面，处理选图、悬浮窗权限与系统共享授权。[LocalClient](../android/src/com/twinblade/coach/LocalClient.java) 将网页请求限定到 APK 内资源。主页面与浮窗分别使用独立的 WebView 和桥接对象。
2. [CaptureService](../android/src/com/twinblade/coach/CaptureService.java) 管理前台通知、MediaProjection 会话、校准和退出。[LiveFrames](../android/src/com/twinblade/coach/LiveFrames.java) 复用 VirtualDisplay，最长边限制为 1024 像素。工作线程至少间隔 270 毫秒取样，经 RgbaPixels 将带行填充的 RGBA 转为 ARGB。
3. [Vision](../android/src/com/twinblade/coach/Vision.java) 按颜色、轮廓和分段特征找出血条，按透视坐标映射到 28 格。只有 3 至 12 个候选且至少三分之一有分段特征时才输出占位。自动颜色模式下红绿同数时返回全零。
4. [OverlayPanel](../android/src/com/twinblade/coach/OverlayPanel.java) 只向浮窗发送占位数组。[Tracker](../web/tracker.js) 连续两帧一致才接受新棋盘，连续三次空帧或持续不稳定会清空旧建议。手动标记即锁定，继续侦察会重置标记。
5. [引擎](../web/engine.js) 的 `Twin.solve(board, cfg)` 返回按分数排序的 `plans`，每类只保留最高分方案。无后排候选且未指定主 C 时返回 `null`。[主界面](../web/main.js) 和 [浮窗](../web/hud.js) 共用该引擎。分数表达策略偏好，不能换算为胜率。

## 接口与坐标

| 调用方向 | 接口 | 约定 |
| --- | --- | --- |
| 主页面 → Android | `window.Native.startCapture(json)`、`updateConfig(json)`、`stopCapture()`、`isRunning()` | 前两项传序列化后的配置字符串，最后一项同步返回布尔值 |
| 主页面 → Android | `window.Native.detect(dataUrl, bottom, color)` | 横屏 JPEG Data URL，宽度最多 1024，返回 JSON 字符串。解析失败或无效输入按空结果处理 |
| Android → 主页面 | `window.onCaptureState(active, message)`、`window.handleBack()` | 通知状态和提示，返回键回调返回 true 表示页面已处理 |
| Android → 浮窗 | `window.setConfig(cfg)`、`window.pushFrame(raw)` | 传对象和数值数组。重新设置配置会清空当前锁定与棋盘 |
| 浮窗 → Android | `window.Hud.expand(flag)`、`setScouting(flag)`、`setBottom(flag)`、`calibrate()`、`stop()` | 展开或收起、启停血条分析、切换当前会话的半场、校准、结束共享 |

默认配置如下。

```json
{"level":8,"risk":"auto","flex":"ahri","bottom":true,"color":0,"switches":false}
```

- `level` 取 8 或 9，`flex` 取 `ahri` 或 `tf`。`risk` 取 `safe`、`auto` 或 `bold`。只有激进且已标主 C 时才开放单顶实验方案，卡牌单顶还需 `tf`。`switches` 为真时提高双核分边的优先级。
- `color` 为 0 自动、1 红、2 绿。`raw` 为从屏幕左上开始逐行排列的 28 个 0 或 1。索引为 `row * 7 + col`，行列从零起算。`bottom=true` 时用 `27 - i` 旋转一次，`mirror` 仅做左右换边。敌方第 1 排最远，己方第 1 排靠交战线。
- `Twin.scan` 把占位转为前排 F、后排 B 或空字符串。手动可标主 C、副 C、主坦及控制，对应 `C/S/T/X`。占位相同的英雄交换无法仅凭血条检测出来。
- 主页面将配置和练习局面记入 `localStorage.s19v1`。上下半场校准参数分别保存在 Android 的 `calibration` 偏好项中，顺序是第一排左端血条中心 x、第一排 y、第一排右端 x、末排 y，均为归一化坐标。

### v1.2 双战场、单步与复盘

- [浮窗](../web/hud.js)的 `arena` 为 home（己方，默认）、away（对手）或 return（已锁定回位）。只在 away 且未锁定时分析帧。手动标记会锁定，「重读」在同一战场清空标记；「已到对手家」开始一轮全新的侦察。`bottom` 只指定采样半场。不要用它推断战场归属。
- [Scouting](../android/src/com/twinblade/coach/Scouting.java) 在重新配置和暂停时使旧参数失效。每次恢复使用新对象，防止快速切换后仍发布前次的帧或错误。暂停分析期间 ImageReader 仍获取并释放图像，但不解包像素。结束 MediaProjection 需单独点停止。

- 主页面和浮窗共享本地 WebView 来源。原位模板 `s19base` 每次启动需用户重新确认。发送到原生的配置另有 `base`（己方单位到格位的映射，未确认时为 null）、`baseRevision`（本次发送的毫秒时间），不写入复盘配置。切换半场和重新校准会重发旧配置，浮窗依据版本和原位内容保留新近确认的落点。
- [Step.suggest](../web/step.js) 返回 unavailable、hold、move 或 swap。[Finish](../web/finish.js) 使用单调时钟计算剩余秒数，每轮只接受一次开始。到时仍锁定，确认结果后清空旧敌方盘。只点「已换」才更改原位，切屏和拖动均由用户手动完成。练习页与实际侦察不共享计时。
- `s19last` 由有效的「回我方」或「3秒回位」覆盖。普通回位保存敌方 cells、设置 cfg、用户选中的 mode；计时回位按首选 mode 计算并附带一步建议 own。[Review](../web/review.js) 校验快照与合法棋子名单，`s19.review.v1` 保存最近 20 条手记。回看时不把历史建议当作已确认原位。
- 预览页先点「已到对手家」再点「左路单步」，浮窗「标记」后选右下格（侦察视角敌在下），点「3秒回位」。应提示 G3 → B3，三秒后点「已换」，再走相同流程应提示保持。主页面「复盘 → 上次浮窗」可核对坐标。
- `CaptureService.savedBox` 返回手动校准或 null。实时帧与导入图都按实际宽高调用 `Vision.defaults(bottom,width,height)`。下半场宽高比与 2.225 相差小于 0.006 时启用预设。上半场沿用通用值。自定义校准持久化后优先于自动适配，黑边或改变画面范围后请重新校准。

## 改动入口与真机回归

- 改打法时，先在 `engine.js` 扩充 `sample` 和 [站位测试](../tests/engine.test.js)，再分别调整 `formation` 的候选格位与 `evaluate` 的权重。核对左右对称、不重叠、人数正确和风险门槛。变更时间阈值时同步更新 [跟踪测试](../tests/tracker.test.js)。
- 改识别时，先用 [VisionTest](../tests/VisionTest.java) 的合成样本复现，再检查 `classify`、`outlined` 和 `hasTick`。如果格位整体偏移，先检查 [校准界面](../android/src/com/twinblade/coach/CalibrationView.java) 与 `Vision.xAt/yAt` 是否一致。
- 用横屏回放分别验证首次授权、拒绝后重试、上下半场校准、旋转、单应用共享与停止。检查系统撤回授权、通知停止及浮窗停止后，共享指示与浮窗是否同时消失。真机结论应记录机型、安卓版本、WebView 版本、画面比例与误判格位，避免保存包含用户信息的截图。
