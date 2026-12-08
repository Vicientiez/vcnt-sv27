import express, {RequestHandler} from 'express'
import {readFileSync} from "node:fs";
const router = express.Router()

const packagePath = new URL('../package.json', import.meta.url)
const packageJson = JSON.parse(readFileSync(packagePath, 'utf-8'))

const GET: RequestHandler = async (_, res) =>
{
  res.render('index', { version: packageJson.version })
}

router.get('/', GET)
export default router