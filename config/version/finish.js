import {readFileSync} from "node:fs";
import colors from "colors";

const packagePath = new URL('../../package.json', import.meta.url)
const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'))

console.log(colors.bold(`\nProject Console: https://dashboard.render.com/web/srv-dc93tlh7lnhs73crcbeg`))
console.log(colors.bold('Hosting URL: https://vicientiez.onrender.com\n'))

console.log(`${ colors.bold.bgYellow.black(' UPDATED ') } ${ colors.bold.cyan('[Version]')}: ${ colors.bold.green(packageJson.version) }`)
