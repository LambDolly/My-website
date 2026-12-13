# Lamb Dolly · My Website

My hand-built personal website and photography collection. The two public paths are unchanged. Serve this folder directly with any static server. Neither a framework nor a production build is required.

- [Home](index.html) contains the introduction, contact links, rotating lamb and portrait.
- [My photographs](aboutme.html) contains twelve images in the original sequence. The grid uses WebP previews. A link opens each full photograph even without JavaScript.
- The site uses local fonts, inline icons and a custom pointer that only renders after input.

## 本地预览

在项目根目录执行以下命令，然后打开 [本地首页](http://127.0.0.1:8000/)。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

| 目录 | 用途 |
| --- | --- |
| css | 公共样式、首页、相册和鼠标 |
| js | 滚动与主题色、鼠标、原生灯箱 |
| assets/fonts | 两款 WOFF2 网页字体 |
| assets/images | 原尺寸透明小羊和两档个人侧照 |
| assets/gallery | 普通屏、高清屏缩略图与按需加载的大图 |
| scripts | 离线导出脚本。日常浏览和部署均无需运行 |
| tests | 资源、事件调度和浏览器检查 |

## 检查

```sh
node --test tests/site.test.cjs
```

建议使用 Node.js 22 或更新版本。额外的浏览器测试需要 Python 3、Chrome 及 playwright-core 1.58.2。将依赖装在项目目录之外，避免静态站点包含开发依赖。

```sh
deps="$(mktemp -d)"
npm install --prefix "$deps" --no-save --ignore-scripts playwright-core@1.58.2
NODE_PATH="$deps/node_modules" node tests/render.cjs
```

可指定环境变量 `SNAPSHOTS` 将截图输出到项目之外的文件夹。已安装对应 Playwright WebKit 版本时可用 `ENGINE=webkit` 运行同一套检查。

## 更新资源

- 将未处理的相机原片留在仓库外。使用 Sharp 0.35.6 和 `node scripts/build-images.cjs /path/to/image` 重新导出。脚本会按顺序生成各尺寸图片，移除相机元数据，并为广色域图片使用标准 P3 色彩配置。替换照片时同步检查页面尺寸、描述和编号。
- 显示字体仅保留网页使用的字符。添加新文字时运行 `python3 scripts/build-fonts.py /path/to/original/Font`，需要 fonttools、brotli、lxml 与启用 RAQM 的 Pillow。脚本会校验字宽、边界和栅格化像素。旧版原始字体可从下方的固定提交中取得。
- 部署时保持文件名大小写和相对路径。禁止将本地原片目录复制到公开站点。

## 版本与回滚

原始快照为 [d4304ae](https://github.com/LambDolly/My-website/tree/d4304aee64536ce55223dacc90c28427ed389a92)，对应 Git tree 为 `e45633fe80ebd9242e6080e956595329f6232503`。独立备份分支为 `backup/before-optimization-20261214-d4304ae`。该版本的图片目录本来就缺失。

合并之前，关闭优化 PR 即可保留原站。合并后，优先在 GitHub 上使用 Revert 创建回退 PR，保留历史。需要精确复原时，在干净的临时分支从原快照恢复全部文件，核对 Git tree 后再提交回退 PR。若有后续改动，先在回退 PR 中复核差异，避免覆盖其他人的工作。

## Credits

Original site design, text and photographs by Hong Yang Zhao. The pointer graphic is adapted from [fuzionix on CodePen](https://codepen.io/fuzionix/pen/PoRWVRg). The original implementation credited Claude and Copilot for layout, color, image mask, animation and integration assistance, and referenced the [W3Schools image modal](https://www.w3schools.com/howto/howto_css_image_modal.asp).

The five inline icons use [Font Awesome Free 5.15.3](https://github.com/FortAwesome/Font-Awesome/tree/5.15.3/svgs) by Fonticons, Inc., with presentation and accessibility attributes adjusted. See the [icon license](licenses/FontAwesome.txt).

The Edu AU VIC WA NT Pre subset uses the [SIL Open Font License](licenses/Edu-OFL.txt). Special Elite is copyright 2010 Brian J. Bonislawsky DBA Astigmatic (AOETI), distributed under the [Apache License 2.0](licenses/SpecialElite-Apache.txt). Both fonts were subset and converted to WOFF2. The Edu subset omits malformed legacy positioning records in this specific font export.
