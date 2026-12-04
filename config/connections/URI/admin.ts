import {URIType} from "./index";
import 'dotenv/config'

const path = process.env.ADMIN_DOMAIN
const port = '5114'

const output: URIType = { path, port }
export default output