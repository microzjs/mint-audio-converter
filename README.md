# 薄荷音频转换 · Mint Audio Converter

一款**界面清爽、简单快捷、纯本地免联网**的跨平台音频转换工具，同时支持 **Windows** 与 **Android**。

所有音视频解码、转换与裁剪处理均在用户设备本地完成，**无需任何外网或云端服务**，在国内网络环境甚至完全断网状态下均可流畅使用，保护您的文件隐私。

---

## 直接下载成品软件

前往 [Releases 发布页](https://github.com/microzjs/mint-audio-converter/releases/latest) 直接下载安装：

| 平台 | 文件 | 说明 |
| --- | --- | --- |
| **Windows (64位)** | `MintAudioConverter-1.1.0-win-x64-Portable.exe` / `Setup.exe` | 免安装便携版拷贝即用，安装版自动建桌面快捷方式 |
| **Android 手机** | `MintAudioConverter-1.1.0-android.apk` | 大字关怀版界面，内置离线引擎，自动保存至 `文档/MintAudio` |

---

## 核心特性

- **主流音频格式批量互转**：支持 `MP3`、`WAV`、`FLAC`、`M4A (AAC)`、`OGG`、`OPUS`、`AIFF` 等常用格式互转，自由调节比特率（96k–320k）、采样率（22050–48000 Hz）与声道模式（立体声 / 单声道）。
- **视频一键提取音频**：支持直接拖入或选择 `MP4`、`MOV`、`MKV`、`AVI`、`WEBM` 等视频文件，快速提取纯净音轨。
- **可视化波形裁剪与音效**：内置交互式音频波形条，自由拖拽截取起止片段并即时试听，支持 `-12 dB ~ +12 dB` 音量增益与 `0~5秒` 淡入淡出。
- **双端离线高性能引擎**：
  - **Windows 桌面版（Electron）**：内置原生 `FFmpeg` 二进制引擎，转换极速、支持拖拽文件与自定义输出文件夹、一键打开保存位置。
  - **Android 移动版（Capacitor）**：内置完全本地化的 `@ffmpeg/core` WebAssembly 离线引擎（零外网 CDN 请求），自动保存至手机 `文档/MintAudio` 目录并支持系统一键分享。

---

## 本地开发与打包

### 1. 安装依赖

```bash
npm install
# 如果使用 npm 11+，请确保执行 electron 安装脚本与内置核心复制
node node_modules/electron/install.js
node scripts/copy-ffmpeg-core.mjs
node scripts/generate-icons.mjs
```

### 2. Web / 桌面端开发预览

```bash
# 启动 Web 预览
npm run dev

# 启动 Windows Electron 桌面端开发模式
npm run electron:dev
```

### 3. 打包 Windows 安装包与便携版

```bash
npm run electron:build
```

打包产物位于 `release/` 目录（包含 NSIS 安装程序与免安装便携版 `.exe`）。

### 4. 构建 Android APK

```bash
# 同步最新前端与离线引擎到 Android 工程
npm run android:sync

# 编译安装版 APK
cd android
./gradlew assembleRelease
```

---

## 自动发布（GitHub Actions）

项目已内置 [`.github/workflows/build-release.yml`](.github/workflows/build-release.yml)：
- 每次推送到 `main` 分支都会自动构建 Windows `.exe` 与 Android `.apk`（可在 Actions 页面下载构件）。
- 推送版本标签（如 `git tag v1.0.0 && git push origin v1.0.0`）将自动创建 GitHub Release 并附带双端安装包。

## License

MIT © [microzjs](https://github.com/microzjs)
