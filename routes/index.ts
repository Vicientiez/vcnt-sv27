import express, {RequestHandler} from 'express'
import version from '../config/version/index.json' with { type: 'json' }

const router = express.Router()

const GET: RequestHandler = async (_, res) =>
{
  res.render('index', version)
}

router.get('/', GET)
export default router