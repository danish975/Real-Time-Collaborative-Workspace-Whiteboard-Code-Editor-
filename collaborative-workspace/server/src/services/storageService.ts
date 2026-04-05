import fs from 'fs';
import path from 'path';
import { env } from '../config/env';
import { getS3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '../config/s3';

export interface StorageProvider {
  upload(key: string, data: Buffer, contentType?: string): Promise<string>;
  download(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}

// ============================================
// Local Filesystem Storage (Development)
// ============================================
class LocalStorageProvider implements StorageProvider {
  private basePath: string;

  constructor() {
    this.basePath = path.resolve(env.LOCAL_STORAGE_PATH);
    if (!fs.existsSync(this.basePath)) {
      fs.mkdirSync(this.basePath, { recursive: true });
    }
  }

  async upload(key: string, data: Buffer): Promise<string> {
    const filePath = path.join(this.basePath, key);
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, data);
    return key;
  }

  async download(key: string): Promise<Buffer> {
    const filePath = path.join(this.basePath, key);
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${key}`);
    }
    return fs.readFileSync(filePath);
  }

  async delete(key: string): Promise<void> {
    const filePath = path.join(this.basePath, key);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

// ============================================
// AWS S3 Storage (Production)
// ============================================
class S3StorageProvider implements StorageProvider {
  async upload(key: string, data: Buffer, contentType = 'application/octet-stream'): Promise<string> {
    const client = getS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: env.AWS_S3_BUCKET!,
        Key: key,
        Body: data,
        ContentType: contentType,
      })
    );
    return key;
  }

  async download(key: string): Promise<Buffer> {
    const client = getS3Client();
    const response = await client.send(
      new GetObjectCommand({
        Bucket: env.AWS_S3_BUCKET!,
        Key: key,
      })
    );

    const stream = response.Body as NodeJS.ReadableStream;
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }

  async delete(key: string): Promise<void> {
    const client = getS3Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: env.AWS_S3_BUCKET!,
        Key: key,
      })
    );
  }
}

// ============================================
// Storage Factory
// ============================================
let storageInstance: StorageProvider | null = null;

export function getStorage(): StorageProvider {
  if (!storageInstance) {
    if (env.STORAGE_PROVIDER === 's3') {
      storageInstance = new S3StorageProvider();
      console.log('📦 Using AWS S3 storage');
    } else {
      storageInstance = new LocalStorageProvider();
      console.log('📦 Using local filesystem storage');
    }
  }
  return storageInstance;
}
