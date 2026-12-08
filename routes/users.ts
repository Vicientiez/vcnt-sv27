import express, {RequestHandler} from 'express'
import User from '../database/collections/users'
// import middleware from '../middlewares/users'
import {DataHandler} from "../middlewares";
import Storage from '../database/main/storage.ts'

const router = express.Router()

const ALL: RequestHandler = async (_, res) =>
{
    const { from, to, sort } = res.locals.query || { }
    const users = await User.find({ from, to, sort })

    console.log({ from, to, sort })
    res.json(users)
}

const ONE: DataHandler<User> = async (_, res) =>
{
    const user = res.locals.data
    res.json(user)
}


const POST: DataHandler<User> = async (req, res) =>
{
    const { name, mail, phone } = res.locals.body
    const { file } = req

    let image

    if (file)
    {
        const storage = new Storage(file)
        image = await storage.save()
    }
    const user = new User({ name, mail, phone, image })

    await user.save()
    // console.log(await sendQR(mail, name, user.id))
    res.json(user)
}

const PATCH: DataHandler<User> = async (req, res) =>
{
    const user = res.locals.data
    const { name, mail, phone } = res.locals.body
    const { file } = req

    user.name = name
    user.mail = mail
    user.phone = phone
    if (file)
    {
        const storage = new Storage(file)
        user.image = await storage.save()
    }

    await user.save()

    res.json(user)
}

const DELETE: DataHandler<User> = async (_, res) =>
{
    const user = res.locals.data
    if (user.image)
    {
        const storage = new Storage(user.image)
        await storage.delete()
    }
    await user.delete()
    res.json(await User.find())
}


router.get('/', ALL)
router.get('/:id', ONE)
router.post('/', POST)
router.patch('/:id', PATCH)
router.delete('/:id', DELETE)

export default router
