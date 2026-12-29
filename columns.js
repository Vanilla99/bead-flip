// Plain script for file:// and GitHub Pages. Also usable from Node without a DOM.
;(function () {
  'use strict'

  function columnCuts(width, count) {
    if (!Number.isSafeInteger(width) || !Number.isSafeInteger(count) ||
        width < 1 || count < 1 || count > width) {
      throw new RangeError('Use a whole number of columns from 1 to the crop width in pixels.')
    }
    return Array.from({ length: count + 1 }, (_, i) => Math.round(i * width / count))
  }

  function columnStrips(width, count, flipped = true) {
    const cuts = columnCuts(width, count)
    // A rounded column can be one pixel wider than its neighbour. Move the
    // whole [start, end) strip to [width - end, width - start), at 1:1.
    return cuts.slice(0, -1).map((start, i) => ({
      from: start,
      to: flipped ? width - cuts[i + 1] : start,
      width: cuts[i + 1] - start
    }))
  }

  function drawColumns(context, source, { x, y, width, height }, count, flipped = true, keepOutside = false) {
    const sourceWidth = source.naturalWidth || source.width
    const sourceHeight = source.naturalHeight || source.height
    if (![x, y, width, height].every(Number.isSafeInteger) || x < 0 || y < 0 ||
        height < 1 || x + width > sourceWidth || y + height > sourceHeight) {
      throw new RangeError('The crop must stay inside the image.')
    }
    context.imageSmoothingEnabled = false
    const strips = columnStrips(width, count, flipped)
    if (keepOutside) {
      context.drawImage(source, 0, 0)
      context.clearRect(x, y, width, height)
    }
    for (const strip of strips) {
      context.drawImage(source, x + strip.from, y, strip.width, height,
                        strip.to + (keepOutside ? x : 0), keepOutside ? y : 0, strip.width, height)
    }
  }

  const api = { columnCuts, columnStrips, drawColumns }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else window.BeadColumns = api
})()
