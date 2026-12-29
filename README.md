# Bead Flip · 拼豆翻图

Mirror a fuse bead chart without reversing the lettering in each square. In the sample, the top row changes from `B11 R07 D12 ·` to `· D12 R07 B11`. Try **Flip whole image** to see what happens to the B when you flip a photo instead.

[Try the sample in English](https://vanilla99.github.io/bead-flip/?lang=en) · [在手机上试一张拼豆图](https://vanilla99.github.io/bead-flip/)

## One box, two patterns · 两张图共用一盒豆

[Try Bead tally](https://vanilla99.github.io/bead-flip/tally/?lang=en) · [打开拼豆备料单](https://vanilla99.github.io/bead-flip/tally/)

The cat needs 4 B11 beads, the flower needs 16, and you have 19. Tap **Swap order** to see which one will be a bead short. Enter counts from each chart’s color key by hand. Leave stock blank for colors you haven’t counted. Changes stay in this tab until you reload.

猫眼用 4 颗 B11，花用 16 颗。手上只有 19 颗，先拼哪张？点「调换顺序」看另一张差在哪儿。照两张图的图例手填用量，库存没数就留空。清单可以截图，刷新后会回到示例。

## Use it

Open `index.html` with the other files beside it. Choose **English** or use `index.html?lang=en`. For GitHub Pages, serve this folder directly. There is no build step or upload. Your image stays in the current browser tab.

1. Choose a straight PNG, JPG or WebP screenshot. Frame the grid, leaving out its legend and numbered margins.
2. Count every column, even blank ones. Zoom in and check that the guides follow the edges of the columns. Use **Adjust edges** for one-pixel changes.
3. If your pattern shows the desired finished design, flip columns to display the opposite face. Keep the original layout to display the face you see while placing beads. Check a letter first if your pattern might already be reversed.
4. Save the cropped PNG. To include a separate color key, select **Keep the margins and color key**. This also keeps any names, avatars and original column numbers outside the grid. Check before sharing.

The tool moves whole vertical strips of the original picture. It does not read codes or match colors. Use evenly spaced, vertical columns. Tilted photos, text spanning cells and circular boards will not line up. Sample colors are illustrative. For large images, crop first. The limit is 16,777,216 pixels total and 16,384 on either side.

## 中文用法

下载整份目录，双击 `index.html`。在手机或电脑上选一张方格拼豆图，图片只在浏览器本机处理。

- 框住方格，填总列数，空列也算。放大核对左、中、右三处，别让竖线切到色号。需要微调时，展开「精调四边」。
- 原图与成品同向时，想展示摆豆时朝上的那面，就保持原方向。想展示背面，就左右换列。若图纸已翻过，先看字母或箭头。
- 默认只保存格区。想保留下方独立图例时，勾选「保留框外内容」。顺手看一眼头像、昵称和原列号，框外内容会原样留下。
- 只适合列宽均匀的直格截图。示例配色不能当色卡。不会重新识色或修复模糊的字。

## Column math

`columns.js` works as a plain browser script or a CommonJS module. For 17 pixels and 4 columns, the rounded cuts are `0, 4, 9, 13, 17`. Each strip keeps its width, so the five-pixel strip moves intact. Both previews are drawn from the source image. Use **Keep original** to return to it, since rounding can move a boundary if you reimport an exported PNG.

```js
const { columnStrips } = require('./columns.js')
console.log(columnStrips(17, 4))
// The second strip is { from: 4, to: 8, width: 5 }.
```

Run the checks with `node --test columns.test.cjs`. No packages are required.
