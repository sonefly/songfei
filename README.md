# xiangshanforum.com · Peace For All

基于 GitHub Pages 的静态站点仓库，面向全球民众分享反战、包容、尊重与平等对话的和平理念。纯静态 HTML + 内联 CSS/JS，无构建工具、无后端模板。

## 目录结构

```
├── CNAME              # 自定义域名 www.xiangshanforum.com（勿改动）
├── index.html         # 主页：全球冲突地图、战区清单与栏目入口
├── vision.html        # 和平愿景：处境、和平含义、向往的世界、和平价值
├── initiatives.html   # 和平倡议：三项主张、人道协作与普通人可做的和平小事
├── gallery.html       # 和平影像：白鸽、孩童、日出、海岸、大地、地球意象
├── news.html          # 和平资讯：人道、和平、儿童保护等权威机构官网入口
├── appeal.html        # 和平心声：呼吁、寄语、双语短句与格言
├── organizations.html # 国际组织：人道机构、和平纪念日与多语言和平之声
├── about.html         # 关于我们：定位、内容边界、联系方式与运维资助
├── i18n.js            # 中英双语引擎：手动选择 > IP 地区 > 浏览器语言
├── conflicts-snapshot.json  # 冲突名册本地快照（在线接口受限时兜底）
├── sitemap.xml        # 站点地图（8 个正文页，不含 404）
├── robots.txt         # 允许抓取并指向 sitemap
└── BingSiteAuth.xml / baidu_verify_*.html  # 搜索引擎归属验证（勿删除）
```

## 页面导航

八个页面通过顶部导航栏互相跳转，当前栏目在导航中高亮。主页为门户入口，其余分页按主题组织。站点自带中英双语切换，默认按访问地区自动显示语言。

## 本地预览

直接用浏览器打开任意 `.html` 文件即可；页面不依赖本地构建工具。访问量计数器由 Cloudflare Worker 接口 `/api/counter` 提供，需联网；本地直连时计数器显示「—」属正常兜底。

## 部署

仓库绑定 GitHub Pages（main 分支根目录）。推送代码后等待 Pages 构建完成，访问：

- https://www.xiangshanforum.com/
- https://sonefly.github.io/songfei/

## 合规说明

本站为免费民间理念分享页面，无任何付费服务；运维资助信息仅用于域名与服务器支出，不构成慈善募捐。若需向战乱地区提供人道救助，请选择各国官方持证慈善组织的对公渠道。
