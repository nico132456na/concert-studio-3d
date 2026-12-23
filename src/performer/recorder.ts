import { capture } from '../three/PerformerRig';
import { crowd } from '../audio/crowd';
import { beatStream } from '../audio/beat';

let rec: MediaRecorder | null = null;

export function canRecord() {
  return typeof MediaRecorder !== 'undefined' && !!capture.gl && typeof (capture.gl.domElement as any).captureStream === 'function';
}

function pickType() {
  const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  return types.find((t) => (MediaRecorder as any).isTypeSupported?.(t)) ?? '';
}

/**
 * Records the 3D view (plus crowd and beat audio where available). `onDone` gets the clip however the recording
 * ends: the stop button, the browser stopping it (iPad app switching), or the 3D view being lost and rebuilt.
 */
export function startRecording(onDone: (clip: Blob | null) => void): boolean {
  if (!canRecord() || rec) return false;
  const canvas = capture.gl!.domElement as HTMLCanvasElement & { captureStream: (fps: number) => MediaStream };
  const stream = canvas.captureStream(30);
  const video = stream.getVideoTracks();
  for (const s of [crowd.stream(), beatStream()]) s?.getAudioTracks().forEach((t) => stream.addTrack(t));
  const type = pickType();
  let r: MediaRecorder;
  try {
    try {
      r = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 6_000_000 } : undefined);
    } catch {
      r = new MediaRecorder(stream);
    }
    r.start(500);
  } catch {
    video.forEach((t) => t.stop());
    return false;
  }
  rec = r;
  const chunks: Blob[] = [];
  r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  canvas.addEventListener('webglcontextlost', stopRecording); // frames would freeze from here on
  r.onstop = () => {
    canvas.removeEventListener('webglcontextlost', stopRecording);
    video.forEach((t) => t.stop()); // audio tracks belong to the crowd / beat, leave them running
    if (rec === r) rec = null;
    const blob = new Blob(chunks, { type: r.mimeType || 'video/webm' });
    onDone(blob.size ? blob : null);
  };
  return true;
}

/** Ask the recording to finish; the clip arrives through `onDone`. */
export function stopRecording() {
  if (rec && rec.state !== 'inactive') rec.stop();
}

export function screenshot(): string | null {
  try {
    return capture.still?.() ?? null;
  } catch {
    return null;
  }
}
