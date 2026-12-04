import {Readable} from "stream";
import {bucket} from "./connect";
import {pipeline} from "node:stream/promises";
import {ObjectId} from "mongodb";

type URLType = string | Express.Multer.File

// interface DetailType
// {
//     x: number
//     y: number
//     width: number
//     height: number
//     rotate: number
//     scaleX: number
//     scaleY: number
// }

export enum FileType
{
    Image = "image",
    Video = "video",
    Audio = "audio",
    File = "file",
}

class Storage
{
    private readonly url: URLType
    private readonly collection?: string

    constructor(url: URLType, collection?: string)
    {
        this.url = url
        this.collection = collection
    }

    check = async () =>
    {
        if (!this.url) return undefined
        if (typeof this.url === "string")
        {
            try
            {
                const fileRes = await fetch(this.url)
                const contentType = fileRes.headers.get('content-type')

                if (!contentType) return undefined
                else if (contentType.startsWith('image/')) return FileType.Image
                else if (contentType.startsWith('audio/')) return FileType.Audio
                else if (contentType.startsWith('video/')) return FileType.Video
                else return FileType.File
            }
            catch
            {
                return undefined
            }
        }
        else if (this.url.mimetype)
        {
            if (this.url.mimetype.startsWith('image/')) return FileType.Image
            else if (this.url.mimetype.startsWith('audio/')) return FileType.Audio
            else if (this.url.mimetype.startsWith('video/')) return FileType.Video
            else return FileType.File
        }
        else return undefined
    }

    // public readonly resize = async (detail: DetailType) =>
    // {
    //     if (typeof this.url === "string") return Error.MethodNotAllow
    //     else return await sharp(this.url.buffer).rotate(detail.rotate).flip(detail.scaleY === -1).flop(detail.scaleX === -1).extract({ left: detail.x, top: detail.y, width: detail.width, height: detail.height }).resize({ width: 500, height: 500, fit: 'inside' }).jpeg().toBuffer()
    // }

    public readonly save = async () =>
    {
        if (typeof this.url === "string") return undefined
        const type = await this.check()
        if (type && this.collection)
        {
            try
            {
                const uploadStream = bucket(type, this.collection).openUploadStream(this.url.originalname, { metadata: { contentType: this.url.mimetype }})
                await pipeline(Readable.from([this.url.buffer]), uploadStream)
                return `${ type }/${ this.collection }/${ uploadStream.id.toString() }`
            }
            catch (error)
            {
                return undefined
            }
        }
        else return undefined
    }

    public readonly delete =  async () =>
    {
        if (typeof this.url === "string")
        {
            const split = this.url.split("/")

            const id = split[split.length - 1]
            const collection = split[split.length - 2]
            const type = await this.check()

            if (type) await bucket(type, collection).delete(new ObjectId(id))
        }
    }

}

export default Storage
