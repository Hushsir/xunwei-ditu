# 寻味地图 · 开源众包美食饭馆收集站

> 把藏在街头巷尾的好味道，写成一张大家都能修改的地图。

「寻味地图」是一个**纯静态、零服务器、零费用**的开源众包饭馆收集网站：按省份 / 地级市划分区域，按「自助炒菜、火锅、烧烤、地方菜、面食、小吃快餐、海鲜、素食、甜品饮品、其他」分类，支持关键词搜索、按省份城市筛选和排序；任何访客都可以填写表单生成标准 JSON，再通过 GitHub Pull Request（PR）提交新增或修改，由维护者审核合并。

本项目为公益性质的开源项目，**第一期托管在 GitHub Pages，不挂任何广告、不做在线交易、不收集个人信息**。合规要求见[第九节](#九合规声明必须保留)。

---

## 目录

- [一、零成本方案与功能](#一零成本方案与功能)
- [二、项目文件结构](#二项目文件结构)
- [三、逐步部署指引（Windows 浏览器版）](#三逐步部署指引windows-浏览器版)
- [四、部署后自检清单](#四部署后自检清单)
- [五、维护者指南：审核与合并 Pull Request](#五维护者指南审核与合并-pull-request)
- [六、众包编辑流程（给贡献者）](#六众包编辑流程给贡献者)
- [七、data.json 数据格式说明](#七datajson-数据格式说明)
- [八、高级维护：分类、地区与仓库信息](#八高级维护分类地区与仓库信息)
- [九、合规声明（必须保留）](#九合规声明必须保留)
- [十、常见问题 FAQ](#十常见问题-faq)
- [十一、界面英文按钮速查](#十一界面英文按钮速查)
- [十二、许可证与第三方数据说明](#十二许可证与第三方数据说明)

---

## 一、零成本方案与功能

### 1. 技术方案

| 需求 | 第一期做法 | 费用 |
| --- | --- | --- |
| 网站托管 | GitHub Pages（公开仓库免费开启） | 0 元 |
| 数据存储 | 仓库根目录下的 `data.json` 纯文本文件 | 0 元 |
| 搜索与筛选 | 浏览器端原生 JavaScript，对 `data.json` 实时过滤 | 0 元 |
| 用户提交 | 网页表单生成 JSON → 用户提交 GitHub Pull Request → 维护者合并 | 0 元 |
| 数据校验 | GitHub Actions + 仓库内的 `scripts/validate-data.js` | 0 元（公开仓库标准 runners 免费） |
| 域名 | 使用 GitHub 免费子域名 `https://<用户名>.github.io/xunwei-ditu/` | 0 元 |

**不需要**：买服务器、买域名、买数据库、备案、安装任何软件、绑定银行卡。

### 2. 网站功能

- 首页展示示例数据手帖、统计数字和众包共建说明。
- 首页封面下方、「找一家合口味的饭馆」上方展示「前言」卡片，文字保存在 `data.json` 的 `meta.preface`，可随时在 GitHub 上直接修改，不需要改代码。
- 搜索框支持按**饭馆名、城市名、省份名、分类名、菜品、标签、地址、一句话介绍**搜索（多个关键词用空格分隔，需同时匹配）。
- 10 个餐饮类型快捷筛选 + 「全部」。
- 省份、城市、排序（综合排序、评分从高到低、最近更新、名称 A→Z）三级筛选。
- 结果按「省份 → 城市」分组展示，每张卡片显示分类、人均、评分、推荐菜品、特色标签、地址和更新时间。
- 「提交饭馆」弹窗：填写后生成标准 JSON，可一键复制；部署到 GitHub Pages 后自动出现「打开 data.json 编辑页」按钮。
- 每张真实饭馆卡片都有「修改这条」按钮：自动回填原数据，修改后生成带原 `id` 的整条替换 JSON，方便提交修改 PR。
- 标注 `isSample: true` 的演示数据会在页面和卡片上明确显示「示例数据」，真实条目不会显示该标记。
- 自动识别 GitHub 仓库地址：部署到 GitHub Pages 后，页面顶部和底部会显示可点击的「在 GitHub 上编辑 data.json」等链接。
- 手机、平板、电脑自适应布局，无第三方字体、地图、统计或广告脚本。

---

## 二、项目文件结构

上传到 GitHub 仓库根目录的内容如下（**`index.html` 必须在仓库最外层**）：

```text
xunwei-ditu/                          ← 仓库根目录（建议仓库名就叫 xunwei-ditu）
├── index.html                        ← 页面结构与内容
├── style.css                         ← 全部样式（响应式、无外部依赖）
├── app.js                            ← 数据加载、搜索筛选、弹窗表单、JSON 生成
├── data.json                         ← 全部饭馆数据（众包只改这个文件）
├── scripts/
│   └── validate-data.js              ← data.json 格式校验脚本（校验真实/示例数据、字段、分类、城市编号）
├── .github/
│   ├── PULL_REQUEST_TEMPLATE.md      ← 提交 PR 时自动出现的自查清单
│   └── workflows/
│       └── validate-data.yml         ← GitHub Actions：每次 PR / 推送自动运行校验
├── README.md                         ← 本文件（部署 + 维护 + 合规说明）
├── CONTRIBUTING.md                   ← 给贡献者的网页 PR 操作说明
├── LICENSE                           ← MIT 许可证
└── .gitignore                        ← 忽略系统垃圾文件和本地临时文件
```

> **给不懂代码的维护者**：你不需要修改 `index.html`、`style.css`、`app.js`。日常维护只需要在 GitHub 网页上编辑 `data.json`、审核 Pull Request。`.github` 文件夹和 `.gitignore` 文件以点开头，在 Windows 资源管理器里如果看不到，请打开「查看 → 显示 → 隐藏的项目」；上传时不要漏掉它们（漏了不影响网站显示，但自动校验和 PR 模板不会生效）。

---

## 三、逐步部署指引（Windows 浏览器版）

> 全程在浏览器里点击和复制粘贴即可，不需要安装 Git、Node.js 或任何软件。一次只做一步，做完一步再进入下一步。首次开启 Pages 后通常要等 **2～5 分钟**才能打开网址。
>
> 下文以仓库名 **`xunwei-ditu`**、分支 **`main`** 为例。GitHub 界面按钮以英文为主，括号里给出中文含义。

### 第 0 步：准备文件

1. 把交付的压缩包 `xunwei-ditu.zip` 下载到电脑。
2. 右键压缩包 →「全部解压缩」→ 解压到桌面或任意文件夹。
3. 双击进入解压出的 `xunwei-ditu` 文件夹，确认能直接看到 `index.html`、`style.css`、`app.js`、`data.json`、`scripts`、`.github` 等文件和文件夹（如果点进去还有一个同名文件夹，请再点进去一层，直到看到 `index.html` 为止）。
4. 保持这个文件夹开着，后面上传要用。

### 第 1 步：注册 GitHub 账号（已有账号可跳过）

1. 浏览器打开 <https://github.com/signup>。
2. 按提示填写 **Email address（邮箱）**、**Password（密码）**、**Username（用户名）**。用户名只能用英文字母、数字和短横线，例如 `xiaoming-food`，它会出现在你的网址里。
3. 完成邮箱验证码和拼图验证；在偏好设置页面直接拉到最下面点 **Continue**，免费方案选 **Free**，个性化问卷可以直接点 **Skip**。
4. 进入邮箱点击 GitHub 发来的验证邮件（没收到就看垃圾箱），完成邮箱验证。**不验证邮箱可能无法开启 Pages。**
5. 登录后能看到 GitHub 首页即成功。

### 第 2 步：创建仓库

1. 浏览器打开 <https://github.com/new>（或登录后点右上角 **+** → **New repository**）。
2. **Repository name** 填：`xunwei-ditu`。
3. **Description** 可以填：`寻味地图：开源众包美食饭馆收集站`（可留空）。
4. 选择 **Public（公开）**。GitHub Pages 在免费账号下要求仓库公开，请勿选 Private。
5. 下面的 **Add a README file**、**Add .gitignore**、**Choose a license** **全部不要勾选**，保持仓库为空。
6. 点击绿色按钮 **Create repository**。
7. 成功后页面会显示「Quick setup」提示。请停留在这一页，下一步会用到其中的 **uploading an existing file** 链接。

> 如果已经不小心勾选了 README 导致仓库非空，也没关系：进入仓库后点 **Add file → Upload files** 即可继续。

### 第 3 步：上传全部文件

1. 在 Quick setup 页面点击蓝色链接 **uploading an existing file**（中文含义：上传已有文件）。如果页面不是 Quick setup，就进入仓库页面，点击文件列表右上角的 **Add file → Upload files**。
2. 回到刚才打开的 `xunwei-ditu` 文件夹，按 `Ctrl + A` 全选里面的**所有文件和文件夹**（包括 `.github` 和 `scripts`；不要选外面的 `xunwei-ditu` 文件夹本身，是选它里面的内容）。
3. 用鼠标把选中的内容**拖进浏览器中间的拖拽区域**（写着 "Drag files here to add them to your repository" 的大框）。
4. 等待页面列出所有文件，确认能看到 `index.html`、`style.css`、`app.js`、`data.json`、`scripts/...`、`.github/...`、`README.md` 等。若有遗漏，可再次拖入补充。
5. 滚动到页面底部：
   - **Commit changes** 区域保持默认的 **Commit directly to the main branch**；
   - 提交说明（第一个输入框）填：`初始版本：寻味地图`；
   - 点击绿色按钮 **Commit changes**。
6. 上传完成后会自动回到仓库首页。检查文件列表里 `index.html` 就在最外层；确认右上角分支显示 **main**。

> 浏览器拖拽上传对文件夹层级支持良好（Edge / Chrome 均可）。如果拖拽文件夹失败，可退而求其次：先上传散文件，再用 **Add file → Create new file**，在文件名框输入 `.github/workflows/validate-data.yml`（输入 `/` 会自动建立文件夹），把该文件内容粘贴进去并提交；`scripts/validate-data.js` 同理。或者直接使用 GitHub Desktop 客户端把整个文件夹拖入后发布。

### 第 4 步：开启 GitHub Pages

1. 在仓库页面顶部导航栏点击 **Settings**（齿轮图标；屏幕较窄时可能在 **⋯** 菜单里）。
2. 在左侧栏的 **Code and automation** 分组下点击 **Pages**。
3. 在 **Build and deployment** 区域：
   - **Source** 下拉框选择 **Deploy from a branch**；
   - **Branch** 第一个下拉框选择 **main**，第二个下拉框选择 **/ (root)**；
   - 点击 **Save**。
4. 稍等片刻刷新页面（按 `F5`）。页面顶部会出现 **Your site is live at** 和网址：

   ```text
   https://<你的GitHub用户名>.github.io/xunwei-ditu/
   ```

   例如用户名是 `xiaoming-food`，网址就是 `https://xiaoming-food.github.io/xunwei-ditu/`。
5. 首次部署需要 2～5 分钟。期间可以点击仓库顶部 **Actions**，看到 **pages build and deployment** 正在运行（黄色圆点），变成绿色对勾后再刷新 Pages 设置页。**不要手动修改 Pages 设置里的其他选项。**

### 第 5 步：打开网站并自检

1. 点击 **Visit site**（或直接打开上面的网址）。
2. 看到「寻味地图」首页、两条示例数据（北京「京味小炒·自助炒菜」、上海「弄堂灶披间·自助炒菜」）即部署成功。
3. 在搜索框输入 `自助炒菜` 回车，应只显示这两条；清空搜索后恢复。
4. 点击页面顶部或底部的「在 GitHub 上编辑 data.json」类链接，应能打开你仓库里的 `data.json` 编辑页。
5. 用手机访问同一个网址，确认字不溢出、按钮可点击。
6. 以后修改 `data.json` 并合并到 `main` 后，GitHub Pages 会自动重新发布，通常 1～3 分钟生效；没看到变化时按 `Ctrl + F5` 强制刷新。

### 第 6 步：把网址发给朋友（可选）

可以把网址发到微信群、朋友圈或学校社团群，说明「欢迎提交你吃过的宝藏饭馆，点击页面上的提交饭馆，按提示生成 JSON 后提交 Pull Request」。对方需要 GitHub 账号；详细步骤看 [CONTRIBUTING.md](CONTRIBUTING.md)。

---

## 四、部署后自检清单

- [ ] 打开 `https://<用户名>.github.io/xunwei-ditu/` 能看到首页，且地址栏是 `https://`。
- [ ] 首页显示 2 家示例饭馆、2 座城市、10 个餐饮分类；卡片与 Hero 区都标注了「示例数据」。
- [ ] 搜索「自助炒菜」「北京」「火锅」、切换分类、选择省份/城市后结果正确。
- [ ] 点「提交饭馆」能打开表单；点某张卡片的「修改这条」能回填数据。
- [ ] 页面右上角「在 GitHub 上查看 / 编辑」链接指向你的仓库（在 GitHub Pages 上自动显示；本地预览时隐藏是正常的）。
- [ ] 仓库 **Actions** 页里，`Validate data.json` 最近一次运行是绿色对勾。
- [ ] 仓库 **Settings → Pages** 显示 Your site is live at 你的网址。
- [ ] 手机打开排版正常。

---

## 五、维护者指南：审核与合并 Pull Request

你是仓库所有者（Owner），日常最重要的工作就是**审核别人的 PR 并合并**。下面每一步都在 GitHub 网页完成。

### 1. 查看有没有新的 PR

1. 打开你的仓库首页，点击顶部 **Pull requests**（拉取请求）。
2. 看到 **Open** 列表里的条目，就是等待你处理的提交。点击标题进入详情页。
3. 如果页面顶部出现黄色提示条 **Approve workflows to run**（首次贡献者常见，表示其工作流需要你批准），点击它，在弹出的说明里点 **Approve workflows to run** 绿色按钮。等几秒，检查会开始运行。

### 2. 看自动校验是否通过

在 PR 详情页底部的 **Checks** 区域（或 **Conversation** 页签下方）：

- 显示绿色对勾 **Validate data.json** / **All checks have passed**：格式校验通过，进入下一步人工审核。
- 显示红色叉号：点进 **Details**，在日志中搜索「必须修改」查看中文原因；在 PR 下方评论，礼貌告诉贡献者哪里需要改，等对方更新后再看。
- 显示黄色等待：如果是首次贡献者，见上一步批准工作流；否则稍等片刻刷新。

### 3. 人工审核改动内容

点击 **Files changed**（文件更改）页签：

1. 先看顶部文件列表：正常情况**只应改动 `data.json`**（文档修正 PR 可以只改 `README.md` 等）。如果发现有人改动了 `index.html`、`app.js`、`style.css`、`scripts/` 或 `.github/` 下的文件，请先询问原因；拿不准就关闭 PR。
2. 绿色行是新增内容，红色行是删除内容。点击行号左侧的 **Viewed** 可标记已读。
3. 核对以下要点：
   - 新增记录是追加在 `restaurants` 数组末尾，格式与已有记录一致；
   - 城市 `cityId` 与地址所在城市一致（例如北京是 `110100`，上海是 `310100`）；
   - `categoryIds` 只使用 `categories` 中已有的分类 id；
   - **真实饭馆不带 `"isSample": true`**（或明确 `false`）；只有演示用途的数据才保留 `true`；
   - 信息真实、公开，不包含广告、推广链接、二维码、联系方式、虚假评价、个人隐私或违法内容；
   - 修改条目时 `id` 保持不变；删除条目时数组逗号正确（自动校验通过说明 JSON 语法和引用都没问题）。
4. 拿不准的信息（例如价格、评分）可以在 PR 下方点 **Comment** 礼貌询问，或要求补充来源说明。**不要**在 PR 里公开他人手机号、住址等隐私信息。

### 4. 通过并合并

1. 全部确认无误后，回到 **Conversation** 页签，点击绿色按钮 **Merge pull request**（合并拉取请求）→ 再点 **Confirm merge**。
2. 合并成功后会出现 **Pull request successfully merged and closed**，可点击 **Delete branch** 删除贡献者的临时分支（不删也不影响）。
3. 回到仓库 **Actions** 页，会看到 **pages build and deployment** 自动运行，等它变绿。
4. 打开网站并按 `Ctrl + F5` 强制刷新，确认新饭馆已经出现（Pages 通常 1～3 分钟生效）。

> 如果页面提示冲突（**This branch has conflicts that must be resolved**），说明贡献者修改期间 `data.json` 也被别人改过。最简单的处理：在 PR 下留言请贡献者基于最新 `data.json` 重新提交；或者你直接在网站的「提交饭馆」里生成 JSON，自己在 GitHub 上编辑 `data.json` 加进去，然后把这个 PR 关闭（**Close pull request**）。你想手工解决冲突也可以点 **Resolve conflicts**，但请只保留两条有效记录并确保最后一个元素后没有逗号，改完点 **Mark as resolved → Commit merge**。

### 5. 需要贡献者修改时

- 在 PR 的 **Conversation** 页签底部文本框写清楚要改什么（最好给出正确示例），点击 **Comment**。
- 如果认为方向不对或违反规定，写明原因后点击 **Close pull request** 关闭即可；不必合并。
- 贡献者在自己的分支上继续修改后，PR 会自动更新，你无需重新打开。

### 6. 维护者直接修改 data.json（不经过 PR）

1. 打开仓库 → 点击 `data.json` → 点击右上角铅笔图标 **Edit this file**。
2. 按第七节格式修改（例如删掉示例数据、更新 `meta.updatedAt` 为今天日期）。
3. 点击右上角绿色 **Commit changes...** → 弹窗中选择 **Commit directly to the main branch** → 填提交说明 → 点 **Commit changes**。
4. 等 Actions 里 `Validate data.json` 与 `pages build and deployment` 变绿，刷新网站确认。

> 提示：直接改 `data.json` 的风险是逗号或括号写错导致整站读不到数据。每次改完都要看 Actions 是否变绿；如果校验失败，点开日志按中文提示修正，或在仓库 **Commits** 里找到上一次提交记录，把 `data.json` 恢复成上一个正常版本。

### 7. 如何删除示例数据

示例数据共两条，`id` 分别是 `bj-jingwei-sample` 和 `sh-nongtang-sample`。它们永远带 `"isSample": true`，网页会明确显示「示例数据」，不影响真实数据。等真实饭馆足够了想删掉时：

1. 在 GitHub 打开 `data.json` 编辑页。
2. 找到对应记录：从该条目的 `{` 开始，到它后面紧跟的 `},`（或最后一条的 `}`）结束，整段删除。**注意保持前一条记录末尾的逗号正确：如果它是最后一条，前一条的末尾不能留逗号。**
3. 用页面的「提交表单」生成一条新 JSON 检查格式是否合法，或直接看 Actions 是否变绿。
4. 提交并等待网站更新，首页统计会变为真实数量。Hero 区的手帖卡片展示的是 `restaurants` 数组里排在最前面的两条记录：若它们都是真实数据，印章自动变为「社区共建」，说明文字为「数据来自社区贡献，仅供参考」；若你把所有记录都删空了，手帖区会显示「还没有饭馆记录，等你来添加第一条。」，这些都是正常现象。

---

## 六、众包编辑流程（给贡献者）

贡献者详细图文步骤见 [CONTRIBUTING.md](CONTRIBUTING.md)。下面是给维护者看的简要流程：

1. 贡献者在网站点击「提交饭馆」或某张卡片的「修改这条」，填写/修改信息后点击「生成 JSON」，再点「复制 JSON」。
2. 贡献者在 GitHub 打开仓库的 `data.json` 并点编辑（没有仓库权限时 GitHub 会提示先 **Fork this repository**；同意即可自动创建自己的副本，再点铅笔编辑）。
3. 新增：滚动到 `"restaurants": [` 数组末尾，在最后一条记录的 `}` 后补一个英文逗号，另起一行粘贴自己的 JSON；修改：按 `id` 找到原记录，整条替换为生成的 JSON（保留原 `id`）。
4. 顺手把 `meta.updatedAt` 改成当天日期（格式 `YYYY-MM-DD`）。
5. 点击绿色 **Commit changes...**，在弹窗里选择 **Create a new branch for this commit and start a pull request**，点击 **Propose changes**。
6. 在下一页点击 **Create pull request**，填写标题（如「新增：北京 老王家常小炒」）和说明，勾选 PR 模板里的自查项，再点 **Create pull request**。
7. 等待工作流 `Validate data.json` 运行；如果是第一次提交，可能需要维护者点一次 **Approve workflows to run**。
8. 维护者审核通过后点 **Merge pull request** 合并；1～3 分钟后网站自动更新。

> 重要：贡献者**只需要修改 `data.json`**（或只改文档），不要改代码和工作流文件。所有提交都必须经过维护者审核合并后才生效。

---

## 七、data.json 数据格式说明

`data.json` 顶层是对象，包含四个字段：

```json
{
  "meta": { ... },
  "regions": [ ... ],
  "categories": [ ... ],
  "restaurants": [ ... ]
}
```

### 1. meta（站点信息）

| 字段 | 说明 |
| --- | --- |
| `siteName` | 站点名称，目前是「寻味地图」。 |
| `tagline` | 副标题。 |
| `preface` | 首页「前言」卡片。包含 `title`（标题，最多 12 字，省略时默认显示「前言」）和 `paragraphs`（段落文字数组，1～5 段，每段最多 300 字）。删除整个 `preface` 字段后网页自动隐藏前言。格式见下方示例。 |
| `version` | 数据结构版本，目前为 `1`，不需要改。 |
| `updatedAt` | 数据最后更新日期，格式 `YYYY-MM-DD`。通过 PR 修改数据时请顺手更新为当天。 |
| `license` | 内容许可证，目前是 `MIT`。 |
| `repo.owner` | 仓库所有者用户名。留空时网站会根据 `*.github.io` 网址自动识别；如果以后绑定了自定义域名，请填写你的 GitHub 用户名。 |
| `repo.name` | 仓库名，默认 `xunwei-ditu`。使用 `用户名.github.io/仓库名/` 时也会自动从网址识别。 |
| `repo.branch` | 默认分支，`main`。请勿改成 `master`，除非你确实把默认分支命名成了 `master`。 |
| `notice` | 社区公告文字（保存在数据中，不直接显示在首页）。 |
| `compliance` | 合规声明原文，请勿删除。 |

**首页前言（`meta.preface`）示例与修改方法：**

```json
"preface": {
  "title": "前言",
  "paragraphs": [
    "第一段文字……",
    "第二段文字……"
  ]
}
```

- 每段是一句用英文双引号包起来的文字，段与段之间用英文逗号分隔；最后一段后面**不要**加逗号。
- 想改措辞，直接编辑对应引号里的文字，提交后等待 GitHub Pages 自动重新发布即可（通常 1～3 分钟）。
- 想临时隐藏前言，删掉整个 `"preface": { ... },`（连同后面的逗号一起删掉）；想恢复时再粘回来。`title` 省略时默认显示「前言」。
- 前言只能写纯文字，不能写 HTML 或链接；最多 5 段，每段最多 300 字。

### 2. restaurants（饭馆记录）

每条饭馆记录是一个对象：

| 字段 | 必填 | 类型 / 限制 | 说明 |
| --- | --- | --- | --- |
| `id` | 是 | 2～64 位小写字母、数字、短横线，全局唯一 | 建议格式 `城市编号-随机串`。新增时由网页表单自动生成；修改时必须保留原 `id`。 |
| `name` | 是 | 文字，最多 40 字 | 饭馆名称，不要写「示例数据」后缀（演示数据除外）。 |
| `cityId` | 是 | 文字 | 必须与 `regions` 中某个城市的 `id` 完全一致，例如北京 `110100`、上海 `310100`。用网页表单选择城市即可自动填对。 |
| `categoryIds` | 是 | 数组，至少 1 个、不重复 | 只能使用 `categories` 里的 `id`，如 `["stir-fry-buffet"]`。 |
| `address` | 是 | 文字，最多 80 字 | 公开营业地址；不要写个人住址。 |
| `description` | 是 | 文字，最多 200 字 | 一句话介绍特色。 |
| `updatedAt` | 是 | `YYYY-MM-DD` 合法日期 | 这条记录的信息更新日期。 |
| `price` | 否 | 文字，最多 20 字 | 参考人均，可写 `¥35–50/人`，没有就填空字符串 `""`。 |
| `rating` | 否 | 数字 0～5，或 `null` | 推荐评分，1 位小数；没有就写 `null`，不要写 `"4.5"` 这种带引号的文字。 |
| `recommendedDishes` | 否 | 数组，最多 8 个，每个最多 20 字 | 推荐菜品，没有就写 `[]`。 |
| `tags` | 否 | 数组，最多 6 个，每个最多 12 字 | 特色标签，没有就写 `[]`。 |
| `isSample` | 否 | 布尔值 `true` / `false` | **仅演示用途的数据**才写 `true`。真实饭馆请**不要写这个字段**；写成 `false` 等同于不写。 |

真实饭馆 JSON 示例：

```json
{
  "id": "110100-k3f9x2ab",
  "name": "老王家常小炒",
  "cityId": "110100",
  "categoryIds": ["stir-fry-buffet", "local-cuisine"],
  "address": "北京市朝阳区示例路 88 号",
  "price": "¥35–50/人",
  "rating": 4.6,
  "recommendedDishes": ["小炒黄牛肉", "干锅花菜"],
  "tags": ["现点现炒", "适合聚餐"],
  "description": "明档自选食材，厨师现场代炒，口味可以调整。",
  "updatedAt": "2026-12-20"
}
```

> **如何把饭馆加入网站**：把上面的对象粘贴到 `data.json` 的 `"restaurants": [` 数组里（追加到末尾，注意与前一条之间用英文逗号分隔），提交 PR，等维护者合并并等待 Pages 重新发布。

### 3. categories（餐饮分类）

当前 10 个分类（`id` 不可随意改动，否则已有饭馆会引用不到分类）：

| id | 名称 | 图标 |
| --- | --- | --- |
| `stir-fry-buffet` | 自助炒菜 | 🍳 |
| `hotpot` | 火锅 | 🍲 |
| `barbecue` | 烧烤 | 🍢 |
| `local-cuisine` | 地方菜 | 🥢 |
| `noodles` | 面食 | 🍜 |
| `snacks` | 小吃快餐 | 🍱 |
| `seafood` | 海鲜 | 🦐 |
| `vegetarian` | 素食 | 🥗 |
| `desserts` | 甜品饮品 | 🍰 |
| `other` | 其他 | 🍽️ |

分类的 `id` 只能使用小写字母、数字和短横线，且所有饭馆的 `categoryIds` 必须能在 `categories` 中找到。

### 4. regions（省份与城市）

- 共 31 个省级单位、369 个城市/地区节点，覆盖直辖市、地级市、地区、自治州、盟，以及省直辖县级行政区（如湖北 `4290`、海南 `4690`、新疆 `6590` 及其下属单位）。
- 每个省份形如 `{ "code": "11", "name": "北京市", "cities": [ { "id": "110100", "name": "北京市" } ] }`。
- 每个城市形如 `{ "id": "110100", "name": "北京市" }`；`cityId` 必须精确匹配这里的 `id`。
- 区划代码整理自开源项目 [modood/Administrative-divisions-of-China](https://github.com/modood/Administrative-divisions-of-China) 的公开数据（WTFPL 许可），仅作为索引使用；如与最新行政区划有出入，欢迎提交 PR 或 Issue 修正。

### 5. 自动校验与本地校验

- **自动校验**：每次提交 PR 或推送到 `main`，GitHub Actions 会运行 `node scripts/validate-data.js data.json`；有错误时 PR 显示红叉，并输出中文「必须修改」列表。维护者第一次看到贡献者的工作流显示等待批准时，需要点一次 **Approve workflows to run**。
- **本地校验（可选）**：会写代码的贡献者可在项目根目录运行：

  ```bash
  node scripts/validate-data.js
  # 或指定文件
  node scripts/validate-data.js data.json
  ```

  脚本不需要安装任何依赖，也不会联网。校验项包括 JSON 语法、`meta`（含 `meta.preface` 的标题长度、段落数量和每段长度）、`regions` / `categories`、`restaurants` 必填字段、引用关系、长度、数字范围、日期和重复 `id`；未知字段、重复菜品/标签、文本中出现网址或疑似手机号、更新日期早于最新饭馆日期等会给出黄色提醒但不拦截合并。

---

## 八、高级维护：分类、地区与仓库信息

以下操作不属于日常维护，仅在确有需要时进行：

1. **新增分类**：在 `data.json` 的 `categories` 数组里追加一项，例如 `{ "id": "breakfast", "name": "早餐", "emoji": "🥟" }`。网页分类筛选和提交表单会自动读取 `categories`，不需要改代码。`id` 必须唯一且符合小写字母、数字、短横线规则。删除分类前必须先处理引用它的饭馆。
2. **新增或修改地区**：只能编辑 `data.json` 的 `regions`，同时保证所有 `restaurants` 的 `cityId` 仍能找到。普通贡献一般不需要改地区；遇到区划调整请先开 Issue 讨论。
3. **修改首页前言**：直接编辑 `data.json` 的 `meta.preface`（格式和限制见[第七节](#七datajson-数据格式说明)），不需要改 `index.html`、`style.css` 或 `app.js`。改完提交，等 Pages 自动重新发布即可。
4. **修改站点名称**：`data.json` 的 `meta.siteName`、`index.html` 中多个「寻味地图」文本、`app.js` 开头的 `DEFAULT_SITE_NAME` 常量都需要同步修改，然后提交 PR 并等待部署。为避免改坏页面，建议由会代码的维护者操作。
5. **更换仓库名或绑定自定义域名**：如果使用 `https://<用户名>.github.io/<仓库名>/`，网站会自动识别 owner 和仓库名，无需改 `meta.repo`。若只在本地预览或以后绑定自定义域名，请把 `meta.repo.owner` 改为你的 GitHub 用户名、`meta.repo.name` 改为仓库名。
6. **仓库默认分支**：必须是 `main`（与 `meta.repo.branch` 一致），否则 GitHub Pages 与编辑链接中的分支可能对不上。

---

## 九、合规声明（必须保留）

本项目在方案、页面代码注释和 `data.json` 中均写明了以下约束，所有维护者与贡献者都必须遵守：

1. **GitHub Pages 禁止商业广告和商业交易类网站**：第一期托管在 GitHub Pages 期间，页面**不得挂任何广告**（包括第三方广告联盟、软文推广、返利链接、二维码导流、付费置顶等），也不得做在线交易、支付或付费会员。
2. **加广告前必须先迁移并办证**：在本项目上投放广告属于经营性互联网信息服务，必须**先迁移到允许商业化的托管平台**，并依法办理 **ICP 经营许可证**（相关手续以当地通信管理部门要求为准）。在完成迁移和取得许可之前，不得以任何形式上线广告。
3. **广告内容审核与个人信息保护**：未来如依法投放广告，须建立广告内容审核机制，避免发布虚假违法广告；如涉及个性化推荐，须按照《中华人民共和国个人信息保护法》等规定，向用户明确告知并取得同意。
4. **广告收入用途**：后期广告收入的目标**仅用于覆盖服务器租赁费用**，不追求盈利，不以本项目进行商业牟利。
5. **当前不收集个人信息**：第一期网站没有注册登录、评论、统计、Cookie、第三方地图、第三方字体或支付功能，所有代码和资源都在本仓库内，不向任何第三方发送访客数据。
6. **内容规范**：只收录真实、公开的饭馆信息，不发布虚假广告、侵权内容、违法信息、他人隐私或未经授权的推广内容。信息来源仅供参考，不构成消费建议或食品安全背书。发现违规内容请通过 Issue 或 PR 提出删除。
7. **免责说明**：本文件是基于项目目标的自我约束，不构成法律意见；如未来计划商业化，请先咨询专业法律人士和当地主管部门，并以最新的法律法规和 GitHub 服务条款为准。

---

## 十、常见问题 FAQ

### Q1：打开网址显示 404 怎么办？

依次检查：① 仓库 **Settings → Pages** 里 Source 是否为 `Deploy from a branch`，Branch 是否为 `main` + `/ (root)` 并已点 Save；② **Actions** 里 `pages build and deployment` 是否已经变绿；③ 文件名是否严格为小写 `index.html` 且在仓库最外层；④ 刚开启 Pages 需要等 2～5 分钟；⑤ 网址是否多了或少了 `/xunwei-ditu/`。

### Q2：页面能打开，但一直显示「数据加载失败」或饭馆为空？

- 最常见原因：`data.json` 被改成了不合法的 JSON（少逗号、多逗号、中文引号等）。打开仓库 **Actions → Validate data.json** 查看中文报错；修复方法：编辑 `data.json`，或用「提交饭馆」表单生成 JSON 对照检查。若不会修，可在仓库 **Commits** 历史里把 `data.json` 恢复成上一次正常的版本。
- 其次检查 `data.json` 是否在仓库最外层、文件名大小写是否完全一致，以及**是否直接双击本地 `index.html` 打开**（`file://` 协议下浏览器禁止读取本地 JSON，请通过 GitHub Pages 网址访问）。

### Q3：为什么页面上的「在 GitHub 上编辑 data.json」链接没显示？

本地预览（`localhost` 或 `file://`）时不会显示，这是正常设计；部署到 `https://<用户名>.github.io/...` 后自动显示。如果绑定自定义域名后不显示，请把 `data.json` 的 `meta.repo.owner` 填成你的 GitHub 用户名，`repo.name` 填仓库名。

### Q4：为什么我提交的 PR 显示红色叉号？

点开 **Details** 看「必须修改」中文列表，按提示修正后提交到同一分支即可，PR 会自动重新运行校验。常见原因：`cityId` 不存在、分类 id 不存在、少了 `description`、`rating` 超出 0～5、`id` 重复、数组少了逗号等。

### Q5：PR 页面没有出现「Validate data.json」检查？

可能是 `.github/workflows/validate-data.yml` 没有上传成功。请确认仓库根目录存在 `.github/workflows/validate-data.yml`（注意 `.github` 以点开头）。把它补传后，下一次提交会自动运行。

### Q6：PR 显示「This branch has conflicts」怎么办？

说明 `data.json` 在分支创建后又被改过。最简单的做法：请贡献者基于最新 `data.json` 重新提交；或者维护者用网站表单生成 JSON 后自己在 GitHub 上添加，再关闭旧 PR。详见[第五节](#五维护者指南审核与合并-pull-request)。

### Q7：网站会收费吗？GitHub Pages 有流量限制吗？

公开仓库的 GitHub Pages 免费，本项目不需要绑卡；GitHub 对 Pages 有软性资源限制（站点大小、月流量、构建频率等），本项目全部文件不到 0.3 MB 且为纯静态，正常使用不会接近上限。如果未来访问量很大，再考虑迁移到其他托管平台。

### Q8：我想在电脑上本地预览，可以吗？

可以，但不要直接双击 `index.html`。最简单的方式是使用代码编辑器 VS Code 的 **Live Server** 扩展；或者让会代码的朋友在项目目录运行 `python -m http.server 8000`，浏览器打开 `http://localhost:8000/`。本地预览时 GitHub 链接是隐藏的，属于正常现象。

### Q9：示例数据会一直显示吗？会不会有人以为是真的？

不会误导：所有 `isSample: true` 的记录在饭馆卡片上都会显示醒目的「示例数据」标记，手帖中也会带「示例数据」字样；如果 Hero 区展示的是示例记录，还会加盖「示例数据」印章并写明「示例数据仅用于演示，非真实门店」。真实饭馆不会带该标记。等你觉得真实数据足够后，可以按[第五节第 7 小节](#7-如何删除示例数据)删除示例数据。

### Q10：多人同时提交 PR 会互相覆盖吗？

不会直接覆盖。GitHub 的 PR 机制会要求维护者逐个合并；如果后一个 PR 与已合并的 PR 改到了同一位置，会出现冲突提示，按 Q6 处理即可。每次合并都会保留完整 Git 历史，可随时查看或回滚。

### Q11：怎么修改首页的「前言」？

在 GitHub 打开 `data.json` 编辑页，找到开头的 `"preface"`：`title` 是标题，`paragraphs` 里的每一项是一段话。直接修改英文双引号里的文字（段与段之间用英文逗号，最后一段后面不要逗号），提交后等待 Pages 重新发布即可（通常 1～3 分钟）。前言最多 5 段、每段最多 300 字，`title` 最多 12 字；删除整个 `preface` 字段可以隐藏前言。全程不需要改 `index.html`、`style.css` 或 `app.js`。

---

## 十一、界面英文按钮速查

| 英文界面 | 中文含义 | 在哪用到 |
| --- | --- | --- |
| Sign up / Sign in | 注册 / 登录 | 注册与登录 GitHub |
| New repository / Create repository | 新建仓库 / 创建仓库 | 第 2 步 |
| uploading an existing file | 上传已有文件 | 第 3 步（Quick setup 页） |
| Add file → Upload files | 添加文件 → 上传文件 | 非空仓库上传文件 |
| Add file → Create new file | 添加文件 → 新建文件 | 手动补建文件 |
| Commit changes | 提交更改 | 上传或编辑后保存 |
| Commit directly to the main branch | 直接提交到 main 分支 | 维护者直接编辑 |
| Create a new branch for this commit and start a pull request | 新建分支并发起 PR | 贡献者提交修改 |
| Propose changes / Create pull request | 提出更改 / 创建拉取请求 | 贡献者提交 PR |
| Settings → Pages | 设置 → 页面 | 开启 Pages |
| Build and deployment / Deploy from a branch / Branch / Save | 构建与部署 / 从分支部署 / 分支 / 保存 | 第 4 步 |
| Actions | 操作（自动化任务记录） | 查看校验与部署状态 |
| Pull requests / Open / Closed | 拉取请求 / 开启中 / 已关闭 | 审核 PR |
| Files changed / Conversation / Checks | 文件更改 / 对话 / 检查 | 审核 PR |
| Approve workflows to run | 批准运行工作流 | 首次贡献者 PR 需要 |
| Merge pull request / Confirm merge / Delete branch | 合并拉取请求 / 确认合并 / 删除分支 | 合并 PR |
| Close pull request | 关闭拉取请求 | 不合并、拒绝时 |
| Resolve conflicts | 解决冲突 | PR 有冲突时 |
| Fork | 派生（复制别人的仓库到自己账号下） | 贡献者第一次编辑时 |
| Edit this file（铅笔图标） | 编辑此文件 | 修改 data.json |
| Visit site | 访问网站 | 第 5 步 |

---

## 十二、许可证与第三方数据说明

- **项目代码与内容**：采用 [MIT License](LICENSE)，Copyright (c) 2026 寻味地图贡献者。你可以自由使用、修改、分发，但请保留许可证与合规约束。
- **行政区划数据**：`data.json` 中 `regions` 的省、市名称与代码整理自开源项目 [modood/Administrative-divisions-of-China](https://github.com/modood/Administrative-divisions-of-China)（WTFPL 许可），仅用于地区索引；本项目不保证其与最新行政区划完全同步。
- **图标与字体**：页面使用系统 Emoji 和系统中文字体渲染，不加载任何第三方字体或图片资源。
- **示例数据**：`京味小炒·自助炒菜` 与 `弄堂灶披间·自助炒菜` 均为虚构的演示数据，不对应任何真实门店；真实贡献数据请勿保留 `"isSample": true`。

——

如果这份文档帮你顺利上线了「寻味地图」，欢迎把网址分享给更多爱吃、爱记录的人。发现文档或代码问题，直接提 Issue 或 PR 即可。
