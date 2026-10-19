export function filenameFromDisposition(disposition: string | null, fallback: string): string {
  const match = disposition?.match(/filename(\*)?=(?:UTF-8'')?"?([^";]+)"?/i);
  const name = match?.[2]?.trim();

  if (!name) return fallback;

  if (!match?.[1]) return name;

  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
