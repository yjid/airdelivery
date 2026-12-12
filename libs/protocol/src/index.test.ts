import { describe, expect, test } from 'bun:test';
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from './index';
import { baseName, dedupeName, sanitizeRelativePath } from './paths';

describe('room codes', () => {
  test('generates a readable code', () => {
    for (let i = 0; i < 100; i++) {
      const code = generateRoomCode();
      expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
      expect(isValidRoomCode(code)).toBe(true);
    }
  });

  test('normalizes lowercase, spaces and look-alikes', () => {
    expect(normalizeRoomCode(' 7kq2 m9xa ')).toBe('7KQ2-M9XA');
    expect(normalizeRoomCode('OILU')).toBe('011U');
    expect(isValidRoomCode('7kq2-m9xa')).toBe(true);
    expect(isValidRoomCode('nope')).toBe(false);
  });
});

describe('path safety', () => {
  test('keeps nested relative paths', () => {
    expect(sanitizeRelativePath('photos/2026/cat.jpg')).toBe('photos/2026/cat.jpg');
  });

  test('strips traversal and absolute paths', () => {
    expect(sanitizeRelativePath('../../etc/passwd')).toBeNull();
    expect(sanitizeRelativePath('/etc/passwd')).toBeNull();
    expect(sanitizeRelativePath('C:\\Windows\\system32')).toBeNull();
    expect(sanitizeRelativePath('//server/share/file')).toBeNull();
  });

  test('removes control and forbidden characters', () => {
    expect(sanitizeRelativePath('bad\u0000name<>:"|?*.txt')).toBe('badname_______.txt');
  });

  test('escapes windows reserved names', () => {
    expect(sanitizeRelativePath('CON.txt')).toBe('_CON.txt');
    expect(sanitizeRelativePath('nested/aux')).toBe('nested/_aux');
  });

  test('falls back to a usable name', () => {
    expect(sanitizeRelativePath('   ')).toBe('file');
    expect(baseName('a/b/c.txt')).toBe('c.txt');
  });

  test('dedupes without losing the extension', () => {
    const taken = new Set(['cat.jpg', 'cat (1).jpg']);
    expect(dedupeName('cat.jpg', taken)).toBe('cat (2).jpg');
    expect(dedupeName('dog.png', taken)).toBe('dog.png');
  });
});
