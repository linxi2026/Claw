# 练档手册 · FitPlan 微信小程序

> 填一份身体与训练信息，本地规则引擎直接生成一份可执行的周训练计划；按计划练、按天打卡，连续天数自动统计。

原生微信小程序实现，**不依赖 uni-app / Taro 等跨端框架**。计划生成、动作库、打卡统计全部在本地运行，不联网也能出计划。

![Platform](https://img.shields.io/badge/platform-%E5%BE%AE%E4%BF%A1%E5%B0%8F%E7%A8%8B%E5%BA%8F-07C160?logo=wechat&logoColor=white)
![Framework](https://img.shields.io/badge/framework-%E5%8E%9F%E7%94%9F%E5%B0%8F%E7%A8%8B%E5%BA%8F-4a9e6a)
![Actions](https://img.shields.io/badge/%E5%8A%A8%E4%BD%9C%E5%BA%93-1324%20%E6%9D%A1-1e9e6a)
![Lib](https://img.shields.io/badge/%E5%9F%BA%E7%A1%80%E5%BA%93-3.5.5%2B-4a9e6a)
![License](https://img.shields.io/badge/license-%E6%9C%AA%E6%8C%87%E5%AE%9A-lightgrey)

---

## 目录

- [功能特性](#功能特性)
- [技术栈](#技术栈)
- [目录结构](#目录结构)
- [安装与首次运行](#安装与首次运行)
- [云服务配置](#云服务配置)
- [动作库数据说明](#动作库数据说明)
- [包体积与发布](#包体积与发布)
- [常见问题](#常见问题)
- [免责声明](#免责声明)
- [许可证](#许可证)

---

## 功能特性

### 1. 个人信息定制

引导页收集的信息会直接参与计划生成：

| 分组 | 字段 |
| --- | --- |
| 身体数据 | 性别、年龄、身高、体重（自动计算 BMI 并分级） |
| 训练目标 | 减脂 / 增肌 / 塑形 / 力量 / 耐力（可多选） |
| 场地器械 | 徒手 / 哑铃 / 家庭器械 / 健身房 |
| 时间安排 | 每周训练天数（1~7）、指定训练日（可多选，不选则自动排布）、单次时长（30/45/60/90 分钟） |
| 训练偏好 | 重点部位（胸/背/腿/肩/手臂/核心，可多选）、体能等级（新手/进阶/高阶） |
| 安全限制 | 伤病限制（膝盖/腰背/肩部，可多选） |

### 2. 本地规则引擎生成计划

`utils/planGenerator.js` 是纯函数式规则引擎，零网络依赖：

- **分化模板**：覆盖 1~7 天，按用户勾选的星期顺序套用；不勾选时按默认间隔排布（如 3 天 → 周一/三/五）。
- **目标修正**：`GOAL_MODIFIERS` 按目标调整组数、次数、组间休息倍率（减脂偏多次短休、力量偏少次长休）。
- **等级基线**：`LEVEL_CONFIG` 给出新手 3×12/90s、进阶 4×10/75s、高阶 5×8/60s。
- **按处方反推动作数**：不再用「一个动作几分钟」的固定预算，而是用 `组数 × 次数 × 3s + 组间休息 + 60s 换器械开销` 反推单个动作耗时，再按用户选择的时长匹配动作数量，同时对新手做上限约束（新手最多 8 个/节）。
- **身体参数修正**：BMI 偏高时降低冲击类动作占比，年龄与伤病限制参与动作过滤。

### 3. 内置 1324 条动作库

- 10 个身体部位（腰/背/胸/大腿/上臂/肩/下臂/小腿/有氧/颈）、27 类器械、19 个目标肌群。
- 中英双语名称、中文器械名、中文肌群名。
- `data/exerciseProfile.js` 在原始数据之上补一层**训练类型定位**（`strength` 力量 / `stretch` 拉伸 / `cardio` 有氧），解决「靠名字正则猜拉伸猜不准」的问题：拉伸动作按「保持 N 秒」执行，力量动作按「组 × 次」执行，有氧按时间执行。
- `data/exerciseFixes.js` 收录逐条人工核对的修正项，覆盖极少数部位/器械/译名与说明矛盾的条目。

### 4. 训练执行与打卡

- **训练页**：按周计划展示当日动作处方（组数/次数/休息），记录完成进度与百分比、训练备注，自动追加**训练后拉伸**环节。
- **打卡页**：月历视图，标记已训练日期，展示当前连续天数、历史最长连续、累计打卡次数。
- **首页**：今日是否训练日、本周训练日概览、一键开始今日训练、查看完整周计划。
- **计划页**：多份计划并存，可切换「使用中」的计划，点开查看每日分化与动作明细。

### 5. 登录与数据同步

- **强制登录**：业务页在 `onShow` 统一走 `authGuard.requireSession()`，未登录 `reLaunch` 到登录页，避免「返回」绕回业务页。
- **两种登录方式**：微信一键登录（默认）、邮箱验证码登录。
- **本地隔离**：`utils/store.js` 按用户命名空间读写，切换账号会清掉上一个账号的缓存计划。
- **云端同步**：业务写入只落本地 `storage`，写完后由 `afterWrite` 钩子触发 `cloudSync.push`（防抖），把整包快照推到云数据库；登录时反向拉取覆盖本地。

---

## 技术栈

| 层次 | 选型 |
| --- | --- |
| 运行环境 | 微信小程序基础库 `3.5.5`+ |
| 框架 | 原生小程序（WXML / WXSS / CommonJS），未使用 uni-app、Taro、Vue |
| 状态与存储 | `wx.setStorageSync` 封装的 `utils/store.js` + `globalData` 跨页兜底 |
| 计划生成 | 自研规则引擎（纯 JS，无第三方依赖） |
| 云端 | `@tencent-ai/workbuddy-cloud-sdk`（Auth / Database），可选微信云开发云函数 |
| 图标资源 | SVG 源 + 多尺寸 PNG（32/64/96/144/256/512/1024） |

> 说明：`miniprogram_npm/` 是已构建好的 npm 产物，已随仓库提交，**克隆后不必立刻构建 npm** 也能直接预览；只有改动依赖时才需要重新构建。

---

## 目录结构

```text
fitplan-miniprogram/
├── miniprogram/                      # 小程序主体（miniprogramRoot）
│   ├── app.js                        # 全局初始化：本地存储 + 云端写入钩子
│   ├── app.json                      # 页面注册、tabBar、窗口样式
│   ├── app.wxss                      # 全局样式与主题变量
│   ├── sitemap.json
│   ├── pages/
│   │   ├── login/                    # 登录（微信一键 / 邮箱验证码）
│   │   ├── onboarding/               # 个人信息填写 → 生成计划
│   │   ├── home/                     # 首页：今日训练、连续打卡、周概览
│   │   ├── plans/                    # 计划列表、启用切换
│   │   ├── plan-detail/              # 周计划详情（按天分化 + 动作清单）
│   │   ├── workout/                  # 训练执行 + 训练后拉伸
│   │   ├── checkin/                  # 打卡月历与统计
│   │   ├── exercises/                # 动作库搜索 / 部位筛选 / 动作详情
│   │   └── profile/                  # 我的：BMI 分级、身体数据、登录态
│   ├── components/
│   │   └── login-panel/              # 登录面板组件
│   ├── data/
│   │   ├── exercises.js              # 合并器：字段字典 + 分片 → 对象数组
│   │   ├── exercises-chunk-0~6.js    # 1324 条动作（数组行，字段字典化）
│   │   ├── exerciseFixes.js          # 人工核对的部位/器械/译名修正表
│   │   └── exerciseProfile.js        # 动作三分类定位（力量/拉伸/有氧）
│   ├── utils/
│   │   ├── planGenerator.js          # 计划生成规则引擎
│   │   ├── store.js                  # 本地存储层（按用户隔离 + 写后钩子）
│   │   ├── cloudSync.js              # 整包快照防抖上云 / 拉取覆盖
│   │   ├── cloud.js                  # 云服务客户端单例（endpoint + key）
│   │   ├── authGuard.js              # 强制登录守卫
│   │   ├── common.js                 # 动作查询、星期换算
│   │   ├── workbuddy-cloud-diagnostics.js
│   │   └── workbuddy-data-access.js
│   ├── miniprogram_npm/              # 构建后的 npm 产物（已提交）
│   ├── package.json
│   └── package-lock.json
├── cloudfunctions/                   # 可选：微信云开发云函数
│   ├── login/                        # 云函数内取 openid，前端不接触 AppSecret
│   └── syncData/                     # 以 openid 作 _id 的文档级隔离同步
├── assets/logo/                      # 品牌图标（svg + 多尺寸 png）
├── tools/                            # 品牌改名、预览构建、同步校验脚本
├── project.config.json               # 微信开发者工具项目配置
└── README.md
```

---

## 安装与首次运行

### 前置要求

| 依赖 | 版本建议 | 用途 |
| --- | --- | --- |
| [微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html) | 最新稳定版 | 编译、预览、上传 |
| Node.js | 受支持的 LTS 版本 | 本地重建云 SDK 时使用 |
| npm | 9+ | 本地重建云 SDK 时使用 |
| Git | 2.30+ | 克隆仓库 |

小程序本身是原生工程，**不需要安装 Vue/uni-app 相关工具链**。

### 1. 下载当前版本

```bash
git clone https://github.com/linxi2026/Claw.git fitplan-miniprogram
cd fitplan-miniprogram
```

也可以在 GitHub 选择 `main` 分支，通过「Code → Download ZIP」下载。解压后找到包含 `project.config.json` 的目录。

**如果手上是历史清理前的版本**，先备份自己的配置和未提交改动，再把当前 `main` 克隆或解压到一个新目录。旧克隆含有清理前的提交，直接合并会把它们带回历史。GitHub 上的旧提交链接和扫描记录可能仍可见，安装以当前 `main` 为准。

### 2. 用微信开发者工具导入

1. 打开微信开发者工具，选择「导入项目」。目录选包含 `project.config.json` 的项目根目录。
2. 只预览界面时，可以使用仓库中的 `touristappid` 占位值。要测试微信登录、真机功能和发布，请在导入时填写你自己小程序的 AppID。可在「开发 → 开发管理 → 开发设置」查看。 [微信公众平台](https://mp.weixin.qq.com/)
3. 点击「编译」。仓库已包含构建好的 npm 依赖，正常预览可直接使用。首次打开停在登录页时，先完成下一节的云服务配置，再继续测试业务页面。

### 3. 配置登录并验证

要测试登录和云同步，在本地的 `miniprogram/utils/cloud.js` 中填写自己的 WorkBuddy 服务地址和同一环境的 `publishableKey`。仓库中的 `wbpk_****` 是星号占位。微信一键登录还需要开发者工具中实际运行的小程序 AppID 与该云服务绑定一致。 [云服务配置](#云服务配置)

- [ ] 编译后，无登录会话时能看到登录页。
- [ ] 登录页能选择「微信一键登录」或切到「邮箱验证码」。
- [ ] 登录成功后进入首页，点「开始定制」能填写信息并生成计划。
- [ ] 动作库页能搜到「深蹲」「卧推」「拉伸」，部位筛选可用。
- [ ] 训练页能勾选动作完成状态、看到进度百分比和训练后拉伸。
- [ ] 打卡页点选日期后连续天数、累计次数会刷新。

### 4. 按需重建 npm

只有缺少依赖产物、更新 SDK，或自行接入 WorkBuddy 小程序跳转授权时，才需要在项目根目录执行以下命令。

```bash
cd miniprogram
npm ci
```

然后在微信开发者工具选择「工具 → 构建 npm」。这会在本地生成官方 SDK 产物，其中可能包含官方跳转 AppID。保留该构建产物用于本地测试，提交公开仓库时继续使用仓库中的脱敏版本。

---

## 云服务配置

小程序默认接的是 **WorkBuddy 云服务（Auth + Database）**，配置集中在 `miniprogram/utils/cloud.js`：

```js
// miniprogram/utils/cloud.js
const { createMiniProgramWorkBuddyCloud } = require('@tencent-ai/workbuddy-cloud-sdk/miniprogram')
const { createDiagnosticWx } = require('./workbuddy-cloud-diagnostics')

const cloud = createMiniProgramWorkBuddyCloud({
  endpoint: 'https://mp-api.app.workbuddy.host',   // ← 换成你自己的服务地址
  publishableKey: 'wbpk_****************************************',  // ← 换成你的 publishableKey
  wx: createDiagnosticWx(wx)
})
```

**重要**：仓库内的 `publishableKey` **已脱敏成 `*` 占位，开箱跑不通登录**。它是随小程序下发的公开标识（与原 AppID 绑定，不属于服务端密钥），但仍会暴露账号与环境的绑定关系，所以不随代码公开。请替换成你自己环境的值，否则登录与同步会失败。真正的 secret key 必须留在服务端，永远不要写进小程序包。

### 脱敏说明

GitHub `main` 上的公开源码使用下列占位值。

| 位置 | 处理方式 |
| --- | --- |
| `miniprogram/utils/cloud.js` 的 `publishableKey` | 替换为 `wbpk_***...***` 占位 |
| `miniprogram/.wbapp_<appId>.privacy.json` | 文件名本身含 appId，已加入 `.gitignore` 不纳入版本库（文件保留在本地，平台仍能识别） |
| `project.config.json` 的 `appid` | 使用微信官方占位值 `touristappid` |
| WorkBuddy npm 构建产物中用于跳转的腾讯微信 AppID | 使用 `********` 占位 |

当前登录页使用 `wx.login` 或邮箱验证码。SDK 中的 `********` 是另一条授权流程的目标 AppID，用于跳转到 WorkBuddy 小程序，仓库里的脱敏构建会拦住这个跳转。需要接入这条流程时，在本地使用重新构建的官方 SDK 产物。 [按需重建 npm](#4-按需重建-npm)

### 数据表结构

云同步只写一张表 `fitplan_user_data`，一行对应一个用户的整包快照（字段定义见 `miniprogram/utils/cloudSync.js`）：

| 列名 | 类型建议 | 说明 |
| --- | --- | --- |
| `id` | uuid / bigint | 主键 |
| `owner_id` | uuid / text | 行级隔离字段，默认 `auth.uid()`，前端不下发 |
| `owner_name` | text | 冗余的展示名（可选） |
| `profile` | jsonb | 身体信息、训练偏好 |
| `plans` | jsonb | 计划数组 |
| `checkins` | jsonb | 打卡记录数组 |
| `active_id` | text | 当前启用计划 ID |
| `updated_at` | timestamptz | 最后同步时间，用于排序 |

需要在云数据库侧开启 **行级安全策略**：用户只能读写 `owner_id = auth.uid()` 的行。

### 可选：改用微信云开发

`cloudfunctions/` 下有两个云函数，走微信云开发的独立实现：

- `login`：在云函数内用 `cloud.getWXContext()` 拿 `OPENID`，前端不接触 AppSecret。
- `syncData`：以 `openid` 作为文档 `_id`，天然隔离用户，支持 `pull` / `push` / `clear` 三种动作。

使用方式：微信开发者工具开通云开发 → 创建集合 `fitplan_user_data` → 上传部署两个云函数 → 把 `utils/cloudSync.js` 的调用换成 `wx.cloud.callFunction`。

> 两条链路不要同时启用，否则会出现本地快照与云文档互相覆盖。

---

## 动作库数据说明

数据存放在 `miniprogram/data/`，为了压住小程序 2MB 主包上限，做了**无损瘦身**：

### 存储格式

`exercises-chunk-0~6.js` 里每条动作是一行数组，不是对象：

```js
// [id, name, nameZh, 部位索引, 器械索引, 器械中文索引, 目标索引, 目标中文索引, 说明]
['0001', '3/4 sit-up', '3/4 仰卧起坐', 0, 0, 0, 0, 0, '仰卧屈膝，双脚踩地……']
```

索引指向 `exercises.js` 顶部的四个字典：`BP`（部位）、`EQ` / `EQZ`（器械中英）、`TG` / `TGZ`（肌群中英）。运行时由 `exercises.js` 展开成完整对象，业务代码照常读 `item.nameZh` / `item.bodyPartZh` / `item.steps`。

### 为什么删掉 `steps` 字段

原始数据里 `instructions`（完整说明）和 `steps`（按句号拆开的步骤）**是同一段中文的两种形态**，中文总量 27 万字符，占数据体积 75%。

实测结论：`steps` 是 `instructions` 的子集（1324/1324 全部成立），而且 `steps` 经常缺最后一句。所以正确做法是**保留 `instructions`、运行时按句号拆出 `steps`**，零内容丢失：

```js
// data/exercises.js
function splitSteps(text) {
  return String(text || '').split('。')
    .map(t => t.trim()).filter(Boolean)
    .map(t => t + '。')
}
```

### 数据校验

改完数据至少人工确认这四项：

1. 条数仍为 1324（或你预期的条数）；
2. 10 个字段（`id` / `name` / `nameZh` / `bodyPart` / `bodyPartZh` / `equipment` / `equipmentZh` / `target` / `targetZh` / `instructions`）无缺失；
3. `instructions` 与原始数据逐条比对零差异；
4. 关键词冒烟（按动作页的搜索口径：名称 + 中文名 + 目标肌群 + 说明 全字段匹配）：搜「深蹲」73 条、「拉伸」99 条、「卧推」33 条、「卷腹」47 条，10 个部位筛选均有结果。

可以写个小脚本跑，比手动点强：

```js
// check-data.js —— 放在仓库根执行：node check-data.js
const list = require('./miniprogram/data/exercises.js')
const FIELDS = ['id','name','nameZh','bodyPart','bodyPartZh','equipment','equipmentZh','target','targetZh','instructions']
let bad = 0
list.forEach(item => FIELDS.forEach(f => { if (!item[f]) { bad++; console.log('缺字段', f, item.id) } }))
console.log('总条数:', list.length, '缺字段条目:', bad)
console.log('部位数:', new Set(list.map(i => i.bodyPart)).size)
```

### 新增/替换动作库

1. 准备原始数据（JSON 数组，字段与现有 `instructions` 同源）。
2. 用字典化脚本重建分片，输出 `exercises-chunk-*.js`。
3. 跑一次 `splitSteps` 抽样，确认拆分后步骤不丢句。
4. 重新测算编译后体积（见下一节），确认仍有 2MB 余量。

---

## 包体积与发布

微信小程序主包上限 **2MB**（编译后），且平台托管打包时中文会被转义成 6 字节/字符，实际占用约为源码中文量的 2 倍。

当前基线：

| 项 | 体积 |
| --- | --- |
| 动作库数据（源码） | 约 592 KB |
| 业务代码 + 样式 + 资源 | 约 300 KB |
| 编译后合计（中文全转义最坏情况） | **约 1.3 MB** |
| 2MB 上限余量 | 约 700 KB（还能再加约 1000 条动作） |

发布流程：

1. 开发者工具 → 上传 → 填版本号与项目备注。
2. 微信公众平台 → 管理 → 版本管理 → 提交审核。
3. 审核通过后发布。

若上传时报 **`errcode: 80051 source size exceed max limit 2MB`**，说明主包编译后超限。注意：托管打包的编译参数由服务端固定，改本地 `project.config.json` 的 `es6` / `minified` 等开关**不会**减小体积，只能从数据本身下手（参考上一节的无损瘦身方案）。

---

## 常见问题

<details>
<summary><b>打开就跳登录页，是坏了吗？</b></summary>

不是。业务页面在 `onShow` 统一调用 `authGuard.requireSession()`，未登录一律 `reLaunch` 到登录页，属于强制登录设计。登录页自身不调用守卫，避免自跳转死循环。
</details>

<details>
<summary><b>登录一直失败 / 提示网络错误</b></summary>

先检查 `miniprogram/utils/cloud.js`，确认服务地址和公钥来自同一个 WorkBuddy 云环境。微信一键登录还要检查小程序 AppID 的环境绑定及 request 合法域名。排查请求错误时，可以查看开发者工具控制台的 `workbuddy-cloud-diagnostics.js` 日志。
</details>

<details>
<summary><b>我把 AppID / key 填回去了，怎么确认不会误提交</b></summary>

提交前扫描 Git 暂存区。以下命令只列出可能含真实标识的文件名。

```bash
git grep --cached -l -I -E 'wx[[:xdigit:]]{16}|wb(pk|sk)_[A-Za-z0-9_-]{12,}|wbapp_[A-Za-z0-9]{10,}' --
```

如果列出了自己填写的 `project.config.json`、`miniprogram/utils/cloud.js` 或重新构建的 SDK 文件，可以用 `git restore --staged <文件>` 从暂存区移除这次修改。公开提交应保留原来的占位值。
</details>

<details>
<summary><b>控制台报 <code>module "xxx" is not defined</code> / 找不到 npm 包</b></summary>

`miniprogram_npm/` 缺失或与 `node_modules` 不同步时，按教程重建本地依赖。当前项目通过预构建的 npm 产物加载依赖。 [按需重建 npm](#4-按需重建-npm)
</details>

<details>
<summary><b>模拟器正常，真机白屏</b></summary>

常见原因是未登录直接进业务页（真机 `storage` 与模拟器不共享）。老版本还有一类问题：预览环境跨页跳转时 `storage` 写入有延迟，导致「开始训练」读不到计划——已在 `app.js` 的 `globalData.activePlan` 做兜底，若你改过跳转时序需注意别绕过它。
</details>

<details>
<summary><b>换了自己的 AppID 后 request 域名报错</b></summary>

正式版必须在小程序后台「开发设置 → 服务器域名」配置 request 合法域名，且必须是已 ICP 备案的 HTTPS 域名。开发阶段可在开发者工具勾选「不校验合法域名」，但这只是调试开关，不能带进正式版。
</details>

<details>
<summary><b>改了数据后搜索/筛选结果不对劲</b></summary>

检查字典索引是否错位。`exercises-chunk-*.js` 存的是索引数字，字典顺序（`BP` / `EQ` / `EQZ` / `TG` / `TGZ`）一旦调整，所有行的含义都会偏移。改字典请同时重建全部分片，不要只改一边。
</details>

<details>
<summary><b>想改主题色 / 品牌名</b></summary>

- 品牌名：`miniprogram/app.json` 的 `navigationBarTitleText` 与 `project.config.json` 的 `description`。
- 主题色：`miniprogram/app.wxss` 里的颜色变量（当前主色 `#1e9e6a`），tabBar 配色在 `app.json` 的 `tabBar.color` / `selectedColor`。
- 图标：替换 `assets/logo/`，`tools/rename_brand.js` 可辅助批量改名。
</details>

---

## 免责声明

- 本项目的训练计划由本地规则引擎基于通用健身常识生成，**仅作运动参考，不构成医疗或康复建议**。有伤病史、心血管疾病或处于孕产期，请先咨询专业医师。
- 动作库中的文字说明来自公开健身动作数据集，训练时请以自身感受为准，出现疼痛立即停止。
- 小程序上架前必须在小程序后台配置「用户隐私保护指引」，本项目会收集身高、体重、年龄等身体数据，请如实勾选收集范围。

## 许可证

本项目尚未指定开源协议。若要公开发布，建议补充 `LICENSE` 文件（如 MIT）；若包含第三方数据集，请同时确认该数据集自身的许可条款是否允许再分发。

---

<sub>本项目由 FitPlan（Vue 3 Web 版）重构为原生微信小程序，计划生成算法移植自原项目 `src/services/planGenerator.ts`，并叠加了 BMI / 年龄 / 伤病限制修正。</sub>
