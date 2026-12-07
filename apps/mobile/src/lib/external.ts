/**
 * Optional external data integrations. All fetches are user-initiated and
 * anonymous (no account data is sent). Sources are attributed in the UI:
 * - wger REST API (exercise data, CC-BY-SA)
 * - Open Food Facts (food + barcode lookup, ODbL)
 */

export interface WgerExercise {
  id: number;
  name: string;
  description: string;
  category: string;
  musclesText: string;
}

interface WgerRaw {
  id: number;
  name?: string;
  description?: string;
  category?: { name?: string };
  muscles?: number[];
}

export async function searchWgerExercises(term: string, limit = 6): Promise<WgerExercise[]> {
  const url =
    `https://wger.de/api/v2/exerciseinfo/?format=json&limit=${limit}&language=2&name__icontains=${encodeURIComponent(term)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`wger ${res.status}`);
  const data = (await res.json()) as { results?: WgerRaw[] };
  return (data.results ?? [])
    .filter((r) => r.name)
    .map((r) => ({
      id: r.id,
      name: r.name ?? '',
      description: (r.description ?? '').replace(/<[^>]+>/g, ' ').trim().slice(0, 300),
      category: r.category?.name ?? '',
      musclesText: `muscles:${(r.muscles ?? []).join(',')}`,
    }));
}

export interface OffProduct {
  code: string;
  name: string;
  per100g: { kcal: number; protein: number; carbs: number; fat: number };
}

export async function lookupOffBarcode(barcode: string): Promise<OffProduct | null> {
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json`);
  if (!res.ok) return null;
  const data = (await res.json()) as {
    status?: number;
    product?: {
      product_name?: string;
      product_name_ar?: string;
      nutriments?: Record<string, number | undefined>;
    };
  };
  if (data.status !== 1 || !data.product) return null;
  const n = data.product.nutriments ?? {};
  if (n['energy-kcal_100g'] == null) return null;
  return {
    code: barcode,
    name: data.product.product_name_ar || data.product.product_name || `منتج ${barcode}`,
    per100g: {
      kcal: n['energy-kcal_100g'] ?? 0,
      protein: n['proteins_100g'] ?? 0,
      carbs: n['carbohydrates_100g'] ?? 0,
      fat: n['fat_100g'] ?? 0,
    },
  };
}
