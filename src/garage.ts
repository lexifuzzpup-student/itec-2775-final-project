import { S3Client } from "bun";
import { env } from "lightweight-bun-env";

export const garage = new S3Client({
    accessKeyId: env.orFile.string("GARAGE_ACCESS_KEY_ID"),
    secretAccessKey: env.orFile.string("GARAGE_ACCESS_KEY"),
    bucket: env.orFile.string("GARAGE_BUCKET"),
    endpoint: env.orFile.string("GARAGE_ENDPOINT"),
    region: env.orFile.string("GARAGE_REGION")
});