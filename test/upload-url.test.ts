import assert from 'node:assert/strict';
import test from 'node:test';
import { createObjectKey, MAX_FILE_SIZE, validateUploadRequest } from '../lambda/upload-url.js';

test('accepts a supported photo within the size limit', () => {
  assert.deepEqual(validateUploadRequest({ name: 'photo.JPG', type: 'image/jpeg', size: MAX_FILE_SIZE }), {
    name: 'photo.JPG', type: 'image/jpeg', size: MAX_FILE_SIZE,
  });
});

test('rejects missing, unsupported, empty, and oversized files', () => {
  assert.equal(validateUploadRequest({ name: 'photo.jpg', type: 'text/plain', size: 100 }), undefined);
  assert.equal(validateUploadRequest({ name: 'photo.jpg', type: 'image/jpeg', size: 0 }), undefined);
  assert.equal(validateUploadRequest({ name: 'photo.jpg', type: 'image/jpeg', size: MAX_FILE_SIZE + 1 }), undefined);
  assert.equal(validateUploadRequest({ name: '', type: 'image/jpeg', size: 100 }), undefined);
});

test('creates a dated, opaque object key with a sanitized extension', () => {
  const key = createObjectKey('holiday.PnG!$', new Date('2026-07-18T12:00:00Z'), 'fixed-id');
  assert.equal(key, 'uploads/2026-07-18/fixed-id.png');
});
