import {readFileSync, writeFileSync} from 'node:fs'
import {execSync} from "node:child_process";

const packagePath = new URL('../../package.json', import.meta.url)
const indexPath = new URL('./index.json', import.meta.url)
const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'))

const date = new Date()

const baseVersion = [String(date.getFullYear()).slice(-2), date.getMonth() + 1, date.getDate()].join('.')
const currentVersion = packageJson.version
const version = currentVersion.startsWith(`${ baseVersion }.`) ? Number(currentVersion.split('.').at(-1)) + 1: currentVersion === baseVersion ? 1 : 0

packageJson.version = version ? `${ baseVersion }.${ version }`: baseVersion

writeFileSync(packagePath, JSON.stringify(packageJson, null, 2) + '\n')
writeFileSync(indexPath, JSON.stringify({ version: packageJson.version }, null, 2) + '\n')

execSync(`git add .`)
execSync(`git commit -m "[Version]: ${ packageJson.version }"`, { stdio: 'inherit' })
execSync('git push', { stdio: 'inherit' })