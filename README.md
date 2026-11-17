# Mikan 蜜柑 — 桌面橘猫

一只住在桌面上的橘猫。透明置顶、点击穿透、全局响应键鼠（在**任何**应用里打字/滚动它都会有反应）。

参考 Comnyang 的产品思路实现：**一只猫只建一套骨架，所有行为都是姿态参数**，所以加新动作不需要重画。

![design](shots/design-compare.png)

## 外观

三套画法，共用同一组骨架 id 和支点，`pet.js` / `behavior.js` 一行不改：

| 参数 | 风格 | 说明 |
|---|---|---|
| `--style=cute`（默认） | **参考图复刻** | 按 `shots/image_*.png` 实测比例重建：头宽 0.68×全身高、头占全高 64%、眼距 0.21H、眼睛在 0.34H、身体宽 0.65H、**眼睛没有描边**（金环 #F3B540 + 大黑瞳 + 双高光）、大奶白口鼻、珊瑚粉鼻、粗棕条纹、单轮廓梨形身、深色条纹尾带奶白尖 |
| `--style=smooth` | 平滑矢量 | 圆润 squircle、细描边、大琥珀眼 |
| `--style=pixel` | 像素 | 最早那版，4 倍放大无抗锯齿 |

眼色用 `--eyes=bean|amber|copper|green`（cute 默认 amber，和参考图一致）。

### 品种（`--breed=`）

骨架完全共用，品种只改**配色**和**花纹规则**，所以 16 个动作一行都不用改。

| `--breed=` | 名字 | 特征 |
|---|---|---|
| `tabby`（默认） | **Mikan 蜜柑** | 橘色虎斑，5 条额头纹 + 每边 2 条脸颊纹，琥珀眼 |

品种定义在 `art-cute.js` 顶部的 `BREEDS` 表里——加一只新猫只要加一条记录（palette + `pattern` + `geo`），不用碰几何。

**运行时切换**：托盘 →「换一只猫」→ 选一只，**不用重启**。选择会写进 `userData/breed.json`，下次启动自动恢复。

切换的实现是：`MikanArt.configure(name)` 重新解析配色/花纹/轮廓 → 重新跑一遍 `build()` 重画 SVG → 新建一个 `Pet` 并把**当前姿态**交给它（否则会瞬间弹回默认姿势）→ 把 `brain.pet` 指向新实例。状态机、音效、特效都不受影响。

几何也是按品种参数化的：

```js
const GEO = {
  smooth: { headRX: 21.0, headRY: 17.5, headK: 0.60, headKB: 0.66 },   // 橘猫，原值
};
```

`GEO.smooth` 是从原来的字面量**原样搬过来**的，所以橘猫的轮廓一个像素都没变。头部曲线相关的部件（耳朵锚点、脸颊毛簇）通过 `headSurfaceAt()` 自动跟随；手放的条纹/面罩/口鼻是按 `HEAD_RX` 写死的，换轮廓时要跟着调。

```powershell
.\run.ps1                              # cute + 琥珀眼
.\run.ps1 --style=smooth               # 上一版
.\run.ps1 --eyes=bean                  # 纯黑豆豆眼
```

文件：`src/art-cute.js` / `src/art.js`（smooth）/ `src/art-pixel.js`，由 `src/art-select.js` 按参数选一个。每套 rig 自己声明眼睛位置 `EYE_POS`、耳朵铰点 `EAR_PIVOT`、尾巴长度/曲率 `TAIL_LEN`/`TAIL_CURVE`/`TAIL_ANGLE_OFFSET`，`pet.js` 读这些值，所以换画风不用改行为代码。

## 授权（默认关闭）

用 Lemon Squeezy 的托管 License API：他们收款、发密钥、记录激活，我们只调三个接口。**没有自己的服务器。**

`license.js` 顶部是配置：

```js
storeId: 0,        // 填了才生效
productId: 0,      // ← 0 = 授权门关闭，App 照常跑（开发模式）
buyUrl: 'https://your-store.lemonsqueezy.com/checkout/buy/YOUR-VARIANT-ID',
graceDays: 30,     // 离线宽限天数
```

接入步骤：

1. Lemon Squeezy 建产品 → 打开 License keys → 记下 store id 和 product id
2. 填进 `license.js`，把 `buyUrl` 换成真实结账链接
3. 重启，首次启动会弹激活窗

行为：

| 情况 | 结果 |
|---|---|
| 本地没有记录 | 弹激活窗，不启动猫 |
| 记录在 30 天宽限内 | 直接启动，**不联网** |
| 记录超期 | 启动前校验一次；断网则放行（不会因为没网把用户锁在门外） |
| 校验返回无效 / 被停用 | 清除本地记录，重新要求激活 |
| 托盘 →「许可证」 | 查看邮箱与剩余宽限天数；可「取消激活本机」释放名额 |

`preload-activate.js` 只暴露四个方法给激活页（activate / done / quit / buy），主进程侧用 `ipcMain.handle('lic:activate')` 处理。

调试：`.\run.ps1 --shot-activate` 把激活窗截图到 `shots/activate-window.png`；加 `--shot-activate-err` 会填入一个假密钥并截下报错状态。

> 客户端校验一定可以被绕过。它的作用是拦住"顺手拷给朋友"，不是防破解——$3.90 的定价本来就不该在防盗上投入超过盗版损失的成本。

### 复刻是怎么做的

`shots/image_*.png` 是设计参考。做法是把它当测量对象：

1. `tools/measure-ref.py` —— 连通域取猫体、暗像素定位瞳孔、行宽剖面找头/颈/身的宽度，所有尺寸按全身高归一化。
2. `tools/ratios.py` —— 对**任何**猫图输出同一组归一化比例（头宽、颈宽、体宽、眼距、眼位、瞳孔），参考图和渲染图各跑一次就能逐项对差。
3. 归一化后的数字直接映射到画布单位：头宽 0.68H、眼距 0.21H、眼位 0.34H、体宽 0.65H……
4. `tools/sbs.py` —— **按头宽对齐**两张图并排，任何比例偏差都会直接暴露。
5. 逐轮对照调整，每轮重新渲染 + 重新测量。

两轮下来修掉的关键错误：

- 头身比整个搞反了（参考图是大头小身：头 64%、身 36%）
- 眼睛原本有一圈深色描边，**放大参考图后发现根本没有** —— 金色虹膜直接长在橘毛上，只有黑瞳和白高光
- 瞳孔应该是**横宽**的（0.070H × 0.063H），不是竖长
- 身体要宽到 0.65H（原来只有 0.55H）

尾巴的轮廓用「一条深色底纹路径 + 无描边填充珠」实现，这样节与节之间不会出现内部弧线。

![states](shots/contact-sheet.png)

---

## 快速开始

```powershell
npm install          # 首次需要（Electron 走 npmmirror 镜像）
.\run.ps1            # 启动
.\run.ps1 --demo     # 脚本化演示模式（自动循环 10 个动作，用来录 demo）
```

> **注意**：如果环境里设置了 `ELECTRON_RUN_AS_NODE=1`，`electron.exe` 会退化成普通 Node，窗口不会出现。`run.ps1` 已经帮你清掉这个变量。

---

## 它会什么

### 跟随输入（全局，切到别的应用也生效）

| 行为 | 触发 | 表现 |
|---|---|---|
| 眼神跟随 | 鼠标移动 | 瞳孔实时追光标，头也跟着轻微转 |
| 麻薯拖拽 | 按住拖动 | 从颈部拎起，身体按弹簧阻尼拉长、横向甩动会摆出去，松手回弹晃动（幅度取决于你甩得多狠） |
| 鼠标狩猎 | 鼠标快速甩动 | 趴低、肩部左右晃、尾巴急甩（捕猎前的蓄力） |
| 呼噜摸头 | 鼠标停在头上 | 眯眼、脸红、耳朵后压、冒爱心 |
| 键盘踩奶 | 打字 | 两只前爪交替按压，身体跟着节奏起伏 |
| 过热模式 | 打字过快 | 全身泛红、头顶冒蒸汽、**用脸滚键盘**、键帽乱飞 |
| 卷纸 | 滚动页面 | 左爪把一张纸从身侧向上抽出来，停止滚动后收回 |
| 戳一下 | 单击身体 | 惊跳、耳朵弹起、瞳孔缩紧、冒「!」、发出「咦？」的短促叫声 |
| 被戳烦了 | 连戳三下 | 耳朵压平、眯眼、泛红、尾巴狂甩、冒怒气符号 + 哈气声 |

### 声音（全部实时合成，没有音频文件）

| 声音 | 触发 |
|---|---|
| 呼噜 | 摸着不动，`24Hz` 的噪声调幅，停手即停 |
| 咦？ | 戳一下 |
| 哈气 | 连戳三次 |
| 键帽咔哒 | 踩奶 / 过热时，限速 55ms，不会盖过你自己的键盘声 |
| 蒸汽嘶 | 进入过热模式 |

托盘菜单里可以**单独关声音**（猫照样动，只是安静）。

### 自己找乐子（静止 6.5 秒后按顺序轮换）

| 行为 | 表现 |
|---|---|
| 蜷着睡 | 头埋进胸口、身体压成圆球、爪子收进去、尾巴绕到身前、飘 Zzz |
| 上树 | 树从左侧长出来，跳上树枝坐下打盹，再跳下来 |
| 抓尾巴 | 身体转动追自己的尾巴，头跟着尾巴转 |
| 发呆 | 呼吸、眨眼、耳朵抽动、偶尔瞟一眼 |

### 起床四连（睡着后任意输入 → 自动播放）

| 阶段 | 时长 | 表现 |
|---|---|---|
| 醒来 | 0.9s | 眼睛睁开、头抬起、身体展开、耳朵抽一下 |
| 打哈欠 | 1.9s | 楔形张嘴（上宽下窄，露舌头）、眼睛挤成缝、头后仰、耳朵后压 |
| 伸懒腰 | 1.5s | 身体拔高 19%、爪子前撑、尾巴竖直、眼睛闭着 |
| 洗脸 | 4.6s | 抬爪 → **舔爪**（头低下去、舌头动）→ 移到脸颊抹三次 → 放下；左右爪交替 |

拖拽或戳一下会**打断**这个序列，因为那两个是用户的主动操作。

为了这三个动作，骨架补了两样原来没有的东西：

- **可开合的嘴**：`mouthOpen` 字段原本存在但从没被用过，现在配了「张嘴的椭圆 + 舌头」，闭嘴的 `w` 形会同步隐藏
- **手臂**：原来只有两个爪子色块，抬到脸前就是一块悬空的饼。现在从肩部到爪子画一条动态描边，而且四肢单独成层、画在**头之后**——否则抬起来的手会被头挡住

---

## 架构

```
main.js              主进程：透明置顶窗口、点击穿透、拖拽、托盘、全局输入
preload.js           contextBridge 白名单
native/InputHook.cs  全局键盘/滚轮钩子（C#，csc 编译，无需原生模块）
src/art.js           橘猫像素骨架（超椭圆光栅化 + 描边 + 花纹裁剪）
src/audio.js         实时合成音色（呼噜 / 喵 / 哈气 / 键帽 / 蒸汽）
src/pet.js           骨架运行时：姿态插值、尾巴曲线、特效、树
src/behavior.js      状态机：输入信号 → 状态 → 姿态目标
src/main.js          渲染进程：输入桥接、主循环、demo/截图模式
tools/make-icon.js   手写 PNG 编码器，生成托盘图标
```

### 为什么用 C# 写钩子

Electron 没有全局键盘 API。常见方案是原生 node 模块（`uiohook-napi`），需要 node-gyp 编译或预编译二进制。这里改用 Windows 自带的 .NET Framework 编译器现场编一个 7KB 的小 exe，通过 stdout 吐事件：

```
READY
K <vk> <1|0>     按下 / 抬起
W <delta>        滚轮
```

零依赖、免编译环境、不注入、不拦截（始终 `CallNextHookEx`）。

### 骨架怎么工作

所有部件都按**绝对画布坐标**绘制（90×90 画布，1 单位 = 1 像素），再统一缩放 0.72 倍——这样上方留出了爬树和跳动的空间，而不用重画一遍小猫。

每一帧只做三件事：

1. 状态机算出目标姿态（一个扁平的数字对象，约 30 个字段）
2. 每个字段按不同阻尼向目标插值（头部比身体慢一点，这是"活"的来源）
3. 把姿态写成 SVG transform

尾巴不是动画，是**每帧沿二次贝塞尔采样的 13 段方块**，所以能跟着身体拉伸、能卷、能甩。

### 拖拽为什么像真的

窗口是**逐帧贴着光标**走的（拖动期间猫在窗口里的坐标恒定不变，变的只有窗口位置）。真正有物理的是身体：

```
竖直速度 → 拉伸量   (up * 0.0011 + 累计距离 * 0.0013，上限 0.8)
水平速度 → 摆角     (swing = -vx * 0.03，上限 ±26°)
两者都有 9Hz 的弹簧阻尼；手一停速度按 e^-14t 衰减，身体自己晃回原位
松手时把当时的拉伸量存成 wobbleAmp，落地回弹的幅度继承它
```

身体的旋转挂在 `#bodyW` 上、绕颈部 (45,46) 转；尾巴的每段位置也绕同一点旋转，所以它不会在根部脱开。

---

## 加一个新行为

只改 `src/behavior.js`：

```js
// 1. 在 buildPose 里加分支
else if (s === 'groom') {
  b.headDY = 4; b.headRot = 12; b.squint = 0.6;
  b.pawLX = -3; b.pawLY = -6; b.pawLRot = 25;
}
// 2. 在 decide() 里给它一个优先级
// 3. 需要信号就在 Brain.prototype 上收输入
```

可用的姿态字段：`x y rot scale bodySX bodySY headDX headDY headRot headSqueeze earL earR eyeOpen squint pupilX pupilY pawLX pawLY pawLRot pawRX pawRY pawRRot tailAngle tailCurl tailWag tailSpeed blush tint opacity`

`tailAngle` 0 = 向右，-90 = 向上，90 = 向下；`tailCurl` 越大越往身前卷。

---

## 已知限制

- **只有 Windows**：钩子是 Win32 API。macOS 需要换 `IOHIDManager` 或 `CGEventTap`（Electron 部分不用改）。
- **音色一般**：呼噜和喵都是振荡器凑出来的，能用但不像真猫。想更真得录采样，`audio.js` 里换成 `decodeAudioData` 即可。
- 猫贴着窗口底边，所以纸张只能向上展开。
- 窗口是固定 360×360，猫最大活动范围受限于此（爬树高度、跳起高度都被压过）。
- 拖拽只有"身体"有物理，窗口本身是硬跟随光标（没有惯性甩尾）。

---

## 踩过的坑（给后来人）

1. **`ELECTRON_RUN_AS_NODE=1`** 会让 `electron.exe` 退化成普通 Node，窗口永远不出现，报错还看不懂。`run.ps1` 里清掉了。
2. **`getBoundingClientRect()` 在嵌套 rotate/scale 的 SVG 组上返回错误包围盒**（漏掉了头部），导致点击热区整体偏下。改成用已知几何算固定热区。
3. 窗口透明 + 点击穿透要配合 `setIgnoreMouseEvents(true, {forward: true})` 才能既穿透又能收到 hover。
4. 用 PowerShell 的 `Get-Content`/`Set-Content` 改源码会**悄悄破坏非 ASCII 字符**（破折号变成 `E2 80 3F`），之后编辑器报 "invalid UTF-8"。改代码用编辑工具，别用管道。
5. **姿态字段漏写一个键 = 整只猫消失**：`basePose()` 少返回了 `bodyRot`，而抖动代码写 `b.bodyRot += ...`，`undefined + 数字 = NaN`；NaN 被写进 target 后**永久污染**每一帧，表现是尾巴整条消失（13 个方块全叠在原点）。现在插值层会对非有限值兜底并自动恢复。
6. **发烫层不能用固定裁剪**：过热时头会往下压，原来的红色层是用静态 clip-path 裁的矩形，头走了裁剪区没走，头顶上方会露出一圈淡红鬼影。现在发烫层是每个部件变换组里的一条 path，跟着部件一起动。
7. **本会话的模型不能看图**：所有外观验证靠 `tools/ascii.py`——把截图按颜色分类降采样成字符画，再配包围盒/颜色占比统计。足够发现结构错误（耳朵朝向、尾巴脱落、鬼影），判断不了"好不好看"，那一步得你来。

---

## 录 demo

按上次聊的规格，`--demo` 已经内置了一段 16 秒循环：眼神跟随 → 踩奶 → 过热 → 卷纸 → 摸头 → 狩猎 → 睡/树/抓尾巴。

```powershell
.\run.ps1 --demo
```

用 OBS 或 Win+G 录窗口即可。想要 10 秒竖屏版，直接裁上下，或者把 `src/main.js` 里 `demo` 的时间窗改小。

---

## 截图模式

```powershell
.\run.ps1 --shot --state=drag
```

会把 `shots/shot-drag.png` 打出来（`state` 可选 `idle pet knead overheat hunt paper drag sleep tailchase tree`），用于逐个检查姿态。

## 打包成安装程序

```powershell
npm run icon     # 从当前渲染重新生成 build/icon.ico
npm run dist     # 出 NSIS 安装包到 dist/
```

产物是 `dist/Mikan-<版本>-setup.exe`，按用户安装（不需要管理员权限），带开始菜单和桌面快捷方式。

两个必须注意的点：

- **`native/InputHook.exe` 不能打进 asar** —— 程序无法从压缩包内部启动。它列在 `build.asarUnpack` 里，
  `main.js` 会把 `app.asar` 路径改写成 `app.asar.unpacked` 再启动。
- **根目录的 `.js` 都要打包** —— `files` 用的是 `*.js`，因为 `main.js` 依赖 `./license`，
  激活窗还需要 `preload-activate.js`。早先逐个列名字时漏了它们，安装后启动直接报
  `Cannot find module './license'`。

国内网络下 electron-builder 默认从 GitHub 拉 NSIS 工具链会卡住，用镜像：

```powershell
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"
npm run dist
```
