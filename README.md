# 作品展示库

个人作品与素材归档。纯静态页面，GitHub Pages 托管，加内容不需要改动任何代码。

- 作品集：https://huichengh.github.io/portfolio/
- 素材库：https://huichengh.github.io/portfolio/library/

## 目录结构

```
index.html            作品集首页
library/              素材库
  index.html          分库总览
  muse/               Muse 分库
  antigravity/        Antigravity 分库
  flow/               Google Flow 分库
data/
  projects.json       作品数据（首页读这个）
  library.json        素材库数据（分库页面读这个）
works/
  covers/             作品封面图
  muse/               Muse 素材文件
  antigravity/        Antigravity 素材文件
  flow/               Google Flow 素材文件
assets/               样式与脚本
```

## 加一个作品

1. 截图或封面图放进 `works/covers/`，命名用英文，例如 `my-project.png`。
2. 打开 `data/projects.json`，往 `projects` 数组里加一条：

```json
{
  "slug": "my-project",
  "num": "08",
  "title": "项目名",
  "kicker": "类型 / 领域",
  "category": "AI 应用",
  "year": "2026",
  "award": "获奖信息（可选，没有就删掉这行）",
  "summary": "一两句话说明它解决什么问题。",
  "stack": ["Python", "React"],
  "cover": "works/covers/my-project.png",
  "links": [
    { "label": "在线体验", "url": "https://...", "solid": true },
    { "label": "源码", "url": "https://github.com/huichengh/..." }
  ]
}
```

`category` 必须是 `categories` 里已有的值（AI 应用 / 学习工具 / 实验作品），
否则筛选栏里点不到。要加新分类，同时在 `categories` 数组里加一项。

`cover` 可以留空，页面会用排版封面兜底。

`award` 有值时会在卡片里显示一枚奖项标签。证书图片放进 `works/awards/`，
然后在 `links` 里加一条 `{ "label": "获奖证书", "url": "works/awards/xxx.jpg" }` 即可。

## 往分库里加素材

1. 文件放进对应的 `works/<平台>/` 目录，例如 `works/muse/character-01.png`。
2. 打开 `data/library.json`，找到对应库，往 `items` 里加：

```json
{
  "title": "素材名",
  "file": "works/muse/character-01.png",
  "type": "image",
  "date": "2026-12"
}
```

`type` 可选 `image` / `video` / `link` / `pdf`。
`link` 类型用 `url` 代替 `file`。

## 加一个新平台分库

1. 复制 `library/muse/` 整个目录，改名成新平台的英文名，例如 `library/runway/`。
2. 改 `library/runway/index.html` 里的 `data-platform="runway"`、`<title>` 和 `<h1>`。
3. 在 `data/library.json` 的 `libraries` 数组里加一条：

```json
{
  "slug": "runway",
  "name": "Runway",
  "mark": "R",
  "color": "#6B5B4F",
  "desc": "Runway 产出的素材，按项目归档。",
  "items": []
}
```

4. 新建对应的素材目录 `works/runway/`。

新增的分库地址就是 `https://huichengh.github.io/portfolio/library/runway/`。

## 本地预览

直接双击 `index.html` 打不开数据（浏览器的 file:// 限制禁止读取 JSON）。
在项目目录里起一个本地服务：

```bash
python -m http.server 8080
```

然后访问 http://127.0.0.1:8080/

## 部署

内容提交到 `main` 分支，GitHub Pages 会自动重新发布，通常一分钟内生效。


## 个人工作台

首页右上角的「个人工作台」入口指向 workspace/。首次由本人在浏览器选择工作清单并设置独立密码，登录后选择个人知识库。此处使用本机工作区，不连接站内其他功能的账户或数据库。只向仓库提交界面代码，禁止添加个性化清单或备份。

浏览器用 Web Crypto 的 PBKDF2-SHA256 派生密钥，再以 AES-GCM 加密存入 localStorage。15 分钟无操作后退出。换设备前在资料与备份中下载加密文件，到新浏览器选择该文件并输入原密码。没有云同步或密码找回。清单源文件本身是明文，请单独保管。部署需 HTTPS，本地测试可使用 localhost。

每日三件事按北京时间更新，各项按独立练习进度推进。语音朗读依赖浏览器提供的英语语音，录音在用户主动授权后临时回放，切换卡片即释放。单项目 Markdown 导出为明文，不上传文件。七天复盘由本地记录计算，不发送给第三方。旧版清单可直接登录，导入更新后的清单可合并新的项目索引。
