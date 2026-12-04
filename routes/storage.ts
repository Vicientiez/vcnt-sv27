import express from 'express'
import {bucket} from "../database/main/connect";
import {DataHandler} from "../middlewares";
import middleware from '../middlewares/file'

const router = express.Router()

const GET: DataHandler = async (req, res) =>
{
    const { file } = res.locals
    const { type, folder } = req.params
    res.set('Content-Type', file.metadata?.contentType || 'application/octet-stream')
    bucket(type, folder).openDownloadStream(file._id).pipe(res)
}

router.get('/:id', ...middleware.GET, GET)

export default router
