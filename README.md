# windValley

Capacitor Android/iOS appId: `com.skat.nausicaavalley` appName: windValley webDir: `www` npm install npm run sync:android npm run apk:debug npm run sync:ios npm run ios:open 穿戴输入：按用途未要求则不加（本脚手架仅移动端）。

## 用途与 Target 判定

风之谷主题开放世界小游戏（无总目标），已 Capacitor 移动壳

- 移动端：需要
- 智能硬件：可选（可搁置）

## 目标平台

| 平台 | 方式 | 产出 |
|------|------|------|
| 🤖 Android | Capacitor → Gradle | APK |
| 🍎 iOS | Capacitor（若已加 ios/） | IPA |
| 智能硬件 | 可选（非当前里程碑硬门槛） | 戒指/手杖/手表 |

## 技术栈信号

- 检测到：android, ios, capacitor, node, three.js
- 谷地是程序化三维模型（`scene-models.js` 定高度与形体，`game-scene.js` 绘制）。触控 HUD 仍是平面控件。

## 命令

```bash
npm install
npm run build
npm run sync:android
npm run sync:ios
npm run apk:debug
npm run ios:open
npm run build:web
```

## 同步说明

改 Web 源码后执行 `npm run build`（或 `build:web`），再 `npx cap sync android` 或 `npx cap sync ios`。打 APK 建议使用 **JDK 17**（`JAVA_HOME` 指向 openjdk@17）。iOS 构建需要 Xcode 和 CocoaPods。
