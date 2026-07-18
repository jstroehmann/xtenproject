import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
const s3 = new S3Client({});
export const MAX_FILE_SIZE = 25_000_000;
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

type UploadRequest = { name?: unknown; type?: unknown; size?: unknown };

export function validateUploadRequest(body: UploadRequest): { name: string; type: string; size: number } | undefined {
  if (typeof body.name !== 'string' || body.name.length === 0 || body.name.length > 255) return undefined;
  if (typeof body.type !== 'string' || !allowedTypes.has(body.type)) return undefined;
  if (typeof body.size !== 'number' || !Number.isInteger(body.size) || body.size <= 0 || body.size > MAX_FILE_SIZE) return undefined;
  return { name: body.name, type: body.type, size: body.size };
}

export function createObjectKey(name: string, now = new Date(), id = randomUUID()): string {
  const extension = name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  return `uploads/${now.toISOString().slice(0, 10)}/${id}.${extension.slice(0, 10)}`;
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    const body = validateUploadRequest(JSON.parse(event.body ?? '{}') as UploadRequest);
    if (!body) return response(400, { message: 'Choose a JPEG, PNG, WebP, or HEIC photo no larger than 25 MB.' });
    const key = createObjectKey(body.name);
    const command = new PutObjectCommand({ Bucket: process.env.PHOTO_BUCKET!, Key: key, ContentType: body.type });
    return response(200, { uploadUrl: await getSignedUrl(s3, command, { expiresIn: 300 }), key });
  } catch { return response(400, { message: 'Invalid request.' }); }
};
function response(statusCode: number, body: object) {
  return { statusCode, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }, body: JSON.stringify(body) };
}
