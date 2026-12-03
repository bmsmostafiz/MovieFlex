import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  S3Client,
  PutObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { signMediaAccessToken } from './security.ts';
import type { UploadMediaKind } from '../lib/validation.ts';

const LOCAL_UPLOAD_ROOT = path.resolve(process.cwd(), 'data', 'uploads');
const LOCAL_MULTIPART_TMP = path.resolve(process.cwd(), 'data', 'multipart_tmp');

if (!fs.existsSync(LOCAL_UPLOAD_ROOT)) {
  fs.mkdirSync(LOCAL_UPLOAD_ROOT, { recursive: true });
}
if (!fs.existsSync(LOCAL_MULTIPART_TMP)) {
  fs.mkdirSync(LOCAL_MULTIPART_TMP, { recursive: true });
}

export function isR2Configured(): boolean {
  return Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim() &&
      process.env.R2_BUCKET_NAME?.trim()
  );
}

function getR2Client(): S3Client {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID!.trim();
  return new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!.trim(),
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!.trim(),
    },
  });
}

function getBucketName(): string {
  return process.env.R2_BUCKET_NAME!.trim();
}

export function generateStorageKey(kind: UploadMediaKind, originalName: string, ext: string): string {
  const baseName = path
    .basename(originalName, path.extname(originalName))
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48) || 'media';
  const id = crypto.randomUUID().slice(0, 12);
  const folderMap: Record<UploadMediaKind, string> = {
    torrent: 'torrents',
    video: 'videos',
    hls: 'hls',
    poster: 'posters',
    backdrop: 'backdrops',
    thumbnail: 'thumbnails',
    brand: 'brand',
  };
  return `${folderMap[kind]}/${Date.now()}-${id}-${baseName}.${ext}`;
}

export function resolveLocalMediaPath(key: string): string | null {
  const normalizedKey = key.replace(/^\/+/, '');
  if (!normalizedKey || normalizedKey.includes('..')) return null;
  const resolved = path.resolve(LOCAL_UPLOAD_ROOT, normalizedKey);
  if (!resolved.startsWith(LOCAL_UPLOAD_ROOT + path.sep)) {
    return null;
  }
  return resolved;
}

export async function resolvePublicMediaUrl(
  key: string,
  options?: { isPrivateDraft?: boolean }
): Promise<string> {
  if (!key) return '';
  if (key.startsWith('http://') || key.startsWith('https://') || key.startsWith('/src/assets/')) {
    return key;
  }

  const isDraft = options?.isPrivateDraft ?? false;

  if (isR2Configured()) {
    const publicDomain = process.env.R2_PUBLIC_DOMAIN?.trim().replace(/\/+$/, '');
    if (!isDraft && publicDomain) {
      return `${publicDomain}/${key}`;
    }
    const client = getR2Client();
    const command = new GetObjectCommand({
      Bucket: getBucketName(),
      Key: key,
    });
    return await getSignedUrl(client, command, { expiresIn: 3600 });
  }

  const encodedKey = key
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  if (isDraft) {
    const { token, exp } = signMediaAccessToken(key, 3600);
    return `/api/media/${encodedKey}?token=${encodeURIComponent(token)}&exp=${exp}`;
  }
  return `/api/media/${encodedKey}`;
}

export async function createSingleUploadTarget(params: {
  key: string;
  contentType: string;
}): Promise<{ mode: 'r2' | 'local'; uploadUrl: string; key: string }> {
  if (isR2Configured()) {
    const client = getR2Client();
    const command = new PutObjectCommand({
      Bucket: getBucketName(),
      Key: params.key,
      ContentType: params.contentType,
    });
    const uploadUrl = await getSignedUrl(client, command, { expiresIn: 900 });
    return { mode: 'r2', uploadUrl, key: params.key };
  }

  return {
    mode: 'local',
    uploadUrl: `/api/admin/uploads/local-put?key=${encodeURIComponent(params.key)}`,
    key: params.key,
  };
}

export async function initiateMultipart(params: {
  key: string;
  contentType: string;
}): Promise<{ mode: 'r2' | 'local'; uploadId: string; key: string }> {
  if (isR2Configured()) {
    const client = getR2Client();
    const res = await client.send(
      new CreateMultipartUploadCommand({
        Bucket: getBucketName(),
        Key: params.key,
        ContentType: params.contentType,
      })
    );
    if (!res.UploadId) {
      throw new Error('Failed to create R2 multipart upload.');
    }
    return { mode: 'r2', uploadId: res.UploadId, key: params.key };
  }

  const uploadId = crypto.randomUUID();
  const dir = path.resolve(LOCAL_MULTIPART_TMP, uploadId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'meta.json'),
    JSON.stringify({ key: params.key, contentType: params.contentType, createdAt: Date.now() })
  );
  return { mode: 'local', uploadId, key: params.key };
}

export async function createMultipartPartTarget(params: {
  key: string;
  uploadId: string;
  partNumber: number;
}): Promise<{ mode: 'r2' | 'local'; uploadUrl: string }> {
  if (isR2Configured()) {
    const client = getR2Client();
    const command = new UploadPartCommand({
      Bucket: getBucketName(),
      Key: params.key,
      UploadId: params.uploadId,
      PartNumber: params.partNumber,
    });
    const uploadUrl = await getSignedUrl(client, command, { expiresIn: 1800 });
    return { mode: 'r2', uploadUrl };
  }

  return {
    mode: 'local',
    uploadUrl: `/api/admin/uploads/local-part?uploadId=${encodeURIComponent(
      params.uploadId
    )}&partNumber=${params.partNumber}`,
  };
}

export async function completeMultipart(params: {
  key: string;
  uploadId: string;
  parts: Array<{ partNumber: number; etag: string }>;
}): Promise<void> {
  if (isR2Configured()) {
    const client = getR2Client();
    await client.send(
      new CompleteMultipartUploadCommand({
        Bucket: getBucketName(),
        Key: params.key,
        UploadId: params.uploadId,
        MultipartUpload: {
          Parts: params.parts
            .sort((a, b) => a.partNumber - b.partNumber)
            .map((p) => ({ PartNumber: p.partNumber, ETag: p.etag })),
        },
      })
    );
    return;
  }

  const tmpDir = path.resolve(LOCAL_MULTIPART_TMP, path.basename(params.uploadId));
  if (!tmpDir.startsWith(LOCAL_MULTIPART_TMP + path.sep) || !fs.existsSync(tmpDir)) {
    throw new Error('Local multipart upload session not found.');
  }

  const targetPath = resolveLocalMediaPath(params.key);
  if (!targetPath) {
    throw new Error('Invalid storage key.');
  }
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });

  const sorted = [...params.parts].sort((a, b) => a.partNumber - b.partNumber);
  const writeStream = fs.createWriteStream(targetPath);

  await new Promise<void>((resolve, reject) => {
    writeStream.on('error', reject);
    writeStream.on('finish', resolve);

    (async () => {
      for (const part of sorted) {
        const partFile = path.join(tmpDir, `part_${part.partNumber}`);
        if (!fs.existsSync(partFile)) {
          throw new Error(`Missing upload part ${part.partNumber}`);
        }
        const buf = fs.readFileSync(partFile);
        writeStream.write(buf);
      }
      writeStream.end();
    })().catch(reject);
  });

  fs.rmSync(tmpDir, { recursive: true, force: true });
}

export async function abortMultipart(params: { key: string; uploadId: string }): Promise<void> {
  if (isR2Configured()) {
    const client = getR2Client();
    await client.send(
      new AbortMultipartUploadCommand({
        Bucket: getBucketName(),
        Key: params.key,
        UploadId: params.uploadId,
      })
    );
    return;
  }

  const tmpDir = path.resolve(LOCAL_MULTIPART_TMP, path.basename(params.uploadId));
  if (tmpDir.startsWith(LOCAL_MULTIPART_TMP + path.sep) && fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export function writeLocalSingleFile(key: string, buffer: Buffer): void {
  const targetPath = resolveLocalMediaPath(key);
  if (!targetPath) throw new Error('Invalid storage key');
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, buffer);
}

export function writeLocalMultipartChunk(uploadId: string, partNumber: number, buffer: Buffer): string {
  const tmpDir = path.resolve(LOCAL_MULTIPART_TMP, path.basename(uploadId));
  if (!tmpDir.startsWith(LOCAL_MULTIPART_TMP + path.sep) || !fs.existsSync(tmpDir)) {
    throw new Error('Upload session not found');
  }
  const partFile = path.join(tmpDir, `part_${partNumber}`);
  fs.writeFileSync(partFile, buffer);
  return crypto.createHash('md5').update(buffer).digest('hex');
}

export async function deleteStorageObject(key: string): Promise<void> {
  if (!key || key.startsWith('http://') || key.startsWith('https://') || key.startsWith('/src/assets/')) {
    return;
  }
  if (isR2Configured()) {
    try {
      const client = getR2Client();
      await client.send(
        new DeleteObjectCommand({
          Bucket: getBucketName(),
          Key: key,
        })
      );
    } catch (err) {
      console.error('Failed to delete R2 object:', key, err);
    }
    return;
  }

  const localPath = resolveLocalMediaPath(key);
  if (localPath && fs.existsSync(localPath)) {
    try {
      fs.unlinkSync(localPath);
    } catch (err) {
      console.error('Failed to delete local file:', key, err);
    }
  }
}
