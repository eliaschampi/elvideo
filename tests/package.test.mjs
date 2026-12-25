// The package itself: sizes, links, rules, metadata and the installer.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '')
const read = (path) => readFileSync(join(ROOT, path), 'utf8')
const files = readdirSync(ROOT, { recursive: true }).filter((path) => !/^(\.git|node_modules)(\/|$)/.test(path) && statSync(join(ROOT, path)).isFile())
const installed = files.filter(path => path.startsWith('elvideo/') && basename(path) !== '.DS_Store')
const pages = files.filter((path) => path.endsWith('.md'))
const references = files.filter((path) => path.startsWith('elvideo/references/'))
const entry = read('elvideo/SKILL.md')

test('the contract and its references stay inside their budget', () => {
	const size = (path) => statSync(join(ROOT, path)).size
	assert.ok(size('elvideo/SKILL.md') <= 3000, `SKILL.md has ${size('elvideo/SKILL.md')} bytes`)
	assert.ok(size('elvideo/SKILL.md') + size('elvideo/references/guion.md') <= 7000)
	for (const route of ['sound', 'cut', 'delivery']) {
		const bytes = size('elvideo/SKILL.md') + size(`elvideo/references/${route}.md`)
		assert.ok(bytes <= 7500, `${route} route has ${bytes} bytes`)
	}
	const packageBytes = installed.reduce((bytes, path) => bytes + size(path), 0)
	assert.ok(packageBytes <= 264 * 1024, `installed skill has ${packageBytes} bytes`)
	const sizes = references.map(size).sort((one, two) => two - one)
	assert.ok(sizes[0] <= 8500)
	assert.ok(size('elvideo/SKILL.md') + sizes[0] + sizes[1] + sizes[2] <= 20000)
})

test('the metadata is what each agent expects', () => {
	const [, head] = entry.match(/^---\n([\s\S]*?)\n---\n/)
	const field = (name) => head.match(new RegExp(`^${name}: (.*)$`, 'm'))?.[1]
	assert.equal(field('name'), 'elvideo')
	assert.ok(field('description').length > 80 && field('description').length <= 1024 && !field('description').includes(': '))
	const compatibility = head.match(/^  compatibility: "(.+)"$/m)?.[1]
	assert.ok(compatibility?.length <= 500 && compatibility.includes('Node 22'))
	assert.match(head, /^  version: "0\.4\.2"$/m)
	const openai = read('elvideo/agents/openai.yaml')
	const [, short] = openai.match(/^ {2}short_description: "(.*)"$/m)
	assert.ok(short.length >= 25 && short.length <= 64, `${short.length} characters`)
	assert.match(openai, /^ {2}display_name: "elvideo"$/m)
	assert.match(openai, /^ {2}default_prompt: ".*\$elvideo.*"$/m)
})

test('every link of the package leads somewhere, and every reference is opened from the contract', () => {
	const slug = (title) => title.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s/g, '-')
	const headings = (path) => [...read(path).replace(/^```[\s\S]*?^```/gm, '').matchAll(/^#+ (.*)$/gm)].map(([, title]) => slug(title))
	for (const page of pages) {
		for (const [, target] of read(page).replace(/^```[\s\S]*?^```/gm, '').matchAll(/\]\(([^)\s]+)\)|<img src="([^"]+)"/g).map(([all, link, image]) => [all, link ?? image])) {
			if (/^https:\/\//.test(target)) continue
			const [path, heading] = target.split('#')
			const place = path ? relative(ROOT, resolve(ROOT, dirname(page), path)) : page
			assert.ok(existsSync(join(ROOT, place)) && !place.startsWith('..'), `${page}: ${target}`)
			if (page.startsWith('elvideo/')) assert.ok(place.startsWith('elvideo/'), `${page}: ${target} is missing when only the skill is copied`)
			if (heading) assert.ok(headings(place).includes(heading), `${page}: ${target}`)
		}
	}
	for (const path of references) assert.ok(entry.includes(`](references/${basename(path)})`), `${path} is never opened`)
})

test('rules are defined once, in order, and nobody cites one that does not exist', () => {
	const defined = [...entry.matchAll(/\*\*[^*]*?\b(F\d+)\b[^*]*?\*\*/g)].map(([, id]) => id).sort((one, two) => one.slice(1) - two.slice(1))
	assert.deepEqual(defined, defined.map((_, index) => `F${index + 1}`))
	assert.match(read('README.md'), new RegExp(`\`F1\`–\`F${defined.length}\``))
	for (const page of pages) for (const [, id] of read(page).matchAll(/\((F\d+)\)/g)) assert.ok(defined.includes(id), `${page}: ${id}`)
})

test('what the references promise exists in the stage', () => {
	const stage = read('elvideo/assets/stage.js') + read('elvideo/assets/solid.js')
	const text = references.map(read).join('\n')
	for (const name of new Set([...text.matchAll(/\bdata-([a-z]+)/g)].map(([, found]) => found))) assert.match(stage, new RegExp(`data-${name}\\b|dataset\\.${name}\\b|[{,] ${name}\\b[^\\n]*= element\\.dataset`), `data-${name}`)
	const sounds = Object.keys(Function(`return ({${stage.match(/const SOUNDS = \{([\s\S]*?)\n\t\}/)[1]}})`)())
	const [, promised] = text.match(/The made sounds are (.*?)\. They/)
	assert.deepEqual([...promised.matchAll(/`(\w+)`/g)].map(([, name]) => name), sounds)
	for (const [, name] of text.matchAll(/stage\.(\w+)\(/g)) assert.match(stage, new RegExp(`\\n\\t\\t${name}[(,]`), `stage.${name}`)
})

test('nothing of somebody\'s computer travels in the package', () => {
	for (const path of files) {
		assert.ok(!/^elvideo\/(?:.*\/)?(?:\.env(?:\..*)?|env)$/.test(path), `private configuration in ${path}`)
		if (installed.includes(path)) {
			assert.ok(!/(?:AIza|AQ\.)[A-Za-z0-9_-]{30,}/.test(read(path)), `possible Google key in ${path}`)
		}
		assert.ok(!/\.(mp4|mov|wav|m4a|mp3)$/i.test(path) || execFileSync('git', ['-C', ROOT, 'check-ignore', path], { encoding: 'utf8' }), `${path} is a recording`)
		if (['.md', '.mjs', '.js', '.html', '.swift', '.yaml', '.yml', '.sh'].includes(extname(path))) assert.doesNotMatch(read(path), /\/Users\/\w|\/home\/\w+\/|[\w.]+@(gmail|outlook|hotmail)\./, path)
	}
})

test('the installer links once and never replaces what is there', async (suite) => {
	const base = mkdtempSync(join(tmpdir(), 'elvideo install '))
	after(() => rmSync(base, { recursive: true, force: true }))
	const install = (...args) => spawnSync('bash', [join(ROOT, 'install.sh'), ...args], { encoding: 'utf8', env: { ...process.env, HOME: base, CODEX_HOME: '', XDG_CONFIG_HOME: '' } })
	const link = (folder) => join(base, folder, 'elvideo')
	assert.equal(install().status, 0)
	for (const folder of ['.claude/skills', '.codex/skills']) assert.equal(realpathSync(link(folder)), realpathSync(join(ROOT, 'elvideo')))
	assert.match(install().stdout, /unchanged/)
	assert.equal(existsSync(link('.gemini/skills')), false)
	assert.equal(install('--gemini', '--opencode').status, 0)
	for (const folder of ['.gemini/skills', '.config/opencode/skills']) assert.ok(existsSync(link(folder)), folder)

	mkdirSync(join(base, 'file'))
	writeFileSync(link('file'), 'mine')
	mkdirSync(join(base, 'dangling'))
	symlinkSync(join(base, 'nowhere'), link('dangling'))
	for (const folder of ['file', 'dangling']) assert.equal(install('--target', join(base, folder)).status, 1, folder)
	assert.equal(readFileSync(link('file'), 'utf8'), 'mine')
	assert.equal(readlinkSync(link('dangling')), join(base, 'nowhere'))
	assert.ok(lstatSync(link('dangling')).isSymbolicLink())
	for (const [args, status] of [[['--help'], 0], [['--unknown'], 2], [['--target'], 2], [['--target', ''], 2], [['--target', join(base, 'x'), '--gemini'], 2], [['--help', '--gemini'], 2]]) assert.equal(install(...args).status, status, args.join(' '))
	assert.equal(existsSync(join(base, 'x')), false)
})
