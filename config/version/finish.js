import {readFileSync} from "node:fs";
import colors from "colors";

const packagePath = new URL('../../package.json', import.meta.url)
const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'))

console.log(colors.bold(`\nProject Console: https://console.firebase.google.com/project/vicientiez/overview`))
console.log(colors.bold('Hosting URL: https://vicientiez.web.app\n'))

console.log(`${ colors.bold.bgYellow.black(' UPDATED ') } ${ colors.bold.cyan('[Version]')}: ${ colors.bold.green(packageJson.version) }`)
