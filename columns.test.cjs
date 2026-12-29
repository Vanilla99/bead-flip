const test = require('node:test')
const assert = require('node:assert/strict')
const { columnCuts, columnStrips, drawColumns } = require('./columns.js')

function reorder(row, columns, flipped = true) {
  const out = Array.from({ length: row.length })
  for (const { from, to, width } of columnStrips(row.length, columns, flipped)) {
    for (let i = 0; i < width; i++) {
      assert.equal(out[to + i], undefined, 'overlapping strips')
      out[to + i] = row[from + i]
    }
  }
  assert.ok(!out.includes(undefined), 'missing pixels')
  return out
}

test('letter F changes direction while every label stays readable', () => {
  const source = ['B11R07D12...', 'WH .........', 'R07D12......', 'R07.........', 'B11.........']
  const flipped = source.map(row => reorder(row, 4).join(''))
  assert.deepEqual(flipped, ['...D12R07B11', '.........WH ', '......D12R07', '.........R07', '.........B11'])
  assert.deepEqual(flipped.map(row => reorder(row, 4).join('')), source)
})

test('keep source widths, including a half-pixel boundary', () => {
  assert.deepEqual(columnCuts(17, 4), [0, 4, 9, 13, 17])
  assert.equal(reorder('B11.R07..D12.____', 4).join(''), '____D12.R07..B11.')
})

test('each pixel crosses the crop exactly once and keeps its offset', () => {
  for (let width = 1; width <= 95; width++) {
    const input = Array.from({ length: width }, (_, i) => i)
    for (let count = 1; count <= width; count++) {
      const strips = columnStrips(width, count)
      assert.equal(strips.length, count)
      const expected = []
      for (let i = count - 1; i >= 0; i--) {
        expected.push(...input.slice(Math.round(i * width / count), Math.round((i + 1) * width / count)))
      }
      assert.deepEqual(reorder(input, count), expected)
      assert.deepEqual(reorder(input, count, false), input)
    }
  }
})

test('render the selected rectangle without scaling or drawing its margins', () => {
  const calls = []
  const context = { drawImage: (...args) => calls.push(args.slice(1)) }
  const source = { width: 27, height: 20 }
  drawColumns(context, source, { x: 3, y: 2, width: 17, height: 15 }, 4)
  assert.deepEqual(calls, [
    [3, 2, 4, 15, 13, 0, 4, 15],
    [7, 2, 5, 15, 8, 0, 5, 15],
    [12, 2, 4, 15, 4, 0, 4, 15],
    [16, 2, 4, 15, 0, 0, 4, 15]
  ])
  assert.equal(context.imageSmoothingEnabled, false)
  for (const x of [-1, 11, 3.1]) {
    assert.throws(() => drawColumns(context, source, { x, y: 2, width: 17, height: 15 }, 4), RangeError)
  }
})

test('reject invalid sizes, counts and fractions', () => {
  for (const value of [0, -1, NaN, 2.1, Infinity, '4', null, undefined]) {
    assert.throws(() => columnCuts(10, value), RangeError)
    assert.throws(() => columnCuts(value, 1), RangeError)
  }
  assert.throws(() => columnCuts(16, 17), RangeError)
})

test('preserve the key around the crop and clear its old pixels before moving alpha', () => {
  const calls = []
  const context = {
    drawImage: (...args) => calls.push(['draw', ...args.slice(1)]),
    clearRect: (...args) => calls.push(['clear', ...args])
  }
  drawColumns(context, { width: 17, height: 20 }, { x: 2, y: 1, width: 7, height: 15 }, 2, true, true)
  assert.deepEqual(calls, [
    ['draw', 0, 0], ['clear', 2, 1, 7, 15],
    ['draw', 2, 1, 4, 15, 5, 1, 4, 15],
    ['draw', 6, 1, 3, 15, 2, 1, 3, 15]
  ])
})
