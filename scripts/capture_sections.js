#!/usr/bin/env node

const fs = require('fs')
const path = require('path')

function parseArgs(argv) {
    const args = {}
    for (let i = 0; i < argv.length; i += 1) {
        const token = argv[i]
        if (!token.startsWith('--')) continue
        const key = token.slice(2)
        const next = argv[i + 1]
        if (!next || next.startsWith('--')) {
            args[key] = true
            continue
        }
        args[key] = next
        i += 1
    }
    return args
}

function readJson(filePath) {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
}

function mkdirp(dir) {
    fs.mkdirSync(dir, { recursive: true })
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
}

function loadPuppeteer() {
    const candidates = [
        path.join(process.cwd(), 'node_modules', 'puppeteer'),
        path.join(process.cwd(), 'wemedia', 'zhihu', 'node_modules', 'puppeteer'),
        path.join(__dirname, '..', 'node_modules', 'puppeteer'),
        'puppeteer',
    ]

    for (const candidate of candidates) {
        try {
            return require(candidate)
        } catch (_err) {
        }
    }

    throw new Error(
        'Unable to resolve puppeteer. Install it in the working project or a reachable node_modules directory.'
    )
}

function normalizeRel(fromDir, toPath) {
    return path.relative(fromDir, toPath).split(path.sep).join('/')
}

function renderMdLine(alt, relPath) {
    return `![${alt}](${relPath})`
}

function insertMarkdown(targetMd, snippet, insertMode, marker) {
    const original = fs.existsSync(targetMd) ? fs.readFileSync(targetMd, 'utf8') : ''
    let updated = original

    if (insertMode === 'replace-marker') {
        if (!marker) {
            throw new Error('replace-marker mode requires --marker <text>.')
        }
        if (!original.includes(marker)) {
            throw new Error(`Marker not found in target markdown: ${marker}`)
        }
        updated = original.replace(marker, snippet)
    } else if (insertMode === 'append') {
        updated = original.replace(/\s*$/, '') + '\n\n' + snippet.trimEnd() + '\n'
    } else {
        throw new Error(`Unsupported insert mode: ${insertMode}`)
    }

    fs.writeFileSync(targetMd, updated, 'utf8')
}

async function captureShot(page, shot, outDir, mdBaseDir) {
    const type = shot.type || 'selector'
    const outputPath = path.join(outDir, shot.file)
    const alt = shot.alt || path.parse(shot.file).name

    if (type === 'fullPage') {
        await page.evaluate(() => window.scrollTo(0, 0))
        await sleep(shot.waitMs || 900)
        await page.screenshot({
            path: outputPath,
            fullPage: true,
        })
    } else if (type === 'selector') {
        if (!shot.selector) {
            throw new Error(`Selector shot requires selector: ${shot.file}`)
        }
        const el = await page.waitForSelector(shot.selector, { timeout: 120000 })
        await el.evaluate((node, block) => {
            node.scrollIntoView({ behavior: 'instant', block: block || 'center' })
        }, shot.block || 'center')
        await sleep(shot.waitMs || 900)
        await el.screenshot({ path: outputPath })
    } else {
        throw new Error(`Unsupported shot type: ${type}`)
    }

    const rel = normalizeRel(mdBaseDir, outputPath)
    return {
        outputPath,
        mdLine: renderMdLine(alt, rel),
    }
}

async function main() {
    const args = parseArgs(process.argv.slice(2))
    if (!args.url || !args.config || !args['out-dir']) {
        throw new Error(
            'Usage: capture_sections.js --url <url> --config <config.json> --out-dir <dir> [--md-out <file>] [--target-md <file>]'
        )
    }

    const configPath = path.resolve(args.config)
    const outDir = path.resolve(args['out-dir'])
    const mdOut = args['md-out'] ? path.resolve(args['md-out']) : null
    const targetMd = args['target-md'] ? path.resolve(args['target-md']) : null
    const insertMode = args['insert-mode'] || 'append'
    const marker = args.marker || null
    const config = readJson(configPath)
    const puppeteer = loadPuppeteer()

    mkdirp(outDir)
    if (mdOut) mkdirp(path.dirname(mdOut))
    if (targetMd) mkdirp(path.dirname(targetMd))

    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox'],
    })

    try {
        const page = await browser.newPage()
        const viewport = config.viewport || {
            width: 1440,
            height: 2200,
            deviceScaleFactor: 1.5,
        }
        await page.setViewport(viewport)
        await page.goto(args.url, {
            waitUntil: 'networkidle2',
            timeout: 120000,
        })

        await page.evaluate(() => window.scrollTo(0, 0))
        await sleep(config.waitMs || 1200)

        const mdBaseDir = mdOut ? path.dirname(mdOut) : targetMd ? path.dirname(targetMd) : outDir
        const mdLines = []

        for (const shot of config.shots || []) {
            if (!shot.file) {
                throw new Error('Each shot must include file.')
            }
            const result = await captureShot(page, shot, outDir, mdBaseDir)
            console.log('saved', result.outputPath)
            mdLines.push(result.mdLine)
        }

        const snippet = mdLines.join('\n') + (mdLines.length ? '\n' : '')

        if (mdOut) {
            fs.writeFileSync(mdOut, snippet, 'utf8')
            console.log('wrote', mdOut)
        }

        if (targetMd) {
            insertMarkdown(targetMd, snippet, insertMode, marker)
            console.log('updated', targetMd)
        }
    } finally {
        await browser.close()
    }
}

main().catch((err) => {
    console.error(err.message || err)
    process.exit(1)
})
