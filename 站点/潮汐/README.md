# 潮汐 · 光幕可编辑站点

此目录是 V2.1 交互设计的独立站点。直接在浏览器中打开 [index.html](index.html) 即可运行。也可以在此目录执行 `python -m http.server 4187 --bind 127.0.0.1`，再访问 [本地工作台](http://127.0.0.1:4187/)。站点使用原生 HTML、CSS 和 JavaScript，无需安装第三方运行时包。

## 编辑与备份

1. 点击航线索引上方工具栏中的「编辑」。左侧悬浮布局使用铅笔图标。
2. 在「品牌与外观」更改品牌、英文标识、背景、桌面工具栏位置和玻璃不透明度。窄屏自动横排。
3. 选择航线订单，填写客户、联系人、金额、日期及状态。可连续编辑多票，最后选中的航线用作首页默认航线。演示数据的交货期限定为 2026 年 12 月。按两行商品各 100 件、金额按 6 比 4 分配计算，订单总额需为 5 的倍数才能保持单价精确到分。
4. 点击「保存修改」写入当前浏览器的 localStorage。点击「取消」或按 Esc 放弃本次草稿。模拟送审仅在当前页面生效，刷新恢复保存的配置。
5. 使用「导出备份」下载当前草稿的 JSON 文件。换浏览器、站点地址或电脑时使用「导入备份」，核对后保存。导入仅接受本站的配置格式，最大 64 KB。恢复默认内容也需点击保存才会覆盖本地配置。

本站仅用于合成数据演示。编辑内容不会同步到 GitHub、其他浏览器或生产数据库。清除站点数据会移除本地配置，请勿输入真实客户资料或将个人备份提交到仓库。

## 维护与复测

- `index.html`、`style.css`、`editor.css` 负责页面与编辑面板。工作台和单证逻辑在 `workbench.js`，草稿、校验和本地持久化在 `editor.js`。
- `planet.js` 使用 WebGL 和 Canvas 绘制球体及粒子航线。可拖动或使用方向键旋转，Home 复位。无 WebGL 时使用 Canvas 降级。
- 修改后验证保存与刷新、取消回滚、无效备份拒绝、多笔订单切换、票据金额联动和移动端滚动。上传静态站点时仅包含页面及其六个 CSS、JS 资源。
- 地理数据 `geography.js` 来源于 Natural Earth 的[陆地](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/)和[聚居点](https://naturalearth.s3.amazonaws.com/50m_cultural/ne_50m_populated_places_simple.zip)公共领域数据。[使用条款](https://www.naturalearthdata.com/about/terms-of-use/)。航线仅用于说明交易两端，不能用于船舶导航或实时跟踪。
