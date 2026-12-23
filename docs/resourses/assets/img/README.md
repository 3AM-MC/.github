# 图片资源目录

这里的图片是官网唯一的图像来源。数据文件（`resourses/data/*.json`）只存**相对 `docs/` 根目录的路径**，例如 `assets/img/mods/croparium/cover.webp`；页面和脚本不写死图片路径，统一经 `AM.data.assetUrl()` 解析。

## 目录结构

```
assets/img/
├─ brand/                         品牌标识（logo、字标、favicon 源文件）
├─ heroes/                        各主页开头的背景图
│  ├─ home.webp                     首页
│  ├─ mods.webp                     MC 模组主页
│  ├─ mcreator.webp                 MCreator 实例主页
│  └─ mcreator-generators.webp      MCreator 生成器主页
├─ mods/
│  └─ <mod-id>/                   单个模组：cover.webp，可选 gallery-01.webp、gallery-02.webp…
├─ generators/
│  └─ <generator-id>/             单个生成器：cover.webp，可选 screenshot-01.webp…
└─ mcreator/
   └─ <project-id>/               未来 MCreator 实例：cover.webp，可选 gallery-01.webp…
```

- 文件夹名与数据里的 `id` 完全一致；一个作品一个文件夹，不再按加载器或版本共用图片。
- 封面统一叫 `cover.webp`；画廊按 `gallery-01.webp`、`gallery-02.webp` 递增，顺序即展示顺序。
- 推荐 WebP（照片/插画 hero 建议不小于 1920px 宽），文件名只用小写字母、数字和短横线。
- hero 文案直接叠在图上，图片本身请按「四周偏暗、中间安静」来选，文字区域不要压关键主体。
- 空文件夹用 `.gitkeep` 占位，真实图片放进来后可保留或删除它。

## 图片怎么进入页面

| 位置 | 数据字段 | 期望路径 |
| --- | --- | --- |
| 首页 hero | `site.json` → `heroImage` | `assets/img/heroes/home.webp` |
| 模组主页 hero | `mods.json` → `heroImage` | `assets/img/heroes/mods.webp` |
| MCreator 实例主页 hero | `mcreator-projects.json` → `heroImage` | `assets/img/heroes/mcreator.webp` |
| 生成器主页 hero | `generators.json` → `heroImage` | `assets/img/heroes/mcreator-generators.webp` |
| 模组封面/画廊 | `mods.json` → `items[].media.cover` / `gallery` | `assets/img/mods/<mod-id>/cover.webp` |
| 生成器封面/画廊 | `generators.json` → `items[].cover` / `gallery` | `assets/img/generators/<generator-id>/cover.webp` |
| MCreator 实例封面 | `mcreator-projects.json` → `items[].cover` / `gallery` | `assets/img/mcreator/<project-id>/cover.webp` |

## 缺图时

- hero 先探测图片，加载成功才铺到深色渐变上；文件不存在或加载失败时保持当前深色背景，不会出现裂图。
- 模组/生成器的卡片和详情图加载失败会显示占位块与 i18n 替代文字。
- 不要为了占位把旧的共享图塞进新目录；没有合适图片就保持目录为空。

## 当前登记

- hero：`home.webp`、`mods.webp`、`mcreator.webp`、`mcreator-generators.webp`（均待补图）。
- 模组：`croparium`、`everrose`（封面与画廊均待补图）。
- 生成器（12 个，封面均待补图）：
  `fabric-26.3-generator`、`fabric-26.4.1-generator`、`forge-26.3-generator`、`fabric-1.21.8-generator`、`fabric-1.21.11-generator`、`fabric-1.21.1-generator`、`fabric-26.1.2-generator`、`fabric-26.2-generator`、`fabric-1.20.1-generator`、`forge-1.21.1-generator`、`forge-1.20.4-generator`、`forge-1.12.2-generator`。
- MCreator 实例：暂无（`mcreator-projects.json` 的 `items` 为空）；新增实例时在 `mcreator/<project-id>/` 放图。
