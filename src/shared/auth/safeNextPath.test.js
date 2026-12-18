import { safeNextPath } from './safeNextPath.js'

const cases = [
  ['/courses/q-bench', '/courses/q-bench'],
  [' /my-courses ', '/my-courses'],
  ['//evil.com', null],
  ['https://evil.com', null],
  ['http://evil.com/x', null],
  ['courses/x', null],
  [null, null],
  ['', null],
]

let failed = 0
for (const [input, expected] of cases) {
  const got = safeNextPath(input)
  if (got !== expected) {
    console.error(`safeNextPath(${JSON.stringify(input)}) => ${JSON.stringify(got)}, want ${JSON.stringify(expected)}`)
    failed += 1
  }
}
if (failed) process.exit(1)
console.log(`safeNextPath ok (${cases.length})`)
