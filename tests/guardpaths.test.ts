import { expect, test } from 'claude-code/testing'

import { managerVerdict } from '../hooks/guard'

// 0.6.3: the orchestrator reads MAP.md and HANDOFF.md in the project folder, however the folder is spelled
// (backslashes, case, trailing slash, extended prefix, MSYS "/c/", a profile folder with a ".REAL" suffix).

const BS = String.fromCharCode(92)
const win = (p: string) => p.split('/').join(BS)

const PROJECT = 'C:/Users/studi/Documents/ClaudeCodeProjects/locationsite'
const HOME = 'C:/Users/studi'

const CWDS: Record<string, string> = {
  'forward slashes': PROJECT,
  backslashes: win(PROJECT),
  'lower case': PROJECT.toLowerCase(),
  'trailing backslash': `${win(PROJECT)}${BS}`,
  'trailing slash': `${PROJECT}/`,
  'extended prefix': `${BS}${BS}?${BS}${win(PROJECT)}`,
  'msys form': '/c/Users/studi/Documents/ClaudeCodeProjects/locationsite',
  'profile with .REAL suffix': PROJECT.replace('studi', 'studi.REAL'),
}

const read = (file: string, cwd: string | undefined, home: string | undefined = HOME) =>
  managerVerdict('Read', { file_path: file }, { home, cwd }) === null

for (const [spelling, cwd] of Object.entries(CWDS)) {
  test(`guard: MAP.md and HANDOFF.md are readable with the cwd spelled as ${spelling}`, () => {
    for (const name of ['MAP.md', 'HANDOFF.md']) {
      expect(read(`${PROJECT}/${name}`, cwd)).toBe(true)
      expect(read(win(`${PROJECT}/${name}`), cwd)).toBe(true)
      expect(read(`${PROJECT.replace('studi', 'studi.REAL')}/${name}`, cwd)).toBe(true)
      expect(read(name, cwd)).toBe(true)
    }
  })

  test(`guard: code and look-alikes stay blocked with the cwd spelled as ${spelling}`, () => {
    expect(read(`src${BS}x.ts`, cwd)).toBe(false)
    expect(read(`${PROJECT}/src/x.ts`, cwd)).toBe(false)
    expect(read('notmap.md', cwd)).toBe(false)
    expect(read(`${PROJECT}/notmap.md`, cwd)).toBe(false)
    expect(read(`${PROJECT}/../MAP.md`, cwd)).toBe(false)
    expect(read('C:/Users/studi/Documents/ClaudeCodeProjects/other/MAP.md', cwd)).toBe(false)
    expect(read('C:/Users/other/Documents/ClaudeCodeProjects/locationsite/MAP.md', cwd)).toBe(false)
  })
}

test('guard: with no cwd known, an absolute MAP.md is still refused (nothing to anchor it to)', () => {
  expect(read(`${PROJECT}/MAP.md`, undefined)).toBe(false)
  expect(read('MAP.md', '')).toBe(false)
})
