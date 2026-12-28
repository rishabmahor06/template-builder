function readAsDataUrl(file, maxBytes, label) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file selected.'));
    if (file.size > maxBytes) return reject(new Error(`${label} must be ${Math.round(maxBytes / 1048576)} MB or smaller.`));
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Could not read the file.'));
    r.readAsDataURL(file);
  });
}

export const uploadImage = (file) => readAsDataUrl(file, 2 * 1024 * 1024, 'Image');
export const uploadFont = (file) => readAsDataUrl(file, 1024 * 1024, 'Font');

export async function withUpload(fn, file, onDone) {
  try {
    onDone(await fn(file));
  } catch (e) {
    alert(e.message || 'Upload failed.');
  }
}
