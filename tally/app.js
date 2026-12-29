(function () {
  'use strict'
  if (!window.BeadCount) return
  var $ = function (id) { return document.getElementById(id) }
  var en = new URLSearchParams(location.search).get('lang') === 'en'
  var t = function (zh, eng) { return en ? eng : zh }
  var tally = window.BeadCount.tally
  var number = window.BeadCount.number
  var undo = null
  var timer = null
  var board, report
  var showingList = false
  var scrollPos = 0

  function empty() { return { code: '', counts: ['', ''], have: '' } }
  function fresh(example) {
    return {
      demo: example, modified: false, first: 0, jobs: [{ name: '', qty: '1' }, { name: '', qty: '1' }],
      rows: example ? [
        { code: 'B11', counts: ['4', '16'], have: '19', assumed: true },
        { code: 'A9', counts: ['9', '5'], have: '' }
      ] : [empty(), empty()]
    }
  }
  function name(i) {
    return board.jobs[i].name.trim() || (board.demo
      ? [t('小猫', 'Cat'), t('小花', 'Flower')][i]
      : [t('图一', 'Chart A'), t('图二', 'Chart B')][i])
  }
  function assumed() {
    return board.rows.some(function (r) { return r.assumed })
  }
  function tag(i) {
    return name(i) + (name(0).toLowerCase() === name(1).toLowerCase() ? [' A', ' B'][i] : '')
  }
  function text(node, value) { node.textContent = value }
  function part(node, type, value, cls) {
    var child = document.createElement(type)
    if (cls) child.className = cls
    text(child, value)
    node.appendChild(child)
    return child
  }
  function label(el, name) { el.setAttribute('aria-label', name) }
  function field(el, value, set) {
    el.value = value
    el.addEventListener('input', function () {
      set(el.value)
      change()
    })
    el.addEventListener('focus', function () {
      if (el.value) el.select()
    })
  }
  function hideNotice() {
    clearTimeout(timer)
    $('undoBox').hidden = true
    undo = null
  }
  function remember(message) {
    hideNotice()
    undo = JSON.stringify(board)
    text($('notice'), message)
    $('undoBox').hidden = false
    timer = setTimeout(hideNotice, 5200)
  }
  function change() {
    hideNotice()
    board.modified = true
    refresh()
  }
  function columnNames() {
    report.order.forEach(function (i, rank) {
      var col = $('column' + rank)
      text(col, tag(i))
      col.title = tag(i)
    })
  }
  function step(job, id, delta) {
    var current = number(job.qty)
    var value = current > 0 ? Math.max(1, current + delta) : 1
    if (!Number.isSafeInteger(value)) return
    job.qty = String(value)
    $('qty' + id).value = job.qty
    change()
  }
  function drawJobs() {
    text($('jobs'), '')
    report.order.forEach(function (i, rank) {
      var el = $('job').content.firstElementChild.cloneNode(true)
      var job = board.jobs[i]
      var title = el.querySelector('.name')
      var qty = el.querySelector('.qty')
      var less = el.querySelector('.minus')
      var more = el.querySelector('.plus')
      text(el.querySelector('.sequence'), rank ? t('再拼', 'Then') : t('先拼', 'First'))
      label(title, rank ? t('第二张图的名字', 'Second pattern name') : t('第一张图的名字', 'First pattern name'))
      title.placeholder = board.demo ? [t('小猫', 'Cat'), t('小花', 'Flower')][i] : [t('图一', 'Chart A'), t('图二', 'Chart B')][i]
      field(title, job.name, function (v) { job.name = v })
      qty.id = 'qty' + i
      field(qty, job.qty, function (v) { job.qty = v })
      less.addEventListener('click', function () { step(job, i, -1) })
      more.addEventListener('click', function () { step(job, i, 1) })
      $('jobs').appendChild(el)
    })
  }
  function drawRows() {
    text($('rows'), '')
    board.rows.forEach(function (input, idx) {
      var el = $('color').content.firstElementChild.cloneNode(true)
      var code = el.querySelector('.code')
      code.placeholder = t('色号', 'Code')
      field(code, input.code, function (v) {
        input.code = v
        if (input.assumed && v.trim().toUpperCase() !== 'B11') {
          delete input.assumed
          input.have = ''
          el.querySelector('.have').value = ''
        }
      })
      label(code, t('第 ' + (idx + 1) + ' 行色号', 'Row ' + (idx + 1) + ' code'))
      report.order.forEach(function (i, rank) {
        var per = el.querySelector('.per' + (rank + 1))
        field(per, input.counts[i], function (v) { input.counts[i] = v })
        per.placeholder = '—'
      })
      var have = el.querySelector('.have')
      have.placeholder = t('待数', 'Count')
      field(have, input.have, function (v) { input.have = v; delete input.assumed })
      var del = el.querySelector('.remove')
      del.addEventListener('click', function () {
        remember(t('已删掉这一行', 'Row removed'))
        board.rows.splice(idx, 1)
        if (!board.rows.length) board.rows.push(empty())
        board.modified = true
        redraw()
      })
      el.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter' || event.target.tagName !== 'INPUT' || event.isComposing) return
        event.preventDefault()
        var inputs = $('rows').querySelectorAll('input')
        var next = inputs[Array.prototype.indexOf.call(inputs, event.target) + 1]
        if (next) next.focus()
        else event.target.blur()
      })
      $('rows').appendChild(el)
    })
  }
  function reason(row) {
    return {
      code: t('补上这行的色号。', 'Enter a color code.'),
      duplicate: t(row.code + ' 重复了，两张图的量填在同一行。', row.code + ' is repeated. Use one row for both patterns.'),
      number: t('颗数填 0 或正整数。', 'Use zero or a positive whole number.'),
      count: t('补上每份的用量，没用这个色填 0。', 'Enter both counts. Use 0 for an unused color.'),
      qty: t('先核对两张图的份数。', 'Check both copy counts.'),
      limit: t('数量太大，请核对用量和份数。', 'Numbers too large. Check the counts.')
    }[row.error]
  }
  function copyName(stop) {
    return t(tag(stop.job) + '第 ' + stop.copy + ' 份', tag(stop.job) + ' #' + stop.copy)
  }
  function firstShort(row) {
    var stop = row.stop
    var missing = stop.one - stop.remaining
    var at = '拼到第 ' + stop.copy + ' 份' + tag(stop.job) + '，' + row.code
    var available = stop.remaining ? ' 只剩 ' + stop.remaining + ' 颗' : ' 一颗也不剩'
    return t(at + available + '，这份差 ' + missing + ' 颗。',
      copyName(stop) + ' needs ' + stop.one + ' ' + row.code + (stop.one === 1 ? ' bead. ' : ' beads. ') +
      (stop.remaining ? 'Only ' + stop.remaining + ' left.' : 'None left.'))
  }
  function calculation(row) {
    var parts = report.order.map(function (i) {
      return row.counts[i] + (report.qty[i] > 1 ? ' × ' + report.qty[i] : '')
    })
    return parts.join(' + ') + ' = ' + row.need + t(' 颗', '')
  }
  function verdict(row) {
    if (!row.need) return t('不用', 'Not used')
    if (row.have === null) return t('手边待数', 'Stock unknown')
    if (row.short) return t('共差 ' + row.short + ' 颗', row.short + ' short overall')
    return row.have === row.need ? t('刚好', 'Exact') : t('余 ' + (row.have - row.need) + ' 颗', (row.have - row.need) + ' left')
  }
  function rowAnswer(el, row) {
    var answer = el.querySelector('.answer')
    text(answer, '')
    el.querySelectorAll('input').forEach(function (input, pos) {
      var key = ['code', report.order[0], report.order[1], 'have'][pos]
      input.setAttribute('aria-invalid', String(!row.blank && row.fields.indexOf(key) > -1))
      input.classList.toggle('long', input.value.length > 5)
      var id = row.code || t('第 ' + (row.index + 1) + ' 行', 'Row ' + (row.index + 1))
      if (pos === 3) label(input, id + t(' 手边有几颗', ' on hand'))
      else if (pos) label(input, id + ' ' + tag(key) + t(' 每份几颗', ' per copy'))
    })
    label(el.querySelector('.remove'), t('删除第 ' + (row.index + 1) + ' 行', 'Remove row ' + (row.index + 1)))
    if (row.blank) return
    if (row.error) {
      part(answer, 'div', reason(row), 'low')
      return
    }
    part(answer, 'span', calculation(row))
    part(answer, 'b', verdict(row) + (row.stop ? ' · ' + copyName(row.stop) : ''),
      row.short ? 'low' : row.have === null ? 'unsure' : '')
  }
  function notes() {
    var words = []
    if (assumed()) words.push(t('假设手边有 19 颗 B11', 'Assuming 19 B11 beads'))
    if (report.pending) {
      var still = report.rows.filter(function (r) { return r.need && r.have === null })
      words.push(still.length === 1 ? still[0].code + t(' 还没数', ' stock unknown')
        : t('还有 ' + still.length + ' 色没数', still.length + ' stock counts missing'))
    }
    if (report.missing && !report.badQty) words.push(t(report.missing + ' 行未算', report.missing + ' incomplete'))
    return words.join(' · ')
  }
  function title(el) {
    text(el, '')
    var row = report.first
    if (report.badQty) return text(el, t('先填要做的份数', 'Check the copies'))
    if (!report.ready) return text(el, t('两张图，一起算', 'Count two patterns'))
    if (report.short > 1) return text(el, t('有 ' + report.short + ' 色要补', report.short + ' colors short'))
    if (row) {
      el.appendChild(document.createTextNode(row.code + ' '))
      part(el, 'strong', t((report.qty[0] > 1 || report.qty[1] > 1 ? '共差 ' : '差 ') + row.short + ' 颗', 'is ' + row.short + ' short'))
    } else if (report.missing) text(el, t('还有用量没核完', 'Check the counts'))
    else if (report.pending) text(el, t('还有库存没数', 'Stock still to count'))
    else if (!report.rows.some(function (r) { return r.need })) text(el, t('这两张都用不到', 'No beads needed'))
    else text(el, t('填过的 ' + report.ready + ' 色都够', 'Enough for the listed colors'))
  }
  function summary() {
    var row = report.first
    title($('headline'))
    text($('beads'), '')
    var info = ''
    if (row) {
      var stop = row.stop
      if (report.short === 1 && row.need <= 28) {
        for (var i = 0; i < row.need; i++) {
          part($('beads'), 'i', '', i >= row.have ? 'deficit' : '')
        }
      }
      if (stop.rank === 1 && stop.copy === 1 && report.short === 1 && row.counts[board.first] > 0 && report.qty[0] === 1 && report.qty[1] === 1) {
        info = t(tag(board.first) + '先用 ' + (row.need - stop.one) + ' 颗，' + tag(stop.job) + '要 ' + stop.one + '，只剩 ' + stop.remaining + '。',
          tag(board.first) + ' uses ' + (row.need - stop.one) + '. ' + tag(stop.job) + ' needs ' + stop.one + ', but you have ' + stop.remaining + ' left.')
      } else {
        info = firstShort(row)
      }
    } else if (!report.ready) {
      info = t('每张做几份？按色号抄一份的颗数，再填手边有多少。', 'How many of each pattern? Enter the counts for one copy, then what you have on hand.')
    } else if (report.missing || report.pending) {
      info = t('图例抄全才能算用量。手边的豆按色号只数一次。', 'Count each color in your box once for both patterns.')
    } else {
      info = t('这里只算你列出的色号，别漏了其他颜色。', 'Only the colors listed here were checked.')
    }
    text($('reason'), info)
    text($('caution'), notes())
  }
  function refresh() {
    report = tally(board)
    columnNames()
    text($('scope'), board.demo
      ? board.modified ? t('示例已改 · 只核已填色号', 'Edited example') : t('示例 · 只核这两色', 'Example · 2 colors only')
      : t('只核已填的色号', 'Listed colors only'))
    text($('reset'), board.demo
      ? t('清空示例，自己填', 'Clear sample')
      : board.modified ? t('清空重填', 'Clear entries') : t('看示例', 'Try sample'))
    $('quantityError').hidden = !report.badQty
    report.order.forEach(function (i) {
      var qty = $('qty' + i)
      var less = qty.previousElementSibling
      var more = qty.nextElementSibling
      label(qty, tag(i) + t(' 做几份', ' copies'))
      label(less, tag(i) + t(' 减一份', ' remove one copy'))
      label(more, tag(i) + t(' 加一份', ' add one copy'))
      qty.setAttribute('aria-invalid', String(!(report.qty[i] > 0)))
      less.disabled = !(report.qty[i] > 1)
      more.disabled = report.qty[i] === Number.MAX_SAFE_INTEGER
    })
    report.rows.forEach(function (row, idx) { rowAnswer($('rows').children[idx], row) })
    summary()
    $('view').disabled = !!(report.badQty || !report.ready || report.missing)
  }
  function list() {
    var paper = $('paper')
    text(paper, '')
    var top = part(paper, 'section', '', 'sheetTop')
    var order = report.order.map(function (i) {
      return tag(i) + ' × ' + report.qty[i]
    }).join(' → ')
    part(top, 'h3', order)
    var row = report.first
    if (row) part(top, 'p', firstShort(row))
    if (notes()) part(top, 'p', notes(), 'fine')
    report.rows.forEach(function (item) {
      if (item.blank) return
      var box = part(paper, 'section', '', 'sheetItem')
      var line = part(box, 'div', '', 'sheetLine')
      part(line, 'strong', item.code)
      part(line, 'b', verdict(item), item.short ? 'low' : item.have === null ? 'unsure' : '')
      part(box, 'p', calculation(item) + (item.have === null ? '' : t(' · 手边 ' + item.have, ' · Have ' + item.have)))
      if (item.stop && (report.short > 1 || report.qty[0] + report.qty[1] > 2)) {
        part(box, 'p', copyName(item.stop) + t('开始不够', ' runs short'))
      }
    })
    var kind = board.demo ? board.modified ? t('示例已改 · ', 'Edited sample · ') : t('示例 · ', 'Example · ') : ''
    part(paper, 'p', kind + t('只核这 ' + report.ready + ' 色，其他用量请按图例补全。', 'Only listed colors checked. Add any missing counts.'), 'sheetEnd')
  }
  function redraw() {
    report = tally(board)
    drawJobs()
    drawRows()
    refresh()
    if (showingList) list()
  }
  function translate() {
    document.documentElement.lang = t('zh-CN', 'en')
    document.title = t('拼豆备料单 · 两张图一起算', 'Bead tally · Two patterns, one stash')
    if (location.protocol === 'file:') $('flipLink').href = '../index.html'
    $('flipLink').search = en ? '?lang=en' : ''
    document.querySelectorAll('[data-en]').forEach(function (el) {
      if (!el.hasAttribute('data-zh')) el.setAttribute('data-zh', el.textContent)
      text(el, el.getAttribute(en ? 'data-en' : 'data-zh'))
    })
    redraw()
  }
  $('language').addEventListener('click', function () {
    hideNotice()
    en = !en
    translate()
    var url = new URL(location.href)
    if (en) url.searchParams.set('lang', 'en')
    else url.searchParams.delete('lang')
    history.replaceState(history.state, '', url.href)
  })
  $('swap').addEventListener('click', function () {
    hideNotice()
    board.first = 1 - board.first
    redraw()
  })
  $('reset').addEventListener('click', function () {
    var load = !board.demo && !board.modified
    if (!load && board.modified) remember(t('已清空', 'Cleared'))
    else hideNotice()
    board = fresh(load)
    redraw()
    if (!load) $('rows').querySelector('.code').focus()
  })
  $('add').addEventListener('click', function () {
    hideNotice()
    board.rows.push(empty())
    board.modified = true
    redraw()
    $('rows').lastElementChild.querySelector('.code').focus()
  })
  $('undo').addEventListener('click', function () {
    if (!undo) return
    board = JSON.parse(undo)
    hideNotice()
    redraw()
  })
  $('view').addEventListener('click', function () {
    if ($('view').disabled) return
    hideNotice()
    scrollPos = window.pageYOffset
    list()
    showingList = true
    $('editor').hidden = true
    $('list').hidden = false
    window.scrollTo(0, 0)
  })
  $('edit').addEventListener('click', function () {
    showingList = false
    $('list').hidden = true
    $('editor').hidden = false
    window.scrollTo(0, scrollPos)
  })
  board = fresh(true)
  translate()
  $('beadExample').hidden = true
  $('beadApp').hidden = false
}())
