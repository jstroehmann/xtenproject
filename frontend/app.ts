import QRCode from 'qrcode';
type Config = { apiUrl: string };
type UploadState = 'pending' | 'uploading' | 'done' | 'failed';
const MAX_FILE_SIZE = 25_000_000, MAX_FILES = 20;
const MIME_BY_EXTENSION: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' };
const input = document.querySelector<HTMLInputElement>('#photos')!, drop = document.querySelector<HTMLLabelElement>('#drop')!, list = document.querySelector<HTMLDivElement>('#list')!, status = document.querySelector<HTMLParagraphElement>('#status')!, upload = document.querySelector<HTMLButtonElement>('#upload')!;
let config: Config | undefined;
void loadConfig();
async function loadConfig() {
  try {
    const response = await fetch('/config.json', { cache: 'no-store' });
    if (!response.ok) throw new Error();
    config = await response.json() as Config;
    if (!config.apiUrl) throw new Error();
    renderFiles();
  } catch { status.textContent = 'This photo drop is not configured yet. Please contact the host.'; }
}
void QRCode.toCanvas(document.querySelector('#qr'), location.origin, { width: 180, margin: 1, color: { dark: '#10231d' } });
input.addEventListener('change', renderFiles);
for (const event of ['dragenter', 'dragover']) drop.addEventListener(event, e => { e.preventDefault(); drop.classList.add('active'); });
for (const event of ['dragleave', 'drop']) drop.addEventListener(event, e => { e.preventDefault(); drop.classList.remove('active'); });
drop.addEventListener('drop', e => { if (e.dataTransfer?.files) { const transfer = new DataTransfer(); [...e.dataTransfer.files].forEach(file => transfer.items.add(file)); input.files = transfer.files; renderFiles(); } });
function selectedFiles(): File[] { return [...(input.files ?? [])]; }
function fileType(file: File): string { return file.type || MIME_BY_EXTENSION[file.name.split('.').pop()?.toLowerCase() ?? ''] || ''; }
function validationMessage(files: File[]): string | undefined {
  if (files.length > MAX_FILES) return `Choose no more than ${MAX_FILES} photos at once.`;
  if (files.some(file => file.size > MAX_FILE_SIZE)) return 'Each photo must be 25 MB or smaller.';
  if (files.some(file => !fileType(file))) return 'Only JPEG, PNG, WebP, and HEIC photos are supported.';
}
function renderFiles() {
  const files = selectedFiles(), error = validationMessage(files);
  list.textContent = files.length ? files.map(file => `${file.name} · ${formatSize(file.size)}`).join('\n') : '';
  upload.disabled = !config || !files.length || Boolean(error);
  status.textContent = error ?? (files.length ? `${files.length} photo${files.length === 1 ? '' : 's'} ready` : 'Your photos stay private in S3.');
}
upload.addEventListener('click', async () => {
  if (!config) return;
  const files = selectedFiles();
  if (!files.length || validationMessage(files)) return;
  upload.disabled = true;
  const states: UploadState[] = files.map(() => 'pending');
  const updateProgress = () => { const done = states.filter(state => state === 'done').length, failed = states.filter(state => state === 'failed').length; status.textContent = failed ? `${done} uploaded · ${failed} failed` : `Uploading ${Math.min(done + 1, files.length)} of ${files.length}…`; };
  updateProgress();
  let next = 0;
  const worker = async () => { while (next < files.length) { const index = next++; states[index] = 'uploading'; try { await uploadFile(files[index], config!); states[index] = 'done'; } catch { states[index] = 'failed'; } updateProgress(); } };
  await Promise.all(Array.from({ length: Math.min(3, files.length) }, worker));
  const failed = states.filter(state => state === 'failed').length;
  if (!failed) { status.textContent = `Done — ${files.length} photo${files.length === 1 ? '' : 's'} uploaded.`; input.value = ''; list.textContent = ''; }
  else status.textContent = `${files.length - failed} uploaded · ${failed} failed. Select the failed photos and try again.`;
  upload.disabled = failed === 0 || !selectedFiles().length;
});
async function uploadFile(file: File, currentConfig: Config): Promise<void> {
  const type = fileType(file);
  const signed = await fetch(`${currentConfig.apiUrl}/upload-url`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: file.name, type, size: file.size }) });
  const payload = await signed.json().catch(() => ({})) as { uploadUrl?: string; message?: string };
  if (!signed.ok || !payload.uploadUrl) throw new Error(payload.message ?? 'Could not prepare upload.');
  const result = await fetch(payload.uploadUrl, { method: 'PUT', headers: { 'content-type': type }, body: file });
  if (!result.ok) throw new Error('Upload failed.');
}
function formatSize(bytes: number) { return bytes < 1e6 ? `${Math.ceil(bytes / 1000)} KB` : `${(bytes / 1e6).toFixed(1)} MB`; }
