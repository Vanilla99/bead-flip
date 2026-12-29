;(() => {
  'use strict'
  const $ = id => document.getElementById(id)
  const { columnCuts, drawColumns } = window.BeadColumns
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v))
  const t = (zh, en) => english ? en : zh
  const number = field => /^\d+$/.test(field.value.trim()) ? Number(field.value) : NaN
  const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height })
  const mark = (button, pressed) => { $(button).setAttribute('aria-pressed', String(pressed)) }
  const setError = (element, message = '') => {
    element.hidden = !message
    element.textContent = message
  }

  let english = new URL(location.href).searchParams.get('lang') === 'en'
  let page = 'home'
  let showPhoto = false
  let source, sample, box, output, outputURL
  let flipped = true
  let guides = true
  let encoding = 0
  let loading = 0
  const stage = $('stage')
  const ctx = stage.getContext('2d')
  const count = $('columns')
  const edges = ['left', 'right', 'top', 'bottom']
  const edgeNames = { left: ['左', 'Left'], right: ['右', 'Right'], top: ['上', 'Top'], bottom: ['下', 'Bottom'] }
  const pointers = new Map()
  const view = { width: 0, height: 0, x: 0, y: 0, zoom: 1, scale: 1 }
  let gesture

  // Each coloured cell is part of an illustrative pattern, not a brand swatch.
  const palette = { B11: '#FFC64D', R07: '#FF876B', D12: '#5BD7BF', WH: '#FFFFFF' }
  function example() {
    const original = $('before')
    const g = original.getContext('2d')
    const cells = [
      ['B11', 'R07', 'D12', ''],
      ['WH', '', '', ''],
      ['R07', 'D12', '', ''],
      ['R07', '', '', ''],
      ['B11', '', '', '']
    ]
    g.fillStyle = '#fffef9'
    g.fillRect(0, 0, 400, 500)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    cells.forEach((row, r) => row.forEach((code, c) => {
      const x = c * 100
      const y = r * 100
      if (!code) {
        g.fillStyle = '#b4c8bd'
        g.beginPath()
        g.arc(x + 50, y + 50, 6, 0, 2 * Math.PI)
        g.fill()
        return
      }
      g.fillStyle = palette[code]
      g.beginPath()
      g.roundRect(x + 5, y + 5, 90, 90, 15)
      g.fill()
      if (code === 'WH') {
        g.strokeStyle = '#45695f'
        g.lineWidth = 3
        g.stroke()
      }
      g.font = '800 37px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
      g.fillStyle = '#182F38'
      g.fillText(code === 'WH' ? t('白', 'WH') : code, x + 50, y + 53, 83)
    }))
    const after = $('after').getContext('2d')
    if (showPhoto) {
      after.save()
      after.translate(400, 0)
      after.scale(-1, 1)
      after.drawImage(original, 0, 0)
      after.restore()
    } else {
      drawColumns(after, original, { x: 0, y: 0, width: 400, height: 500 }, 4)
    }
    mark('showGrid', !showPhoto)
    mark('showPhoto', showPhoto)
    document.querySelector('.showcase').dataset.photo = String(showPhoto)
    $('afterLabel').textContent = showPhoto ? t('整张翻转', 'Whole image') : t('换列后', 'Columns flipped')
    $('after').setAttribute('aria-label', showPhoto
      ? t('反向 F，右上 B11 字形反了', 'Reversed F with backwards lettering')
      : t('反向 F，右上 B11 仍可正读', 'Reversed F with a readable B11 at the upper right'))
    $('caption').textContent = showPhoto
      ? t('看右上角，B11 的字也跟着反了。', 'The B in B11 is backwards too.')
      : t('B11 换到右上角，还是正着读。', 'B11 moves to the right and stays readable.')
  }

  function sampleChart() {
    const chart = canvas(494, 638)
    const g = chart.getContext('2d')
    g.fillStyle = '#f1f3eb'
    g.fillRect(0, 0, chart.width, chart.height)
    g.fillStyle = '#45695f'
    g.font = '600 26px sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (let i = 1; i <= 5; i++) {
      g.fillText(String(i), 24, i * 100 - 3)
      if (i < 5) g.fillText(String(i), i * 100 - 3, 24)
    }
    g.drawImage($('before'), 47, 47)
    g.strokeStyle = '#90a699'
    g.lineWidth = 2
    g.strokeRect(46, 46, 402, 502)
    // The key below the sample lets readers try keeping a separate legend.
    for (const [i, code] of ['B11', 'R07', 'D12', 'WH'].entries()) {
      const x = 25 + i * 116
      g.fillStyle = palette[code]
      g.beginPath()
      g.arc(x + 15, 611, 15, 0, 2 * Math.PI)
      g.fill()
      g.strokeStyle = '#45695f'
      if (code === 'WH') g.stroke()
      g.fillStyle = '#182F38'
      g.fillText(code === 'WH' ? t('白', 'WH') : code, x + 70, 611)
    }
    return chart
  }

  function translate() {
    document.documentElement.lang = t('zh-CN', 'en')
    const tallyPage = location.protocol === 'file:' ? './tally/index.html' : './tally/'
    $('tally').href = tallyPage + t('', '?lang=en')
    document.title = t('拼豆翻图 · 色号正着看', 'Bead Flip · Mirror a fuse bead chart')
    document.querySelectorAll('[data-en]').forEach(el => {
      el.dataset.zh ??= el.textContent
      el.textContent = t(el.dataset.zh, el.dataset.en)
    })
    document.querySelectorAll('[data-zh-label]').forEach(el => {
      el.setAttribute('aria-label', t(el.dataset.zhLabel, el.dataset.enLabel))
      if (el.tagName === 'BUTTON') el.title = el.getAttribute('aria-label')
    })
    for (const edge of edges) {
      const label = t(...edgeNames[edge])
      $(edge + 'Label').textContent = label
      $(edge + 'Less').setAttribute('aria-label', t(edgeNames[edge][0] + '边少裁一像素', 'Crop one less pixel on the ' + edge))
      $(edge + 'More').setAttribute('aria-label', t(edgeNames[edge][0] + '边多裁一像素', 'Crop one more pixel on the ' + edge))
    }
    example()
    if (page !== 'home') {
      if (sample) source = sampleChart()
      labelStep()
      if (page === 'crop') validate()
      else if (sample) buildOutput(false)
      else labelResult()
    }
  }

  function labelStep() {
    stage.setAttribute('aria-label', page === 'crop'
      ? t(stage.dataset.zhLabel, stage.dataset.enLabel)
      : t('摆豆图预览。放大后拖动或按方向键平移。', 'Layout preview. Zoom and drag or use the arrow keys to pan.'))
    $('stepTitle').textContent = page === 'crop' ? t('框住方格', 'Frame the grid') : t('核对摆法', 'Check the layout')
    $('instructions').textContent = view.zoom > 1
      ? t('拖图平移，拉边框微调。只留格子，去掉图例和编号。', 'Drag to pan or pull an edge to trim. Leave out legends and numbered margins.')
      : sample
        ? t('拉动四角或重新框选，只留方格。双指可以放大。', 'Drag a corner or draw a new frame around just the grid. Pinch to zoom.')
        : t('拖白点对齐格区两角，或在图内斜拉选框。双指放大。', 'Drag the white dots to opposite corners of the grid, or draw inside the frame. Pinch to zoom.')
  }

  function refreshPage(next) {
    page = next
    for (const [id, active] of Object.entries({
      landing: page === 'home', workspace: page !== 'home',
      crop: page === 'crop', result: page === 'result', lines: page === 'crop'
    })) $(id).hidden = !active
    setError($('feedback'))
    pointers.clear()
    gesture = null
    if (page !== 'home') {
      labelStep()
      $('stepTitle').focus({ preventScroll: true })
    }
    window.scrollTo(0, 0)
  }

  function clearOutput() {
    encoding++
    if (outputURL) URL.revokeObjectURL(outputURL)
    outputURL = null
    $('photo').removeAttribute('src')
    $('download').removeAttribute('href')
    $('download').setAttribute('aria-disabled', 'true')
    $('manual').disabled = true
    if (output) output.width = 0
    output = null
  }

  function openChart(image, isSample) {
    clearOutput()
    sample = isSample
    source = image
    box = sample ? { x: 47, y: 47, width: 400, height: 500 }
                 : { x: 0, y: 0, width: source.width, height: source.height }
    count.value = sample ? '4' : ''
    guides = true
    flipped = true
    $('retain').checked = false
    $('fine').open = false
    mark('lines', guides)
    refreshPage('crop')
    syncMargins()
    resetView()
  }

  async function loadFile(file) {
    if (!file) return
    const token = ++loading
    setError($('feedback'))
    let url
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('format')
      url = URL.createObjectURL(file)
      const image = new Image()
      image.src = url
      await image.decode()
      if (token !== loading) return
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('format')
      if (image.naturalWidth * image.naturalHeight > 16777216 || Math.max(image.naturalWidth, image.naturalHeight) > 16384) {
        throw new Error('large')
      }
      openChart(image, false)
    } catch (error) {
      if (token !== loading) return
      setError($('feedback'), error.message === 'large'
        ? t('图片太大，请先在相册里裁到图纸附近再选。', 'The image is too large. Crop around the chart in your photo app first.')
        : t('打不开这张图。请选择完整的 PNG、JPG 或 WebP 图片。', 'Cannot open this file. Choose a valid PNG, JPG or WebP image.'))
    } finally {
      if (url) URL.revokeObjectURL(url)
    }
  }

  function syncMargins() {
    $('left').value = box.x
    $('right').value = source.width - box.x - box.width
    $('top').value = box.y
    $('bottom').value = source.height - box.y - box.height
    validate()
  }

  function validate() {
    const [left, right, top, bottom] = edges.map(edge => number($(edge)))
    const goodWidth = left + right < source.width
    const goodHeight = top + bottom < source.height
    const valid = goodWidth && goodHeight
    for (const edge of edges) {
      const el = $(edge)
      const horizontal = edge === 'left' || edge === 'right'
      el.setAttribute('aria-invalid', String(!(horizontal ? goodWidth : goodHeight)))
      $(edge + 'Less').disabled = el.value === '0'
      $(edge + 'More').disabled = horizontal ? left + right >= source.width - 1 : top + bottom >= source.height - 1
    }
    setError($('invalidCrop'), valid ? '' : t('请填零或正整数，至少要留一行一列像素。', 'Use whole, non-negative margins. Keep at least one pixel in each direction.'))
    if (valid) box = { x: left, y: top, width: source.width - left - right, height: source.height - top - bottom }
    $('size').textContent = valid ? box.width + ' × ' + box.height + ' px' : '—'
    const n = number(count)
    const ok = n >= 1 && n <= box.width
    const invalid = count.value !== '' && !ok
    count.setAttribute('aria-invalid', String(invalid))
    setError($('countError'), invalid
      ? t('列数请填 1 到 ' + box.width + ' 的整数。', 'Enter a whole number from 1 to ' + box.width + '.') : '')
    $('less').disabled = !Number.isFinite(n) || n <= 1
    $('more').disabled = n >= box.width
    $('preview').disabled = !valid || !ok
    $('lines').disabled = !ok
    paint()
  }

  for (const edge of edges) {
    const row = document.createElement('div')
    row.className = 'edge'
    row.innerHTML = '<label id="' + edge + 'Label" for="' + edge + '"></label><div class="stepper">' +
      '<button type="button" id="' + edge + 'Less">−</button>' +
      '<input type="text" inputmode="numeric" autocomplete="off" id="' + edge + '" aria-describedby="invalidCrop">' +
      '<button type="button" id="' + edge + 'More">+</button></div>'
    $('margins').append(row)
    $(edge).addEventListener('input', validate)
    for (const [suffix, step] of [['Less', -1], ['More', 1]]) {
      $(edge + suffix).onclick = () => {
        $(edge).value = Math.max(0, (number($(edge)) || 0) + step)
        validate()
      }
    }
  }
  count.addEventListener('input', validate)
  $('less').onclick = () => { count.value = Math.max(1, number(count) - 1); validate() }
  $('more').onclick = () => { count.value = (number(count) || 0) + 1; validate() }
  $('full').onclick = () => {
    box = { x: 0, y: 0, width: source.width, height: source.height }
    resetView()
    syncMargins()
  }
  $('lines').onclick = () => {
    guides = !guides
    mark('lines', guides)
    paint()
  }

  // The viewport uses CSS pixels. All crop boundaries stay in source pixels.
  function shown() { return page === 'result' ? output : source }
  function position() {
    const image = shown()
    const pad = page === 'crop' ? 24 : 12
    view.scale = Math.min((view.width - pad * 2) / image.width, (view.height - pad * 2) / image.height) * view.zoom
    const xLimit = Math.max(0, (image.width * view.scale - view.width) / 2 + pad)
    const yLimit = Math.max(0, (image.height * view.scale - view.height) / 2 + pad)
    view.x = clamp(view.x, -xLimit, xLimit)
    view.y = clamp(view.y, -yLimit, yLimit)
    view.left = (view.width - image.width * view.scale) / 2 + view.x
    view.top = (view.height - image.height * view.scale) / 2 + view.y
  }

  function resize() {
    if (page === 'home' || !shown()) return
    const bounds = stage.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    view.width = bounds.width
    view.height = bounds.height
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    stage.width = Math.round(view.width * dpr)
    stage.height = Math.round(view.height * dpr)
    ctx.setTransform(stage.width / view.width, 0, 0, stage.height / view.height, 0, 0)
    paint()
  }

  function resetView() {
    Object.assign(view, { zoom: 1, x: 0, y: 0 })
    labelStep()
    resize()
  }

  function frame() {
    const left = view.left + box.x * view.scale
    const top = view.top + box.y * view.scale
    return { left, top, right: left + box.width * view.scale, bottom: top + box.height * view.scale }
  }

  function paint() {
    if (page === 'home' || !shown() || !view.width) return
    position()
    const image = shown()
    const { width, height, scale, zoom } = view
    ctx.clearRect(0, 0, width, height)
    ctx.imageSmoothingEnabled = scale < 1.3
    ctx.drawImage(image, view.left, view.top, image.width * scale, image.height * scale)
    $('zoom').textContent = Math.round(zoom * 100) + '%'
    $('minus').disabled = zoom <= 1
    $('plus').disabled = zoom >= 24
    if (page !== 'crop') {
      stage.style.cursor = zoom > 1 ? 'grab' : 'default'
      return
    }

    const { left, top, right, bottom } = frame()
    const w = right - left
    const h = bottom - top
    ctx.save()
    ctx.fillStyle = 'rgba(21,46,42,.44)'
    ctx.beginPath()
    ctx.rect(0, 0, width, height)
    ctx.rect(left, top, w, h)
    ctx.fill('evenodd')
    const columns = number(count)
    const showGuides = guides && columns >= 1 && columns <= box.width
    const crowded = showGuides && w / columns < 3
    $('crowded').hidden = !crowded
    if (showGuides && !crowded) {
      const cuts = columnCuts(box.width, columns)
      ctx.beginPath()
      for (let i = 1; i < cuts.length - 1; i++) {
        const x = left + cuts[i] * scale
        if (x < 0 || x > width) continue
        ctx.moveTo(x, top)
        ctx.lineTo(x, bottom)
      }
      ctx.strokeStyle = '#ffffffc0'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.strokeStyle = '#005c53'
      ctx.lineWidth = 1.2
      ctx.setLineDash([5, 3])
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 4
    ctx.strokeRect(left, top, w, h)
    ctx.strokeStyle = '#05644f'
    ctx.lineWidth = 2
    ctx.strokeRect(left, top, w, h)
    const handles = [
      [left - 5, top - 5], [left - 5, bottom + 5],
      [right + 5, top - 5], [right + 5, bottom + 5]
    ]
    // Keep the middle handles on the edge, away from labels and the color key.
    ctx.fillStyle = '#05644f'
    if (w > 70) for (const y of [top, bottom]) ctx.fillRect(left + w / 2 - 11, y - 2, 22, 4)
    if (h > 70) for (const x of [left, right]) ctx.fillRect(x - 2, top + h / 2 - 11, 4, 22)
    for (const [x, y] of handles) {
      ctx.beginPath()
      ctx.arc(x, y, 6.7, 0, Math.PI * 2)
      ctx.fillStyle = 'white'
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  function pixel(p) {
    return { x: (p.x - view.left) / view.scale, y: (p.y - view.top) / view.scale }
  }
  function point(event) {
    const rect = stage.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }
  function hitEdge({ x, y }) {
    if (page !== 'crop') return ''
    const b = frame()
    const limit = 20
    // A new grid often starts less than a finger-width from the photo's edge.
    // Leave the inside for drawing. Keep the visible handles and outer hit area.
    if (!sample && view.zoom === 1 && box.width === source.width && box.height === source.height &&
        x > b.left + 8 && x < b.right - 8 && y > b.top + 8 && y < b.bottom - 8) return ''
    if (x < b.left - limit || x > b.right + limit || y < b.top - limit || y > b.bottom + limit) return ''
    const nearest = (pos, lo, hi, a, b) => {
      const start = Math.abs(pos - lo)
      const end = Math.abs(pos - hi)
      if (Math.min(start, end) > limit) return ''
      return start <= end ? a : b
    }
    return nearest(y, b.top, b.bottom, 'n', 's') + nearest(x, b.left, b.right, 'w', 'e')
  }
  function zoomAt(zoom, anchor, screen) {
    view.zoom = clamp(zoom, 1, 24)
    position()
    const image = shown()
    view.x = screen.x - view.width / 2 - (anchor.x - image.width / 2) * view.scale
    view.y = screen.y - view.height / 2 - (anchor.y - image.height / 2) * view.scale
    paint()
    labelStep()
  }
  function zoomBy(factor) {
    const center = { x: view.width / 2, y: view.height / 2 }
    zoomAt(view.zoom * factor, pixel(center), center)
  }
  $('plus').onclick = () => zoomBy(1.5)
  $('minus').onclick = () => zoomBy(1 / 1.5)
  $('fitView').onclick = resetView
  stage.addEventListener('keydown', event => {
    const delta = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[event.key]
    if (!delta || view.zoom <= 1) return
    event.preventDefault()
    view.x += delta[0]
    view.y += delta[1]
    paint()
  })

  function pinch() {
    const [a, b] = pointers.values()
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }
  }
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size >= 2 || !shown()) return
    const p = point(event)
    stage.setPointerCapture(event.pointerId)
    pointers.set(event.pointerId, p)
    if (pointers.size === 2) {
      const middle = pinch()
      gesture = { mode: 'pinch', anchor: pixel(middle), ratio: view.zoom / middle.distance }
      return
    }
    const edge = hitEdge(p)
    const mode = edge ? 'trim' : (view.zoom > 1 || page === 'result' ? 'pan' : 'select')
    gesture = { mode, edge, start: p, offsetX: view.x, offsetY: view.y, box: { ...box } }
  })

  stage.addEventListener('pointermove', event => {
    const p = point(event)
    if (!pointers.has(event.pointerId)) {
      const edge = hitEdge(p)
      stage.style.cursor = edge ? edge + '-resize' : (view.zoom > 1 ? 'grab' : page === 'crop' ? 'crosshair' : 'default')
      return
    }
    pointers.set(event.pointerId, p)
    const g = gesture
    if (!g) return
    if (g.mode === 'pinch') {
      const middle = pinch()
      zoomAt(g.ratio * middle.distance, g.anchor, middle)
      return
    }
    const dx = p.x - g.start.x
    const dy = p.y - g.start.y
    if (g.mode === 'pan') {
      view.x = g.offsetX + dx
      view.y = g.offsetY + dy
      paint()
      return
    }
    let x = g.box.x
    let y = g.box.y
    let right = x + g.box.width
    let bottom = y + g.box.height
    if (g.mode === 'select') {
      if (Math.abs(dx) < 7 || Math.abs(dy) < 7) return
      const a = pixel(g.start)
      const b = pixel(p)
      x = clamp(Math.round(Math.min(a.x, b.x)), 0, source.width - 1)
      y = clamp(Math.round(Math.min(a.y, b.y)), 0, source.height - 1)
      right = clamp(Math.round(Math.max(a.x, b.x)), x + 1, source.width)
      bottom = clamp(Math.round(Math.max(a.y, b.y)), y + 1, source.height)
    } else {
      const nx = Math.round(dx / view.scale)
      const ny = Math.round(dy / view.scale)
      if (g.edge.includes('w')) x = clamp(x + nx, 0, right - 1)
      if (g.edge.includes('e')) right = clamp(right + nx, x + 1, source.width)
      if (g.edge.includes('n')) y = clamp(y + ny, 0, bottom - 1)
      if (g.edge.includes('s')) bottom = clamp(bottom + ny, y + 1, source.height)
    }
    box = { x, y, width: right - x, height: bottom - y }
    syncMargins()
  })
  function release(event) {
    if (!pointers.delete(event.pointerId)) return
    gesture = null
    if (pointers.size === 1) {
      gesture = { mode: 'pan', start: [...pointers.values()][0], offsetX: view.x, offsetY: view.y }
    }
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stage.addEventListener(event, release)
  }
  new ResizeObserver(resize).observe(stage)

  function labelResult() {
    mark('flipped', flipped)
    mark('original', !flipped)
    $('retainHint').hidden = !$('retain').checked
    $('retainHint').textContent = t('先检查框外有无头像、昵称。', 'Check for names and avatars before sharing.') +
      (flipped ? t('原列号可能与翻图后的格子对不上。', ' Old column numbers may no longer match.') : '')
    $('sideHint').textContent = flipped
      ? t('想展示摆豆时的背面，且原图就是成品方向，照这张摆。', 'Use this if your original shows the finished design and you will display the opposite face.')
      : t('展示摆豆时朝上的那面，或原图已经是反稿，就照原图摆。', 'Use this for the face you see while placing beads, or for an already reversed guide.')
    $('resultSize').textContent = output.width + ' × ' + output.height + ' px · ' +
      t(number(count) + ' 列', number(count) === 1 ? '1 column' : number(count) + ' columns')
    $('photo').alt = flipped ? t('左右换列图纸', 'Flipped pattern') : t('原图方向', 'Original layout')
  }

  function exportError() {
    clearOutput()
    refreshPage('crop')
    resetView()
    validate()
    setError($('feedback'), t('这张图未能导出。试试缩小格区，或先裁掉多余的外边。', 'Could not save this layout. Try a smaller area or crop the original first.'))
  }

  function buildOutput(reset = true) {
    clearOutput()
    const ticket = encoding
    const keep = $('retain').checked
    try {
      output = canvas(keep ? source.width : box.width, keep ? source.height : box.height)
      drawColumns(output.getContext('2d'), source, box, number(count), flipped, keep)
      if (page !== 'result') refreshPage('result')
      labelResult()
      if (reset) resetView()
      else resize()
      output.toBlob(blob => {
        if (ticket !== encoding) return
        if (!blob) { exportError(); return }
        outputURL = URL.createObjectURL(blob)
        $('download').download = 'bead-' + (flipped ? 'flip' : 'original') +
          '-' + number(count) + (keep ? '-full' : '') + '.png'
        $('download').href = outputURL
        $('download').setAttribute('aria-disabled', 'false')
        $('manual').disabled = false
      }, 'image/png')
    } catch {
      exportError()
    }
  }

  $('preview').onclick = () => { if (!$('preview').disabled) buildOutput() }
  $('flipped').onclick = () => { if (!flipped) { flipped = true; buildOutput(false) } }
  $('original').onclick = () => { if (flipped) { flipped = false; buildOutput(false) } }
  $('retain').onchange = () => buildOutput()
  $('edit').onclick = () => {
    clearOutput()
    refreshPage('crop')
    resetView()
    validate()
  }
  $('manual').onclick = () => {
    if (!outputURL) return
    $('photo').src = outputURL
    $('openImage').showModal()
  }
  $('help').onclick = () => $('guide').showModal()
  for (const button of document.querySelectorAll('dialog .close')) button.onclick = () => button.closest('dialog').close()
  $('home').onclick = () => {
    loading++
    clearOutput()
    source = null
    box = null
    stage.width = 1
    stage.height = 1
    refreshPage('home')
  }
  $('showGrid').onclick = () => { showPhoto = false; example() }
  $('showPhoto').onclick = () => { showPhoto = true; example() }
  $('sample').onclick = () => {
    loading++
    openChart(sampleChart(), true)
  }
  for (const button of document.querySelectorAll('.pick')) button.onclick = () => $('file').click()
  $('file').onchange = event => {
    const file = event.target.files[0]
    event.target.value = ''
    loadFile(file)
  }
  $('language').onclick = () => {
    english = !english
    const url = new URL(location.href)
    if (english) url.searchParams.set('lang', 'en')
    else url.searchParams.delete('lang')
    // Some file:// viewers do not allow URL changes. Keep the current image.
    if (url.protocol !== 'file:') history.replaceState(null, '', url)
    translate()
  }
  translate()
})()
