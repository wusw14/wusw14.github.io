# 多语言个人主页模板

首次执行 `npm ci` 安装依赖，然后运行 `npm run dev`。在浏览器打开终端显示的本地地址。开发服务会扫描目录，保存、增加、重命名或删除内容文件后自动刷新。模板位于 [template/](template/)，包括页面、样式、Three.js 场景、静态资源和构建脚本。个人资料和论文位于 [contents/](contents/)。在项目根目录运行 npm 命令，构建结果保存在 dist/。

## 内容目录

根目录的 [config.yaml](config.yaml) 指定个人信息与项目目录，博客目录可选，路径相对于项目根目录。修改这些路径即可迁移内容，无需改 JS 或逐篇登记。

```yaml
index: contents/example/index
projects: contents/example/projects
blogs: contents/example/blogs
```

默认仅跟踪 `contents/example/`。要将新内容目录纳入版本控制，请在 `.gitignore` 中为该目录增加例外，例如 `!/contents/my-site/`。

制作自己的主页时，复制 `contents/example/` 为新的目录，修改配置中的路径，再替换资料。无需博客时删去或注释 `blogs`。开发预览自动更新，[发布到 GitHub Pages](#发布到-github-pages) 时会自动构建。

```text
template/locales/                 界面文案，en.yaml 和 zh.yaml
contents/example/
  index/
    personal.yaml                 公共信息、照片、经历顺序、配色和精选
    en.yaml                       英文个人资料
    zh.yaml                       中文个人资料
  projects/
    papers/fibers.yaml            论文原文标题和发表信息
    images/                       共用图片
  projects/lumina.yaml            项目元数据
  projects/en/lumina.yaml         英文项目说明
  projects/zh/lumina.yaml         中文项目说明
  blogs/en/mist.md                英文博客
  blogs/zh/mist.md                中文博客
  blogs/images/                   共用封面
```

## 语言设置

在 [config.yaml](config.yaml) 中配置语言。下例默认显示英文。

```yaml
i18n:
  default: en
  languages: [en, zh]
```

访问时优先读取网址参数 `?lang=zh`，其次使用浏览器上次选择的语言，最后使用默认语言。右上角按配置顺序切换。仅显示中文时填写 `default: zh` 和 `languages: [zh]`，语言按钮会自动隐藏。

新增语言时，把语言代码加入列表，在 [template/locales/](template/locales/) 中参照 en.yaml 增加同名词典。界面缺少某条译文时，先用默认语言，再用英文。内容字段优先使用当前语言、默认语言、公共数据。只有需要翻译的字段才需要填写。个人资料和项目的必填字段须能通过上述顺序找到。

## 首页

[personal.yaml](contents/example/index/personal.yaml) 保存公共字段。经历按这里的顺序显示，使用稳定、唯一的 id 对应译文。

```yaml
email: anonymous@example.com
experience:
  - id: example
    period: "2021–2024"
selected:
  projects: [lumina.yaml, canal.yaml]
  blogs: [mist.md, coast.md]
```

在 [index/zh.yaml](contents/example/index/zh.yaml) 和 [index/en.yaml](contents/example/index/en.yaml) 中分别写个人资料。姓名 name 必填。机构仅使用可选字段 `institute`。当前语言未填写机构时只读取公共配置，不借用其他语言的机构名。留空可隐藏主页和简历中的机构。每条经历应有 organization 和 role，advisor 可省略。

```yaml
name: 佚名
institute: 示例大学
bio: 我研究计算机图形学与交互设计。
interests: [计算机图形学, 交互设计]
experience:
  example:
    organization: 示例大学
    role: 研究助理
```

在 `index/personal.yaml` 中填写简介下方的链接。`scholar` 保留 Google Scholar 按钮，`github`、`linkedin`、`x` 填个人主页完整网址，`github` 也可以只填用户名，`email` 填邮箱地址。未填写的链接自动隐藏。

精选内容按列表顺序显示，文件名要带扩展名。选论文时使用 `papers/fibers.yaml`。缺失的文件会在终端提示并跳过。省略某一组时默认取首个项目或前三篇博客，显式写 `[]` 隐藏该组。精选只决定首页展示，不影响完整列表。

## 主页外观

每套内容的 `index/personal.yaml` 可设置自己的 `appearance`。根目录 `config.yaml` 的同名字段优先，默认只指定初始主题和雨景。以下为佚名示例的配色和背景示例。

```yaml
appearance:
  primary: "#7753bd"
  accent: "#be3042"
  background: canal
```

- `theme` 支持跟随系统的 `auto`、固定浅色的 `light` 和固定深色的 `dark`。右上角的太阳、月亮和显示器按钮可切换模式，浏览器会记住选择。动态场景同步显示白天或月夜。
- `primary` 为主色，`accent` 为副色，使用带引号的六位十六进制颜色。
- `background` 支持八字桥 `canal`、古纤道 `towpath`、晨雾 `hills`、海岸 `sea` 和淡紫 `lilac`。自定义图片可写 `./background.jpg`，文件放在当前 index 目录，和 personal.yaml 同级。省略此项时兼容旧版 personal.yaml 的 background。
- `rain` 控制动态场景的雨景，用 `true` 开启或 `false` 关闭。

横屏和竖屏各有一对日夜图。Three.js 在同一网格上混合两张图，水面以相同的波纹扰动月光和灯影。在线版按需加载，离线单文件内嵌了全部日夜素材。

点击动态背景右下角的斜箭头放大浏览。鼠标左键拖动，滚轮围绕指针位置缩放（100% 到 400%）。手机上单指拖动，双指捏合缩放。双击可放大或复位。点底部百分比或按 0 复位，方向键平移，+ 和 - 缩放，Esc 返回主页。动画暂停时仍可浏览。普通主页浏览时滚轮保留页面滚动功能。

## 项目和论文

项目放在 [projects](contents/example/projects)，论文放在 [projects/papers](contents/example/projects/papers)。文件名决定详情链接和精选引用。两者均按年份倒序排列，同年按文件名排序。

每篇论文只需一个 YAML 文件，必填字段 `title` 为单个原文标题。所有界面语言共用同一条记录。模板不读取论文摘要或翻译文件。可选填 `authors`、`venue` 等信息，参见 [Fibers](contents/example/projects/papers/fibers.yaml)。配置 `link` 后点击标题可直接打开链接。

普通项目的标题可以放在公共文件或语言文件中。最简单的项目文件如下。

```yaml
title: 我的项目
```

- 项目和论文均可填写 `year`（四位年份）、`link`（网页或 PDF）及 `cover`（封面）。
- 普通项目可填写 `summary`（摘要），用 YAML 的 `|` 分段，第一段显示在卡片里。
- 内置封面可选 `fiber`、`canal`、`towpath`、`hills`、`arch`、`sea` 或 `lilac`。也可以把图片放入 `contents/example/projects/images/`，在内容里写 `./images/example.jpg`。文件链接可以使用 `https://`、`http://`、`./` 或 `/` 开头的地址。

普通项目的翻译文件与公共文件同名，只覆盖 `title` 和 `summary`。例如 [Lumina](contents/example/projects/lumina.yaml) 有[英文介绍](contents/example/projects/en/lumina.yaml)和[中文介绍](contents/example/projects/zh/lumina.yaml)。无需翻译的项目只写公共文件即可。

## 博客

在 config.yaml 填写 `blogs: contents/example/blogs` 可启用示例博客。省略或留空会隐藏博客和精选文章。按语言分别编写 Markdown，同名文件共用详情链接，精选只需填写 `mist.md`。参考[英文原文](contents/example/blogs/en/mist.md)和[中文译文](contents/example/blogs/zh/mist.md)。

缺少当前语言版本时，优先显示默认语言，再取已启用语言中的首个可用版本。列表和详情会标出实际语言。日期和封面建议在各版本中保持一致。封面相对于 blogs 根目录。无元数据时以首行一级标题或文件名作为标题。

```markdown
---
title: 从山雾中理解景深
date: 2026-05-18
category: 研究
cover: hills
---

这里填写正文。
```

博客页的写作按钮支持本地 Markdown 草稿。保存后打开详情，可点击下载图标导出 `.md`，放入对应语言的博客子目录后即可收录。浏览器草稿保存在 localStorage，删除站点数据会清除草稿，草稿不会写入源目录或同步给其他访客。

## 预览与发布

- 右上角可切换语言。还可切换日间、夜间或跟随系统。
- `npm test` 检查内容读取与校验。`npm run build` 构建 `dist/`，把整个目录发布到静态托管，入口为 `index.html`。内容在构建时读入，线上更新需重新构建并部署。
- 离线预览直接打开 `dist/portfolio.html`，配套的 `dist/jiangnan.html` 用于跳转到完整的江南场景。Markdown 正文引用的额外图片和 PDF 请按网页相对路径一起保留。
- 主页使用本地 DM Sans、Newsreader、Lucide 和 markdown-it，许可证见构建目录的 licenses.txt。封面图与生成记录见 [covers.jpg](template/public/covers.jpg) 和 [PROMPTS.md](template/PROMPTS.md)。

### 发布到 GitHub Pages

首次使用时，在项目根目录执行 `npm ci`。用 `git remote -v` 确认 `origin` 指向你有写入权限的目标仓库，并检查 `config.yaml` 选中的资料。部署使用本机当前内容，包含配置引用的未提交文件和被 Git 忽略的个人资料。发布前请确认这些内容可以公开。

```bash
npm run deploy
```

命令先执行 `npm run build`，再将 `dist/` 的网站文件和 `.nojekyll` 推送到 `origin` 的 `gh-pages` 分支。两个离线预览文件 `portfolio.html` 和 `jiangnan.html` 仅保留在本机。首次部署会创建分支，后续部署会同步更新该分支的文件。请将源码保存在 `main`，单独提交和推送。

首次部署成功后，在目标仓库的 **Settings → Pages → Build and deployment** 中选择 **Deploy from a branch**，分支选 `gh-pages`，目录选 `/ (root)`，点击 **Save**。以后更新内容后再次执行 `npm run deploy` 即可。

- 仓库名为 `<用户名>.github.io` 时，访问 `https://<用户名>.github.io/`。
- 普通项目仓库访问 `https://<用户名>.github.io/<仓库名>/`。模板已使用相对资源路径。

详见 [GitHub Pages 发布源设置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。

## 独立场景 · 八字桥与古纤道

直接用浏览器打开 `dist/jiangnan.html` 即可离线浏览。开发时执行 `npm ci` 和 `npm run dev`，执行 `npm run build` 可重新生成网站和离线文件。

## 单独嵌入江南场景

将 `dist/` 中除离线预览文件外的内容部署到站点的 `/jiangnan/` 路径。在主页加入下方代码，前景区域可以放个人介绍或导航。背景层默认不接收指针事件，因而不影响主页的点击和滚动。

```html
<iframe class="canal" src="/jiangnan/scene.html?background" aria-hidden="true" tabindex="-1" title="江南水乡背景"></iframe>
<style>
  body { isolation: isolate; margin: 0; background: #102428; }
  .canal {
    position: fixed; inset: 0; width: 100%; height: 100%;
    z-index: -1; border: 0; pointer-events: none;
  }
</style>
```

- `?background` 隐藏题字和控件，保留水流、细雨和灯影。
- `?background&scene=towpath` 选择古纤道作为嵌入背景。
- `?background&rain=off` 以无雨场景启动。
- 若使用单文件版，可把示例中的地址改为 `/jiangnan.html?background`，只需上传这一个文件。
- 需要直接点击河面时，去掉 `pointer-events: none` 并让主页前景内容避开对应区域。

## 浏览与交互

点击水面产生涟漪，移动鼠标可改变视角。左下角可以开启合成环境音，右下角依次为雨、播放与暂停、隐藏界面和全屏。隐藏后轻触画面即可恢复。快捷键为 H 隐藏或恢复、F 全屏、空格暂停或播放。全屏按钮仅在浏览器支持时显示。

Three.js 根据横版和竖版画面各自的岸线、消失点与估算深度建立透视网格。GLSL 在独立的水面网格上扰动预绘倒影，并计算雨滴和点击波纹。放大时相机在场景投影范围内改变取景位置和视野，保留水面交互与景深视差。范围以横竖版画面边界为限，无法绕到桥背面或环视 360°。目标帧率为 30 fps，页面不可见时暂停渲染。系统开启减少动态效果时默认暂停。缺少 WebGL 2 时显示静态底图。

## 素材与许可

- 当前主题图使用内置 ImageGen 沿用下方参考构图生成，详见 [生成记录](template/PROMPTS.md)。八字桥有 [清晨](template/public/shaoxing-day.jpg) 与 [月夜](template/public/shaoxing-moon.jpg)，古纤道有 [晚霞](template/public/towpath.jpg) 与 [月夜](template/public/towpath-moon.jpg)。

- 古纤道的阴天版横图使用浙江在线[《秋水长堤 通古鉴今》](https://zjnews.zjol.com.cn/zjnews/zjxw/201811/t20181105_8660157.shtml)中的[王啸天摄《浙东运河古纤道》](https://img.zjol.com.cn/mlf/dzw/zjxw/zjnews/zjxw/201811/W020181105226578114695.jpg)作为内置 ImageGen 参考图。为配合首页左侧文字，调整了长堤方向。当前模板用内置 ImageGen 在阴天版的基础上重绘雨后晚霞、白鹭和窗灯。[横版](template/public/towpath.jpg)和[竖版](template/public/towpath-tall.jpg)均为生成图，建筑、石阶、窗灯等细节与实景会有出入。
- 搜索参考了 [Wikimedia Commons 八字桥图集](https://commons.wikimedia.org/wiki/Category:Bazi_Bridge)、[八字桥南侧视角](https://commons.wikimedia.org/wiki/File:Bazi_Bridge_View_from_South_2012-07.JPG) 和[浙江在线的八字桥介绍](https://zjnews.zjol.com.cn/zjnews/sxnews/201811/t20181106_8669755.shtml)。项目未打包网络照片。场景为艺术化重构，房屋、灯光与船只位置有创作调整。
- 使用内置 ImageGen 生成[横版](template/public/shaoxing.jpg)和[竖版](template/public/portrait.jpg)，生成指令见 [PROMPTS.md](template/PROMPTS.md)。
- 题字采用 [Ma Shan Zheng](https://fonts.google.com/specimen/Ma+Shan+Zheng) 的本地字体子集，附 [SIL OFL 1.1](template/public/OFL.txt)。构建产物含 Three.js 的 MIT 许可证。

## 个人照片与论文标签

在 `contents/example/index/personal.yaml` 中用 `photo` 指定照片。设置 `photoLayout: portrait` 后，竖版照片与个人介绍并排，照片框固定为 212 × 318 像素。屏宽不超过 700 像素时固定为 117 × 156 像素，简介移到照片和姓名下方。省略 `photoLayout` 时默认使用圆形头像。未设置照片或加载失败时，页面恢复纯文字布局。

```yaml
photo: ./portrait.jpg
photoLayout: portrait
photoZoom: 1.5  # 仅放大框内的照片，默认 1，保持原图不变
```

在 `contents/example/projects/papers/` 下的论文 YAML 中可选填以下字段。

```yaml
tags: [Rendering]
year: 2026
venue: Graphics Symposium
shortVenue: GS
thumbnail: ./images/fibers.png
figure: Fiber rendering results
link: https://example.org/paper
```

首页「代表工作」中的论文隐藏标签。填写 `shortVenue` 时，首页将会议或期刊简称与 `year` 组合显示（如 `GS 2026`），简称中无需重复年份。省略时沿用完整论文列表的出处格式。

论文缩略图 `thumbnail` 可选，显示在文字右侧。未填写或图片加载失败时，该行右侧留空。首页「代表工作」和当前筛选出的论文列表分别判断是否有图，整组无图时文字占满行宽。

标题打开 `link`，留空则进入站内详情。点击缩略图可查看大图，再次点击图中某处可放大该区域，按 Esc 或点击背景关闭。可选字段 `figure` 仅用作图片替代文本。若使用自制示意图，设置 `illustration: true`，换成论文原图后移除该字段。

标签区分大小写，点击可查看同一标签的论文，点击全部可清除筛选。头像路径相对于 index 目录，论文缩略图和项目封面相对于 projects 目录，博客封面相对于 blogs 目录。用 ./ 开头的本地图片会自动嵌入网页和离线文件，支持 JPG、PNG、SVG、WebP、GIF 和 AVIF。
