
import { readFileSync, writeFileSync } from 'node:fs'
import { execSync, execFileSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'

import colors from 'colors'

type RenderDeploy = {
    deploy: {
        id: string
        commit?: {
            id?: string
        }
        status: string
    }
}

const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']

let frame = 0

// Render configuration
const RENDER_SERVICE_ID = 'srv-dc93tlh7lnhs73crcbeg'
const RENDER_API_KEY = 'rnd_sAtEletcro3AZJgXN4ZgtaT8ttZ5'

const packagePath = new URL('../../package.json', import.meta.url)
const dataPath = new URL('./data.json', import.meta.url)

const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'))
const currentVersion = packageJson.version

const date = new Date()

const baseVersion = [
    String(date.getFullYear()).slice(-2),
    date.getMonth() + 1,
    date.getDate()
].join('.')

const version = currentVersion.startsWith(`${ baseVersion }.`)
    ? Number(currentVersion.split('.').at(-1)) + 1
    : currentVersion === baseVersion ? 1 : 0

packageJson.version = version
    ? `${ baseVersion }.${ version }`
    : baseVersion

// Terminal helpers
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

const log =
{
    title: (message: string) => console.log(colors.bold.cyan(message)),
    info: (message: string) => console.log(colors.gray(`  ${ message }`)),
    step: (message: string) => console.log(`${ colors.bold.blue('  ◆') } ${ colors.bold(message) }`),
    success: (message: string) => console.log(`${ colors.bold.green('  ✔') } ${ colors.green(message) }`),
    warning: (message: string) => console.log(`${ colors.bold.yellow('  !') } ${ colors.yellow(message) }`),
    error: (message: string) => console.log(`${ colors.bold.red('  ✖') } ${ colors.red(message) }`),
    divider: () => console.log(colors.gray('  ' + '─'.repeat(48))),
    badge: (message: string) => console.log(colors.bold.bgCyan.black(` ${ message } `))
}

// Wait for Render deployment
const waitForRenderDeploy = async (commitId: string) =>
{
    const headers = { Authorization: `Bearer ${ RENDER_API_KEY }` }

    const endpoint = `https://api.render.com/v1/services/${ RENDER_SERVICE_ID }/deploys`
    const timeout = Date.now() + 15 * 60 * 1000

    let deployId = ''

    log.step('Render Deployment')
    const deploymentSpinner = setInterval(() =>
    {
        stdout.write( colors.yellow(`\r  ${ frames[frame++ % frames.length] } Waiting for deployment`))
    }, 100)

    try
    {
        while (true)
        {
            const response = await fetch(endpoint, { headers })
            if (!response.ok) throw new Error(`Render API Error: ${ response.status }`)

            const deploys = await response.json()
            const found = deploys.find((item: RenderDeploy) => item.deploy.commit?.id === commitId)

            if (found)
            {
                deployId = found.deploy.id
                break
            }

            if (Date.now() > timeout)
                throw new Error('Render deployment timed out')

            await sleep(2000)
        }
    }
    finally
    {
        clearInterval(deploymentSpinner)
        stdout.write('\r\x1B[2K')
    }

    log.success('Deployment detected!')
    log.info(`Deploy ID: ${ deployId }`)

    log.info('Waiting for deployment to finish...')

    const startTime = Date.now()


    let status = 'unknown'

    const deployingSpinner = setInterval(() =>
    {
        const elapsed = Math.floor((Date.now() - startTime) / 1000)
        const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0')
        const seconds = String(elapsed % 60).padStart(2, '0')

        const statusText: Record<string, string> =
        {
            created: 'Initializing',
            queued: 'Waiting in queue',
            build_in_progress: 'Building',
            update_in_progress: 'Updating',
            pre_deploy_in_progress: 'Preparing deployment',
            live: 'Completed',
            build_failed: 'Build failed',
            update_failed: 'Update failed',
            pre_deploy_failed: 'Pre-deployment failed',
            canceled: 'Canceled'
        }
        stdout.write(`\r  ${ colors.yellow(frames[frame++ % frames.length]) } ${ colors.yellow('Deploying') } ${ colors.gray.bold(`(${ minutes }:${ seconds }): `) } ${ colors.bold(statusText[status] || status) }`)
    }, 100)

    try
    {
        while (true)
        {
            const response = await fetch(`${ endpoint }/${ deployId }`, { headers })
            if (!response.ok) throw new Error(`Render API Error: ${ response.status }`)

            const deploy = await response.json()
            status = deploy.status

            if (status === 'live')
            {
                clearInterval(deployingSpinner)
                stdout.write('\r\x1B[2K')
                log.success('Deploying complete!')
                return true
            }

            if (['build_failed', 'update_failed', 'pre_deploy_failed', 'canceled'].includes(status))
                throw new Error(`Render deployment failed: ${ status }`)

            await sleep(2000)
        }
    }
    finally
    {
        clearInterval(deployingSpinner)
        stdout.write('\r\x1B[2K')
    }
}

// Main
const rl = createInterface({ input: stdin, output: stdout })
const messages: string[] = []

console.clear()

console.log()
log.badge(' PROJECT DEPLOYMENT ')
log.title(`  Version ${ packageJson.version }`)
log.info('Release Manager')
log.divider()

console.log(colors.bold('  Enter update description:'))
log.info('Press Enter on an empty line to finish.')
console.log()

try
{
    while (true)
    {
        const message = await rl.question(colors.cyan('  ◆ '))
        if (message.length === 0) break
        messages.push(message)
    }


    const description = messages.map(message => `✤ ${ message }`).join('\n')

    log.divider()
    log.step('Updating project files')

    writeFileSync(packagePath, JSON.stringify(packageJson, null, 2) + '\n')

    const data = JSON.parse(readFileSync(dataPath, 'utf-8'))

    data.versions.push({ path: packageJson.version, log: messages })

    writeFileSync(dataPath, JSON.stringify(data, null, 2) + '\n')

    log.success('package.json updated')
    log.success('data.json updated')

    log.divider()
    log.step('Git Operations')

    execSync('git add .')

    execFileSync('git', ['commit', '-m', `[Version]: ${ packageJson.version }`, '-m', description], { stdio: 'inherit' })

    const commitId = execSync('git rev-parse HEAD', { encoding: 'utf-8' }).trim()

    log.success(`Commit created: ${ commitId.slice(0, 8) }`)

    execSync('git push', { stdio: 'inherit' })

    log.success('Changes pushed to GitHub')

    log.divider()

    await waitForRenderDeploy(commitId)

    log.divider()

    console.log()
    log.badge(' DEPLOYMENT SUCCESS ')
    console.log()

    console.log(`${ colors.bold('Project Console:')} https://dashboard.render.com/web/${ RENDER_SERVICE_ID }`)
    console.log(`${ colors.bold('Hosting URL:')} https://vicientiez.onrender.com`)
    console.log()

    log.success(`Version: ${ colors.bgGreen.black.bold(`${ packageJson.version }`)} `)
    log.success(`Server: ${ colors.bgGreen.black.bold(' ONLINE ')}`)

   
}
catch (error)
{
    console.log()
    log.badge(' DEPLOYMENT FAILED ')
    console.log()

    log.error(error instanceof Error ? error.message : String(error))

    console.log()
    log.warning('Please check the logs and try again.')
    console.log()

    process.exitCode = 1
}
finally
{
    rl.close()
}
