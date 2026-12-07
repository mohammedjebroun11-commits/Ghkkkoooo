import { ImageSourcePropType } from 'react-native';

const OEDB_API = 'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/exercises';
const OEDB_CDN = 'https://cdn.jsdelivr.net/gh/wrkout/exercises.json@main/exercises';

export interface OedbExercise {
  id: number;
  name: string;
  description: string;
  images: string[];
  videos: string[];
}

function resolveMediaUrl(raw: string): string {
  if (/^https?:\/\//i.test(raw)) return raw;
  const clean = raw.replace(/^\/+/, '');
  return `${OEDB_CDN}/${clean}`;
}

function extractUrls(images: unknown): string[] {
  if (!Array.isArray(images)) return [];
  return images
    .map((img: unknown) => {
      if (typeof img === 'string') return img;
      if (img && typeof img === 'object') {
        const obj = img as Record<string, unknown>;
        if (typeof obj.url === 'string') return obj.url;
        if (typeof obj.image === 'string') return obj.image;
      }
      return null;
    })
    .filter((u): u is string => !!u)
    .map(resolveMediaUrl);
}

export async function searchOedb(term: string, limit = 4): Promise<OedbExercise[]> {
  const res = await fetch(`${OEDB_API}?q=${encodeURIComponent(term)}&limit=${limit * 2}`, {
    headers: {
      'User-Agent': 'FitCombatAI/0.1 (github.com/mohammedjebroun11-commits/Ghkkkoooo)',
      Accept: 'application/json',
    },
  });
  if (!res.ok) throw new Error(`OEDB ${res.status}`);
  const body: unknown = await res.json();
  const list: unknown[] = Array.isArray(body)
    ? body
    : body && typeof body === 'object' && Array.isArray((body as Record<string, unknown>).exercises)
      ? ((body as Record<string, unknown>).exercises as unknown[])
      : [];
  return list
    .slice(0, limit)
    .map((raw: unknown) => {
      const obj = (raw ?? {}) as Record<string, unknown>;
      const videos = extractUrls(obj.videos ?? obj.Videos);
      const images = extractUrls(obj.images ?? obj.Images);
      return {
        id: typeof obj.id === 'number' ? obj.id : 0,
        name: typeof obj.name === 'string' ? obj.name : '',
        description: typeof obj.description === 'string' ? obj.description : '',
        images,
        videos,
      };
    })
    .filter((x) => x.name);
}

export function firstImageSource(x: OedbExercise): ImageSourcePropType | null {
  return x.images[0] ? { uri: x.images[0] } : null;
}
