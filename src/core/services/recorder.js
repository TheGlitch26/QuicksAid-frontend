// Səs yazma. Web-də MediaRecorder; React Native-də expo-av ilə əvəz olunacaq (eyni interfeys).
// Mikrofon yoxdursa və ya icazə verilməsə, yalnız müddət sayılır (url: null).
export async function startRecording() {
  const startedAt = Date.now();
  const chunks = [];
  let recorder = null;
  let stream = null;

  try {
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      recorder.start();
    }
  } catch {
    recorder = null;
  }

  return {
    isReal: Boolean(recorder),
    // { seconds, url } qaytarır. Real backend-də url əvəzinə fayl serverə yüklənməlidir.
    stop: () =>
      new Promise((resolve) => {
        const seconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        if (!recorder) {
          resolve({ seconds, url: null });
          return;
        }
        recorder.onstop = () => {
          stream.getTracks().forEach((track) => track.stop());
          resolve({ seconds, url: URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType })) });
        };
        recorder.stop();
      }),
  };
}
