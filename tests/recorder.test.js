import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canRecordCanvas,
  chooseRecordingMimeType,
  createMediaRecorder,
  formatElapsed,
} from '../recorder.js';

test('elapsed recording time is formatted as minutes and seconds', () => {
  assert.equal(formatElapsed(0), '00:00');
  assert.equal(formatElapsed(65_000), '01:05');
});

test('recorder prefers VP9 and falls back to plain WebM', () => {
  const vp9 = {
    isTypeSupported: type => type.includes('vp9'),
  };
  const basic = {
    isTypeSupported: type => type === 'video/webm',
  };
  assert.equal(chooseRecordingMimeType(vp9), 'video/webm;codecs=vp9');
  assert.equal(chooseRecordingMimeType(basic), 'video/webm');
});

test('canvas recording support requires both browser APIs', () => {
  assert.equal(
    canRecordCanvas({ captureStream() {} }, class MediaRecorder {}),
    true,
  );
  assert.equal(canRecordCanvas({}, class MediaRecorder {}), false);
  assert.equal(canRecordCanvas({ captureStream() {} }, undefined), false);
});

test('recorder falls back to browser defaults when a claimed codec is rejected', () => {
  const attempts = [];
  class FallbackRecorder {
    static isTypeSupported() {
      return true;
    }

    constructor(stream, options) {
      attempts.push(options?.mimeType ?? 'browser-default');
      if (options) throw new Error('codec rejected for this stream');
      this.stream = stream;
      this.mimeType = 'video/webm';
    }
  }

  const recorder = createMediaRecorder({ id: 'canvas-stream' }, FallbackRecorder);
  assert.equal(recorder.mimeType, 'video/webm');
  assert.deepEqual(attempts, [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'browser-default',
  ]);
});
