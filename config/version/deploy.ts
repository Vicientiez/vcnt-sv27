
import { readFileSync, writeFileSync } from 'node:fs'
import { execSync, execFileSync } from 'node:child_process'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'

import colors from 'colors'

// Render configuration
const RENDER_API_KEY = 'rnd_sAtEletcro3AZJgXN4ZgtaT8ttZ5'
const RENDER_SERVICE_ID = 'srv-dc93tlh7lnhs73crcbeg'

const packagePath = new URL('../../package.json', import.meta.url)
const dataPath = new URL('./data.json', import.meta.url)

const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'))
const currentVersion = packageJson.version

const date = new Date()

const baseVersion = [String(date.getFullYear()).slice(-2), date.getMonth() + 1, date.getDate()].join('.')

const version = currentVersion.startsWith(`${ baseVersion }.`) ? Number(currentVersion.split('.').at(-1)) + 1 : currentVersion === baseVersion ? 1 : 0

packageJson.version = version ? `${ baseVersion }.${ version }` : baseVersion

// Wait for Render deployment
const waitForRenderDeploy = async (commitId: string) =>
{
    const headers = { Authorization: `Bearer ${ RENDER_API_KEY }` }

    const endpoint = `https://api.render.com/v1/services/${ RENDER_SERVICE_ID }/deploys`
    const timeout = Date.now() + 15 * 60 * 1000

    let deployId = ''

    console.log('\nĐang chờ Render nhận commit...')

    while (!deployId)
    {
        if (Date.now() > timeout) throw new Error('Timeout: Render chưa nhận commit sau 15 phút')

        const response = await fetch(`${ endpoint }?limit=20`, { headers })

        if (!response.ok) throw new Error(`Render API Error: ${ response.status }`)

        const deploys = await response.json()

        const deploy = deploys.map((item: any) => item.deploy).find((item: any) => item.commit?.id === commitId)

        if (deploy) deployId = deploy.id
        else await new Promise(resolve => setTimeout(resolve, 3000))
    }

    console.log(colors.green('Đã tìm thấy deploy!'))
    console.log('Đang chờ Render hoàn thành...')

    while (true)
    {
        if (Date.now() > timeout) throw new Error('Timeout: Render deploy quá 15 phút')

        const response = await fetch(`${ endpoint }/${ deployId }`, { headers })

        if (!response.ok) throw new Error(`Render API Error: ${ response.status }`)

        const deploy = await response.json()

        if (deploy.status === 'live') return true

        if (['build_failed', 'update_failed', 'pre_deploy_failed', 'canceled'].includes(deploy.status)) throw new Error(`Render deploy failed: ${ deploy.status }`)

        process.stdout.write(`\rRender: ${ deploy.status}   `)

        await new Promise(resolve => setTimeout(resolve, 5000))
    }
}

const rl = createInterface({ input: stdin, output: stdout })
const messages: string[] = []

console.log(`${ colors.bgCyan.black.bold(` ${ packageJson.version } `)} Nhập nội dung bản cập nhật  ${ colors.bgRed.black.bold(' CTRL + C ') } để ${ colors.yellow('huỷ bỏ') }`)

try
{
    while (true)
    {
        const message = await rl.question('> ')
        if (message.length === 0) break
        messages.push(message)
    }

    const description = messages.map(message => `✤ ${ message }`).join('\n')



    writeFileSync(packagePath, JSON.stringify(packageJson, null, 2) + '\n')

    const data = JSON.parse(readFileSync(dataPath, 'utf-8'))

    data.versions.push({ path: packageJson.version, log: messages })

    writeFileSync(dataPath, JSON.stringify(data, null, 2) + '\n')
    execSync('git add .')
    execFileSync('git', ['commit', '-m', `[Version]: ${ packageJson.version }`, '-m', description], { stdio: 'inherit' })

    const commitId = execSync('git rev-parse HEAD', { encoding: 'utf-8' }).trim()

    execSync('git push', { stdio: 'inherit' })

    await waitForRenderDeploy(commitId)

    console.log(colors.bold(`\nProject Console: https://dashboard.render.com/web/srv-dc93tlh7lnhs73crcbeg`))
    console.log(colors.bold('Hosting URL: https://vicientiez.onrender.com\n'))

    console.log(`\n${ colors.bold.bgYellow.black(' UPDATED ') } ${ colors.bold.cyan('[Version]') }: ${ colors.bold.green(packageJson.version) }`)
}
catch (error)
{
    console.log(colors.red('\nĐã huỷ deploy!'))
    console.error(error)
    process.exitCode = 1
}
finally
{
    rl.close()
}
