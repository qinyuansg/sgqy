# 《SHARDFALL: Sky Arena Duels / 碎星对决》App Store 上架 SOP

适用对象：能操作浏览器和 Mac 的执行者（人，或电脑操作代理）。标 🧑 的步骤只能由账号所有者本人完成。
苹果的规定核对于 2026-12-30；标【待核实】的地方以后台当时显示的文字为准。

## 0. 现状与规则

### 0.1 已经准备好的

| 内容 | 位置 |
| --- | --- |
| iPhone 工程（Swift 外壳 + 完整游戏，离线运行） | `shardfall/ios/SHARDFALL.xcodeproj` |
| 图标 1024×1024、启动画面、中英文显示名 | `shardfall/ios/SHARDFALL/` |
| 隐私清单、隐私政策网页（中英文，游戏内「设置 → 隐私」可打开） | `ios/SHARDFALL/PrivacyInfo.xcprivacy`、`ios/SHARDFALL/web/privacy.html` |
| 商店截图 2868×1320，中英文各 8 张 | `shardfall/docs/assets/appstore/zh`、`…/en` |
| 搜索结果图片候选 3840×2560，3 张，🧑 从中选一张 | `shardfall/docs/assets/appstore/search` |
| 构建说明、独立工程包的制作脚本 | `shardfall/ios/BUILD.md`、`shardfall/ios/make-package.sh` |
| 素材权利：已有依据与待确认 | `shardfall/docs/rights.md` |
| iOS 版测试报告（全部是模拟器） | `shardfall/docs/ios-test-report.md` |
| 商店文案、分级答案、审核备注 | 本文附录 |
| 自动编译与模拟器试玩；可选的签名上传 | `.github/workflows/shardfall-ios.yml` |

### 0.2 只有账号所有者能做的

1. 注册并付费加入 Apple Developer Program。
2. 登录苹果账号、输入密码和验证码、签署协议。
3. 决定用个人还是公司名义上架：**个人账号会在商店公开显示本人的法定姓名**。
4. 决定上架地区（建议见 E-6）。
5. 在真实 iPhone 上试玩并确认。
6. 最后点击「提交审核」。

### 0.3 执行者必须遵守

- 不索取、不输入、不记录密码、验证码和付款信息；遇到登录页就停下，请账号所有者操作。
- 密钥文件（`.p8`）不放进仓库、不贴进聊天。
- 「提交审核」「发布」「付费」之前，先复述要做的事并得到同意。
- 如实填写。不把截图说成真机截图，不隐瞒漆匣（随机涂装）的存在。

## 1. 流程

```
A 注册开发者账号 → B 建立 App 记录 → C 编译并上传 → D TestFlight 真机试玩 → E 填写商店资料 → F 提交审核 → G 发布
```

费用：Apple Developer Program 每年 99 美元（不同地区价格可能不同）。

## A. 开发者账号 🧑

1. 打开 https://developer.apple.com/programs/enroll/ ，用开启了双重认证的苹果账号登录。
2. 选择主体：
   - **个人**：达到当地成年年龄即可。商店里的卖家名是本人法定姓名。
   - **公司**：需要法人实体、邓白氏编码（D-U-N-S）、公司域名的工作邮箱和公司网站；申请人要有签约权限。
3. 付款，等待苹果确认。

✅ 完成标志：能登录 https://appstoreconnect.apple.com ，首页能看到「App」。

## B. 建立 App 记录

1. 定下 **Bundle ID**，例如 `com.你的域名.shardfall`。上架后不能再改。
2. https://developer.apple.com/account → Certificates, Identifiers & Profiles → Identifiers → ＋ → App IDs → App → 填写描述和 Bundle ID（Explicit），不勾选任何能力 → Register。
3. App Store Connect →「App」→ ＋ →「新建 App」：平台 iOS；名称见附录 A；主要语言「英语（美国）」；套装 ID 选刚才那个；SKU 填 `shardfall-ios`；用户访问权限「完全访问」。
4. 名称若被占用，用附录 A 的备选名称。

✅ 完成标志：App 页面出现「1.0 准备提交」。

## C. 编译并上传

现在上传必须用 Xcode 26 或更新版本，以 iOS 26 SDK 构建；从 2027 年 4 月起改为 iOS 27 SDK。工程最低支持 iOS 15，两种要求都满足。

### 路线一：有 Mac

1. 在 Mac 的 App Store 安装 Xcode 26 或更新版本，打开一次，按提示装好 iOS 组件。
2. 取得代码（分支名以仓库里最新的为准）：
   ```bash
   git clone --depth 1 -b claude/busy-thompson-7ei4yr https://github.com/qinyuansg/sgqy.git
   open sgqy/shardfall/ios/SHARDFALL.xcodeproj
   ```
3. Xcode → Settings → Accounts → ＋ → Apple Account。🧑 登录。
4. 左侧选中蓝色的 SHARDFALL → TARGETS「SHARDFALL」→ Signing & Capabilities：勾选 Automatically manage signing，Team 选开发者账号，Bundle Identifier 填 B-1 定下的值。
5. 先试玩：用数据线接上 iPhone，顶部设备选它，按 ▶。手机第一次会要求打开「开发者模式」（设置 → 隐私与安全性）。
6. 顶部设备改成 **Any iOS Device (arm64)** → 菜单 Product → Archive。
7. 完成后出现 Organizer → Distribute App → App Store Connect → Upload，一路用默认选项。
8. 以后每次上传，把 General → Build 的数字加 1。

### 路线二：没有 Mac，用 GitHub 的 Mac 编译

⚠️ 签名上传这一段还没有实际跑过，因为需要真实账号；编译和模拟器试玩这一段每次推送都会运行。

1. App Store Connect →「用户和访问」→「集成」→ App Store Connect API → 团队密钥 → ＋，角色选「管理」（自动签名需要它）。🧑 下载 `.p8`（只能下载一次），记下 Key ID 和 Issuer ID。
2. GitHub 仓库 → Settings → Secrets and variables → Actions：
   - Secrets：🧑 `APPSTORE_KEY_P8`（`.p8` 文件的全部文字）、`APPSTORE_KEY_ID`、`APPSTORE_ISSUER_ID`
   - Variables：`APPLE_TEAM_ID`（开发者账号 Membership 页的 10 位 Team ID）、`APP_BUNDLE_ID`
3. 推送标签即开始签名上传：
   ```bash
   git tag ios-1.0-1 && git push origin ios-1.0-1
   ```
4. 在仓库的 Actions 页查看 `SHARDFALL iOS` → `store`。

✅ 完成标志：App Store Connect →「TestFlight」里出现构建版本，状态从「正在处理」变为可测试。加密合规已写在工程里，不会再问。

## D. TestFlight 真机试玩 🧑

这一步不能省。游戏至今只在电脑浏览器和 iPhone 模拟器里测试过，**没有在真实 iPhone 上跑过**。模拟器测试的设备、版本和结果见 `ios-test-report.md`。模拟器跑在共享的虚拟机上，它的帧率和自动降低的画质不能代表真机。

1. TestFlight → 内部测试 → 新建群组 → 加入自己的苹果账号 → 选构建版本。
2. iPhone 安装 TestFlight，接受邀请，安装游戏。
3. 至少用一部旧机型和一部新机型，逐项检查：

| # | 检查 | 预期 |
| --- | --- | --- |
| 1 | 冷启动 | 标题画面 → 序章（可跳过）→ 大厅，无黑屏 |
| 2 | 刘海与圆角 | 左右两个横屏方向都没有按钮或文字被挡住 |
| 3 | 打完四张地图各一局，再走完一趟远行 | 画面流畅；发热或掉帧时把「设置 → 画质」改为低再试 |
| 4 | 三指同时操作 | 移动、转视角、射击互不影响 |
| 5 | 屏幕边缘滑动 | 不会误触返回主屏 |
| 6 | 声音 | 有音乐、音效；戴耳机能听出方向；来电后声音能恢复 |
| 7 | 切到后台再回来 | 对局已暂停，画面和声音恢复 |
| 8 | 彻底关闭再打开 | 等级、星屑、涂装都在 |
| 9 | 震动 | 有反馈，设置里能关 |
| 10 | 飞行模式 | 全部内容可玩 |
| 11 | 设置 → 隐私 | 打开隐私政策，能关闭 |
| 12 | 连续玩 20 分钟 | 不闪退 |

有问题先修，再上传新的构建版本。

新手和熟练玩家的试玩、新旧版对照、通过标准，见 `iphone-playtest.md`。游戏会把最近 40 局的数字记在手机上（设置 → 试玩记录），可以复制出来，不会上传。

## E. 填写商店资料

### E-1 两个公开网址 🧑 决定放在哪里

- **隐私政策网址**（必填）：把 `ios/SHARDFALL/web/privacy.html` 放到任何能公开访问的网页空间。
- **技术支持网址**（必填）：一个能联系到你们的网页，写上邮箱即可。隐私政策里写明了用这个地址联系，所以必须有效。

### E-2 「App 信息」

副标题、类别：附录 A。内容版权：选「包含、显示或访问第三方内容，且拥有必要的权利」。第三方素材全部是 CC0、CC BY 4.0 或 OFL 许可，清单在 `docs/LICENCES.md`，游戏内「设置 → 致谢」已署名。🧑 先确认 `docs/rights.md` 里标出的几项（自有素材包、AI 画作、名称），再选这一项。

### E-3 年龄分级

🧑 等级由你在提交时决定：问卷由你本人确认，苹果按回答算出等级。附录 B 是按游戏内容整理的参考答案。游戏画面和商店截图里都没有任何适龄标识。

### E-4 「App 隐私」

选「**不，我们不会从此 App 中收集数据**」→ 发布。依据：无网络请求、无账号、无广告、无统计，进度和“试玩记录”只存在设备上，“复制全部”只在本人点按时把文字放进剪贴板。

### E-5 「1.0 准备提交」页面

1. 截图：iPhone 6.9 英寸一栏，按文件名顺序拖入 `docs/assets/appstore/en` 的 8 张；切到简体中文，拖入 `zh` 的 8 张。其他尺寸由系统缩放。
2. 搜索结果图片（可选）：在素材库（Asset Library）上传 `docs/assets/appstore/search` 里选定的一张。它只在 iOS 27 以上的搜索结果里代替截图，需要苹果审核；不传也能上架。规格：3:2，1920×1280 到 3840×2560，JPEG 或 PNG，不能带透明通道，重要内容放在中央 2168×1030 以内。
3. 宣传文本、描述、关键词、技术支持网址、版权（`2026 你的姓名或公司名`）：附录 A。
4. 构建版本：选 TestFlight 已验证过的那个。
5. App 审核信息：不需要登录账号；联系人 🧑 填写；备注粘贴附录 C。
6. 版本发布：选「手动发布此版本」。

### E-6 价格与地区

- 价格：免费。没有 App 内购买。
- 地区建议：**先不勾选「中国大陆」和「越南」**，其余全选。
  - 中国大陆：苹果要求游戏提供国家新闻出版署的审批号（版号），部分 App 还需要 ICP 备案号。没有之前，大陆玩家可以用微信小游戏版本。
  - 越南：苹果要求游戏提供当地的游戏许可。
- 欧盟：按提示申报是否为「交易商」（DSA）。🧑 按实际情况选择；交易商的联系方式会公开。【待核实】

## F. 提交审核

1. 核对：构建版本、截图、分级、隐私、两个网址都能打开。
2. 向账号所有者复述一遍，得到同意后 🧑 点击「添加以供审核」→「提交至 App 审核」。

## G. 发布

状态变为「等待开发者发布」后，🧑 点击「发布此版本」。之后在商店搜索名称，或用「App 信息」页的「在 App Store 中查看」取得链接。

## H. 被拒时

| 条款 | 可能的理由 | 处理 |
| --- | --- | --- |
| 2.1 | 审核时闪退、黑屏，或网址打不开 | 要到设备型号和系统版本，复现、修复、重新上传 |
| 2.3.3 | 截图与实际不符 | 用真机截图替换 |
| 4.2 | 认为只是网页外壳 | 回复附录 C 的说明：所有文件在 App 内，离线运行，三维实时渲染，使用触感反馈、安全区、系统中断处理；没有浏览网页的功能 |
| 4.3 | 认为与已有游戏雷同 | 说明世界观、角色、武器、场景、音乐均来自自有设计；可提供设计稿 |
| 3.1.1 | 询问随机漆匣 | 说明没有任何付费途径，概率在漆匣页公示 |
| 5.1.1 | 找不到隐私政策 | 指出位置：设置 → 隐私，以及商店页的网址 |

在「解决中心」回复，语气平实，附截图或录屏。

---

## 附录 A：商店文案

**名称**（30 字符以内）
- 英文：`SHARDFALL: Sky Arena Duels`；备选 `SHARDFALL: Paper Couriers`
- 中文：`碎星对决：折纸信使`；备选 `碎星对决 SHARDFALL`

**副标题**（30 字符以内）
- 英文：`Nine stages, a new fold each`
- 中文：`九程一趟，三道折法任选其一`

**类别**：游戏；子类别「动作」「冒险」

**宣传文本**
- 英文：`Nine stages, four courts, thirty-eight ways to fold. No two runs are alike. Set out.`
- 中文：`九程，四座场，三十八种折法，没有两趟一样的路。启程。`

**关键词**（100 字符以内）
- 英文：`arena,shooter,fps,duel,roguelike,offline,1v1,3v3,crossbow,origami,paper,desert,action,story,mask`
- 中文：`射击,对决,第一人称,肉鸽,单机,离线,折纸,弩,国风,沙漠,动作,剧情,面具,信使,3v3`

**描述（英文）**

```
Masked paper couriers meet on the road and settle who passes first.

THE CROSSING
Nine stages in a few minutes. After every fight you learn one of three folds: arrows that burn, sand that swallows, bells that strike back, paper cranes that hunt. They stack, and two schools together become something new. After every stage the road forks. After every third one a warden stands in your way. No two runs are alike.

OR JUST A DUEL
Rounds of ninety seconds at most, one against one, two against two or three against three, against computer-controlled rivals that grow stronger as you climb.

FOUR REAL PLACES
• The Sunken Bell, a hall of stone so large it has weather of its own
• Whitebell Pass, a mountain gate after snowfall
• The Saffron Works, a dye yard in a red canyon
• Moonfall Orchard, plum blossom under a full moon

AN OMEN OVER THE COURT
A sandstorm in which you see ten paces. An eclipse that turns the world to ink and leaves only red. A great bell that gives everybody away.

THINGS WITH WEIGHT
Every dart is a real projectile with mass, drag and drop. Bells swing when you hit them, lanterns sway, dye vats drain through the hole you made. Recoil follows from the weight in your hands.

SOUND YOU CAN AIM BY
Footsteps change with snow, stone, wood and sand. Echoes are traced through each court. Wear headphones and you hear where a rival stands.

WEAPONS OF LACQUER AND BRONZE
Repeating crossbows, a bell-mouthed hand cannon, a scoped long gun, fire-crow rockets, fans and blades. Sixteen weapons and tools, all earned by playing.

NOBODY GETS HURT
Whoever loses folds into a sheet of paper and drifts home. No blood.

PLAY YOUR WAY
• Auto-fire and aim assist, both optional
• Left-handed layout, adjustable buttons, reduced motion
• A story in eight duels, daily errands, a new rule every day

No ads. No purchases. No account. No connection needed.
```

**描述（中文）**

```
戴面具的折纸信使在路上相遇，一局定下谁先过去。

远行
几分钟，九程路。每过一程，三道折法里选一道：会烧的箭，会吞人的沙，会还手的钟，会追人的纸鹤。折法可以叠加，两派相遇还会生出新的。每一程之后，路都会分岔；每三程，有一位守关者等着你。没有两趟一样的路。

也可以只打一局
每回合最多九十秒，单挑、双人、三人，对手与同伴均由电脑控制，段位越高，对手越强。

四处像真的一样的地方
• 沉钟：沙海里的巨殿，大得自有风沙
• 白钟隘：雪后的山口与钟亭
• 番红染坊：红色峡谷里的水车与染布
• 月落梅园：满月下的梅树、月洞门与溪水

头顶的天象
沙暴里，十步以外看不见人。日蚀时，天地成墨，只剩朱砂一色。大钟每响一次，谁也藏不住。

有分量的东西
每一支矢都有质量、空气阻力和下坠。钟被击中会摆动鸣响，灯笼会晃，染缸会从你打穿的洞里慢慢流干。后坐力来自手里那件兵器的重量。

听得出方位
雪、石、木、沙上的脚步声各不相同，每处庭院有自己的回声。戴上耳机，能听出对手站在哪里。

漆与铜的兵器
连弩、钟口铳、带镜的长铳、神火飞鸦、折扇与刀。十六件兵器和道具，全部靠游玩获得。

没有人受伤
落败的一方会折成一张纸，飘回家去。没有血。

按你的习惯来
• 自动射击、辅助瞄准，可开可关
• 左右手布局、按钮大小、减少镜头晃动
• 八场对决讲完一个故事，每日差事，每天一条新规则

没有广告，没有内购，不用注册，不用联网。
```

## 附录 B：年龄分级答案

| 问题 | 回答 | 依据 |
| --- | --- | --- |
| 卡通或幻想暴力 | 频繁 | 以弩、铳、刀扇对战；落败者折成纸 |
| 写实暴力、血腥、虐待 | 无 | 没有血、伤口、尸体；角色是戴面具的折纸信使 |
| 枪支或其他武器（如有此题） | 频繁 | 全程持武器 |
| 惊悚、粗口、成人内容、酒精药物、医疗 | 无 | |
| 模拟赌博、竞赛 | 无 | 没有下注；没有真人之间的比赛 |
| 战利品箱 | 见下 | 🧑 由账号所有者确认 |
| 用户生成内容、聊天、社交、广告、不受限的网页访问 | 否 | 单机，无联网功能 |
| 家长控制、年龄验证 | 否 | |

**战利品箱**：苹果的定义是「提供随机虚拟物品**供购买**的虚拟容器」。本游戏的漆匣只开出外观涂装，靠游玩获得，或用游玩得到的星屑兑换；星屑和漆匣都不能用钱买到。按字面不属于「供购买」，建议回答「否」，同时在审核备注里写明这一机制（附录 C 已写）。若审核方有不同意见，改为「是」。

## 附录 C：审核备注（英文，直接粘贴）

```
SHARDFALL is a single-player game. No account, no network connection, no purchases, no ads, no data collection.

How to play: the game opens with a short prologue (tap "Skip"), then the lobby. The first time it opens on "Duel": tap the red "Duel" button for a warm-up match. After it the lobby opens on "Crossing": tap "Set out" for a run of nine stages (after each fight choose one of three upgrades). Drag on the left side to move, drag on the right side to look; the crosshair fires by itself when it rests on a rival (auto-fire, can be switched off in Settings). In a duel, win five rounds. All rivals and partners are controlled by the game.

Technology: all code and assets are inside the app bundle. The game is our own real-time 3D engine, drawn with WebGL in a WKWebView, with native Swift code for haptics, safe areas, storage of progress, interruptions and memory warnings. It does not browse the web and downloads no code.

Lacquer cases: they contain random cosmetic finishes. They are given for playing or exchanged for Stardust, a currency that is only earned in play. Neither can be bought. The odds are shown on the Cases page.

Privacy policy inside the app: Settings > Privacy.

Rights: world, characters, weapons, courts and music are our own design. Third-party material (photo-scanned textures, motion data, fonts) is under CC0, CC BY 4.0 or SIL OFL and credited in Settings > Credits. The paintings and the icon were generated with AI, then selected and edited.
```

## 附录 D：依据

- 上传要求：https://developer.apple.com/support/upcoming-requirements/ 、https://developer.apple.com/ios/submit/
- 截图规格：https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications
- App 信息字段、地区要求：https://developer.apple.com/help/app-store-connect/reference/app-information/app-information
- 分级定义：https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions
- 审核指南：https://developer.apple.com/app-store/review/guidelines/
- 注册：https://developer.apple.com/programs/enroll/
