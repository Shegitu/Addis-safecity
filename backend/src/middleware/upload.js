import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileTypeFromFile } from 'file-type';
import { env } from '../config/env.js';
import { ApiError } from '../utils/helpers.js';

export const uploadRoot = path.resolve(env.UPLOAD_DIR);
const tmpDir = path.join(uploadRoot, 'tmp');
fs.mkdirSync(tmpDir, { recursive: true });

const IMAGE = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO = ['video/mp4', 'video/webm', 'video/quicktime'];
// MediaRecorder output is often detected as a video container; accept those for audio notes
const AUDIO = ['audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/x-wav', 'video/webm', 'video/mp4', 'application/ogg'];

const RULES = {
  images: { claimed: 'image/', allowed: IMAGE, maxMB: env.MAX_IMAGE_MB, kind: 'IMAGE' },
  videos: { claimed: 'video/', allowed: VIDEO, maxMB: env.MAX_VIDEO_MB, kind: 'VIDEO' },
  audio: { claimed: 'audio/', allowed: AUDIO, maxMB: env.MAX_AUDIO_MB, kind: 'AUDIO', alsoClaimed: ['video/'] },
  evidence: { claimed: ['image/', 'video/'], allowed: [...IMAGE, ...VIDEO], maxMB: env.MAX_VIDEO_MB, kind: null },
};

const maxBytes = Math.max(env.MAX_IMAGE_MB, env.MAX_VIDEO_MB, env.MAX_AUDIO_MB) * 1024 * 1024;

const upload = multer({
  storage: multer.diskStorage({
    destination: tmpDir,
    filename: (_req, _file, cb) => cb(null, crypto.randomUUID()), // never trust the client file name
  }),
  limits: { fileSize: maxBytes, files: 12, fields: 40, fieldSize: 20_000 },
  fileFilter: (_req, file, cb) => {
    const rule = RULES[file.fieldname];
    if (!rule) return cb(new ApiError(400, `Unexpected file field: ${file.fieldname}`, 'UPLOAD_ERROR'));
    const claimed = [].concat(rule.claimed, rule.alsoClaimed || []);
    if (!claimed.some((p) => file.mimetype.startsWith(p))) {
      return cb(new ApiError(400, `Unsupported file type for ${file.fieldname}`, 'UPLOAD_ERROR'));
    }
    cb(null, true);
  },
});

const cleanup = (files) => files.forEach((f) => fs.promises.unlink(f.path).catch(() => {}));

// Verifies real file type from magic bytes, enforces per-type size limits, moves to final storage
async function verifyUploads(req, _res, next) {
  const files = Object.values(req.files || {}).flat();
  try {
    const month = new Date().toISOString().slice(0, 7);
    const dir = path.join(uploadRoot, 'media', month);
    await fs.promises.mkdir(dir, { recursive: true });

    for (const f of files) {
      const rule = RULES[f.fieldname];
      const type = await fileTypeFromFile(f.path);
      if (!type || !rule.allowed.includes(type.mime)) {
        throw new ApiError(400, `"${f.originalname}" is not a supported ${f.fieldname} file.`, 'UPLOAD_ERROR');
      }
      if (f.size > rule.maxMB * 1024 * 1024) {
        throw new ApiError(413, `"${f.originalname}" exceeds the ${rule.maxMB} MB limit.`, 'UPLOAD_ERROR');
      }
      const kind = rule.kind || (type.mime.startsWith('image/') ? 'IMAGE' : 'VIDEO');
      const name = `${crypto.randomUUID()}.${type.ext}`;
      await fs.promises.rename(f.path, path.join(dir, name));
      f.storageKey = path.posix.join('media', month, name);
      f.detectedMime = type.mime;
      f.kind = kind;
      f.path = path.join(dir, name);
    }
    next();
  } catch (err) {
    cleanup(files);
    next(err);
  }
}

export const uploadReportFiles = [
  upload.fields([
    { name: 'images', maxCount: 6 },
    { name: 'videos', maxCount: 2 },
    { name: 'audio', maxCount: 1 },
  ]),
  verifyUploads,
];

export const uploadEvidenceFiles = [upload.fields([{ name: 'evidence', maxCount: 5 }]), verifyUploads];

export const flattenFiles = (req) => Object.values(req.files || {}).flat();
export const discardFiles = (req) =>
  flattenFiles(req).forEach((f) => fs.promises.unlink(f.path).catch(() => {}));
