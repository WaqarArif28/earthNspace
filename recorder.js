import {
  appendSessionEvent,
  createSession,
  downloadText,
  summarizeSession,
} from './session.js';

export function formatElapsed(milliseconds) {
  const totalSeconds = Math.max(0, Math.floor(Number(milliseconds) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function chooseRecordingMimeType(MediaRecorderClass) {
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  if (typeof MediaRecorderClass?.isTypeSupported !== 'function') {
    return 'video/webm';
  }
  return (
    candidates.find(type => MediaRecorderClass.isTypeSupported(type)) ??
    'video/webm'
  );
}

export function canRecordCanvas(canvas, MediaRecorderClass) {
  return (
    typeof canvas?.captureStream === 'function' &&
    typeof MediaRecorderClass === 'function'
  );
}

export function createMediaRecorder(stream, MediaRecorderClass) {
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  let lastError;

  for (const mimeType of candidates) {
    if (
      typeof MediaRecorderClass.isTypeSupported === 'function' &&
      !MediaRecorderClass.isTypeSupported(mimeType)
    ) {
      continue;
    }
    try {
      return new MediaRecorderClass(stream, { mimeType });
    } catch (error) {
      lastError = error;
    }
  }

  try {
    return new MediaRecorderClass(stream);
  } catch (error) {
    throw lastError ?? error;
  }
}

export function mergeRecordingStreams(
  videoStream,
  audioStream,
  MediaStreamClass = globalThis.MediaStream,
) {
  const videoTracks = videoStream?.getVideoTracks?.() ?? [];
  const audioTracks = (audioStream?.getAudioTracks?.() ?? [])
    .map(track =>
      typeof track.clone === 'function' ? track.clone() : track
    );
  return new MediaStreamClass([...videoTracks, ...audioTracks]);
}

function downloadObjectUrl(documentRef, href, filename) {
  const anchor = documentRef.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  documentRef.body.append(anchor);
  anchor.click();
  anchor.remove();
}

export function initRecorder({
  canvas,
  getAudioStream = () => null,
  root = document,
  target = window,
} = {}) {
  const startButton = root.getElementById('record-start');
  const stopButton = root.getElementById('record-stop');
  const statusLabel = root.getElementById('record-label');
  const indicator = root.getElementById('record-indicator');
  const timeLabel = root.getElementById('record-time');
  const supportLabel = root.getElementById('record-support');
  const dialog = root.getElementById('session-dialog');
  const sessionText = root.getElementById('session-text');
  const closeDialogButton = root.getElementById('session-close');
  const videoButton = root.getElementById('download-video');
  const explanationButton = root.getElementById('download-explanation');

  const MediaRecorderClass = target.MediaRecorder;
  const videoSupported = canRecordCanvas(canvas, MediaRecorderClass);
  let captureState = 'idle';
  let recordingStartedAt = 0;
  let timerId = null;
  let mediaRecorder = null;
  let captureStream = null;
  let chunks = [];
  let videoUrl = null;
  let session = null;
  let summary = '';
  let latestSnapshot = null;
  let lastSnapshotAt = 0;

  if (!videoSupported) {
    supportLabel.textContent =
      'Video capture is unavailable, but the physics session will still be explained.';
  }

  function setStatus(label, active = false) {
    statusLabel.textContent = label;
    indicator.classList.toggle('active', active);
  }

  function emitRecorderAction(value) {
    target.dispatchEvent(new CustomEvent('simulation:action', {
      detail: { type: 'record', value, at: Date.now() },
    }));
  }

  function startTimer() {
    timeLabel.textContent = '00:00';
    timerId = target.setInterval(() => {
      timeLabel.textContent = formatElapsed(Date.now() - recordingStartedAt);
    }, 250);
  }

  function stopTimer() {
    if (timerId !== null) target.clearInterval(timerId);
    timerId = null;
  }

  function stopTracks() {
    if (captureStream) {
      for (const track of captureStream.getTracks()) track.stop();
    }
    captureStream = null;
  }

  function showSummary() {
    summary = summarizeSession(session);
    sessionText.textContent = summary;
    explanationButton.disabled = false;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function finalizeRecording() {
    if (captureState === 'complete') return;
    captureState = 'complete';
    stopTimer();
    stopTracks();
    setStatus('Complete');
    startButton.disabled = false;
    stopButton.disabled = true;
    showSummary();
  }

  function buildVideoDownload() {
    if (!chunks.length) return;
    if (videoUrl) target.URL.revokeObjectURL(videoUrl);
    const type = mediaRecorder?.mimeType || 'video/webm';
    videoUrl = target.URL.createObjectURL(new Blob(chunks, { type }));
    videoButton.disabled = false;
  }

  function start() {
    if (captureState === 'recording' || captureState === 'stopping') return;
    if (videoUrl) {
      target.URL.revokeObjectURL(videoUrl);
      videoUrl = null;
    }
    videoButton.disabled = true;
    explanationButton.disabled = true;
    chunks = [];
    recordingStartedAt = Date.now();
    lastSnapshotAt = recordingStartedAt;
    session = createSession(recordingStartedAt);
    if (latestSnapshot) {
      appendSessionEvent(session, {
        at: recordingStartedAt,
        type: 'snapshot',
        data: latestSnapshot,
      });
    }
    captureState = 'recording';
    startButton.disabled = true;
    stopButton.disabled = false;
    setStatus(videoSupported ? 'Recording video + physics' : 'Recording physics', true);
    startTimer();
    emitRecorderAction('start');

    if (!videoSupported) return;

    try {
      const canvasStream = canvas.captureStream(30);
      captureStream = mergeRecordingStreams(
        canvasStream,
        getAudioStream(),
        target.MediaStream,
      );
      mediaRecorder = createMediaRecorder(captureStream, MediaRecorderClass);
      mediaRecorder.addEventListener('dataavailable', event => {
        if (event.data?.size > 0) chunks.push(event.data);
      });
      mediaRecorder.addEventListener('stop', () => {
        buildVideoDownload();
        finalizeRecording();
      }, { once: true });
      mediaRecorder.addEventListener('error', () => {
        supportLabel.textContent =
          'Video capture stopped unexpectedly, but the physics explanation is still available.';
      });
      mediaRecorder.start(1000);
    } catch {
      mediaRecorder = null;
      stopTracks();
      supportLabel.textContent =
        'Video capture is unavailable, but the physics session will still be explained.';
      setStatus('Recording physics', true);
    }
  }

  function stop() {
    if (captureState !== 'recording') return;
    captureState = 'stopping';
    setStatus('Preparing downloads');
    stopButton.disabled = true;
    stopTimer();
    emitRecorderAction('stop');
    if (mediaRecorder?.state === 'recording') {
      mediaRecorder.stop();
    } else {
      finalizeRecording();
    }
  }

  function recordAction(event) {
    if (captureState !== 'recording' || !session) return;
    const detail = event.detail ?? {};
    appendSessionEvent(session, {
      at: detail.at ?? Date.now(),
      type: detail.type,
      value: detail.value,
    });
  }

  function recordLessonStage(event) {
    if (captureState !== 'recording' || !session) return;
    appendSessionEvent(session, {
      at: event.detail?.at ?? Date.now(),
      type: 'lesson',
      value: event.detail?.title ?? 'Unknown step',
    });
  }

  function recordSnapshot(event) {
    latestSnapshot = event.detail;
    const now = Date.now();
    if (
      captureState === 'recording' &&
      session &&
      now - lastSnapshotAt >= 1000
    ) {
      lastSnapshotAt = now;
      appendSessionEvent(session, {
        at: now,
        type: 'snapshot',
        data: latestSnapshot,
      });
    }
  }

  startButton.addEventListener('click', start);
  stopButton.addEventListener('click', stop);
  closeDialogButton.addEventListener('click', () => dialog.close());
  videoButton.addEventListener('click', () => {
    if (videoUrl) {
      downloadObjectUrl(
        root,
        videoUrl,
        `earth-inertia-${new Date().toISOString().replaceAll(':', '-')}.webm`,
      );
    }
  });
  explanationButton.addEventListener('click', () => {
    if (summary) {
      downloadText(
        `earth-inertia-session-${new Date().toISOString().slice(0, 10)}.txt`,
        summary,
        { documentRef: root, urlRef: target.URL },
      );
    }
  });
  target.addEventListener('simulation:action', recordAction);
  target.addEventListener('lesson:stage', recordLessonStage);
  target.addEventListener('simulation:update', recordSnapshot);
  target.addEventListener('beforeunload', () => {
    stopTimer();
    stopTracks();
    if (videoUrl) target.URL.revokeObjectURL(videoUrl);
  });

  return {
    start,
    stop,
    getState: () => captureState,
  };
}
