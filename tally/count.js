// One shared stock count per colour. Empty fields mean “not counted yet”.
(function (root) {
  'use strict'
  function clean(value) {
    return String(value == null ? '' : value).normalize('NFKC').trim()
  }

  function number(value) {
    var text = clean(value)
    if (!text) return null
    if (!/^[0-9]+$/.test(text)) return NaN
    var result = Number(text)
    return Number.isSafeInteger(result) ? result : NaN
  }

  function tally(plan) {
    var order = [plan.first, 1 - plan.first]
    var qty = plan.jobs.map(function (job) { return number(job.qty) })
    var codes = new Map()
    var result = { order: order, qty: qty, rows: [], ready: 0, missing: 0, short: 0, pending: 0, first: null }
    result.badQty = qty.some(function (n) { return !(n > 0) })
    var keys = plan.rows.map(function (row) {
      var code = clean(row.code).toUpperCase()
      if (code) codes.set(code, (codes.get(code) || 0) + 1)
      return code
    })

    result.rows = plan.rows.map(function (input, index) {
      var code = keys[index]
      var counts = input.counts.map(number)
      var have = number(input.have)
      var row = { code: code, counts: counts, have: have, index: index, error: '', fields: [] }
      function fail(error, fields) {
        row.error = error
        row.fields = fields
        result.missing++
        return row
      }
      if (!code && counts[0] === null && counts[1] === null && have === null) {
        row.blank = true
        return row
      }
      if (!code) return fail('code', ['code'])
      if (codes.get(code) > 1) return fail('duplicate', ['code'])
      var invalid = []
      var missing = []
      counts.forEach(function (n, i) {
        if (n === null) missing.push(i)
        else if (Number.isNaN(n)) invalid.push(i)
      })
      if (Number.isNaN(have)) invalid.push('have')
      if (invalid.length) return fail('number', invalid)
      if (missing.length) return fail('count', missing)
      if (result.badQty) return fail('qty', [])
      var need = counts[0] * qty[0] + counts[1] * qty[1]
      if (!Number.isSafeInteger(need)) return fail('limit', [0, 1])
      row.need = need
      result.ready++
      if (need === 0) return row
      if (have === null) {
        result.pending++
        return row
      }
      row.short = Math.max(need - have, 0)
      if (!row.short) return row
      result.short++
      var left = have
      for (var rank = 0; rank < order.length; rank++) {
        var job = order[rank]
        var one = counts[job]
        var batch = one * qty[job]
        if (left < batch) {
          var copy = Math.floor(left / one) + 1
          row.stop = { job: job, rank: rank, copy: copy, remaining: left % one, one: one }
          var first = result.first
          if (!first || rank < first.stop.rank || (rank === first.stop.rank && copy < first.stop.copy)) {
            result.first = row
          }
          break
        }
        left -= batch
      }
      return row
    })
    return result
  }

  root.BeadCount = { number: number, tally: tally }
}(this))
