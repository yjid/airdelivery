const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;
const WINDOWS_FORBIDDEN = /[<>:"|?*]/g;
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

/**
 * Turns an untrusted remote name into a safe relative path.
 *
 * - Normalises unicode and separators.
 * - Rejects absolute paths, drive letters and `..` traversal.
 * - Removes control characters and characters Windows cannot store.
 * - Keeps folders, so directory transfers still work.
 *
 * Returns `null` when nothing safe remains.
 */
export function sanitizeRelativePath(input: string, fallback = 'file'): string | null {
  if (typeof input !== 'string') return null;

  const normalized = input.normalize('NFKC').replace(/\\/g, '/');

  // Absolute paths, drive letters and UNC paths are never trustworthy.
  if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized) || normalized.startsWith('//')) {
    return null;
  }

  const rawSegments = normalized.split('/');
  const segments: string[] = [];

  for (const raw of rawSegments) {
    if (!raw || raw === '.') continue;
    if (raw === '..') return null;

    let segment = raw
      .replace(CONTROL_CHARS, '')
      .replace(WINDOWS_FORBIDDEN, '_')
      .replace(/^\.+/, '')
      .trim()
      .replace(/[. ]+$/g, '');

    if (!segment) continue;
    if (WINDOWS_RESERVED.test(segment)) segment = `_${segment}`;

    // Most filesystems cap a single component at 255 bytes.
    if (new TextEncoder().encode(segment).length > 255) {
      segment = segment.slice(0, 120);
    }

    segments.push(segment);
  }

  if (segments.length === 0) return fallback || null;

  // Keep the whole relative path bounded (protects FSA/OPFS calls and UI).
  let joined = segments.join('/');
  if (joined.length > 1024) joined = joined.slice(-1024).replace(/^[^/]*\//, '');
  return joined || fallback || null;
}

export function baseName(path: string): string {
  const parts = path.split('/');
  return parts[parts.length - 1] || 'file';
}

/** Adds ` (1)`, ` (2)`… before the extension until the name is free. */
export function dedupeName(name: string, taken: Set<string>): string {
  if (!taken.has(name.toLowerCase())) return name;

  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';

  for (let i = 1; i < 10_000; i++) {
    const candidate = `${stem} (${i})${ext}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }

  return `${stem}-${crypto.randomUUID().slice(0, 8)}${ext}`;
}

/** Object URLs and thumbnails still need a short, readable label. */
export function displayName(path: string): string {
  const name = baseName(path);
  return name.length > 64 ? `${name.slice(0, 61)}…` : name;
}
