const { mkdtempSync, writeFileSync, readFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const ts = require('typescript')

const directory = mkdtempSync(path.join(tmpdir(), 'padelcheck-divisions-'))
try {
  const fixtures = path.join(__dirname, '../src/features/club/events')
  const compilerOptions = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
  for (const name of ['division-model', 'match-fixture']) {
    const source = readFileSync(path.join(fixtures, name + '.ts'), 'utf8')
    const output = ts.transpileModule(source, { compilerOptions })
    writeFileSync(path.join(directory, name + '.js'), output.outputText)
  }
  const tests = ['divisions', 'match-fixture'].map(name => path.join(__dirname, '../tests', name + '.test.cjs'))
  const result = spawnSync(process.execPath, ['--test', ...tests], {
    stdio: 'inherit',
    env: {
      ...process.env,
      DIVISIONS_TEST_MODULE: path.join(directory, 'division-model.js'),
      MATCH_FIXTURE_TEST_MODULE: path.join(directory, 'match-fixture.js'),
    },
  })
  if (result.error) throw result.error
  process.exitCode = result.status ?? 1
} finally {
  rmSync(directory, { recursive: true, force: true })
}
