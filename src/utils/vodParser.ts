import type { PlaySource, VodEpisode } from '../types/vod';

export function isSafeHttpUrl(rawUrl: string | undefined | null): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return false;
  }
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function cleanSynopsis(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') {
    return '';
  }

  let text = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]*>/g, '');

  const entityMap: Record<string, string> = {
    '&amp;': '&',
    '&nbsp;': ' ',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&ldquo;': '“',
    '&rdquo;': '”',
    '&hellip;': '…',
    '&mdash;': '—',
  };

  // Decode twice to handle double-encoded entities like &amp;nbsp;
  for (let pass = 0; pass < 2; pass += 1) {
    text = text.replace(
      /&(amp|nbsp|lt|gt|quot|#39|apos|ldquo|rdquo|hellip|mdash);/gi,
      (match) => entityMap[match.toLowerCase()] ?? match
    );
  }

  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function splitMetadataList(raw: string | undefined | null): string[] {
  if (!raw || typeof raw !== 'string') {
    return [];
  }
  return raw
    .split(/[,，/｜|]+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item !== '内详' && item !== '未知');
}

export function parsePlaySources(
  vodPlayFrom: string | undefined,
  vodPlayUrl: string | undefined
): PlaySource[] {
  if (!vodPlayUrl || typeof vodPlayUrl !== 'string') {
    return [];
  }

  const fromTokens = (vodPlayFrom || '')
    .split('$$$')
    .map((s) => s.trim())
    .filter(Boolean);

  const urlGroups = vodPlayUrl.split('$$$');
  const sources: PlaySource[] = [];

  urlGroups.forEach((group, groupIndex) => {
    const rawEpisodes = group
      .split('#')
      .map((item) => item.trim())
      .filter(Boolean);

    const episodes: VodEpisode[] = [];
    rawEpisodes.forEach((entry, epIdx) => {
      const dollarIdx = entry.indexOf('$');
      let label = '';
      let url = '';

      if (dollarIdx !== -1) {
        label = entry.slice(0, dollarIdx).trim();
        url = entry.slice(dollarIdx + 1).trim();
      } else {
        label = `#${epIdx + 1}`;
        url = entry.trim();
      }

      if (isSafeHttpUrl(url)) {
        episodes.push({
          index: episodes.length,
          label: label || `#${episodes.length + 1}`,
          url,
        });
      }
    });

    if (episodes.length === 0) {
      return;
    }

    const rawName = fromTokens[groupIndex] || `Source ${groupIndex + 1}`;
    const firstUrl = episodes[0].url.toLowerCase();
    const isHls =
      firstUrl.includes('.m3u8') ||
      firstUrl.includes('.mp4') ||
      rawName.toLowerCase().includes('m3u8');

    sources.push({
      id: `${rawName}-${groupIndex}`,
      name: rawName,
      kind: isHls ? 'hls' : 'embed',
      episodes,
    });
  });

  // Sort HLS direct stream first for native player experience
  return sources.sort((a, b) => {
    if (a.kind === b.kind) return 0;
    return a.kind === 'hls' ? -1 : 1;
  });
}

export function formatScore(score?: string, doubanScore?: string): string | null {
  const candidates = [doubanScore, score];
  for (const raw of candidates) {
    if (!raw) continue;
    const num = Number.parseFloat(raw);
    if (Number.isFinite(num) && num > 0) {
      return num.toFixed(1);
    }
  }
  return null;
}
