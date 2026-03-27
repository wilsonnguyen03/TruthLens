/**
 * Client-side heuristics to route users to the correct dashboard (text / image / video).
 * Does not run ML models. Replace or extend server-side when real classification exists.
 *
 * Simulation: `getTypeProcessingDurationMs` drives loading-screen duration only.
 */

function getExtension(name = '') {
  const parts = name.split('.');
  if (parts.length < 2) return '';
  return parts[parts.length - 1].toLowerCase();
}

function classifyFromUrl(url = '') {
  const lower = url.toLowerCase().trim();
  if (!lower) return null;

  if (
    lower.includes('youtube.com') ||
    lower.includes('youtu.be') ||
    lower.includes('tiktok.com') ||
    lower.includes('vimeo.com')
  ) {
    return { kind: 'video', label: 'Video URL' };
  }

  if (/\.(mp4|webm|mov)$/i.test(lower)) return { kind: 'video', label: 'Video URL' };

  if (/\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(lower)) return { kind: 'image', label: 'Image URL' };

  if (lower.startsWith('http') || lower.startsWith('www')) return { kind: 'article', label: 'Article URL' };

  return { kind: 'url', label: 'URL' };
}

function classifyFromText(text = '') {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // If the user pasted a link inside "text", try to classify it anyway.
  const maybeUrl = classifyFromUrl(trimmed);
  if (maybeUrl && (maybeUrl.kind === 'video' || maybeUrl.kind === 'image' || maybeUrl.kind === 'article')) return maybeUrl;

  return { kind: 'text', label: 'Raw Text' };
}

function classifyFromFile(file) {
  if (!file) return null;

  const type = (file.type || '').toLowerCase();
  const ext = getExtension(file.name);

  if (type.startsWith('image/')) return { kind: 'image', label: 'Image File' };
  if (type.startsWith('video/')) return { kind: 'video', label: 'Video File' };
  if (type.startsWith('audio/')) return { kind: 'audio', label: 'Audio File' };

  if (type === 'application/pdf' || ext === 'pdf') return { kind: 'pdf', label: 'PDF Document' };

  // Documents (best-effort based on extension)
  if (
    ['doc', 'docx', 'rtf', 'txt'].includes(ext) ||
    ['ppt', 'pptx'].includes(ext) ||
    ['xls', 'xlsx', 'csv'].includes(ext)
  ) {
    return { kind: 'document', label: 'Document File' };
  }

  // Fallback: extension heuristics
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg'].includes(ext)) return { kind: 'image', label: 'Image File' };
  if (['mp4', 'webm', 'mov'].includes(ext)) return { kind: 'video', label: 'Video File' };

  return { kind: 'file', label: 'Unknown File' };
}

function getSimulationDurationMs(result) {
  // No models yet: simulate "type processing time" based on the type.
  const base =
    result?.kind === 'video'
      ? 1800
      : result?.kind === 'image'
        ? 1100
        : result?.kind === 'audio'
          ? 1300
          : result?.kind === 'pdf' || result?.kind === 'document'
            ? 1400
            : result?.kind === 'article'
              ? 900
              : result?.kind === 'text'
                ? 700
                : 1000;

  // Add a small deterministic jitter so it feels variable but stable.
  const jitter = result?.label ? (result.label.length % 9) * 80 : 240;
  return base + jitter;
}

/**
 * @param {object} input
 * @param {{name?:string,type?:string,size?:number}} [input.file]
 * @param {string} [input.url]
 * @param {string} [input.text]
 * @param {string} [input.inputType] - tab name from the UI
 */
export function detectMediaType(input) {
  const fileRes = classifyFromFile(input?.file);
  if (fileRes) return { ...fileRes };

  const urlRes = classifyFromUrl(input?.url);
  if (urlRes) return { ...urlRes };

  const textRes = classifyFromText(input?.text);
  if (textRes) return { ...textRes };

  return { kind: 'unknown', label: 'Unknown Input' };
}

export function getTypeProcessingDurationMs(detected) {
  return getSimulationDurationMs(detected);
}

