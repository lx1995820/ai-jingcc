# 验证记录与迭代清单

## v1.2.0 双战场简版

41 组 Node.js 测试通过。其中 9 组[浮窗测试](../tests/hud.test.js)覆盖：未进对手战场时忽略画面、未确认原位时的整队建议、返回时不锁定过时棋盘、空盘收起、重读、三秒倒计时与实际落位确认等。测试用模拟桥接，不等同于安卓真机。

Java 合成血条、24 种像素布局和[侦察启停测试](../android/test/com/twinblade/coach/ScoutingTest.java)通过。2670 × 1200 本地横屏样本缩到 1024 × 460 后复测结果与 v1.1.0 一致。仍需在真机验证旋转方向、切换到对手家后的视角、浮窗权限和屏幕共享范围。

两次构建结果一致，APK 的版本号为 1.2.0（3），签名 v2、v3 及对齐检查通过。

| 文件 | SHA-256 |
| --- | --- |
| [TwinBlade.apk](../dist/TwinBlade.apk) | `c82ac9d87744d4e709a07dfac6e86077ad488c9ceac85a458cf7305a78e07714` |
| [TwinBlade.html](../dist/TwinBlade.html) | `9cfa60c4936e58dbf5fb0e5924e1db754f51f34305f0040612511fd71546f812` |

## v1.1.0 历史记录

共 36 组 Node.js 测试：站位 11、跨帧 4、单步 6、倒计时 3、浮窗 4、主页面 2、复盘 6。浏览器 390 × 844 预览中点中练习 B3；模拟浮窗从右下角标记敌方主 C，回位后在主页面读取到亚索 B3、永恩 F3、盖伦 D1。Java 合成血条和 24 组像素布局检查通过。尚未实测安卓系统授权、录屏及跨应用浮窗。

**宽屏下半场**。在本地按用户提供的一张 2670 × 1200 横屏图对照，旧默认值缩至宽 1024 时返回 9 格，漏掉下半场原图 A4、E4。将归一化校准框调整为 `[0.318,0.348,0.678,0.616]` 后，原尺寸、1024 × 460、1000 × 449 均返回下半场 3、6、9、14、21 至 27，上半场为空。这里是原图从零开始的格位索引，不代表上场人口，无法判断身份。这一张静态图不能证明不同皮肤、特效或录屏缩放的识别率。仅提交[合成测试](../tests/VisionTest.java)，不含原图、昵称或设备截图。可用 `--frame 1024` 指定输入缩放宽度。

两次构建的 APK SHA-256 一致，开发签名 v2、v3 通过。[该版本文件](https://github.com/lx1995820/ai-jingcc/tree/3ed0cf19284db623ef91532b6acbb6655e382b37/dist)：

| 文件 | SHA-256 |
| --- | --- |
| [TwinBlade.apk](../dist/TwinBlade.apk) | `32105a0eace7843823edfb5ab2a73843f5fa8e3c3740d6c87e24c0146ebeb56c` |
| [TwinBlade.html](../dist/TwinBlade.html) | `96732b907f57e8d8f56ca418049167f1c5aab8b47206c5d643bcf94cae3ba2da` |

## v1.0.0 历史记录

首版采用电脑端测试、公开图片抽样和浏览器联调。安卓授权、横屏切换、悬浮层与游戏实际布局的组合尚未完成真机验证。下列结果只覆盖列出的输入。

## 已执行的检查

| 项目 | 检查范围与观察 |
| --- | --- |
| [站位规则](../tests/engine.test.js) | 8 组测试覆盖坐标、六边形邻接、侦察旋转、手动主 C、空棋盘、练习首选、人口、风险选项和镜像，包括 250 对固定种子的镜像样本 |
| [画面跟踪](../tests/tracker.test.js) | 3 组测试覆盖连续两帧、目标远移、手动锁定、恢复侦察、连续空帧与不稳定画面 |
| [血条检测](../tests/VisionTest.java) | 合成输入包含上下半场、不同分辨率、红绿选择、纯色与分段血条、空图和无效输入 |
| [像素解包](../android/test/com/twinblade/coach/RgbaPixelsTest.java) | 24 组行距、像素间距和偏移组合，以及末行截断保护 |
| [浏览器预览](../tests/preview.html) | 已对照主页面和浮窗，检查镜像、主 C 标记、锁定、恢复与视角。仅使用测试桥接模拟安卓输入 |
| [构建脚本](../build.ps1) | JDK 21 和 Android 35 工具链完成编译。使用同一开发密钥再次执行 -Check，结果与提交的 APK 哈希一致。v2、v3 签名与四字节对齐通过 |
| 权限范围 | 应用清单声明悬浮窗、前台服务、媒体投屏前台服务、通知四项。未声明网络、存储或无障碍服务 |

### 首版文件校验

这些 SHA-256 对应首次提交的成品，后续重新签名或更新内容后会变化。可在 PowerShell 运行 `Get-FileHash dist/TwinBlade.apk,dist/TwinBlade.html -Algorithm SHA256`。

| 文件 | SHA-256 |
| --- | --- |
| [TwinBlade.apk](../dist/TwinBlade.apk) | `8244df00eefe0f462affa4d933d31b0622abe729fb394210ba2ec3fb4084a5bc` |
| [TwinBlade.html](../dist/TwinBlade.html) | `8d757b70ccf7f5b8a40f536b3858c357cffbaf7cff244b35459e9a17733b5967` |

## 公开图片的检测笔记

以下为开发阶段对少量公开图片的记录，未统计准确率。编号从 0 开始，对应原始画面逐行扫描的 28 格，未做视角旋转。外链可能失效，仓库不包含第三方图片。

- [备战画面出处](https://game.3loumao.org/96742795)及[样图](https://img2.tapimg.com/bbcode/etag/Fsjtz2lxzeSSSD5jGxWlQ_bnJi4q.jpg)。早期抽测默认下半场得到 7 格，索引为 1、2、3、4、5、6、14。提交前重取图片遇到连接错误，未重复验证。
- [选秀画面出处](https://www.afyouxi.cn/gonglue/akV9Y8XwXJ.html)及[样图](https://static.xsite.com.cn/afyouxi.cn/images/2024/10/09/cfaf409c47fd9b942d6409c11e6c57cb.jpg)。早期抽测中，加入亮度分段筛选后输出为空。不能据此认为程序可以判断回合。
- [亚索前置裁切图](https://img-cdn.xemgame.com/2026/12/30/skydive-ai-1.jpg)。右侧面板遮挡，缩放到宽 1000，指定归一化校准框 `[0.266,0.304,0.720,0.519]`，下半场返回 3、20、21、22、26 共 5 格。已知存在漏检，本例用来观察遮挡问题。该框只用于此裁切图片。
- [另一局的对比图](https://img-cdn.xemgame.com/2026/12/30/Untitled-1.jpg)为拼接画面，只用于[战术观察](strategy.md)，不应当作完整单帧检测。

按[开发手册](development.md)编译 VisionTest 后，可将自己有权使用的横屏 PNG 或 JPEG 放入本地 `.samples/`。下列命令按字节传递图片，避免旧版 PowerShell 的文本管道破坏二进制内容。测试工具默认将图像等比缩放到 1000 像素宽，正式采集最长边最多 1024 像素，边界结果可能有差异。

~~~powershell
node -e "const fs=require('node:fs');const p=require('node:child_process').spawnSync('java',['-cp','build/qa','VisionTest','--frame'],{input:fs.readFileSync('.samples/frame.jpg'),stdio:['pipe','inherit','inherit']});if(p.error)throw p.error;process.exitCode=p.status"
~~~

## 后续优先级

1. **真机回放**。记录不同 Android、系统 WebView 和画面比例下的授权、校准、旋转、停止共享行为，首先确认退出会话后不再采集。
2. **棋盘定位**。按设备记录同一帧的人工格位、机器格位、漏格、错格，分开统计上下视角，先排查整体偏移再改血条阈值。
3. **主 C 和换边**。单独收集双 C 分角、两人互换、整队镜像、切换对手、临时遮挡。现在只根据占位猜测，出现「疑似换边」不等于确认同一英雄移动。
4. **站位权重**。每次只改一个评分项。保留原始输入、旧排名、新排名与开战观察。优先新增失败用例，再调整规则，避免用单局胜负判断优劣。

### 复盘模板

复制到新的 Markdown 笔记。选择可公开的脱敏数据，不要加入登录信息、个人标识或未经许可的录屏。

~~~text
游戏版本、回合、人口、阵容变体
Android 版本、WebView 版本、画面宽高、上半场或下半场
校准框、血条颜色、遮挡情况
28 格原始占位、校正后的主 C / 副 C / 主坦 / 控制
期望站位、程序首选、备选、实际采用方案
第一接敌目标、首个控制落点、亚索第一次施法方向
永恩是否存活到第一轮连击、是否成功接近后排
错误归类（识别 / 视角 / 推测主 C / 战术选择 / 暂无法解释）
要添加的回归用例
~~~
