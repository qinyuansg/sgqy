# SHARDFALL / 碎星对决：iOS 工程构建说明

## 这是什么

- **iPhone App**，不是网页链接。Swift 外壳加系统自带的 WebKit；游戏代码和全部素材都在安装包里。
- **运行时不联网**：没有服务器、账号、广告、统计和内购。App 内的页面只能读取包里的文件，跳转到其他地址会被拦下。
- 没有第三方框架，也不需要 CocoaPods、Swift Package 或 npm 安装。

## 需要什么

| 工具 | 版本 | 说明 |
| --- | --- | --- |
| Xcode | 26.6 或 27.x | 26.6 需要 macOS 26.2 以上，27.3 需要 macOS 26.6 以上 |
| iOS SDK | 随 Xcode | 工程最低支持 iOS 15.0，只支持 iPhone 横屏 |
| Node.js | 18 以上 | **只在改了 `minigame/` 里的游戏代码后**才需要 |

苹果的上传要求：现在必须用 Xcode 26 / iOS 26 SDK 以上；从 2027 年 4 月起必须用 iOS 27 SDK。

## 在 Xcode 里构建

1. 打开 `ios/SHARDFALL.xcodeproj`。文件夹里的 `ios`、`minigame`、`preview` 要放在一起，构建时会从旁边复制游戏文件。
2. 顶部选一个 iPhone 模拟器，按 ▶。模拟器不需要签名。
3. 运行全部触摸测试：菜单 Product → Test（⌘U）。
4. 真机：🧑 在 Signing & Capabilities 里选自己的 Team，把 Bundle Identifier 从占位的 `com.example.shardfall` 改成自己的，再连上 iPhone 按 ▶。

命令行：

```bash
# 模拟器
xcodebuild build -project ios/SHARDFALL.xcodeproj -scheme SHARDFALL -configuration Debug \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath out
# 不签名的归档，只用来确认能编译；它不能安装，也不能上传
xcodebuild archive -project ios/SHARDFALL.xcodeproj -scheme SHARDFALL \
  -destination 'generic/platform=iOS' -archivePath out/SHARDFALL.xcarchive CODE_SIGNING_ALLOWED=NO
# 真实触摸测试
sh ios/check.sh "iPhone 17 Pro Max" result
```

改了游戏代码之后：`node tools/build-manifest.js && node tools/build-preview.js`，然后重新构建。

## 为什么用 WebKit 外壳

游戏本来就是用 WebGL 写的，画面、声音和操作都已完成。系统 WebKit 可以直接运行同一份代码，玩法和素材不会走样，也不引入别人的框架。Capacitor、Cordova 这类工具做的是同一件事，只会多出需要维护的依赖。用 Metal 或 Unity 重写等于重做一款游戏。

代价：性能取决于系统 WebKit；如果用户打开了“锁定模式”，WebGL 会被系统关掉，游戏无法运行。

## 各部分怎么处理

| 方面 | 做法 | 文件 |
| --- | --- | --- |
| 资源加载 | 从安装包读取，地址是 `shardfall://app/…`，不经过网络 | `GameFiles.swift` |
| 触控 | 多指同时操作；屏幕边缘的第一次滑动归游戏 | `GameViewController.swift`、`web/ios.js` |
| 方向 | 只允许左右两个横屏方向 | `Info.plist` |
| 安全区域 | 系统的数值直接交给游戏排版 | `GameViewController.swift` |
| 音频 | 来电、切后台时停止，回来后恢复 | `web/ios.js` |
| 前后台 | 离开时暂停对局并保存；页面被系统回收时重新载入并读回进度 | `GameViewController.swift` |
| 进度 | 存在 App 自己的文件夹，删除 App 时一起删除 | `SaveStore.swift` |
| 隐私 | 隐私清单与离线隐私政策 | `PrivacyInfo.xcprivacy`、`web/privacy.html` |

## 测过什么

设备、版本、结果、失败和没测的项目，都在 `docs/ios-test-report.md`。到目前为止全部是模拟器结果，**还没有在真机上测过**。

## 依赖清单

App 里只链接苹果系统框架：UIKit、WebKit、AVFoundation、Foundation、UniformTypeIdentifiers。游戏代码全部是本项目自己的，没有第三方 JavaScript 库。
素材与字体的来源和许可见 `docs/LICENCES.md`。哪些权利还要你确认，见 `docs/rights.md`。

GitHub 上的自动构建另外用到 `actions/checkout@v4` 和 `actions/upload-artifact@v4`，它们不进入 App。

## 测试版与商店版的区别

Debug 版多带测试用的部分：`Rehearsal.swift` 里的启动参数，以及 `rehearsal.js`、`probe.js`、`pictures.js`。Release 版不含这些，自动构建每次都会检查。

## 资料来源（2026-12-30 查阅）

- Xcode 与 SDK 版本：https://developer.apple.com/support/xcode/
- 上传要求：https://developer.apple.com/news/upcoming-requirements/ 、https://developer.apple.com/news/?id=k1mtkt1k
- 截图尺寸：https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/
- 搜索结果图片尺寸：https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications
- GitHub 的 Xcode 27 机器：https://github.blog/changelog/2026-10-16-xcode-27-runner-image-generally-available/
