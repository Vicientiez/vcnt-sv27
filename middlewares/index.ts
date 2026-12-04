import {Request, RequestHandler} from "express"
import {Error} from "../config/connections/response"
import Database, {DatabaseClass} from "../database/main/index"
import Authentication from '../database/collections/authentication'
import User from '../database/collections/users'
import {GridFSFile, ObjectId} from "mongodb";
import {bucket} from "../database/main/connect.ts";
import multer from 'multer'
import {FileType} from "../database/main/storage.ts";

type FetchCookiesType = (request: Request) => Promise<Authentication | undefined>
type FindType = (id: string) => Promise<User | undefined>
type ExistType = (by: string) => RequestHandler
type GetDataType = <T extends Database>(Source: DatabaseClass<T>) => DataHandler<T>

export type DataHandler<T extends Database = any> = RequestHandler<{ id: string, folder: string, type: FileType }, any, any, any, {
    data: T,
    body: T,
    sign: Authentication,
    account: User,
    file: GridFSFile,
    upload: Express.Multer.File
}>

export const upload = multer({storage: multer.memoryStorage()})
const exist: ExistType = by => (req, _, next) =>
{
    next(req.params[by] !== null && req.params[by] !== undefined ? null : Error.MissingFields(by))
}

class Account
{
    private static readonly find: FindType = async id => (await User.find({ filter: { _id: id }}))[0]

    private static readonly fetchCookies: DataHandler = async (_, res, next) =>
    {
        if (res.locals.account) next()
        else
        {
            const id = res.locals.sign.user
            const result = await Account.find(id)

            if (result) res.locals.account = result
            next(result ? null : Error.NotFound({ id }))
        }
    }

    public get byCookies()
    {
        return [Cookies.check, Account.fetchCookies]
    }
}

class Data
{
    private static readonly fetch: GetDataType = Source => async (req, res, next) =>
    {
        const _id = req.params.id
        const result = (await Source.find({ filter: { _id } }))[0]
        res.locals.data = result
        next(result ? null : Error.NotFound({ _id: req.params.id }))
    }

    public readonly byID = <T extends Database>(Source: DatabaseClass<T>) => [exist('id'), Data.fetch(Source)]
}

class File
{
    private static readonly fetch: DataHandler = async (req, res, next) =>
    {
        try
        {
            const { id, type, folder } = req.params

            const files = await bucket(type, folder).find({ _id: new ObjectId(id) }).toArray()
            if (!files.length) next(Error.NotFound({ file: id }))
            else
            {
                res.locals.file = files[0]
                next()
            }
        }
        catch (error)
        {
            next(Error.NotFound({ file: req.params.id }))
        }
    }
    public readonly byID = () => [exist('id'), File.fetch]
}

class Cookies
{
    private static readonly fetch: FetchCookiesType = async req =>
    {
        const { token } = req.cookies

        if (token)
        {
            const authentication = (await Authentication.find({ filter: { _id: token } }))[0]
            if (authentication) return authentication
            else return undefined
        }
        else return undefined
    }

    public static readonly check: DataHandler = async (req, res, next) =>
    {
        if (res.locals.sign) next()
        else
        {
            const sign = await Cookies.fetch(req)

            if (sign)
            {
                res.locals.sign = sign
                next()
            }
            else next(Error.Authentication)
        }
    }
}

export class Get
{
    public static readonly Data = new Data()
    public static readonly User = new Account()
    public static readonly File = new File()

}
