import { validateUploadMetadata, type UploadMediaKind } from './validation.ts';

export interface UploadProgress {
  percent: number;
  uploadedBytes: number;
  totalBytes: number;
  phase: 'signing' | 'uploading' | 'completing' | 'ready' | 'failed';
  message?: string;
}

const MULTIPART_THRESHOLD = 8 * 1024 * 1024; // 8 MB
const CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB per part

async function uploadChunkWithRetry(
  url: string,
  blob: Blob,
  contentType: string,
  mode: 'r2' | 'local',
  adminToken: string | null,
  onProgress: (loaded: number) => void,
  maxRetries = 3
): Promise<string> {
  let attempt = 0;
  while (attempt < maxRetries) {
    attempt += 1;
    try {
      const etag = await new Promise<string>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', url, true);
        if (mode === 'local' && adminToken) {
          xhr.setRequestHeader('Authorization', `Bearer ${adminToken}`);
        }
        if (contentType) {
          xhr.setRequestHeader('Content-Type', contentType);
        }
        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            onProgress(evt.loaded);
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            let headerEtag = xhr.getResponseHeader('ETag') || '';
            if (!headerEtag && mode === 'local') {
              try {
                const parsed = JSON.parse(xhr.responseText);
                headerEtag = parsed.etag || '';
              } catch {
                // ignore
              }
            }
            resolve(headerEtag.replace(/"/g, '') || `part-${Date.now()}`);
          } else {
            reject(new Error(`Upload failed with HTTP ${xhr.status}`));
          }
        };
        xhr.onerror = () => reject(new Error('Network error during file upload'));
        xhr.send(blob);
      });
      return etag;
    } catch (err) {
      if (attempt >= maxRetries) throw err;
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  throw new Error('Upload retry limit exceeded');
}

export async function uploadMediaFile(params: {
  file: File;
  kind: UploadMediaKind;
  adminToken: string | null;
  onProgress: (progress: UploadProgress) => void;
  signal?: AbortSignal;
}): Promise<{ key: string }> {
  const { file, kind, adminToken, onProgress, signal } = params;
  const check = validateUploadMetadata({
    kind,
    filename: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
  });

  if (check.valid === false) {
    onProgress({
      percent: 0,
      uploadedBytes: 0,
      totalBytes: file.size,
      phase: 'failed',
      message: check.error,
    });
    throw new Error(check.error);
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (adminToken) {
    headers.Authorization = `Bearer ${adminToken}`;
  }

  onProgress({
    percent: 0,
    uploadedBytes: 0,
    totalBytes: file.size,
    phase: 'signing',
    message: 'Requesting secure upload signature…',
  });

  // Single-request upload for images or small videos <= 8 MB
  if (file.size <= MULTIPART_THRESHOLD) {
    const signRes = await fetch('/api/admin/uploads/sign-single', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        kind,
        filename: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
      }),
      signal,
    });
    const signData = await signRes.json();
    if (!signRes.ok) {
      throw new Error(signData.error || 'Failed to sign upload.');
    }

    onProgress({
      percent: 5,
      uploadedBytes: 0,
      totalBytes: file.size,
      phase: 'uploading',
      message: 'Uploading file…',
    });

    await uploadChunkWithRetry(
      signData.uploadUrl,
      file,
      file.type || 'application/octet-stream',
      signData.mode,
      adminToken,
      (loaded) => {
        onProgress({
          percent: Math.min(99, Math.round((loaded / file.size) * 100)),
          uploadedBytes: loaded,
          totalBytes: file.size,
          phase: 'uploading',
        });
      }
    );

    onProgress({
      percent: 100,
      uploadedBytes: file.size,
      totalBytes: file.size,
      phase: 'ready',
      message: 'Upload complete',
    });
    return { key: signData.key };
  }

  // Multipart upload for large video files (> 8 MB)
  const initRes = await fetch('/api/admin/uploads/initiate', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      kind,
      filename: file.name,
      mimeType: file.type || 'video/mp4',
      sizeBytes: file.size,
    }),
    signal,
  });
  const initData = await initRes.json();
  if (!initRes.ok) {
    throw new Error(initData.error || 'Failed to initiate multipart upload.');
  }

  const { uploadId, key, mode } = initData as {
    uploadId: string;
    key: string;
    mode: 'r2' | 'local';
  };

  const totalParts = Math.ceil(file.size / CHUNK_SIZE);
  const completedParts: Array<{ partNumber: number; etag: string }> = [];
  let completedBytes = 0;

  try {
    for (let partNumber = 1; partNumber <= totalParts; partNumber += 1) {
      if (signal?.aborted) {
        throw new Error('Upload cancelled by administrator.');
      }
      const start = (partNumber - 1) * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, file.size);
      const chunk = file.slice(start, end);

      const partUrlRes = await fetch('/api/admin/uploads/part-url', {
        method: 'POST',
        headers,
        body: JSON.stringify({ key, uploadId, partNumber }),
        signal,
      });
      const partUrlData = await partUrlRes.json();
      if (!partUrlRes.ok) {
        throw new Error(partUrlData.error || `Failed to sign part ${partNumber}`);
      }

      const etag = await uploadChunkWithRetry(
        partUrlData.uploadUrl,
        chunk,
        'application/octet-stream',
        mode,
        adminToken,
        (chunkLoaded) => {
          const totalLoaded = completedBytes + chunkLoaded;
          onProgress({
            percent: Math.min(96, Math.round((totalLoaded / file.size) * 100)),
            uploadedBytes: totalLoaded,
            totalBytes: file.size,
            phase: 'uploading',
            message: `Uploading part ${partNumber} of ${totalParts}…`,
          });
        }
      );

      completedBytes += chunk.size;
      completedParts.push({ partNumber, etag });
    }

    onProgress({
      percent: 98,
      uploadedBytes: file.size,
      totalBytes: file.size,
      phase: 'completing',
      message: 'Finalizing storage object…',
    });

    const completeRes = await fetch('/api/admin/uploads/complete', {
      method: 'POST',
      headers,
      body: JSON.stringify({ key, uploadId, parts: completedParts }),
    });
    const completeData = await completeRes.json();
    if (!completeRes.ok) {
      throw new Error(completeData.error || 'Failed to finalize multipart upload.');
    }

    onProgress({
      percent: 100,
      uploadedBytes: file.size,
      totalBytes: file.size,
      phase: 'ready',
      message: 'Video uploaded and ready',
    });
    return { key };
  } catch (err) {
    await fetch('/api/admin/uploads/abort', {
      method: 'POST',
      headers,
      body: JSON.stringify({ key, uploadId }),
    }).catch(() => {});
    throw err;
  }
}
