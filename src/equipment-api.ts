import { equipmentData } from './data/equipment';
import type { Equipment } from './types';

export type EquipmentLanguage = 'en' | 'zh';

const localeCodes = { en: 'en-US', zh: 'zh-CN' };

interface EquipmentSummary {
  id: number;
  imageUrl: string;
  name: string | null;
  purpose: string | null;
}

export interface OperationStep {
  id: number;
  stepOrder: number;
  description: string;
  tip: string | null;
}

export interface EquipmentDetails extends EquipmentSummary {
  usageScenario: string | null;
  precautions: string | null;
  steps: OperationStep[];
}

type EquipmentMetadata = Pick<Equipment,
  'category' | 'status' | 'assetId' | 'image' | 'model' | 'manufacturer' | 'location' | 'locationZh' | 'videoUrl'
>;

export interface CatalogEquipment {
  id: number;
  imageUrl: string;
  translations: Partial<Record<EquipmentLanguage, EquipmentSummary>>;
  metadata?: EquipmentMetadata;
}

// Seeded equipment IDs that have a corresponding legacy record for specifications and photos.
const metadataIdsByEquipmentId: Readonly<Partial<Record<number, string>>> = {
  1: 'light-microscope',
  2: 'dissecting-microscope',
  3: 'electronic-balance',
  4: 'pipette-gun',
  5: 'water-bath',
  6: 'spectrophotometer',
  7: 'general-centrifuge',
  9: 'electrophoresis-apparatus',
  10: 'incubator',
  11: 'laboratory-refrigerator',
  12: 'microwave-oven',
  13: 'alcohol-burner',
  14: 'oil-immersion-objective',
  15: 'co2-anesthesia-chamber',
  16: 'warming-plate',
  17: 'co2-asphyxiation-equipment',
  18: 'keyence-bz-x800le',
  19: 'varioskan-lux',
  20: 'tecan-infinite-eplex',
  21: 'biorad-chemidoc-mp',
  22: 'nikon-ti2-u',
  23: 'roche-lightcycler-96',
  24: 'abi-quantstudio-6',
  25: 'beckman-optima-max-xp',
  26: 'odyssey-clx',
  27: 'zeiss-lsm900',
  28: 'shimadzu-aa7000',
  29: 'waters-e2695',
  30: 'malvern-zetasizer-lab',
  31: 'sta-ftir',
  32: 'agilent-1290-infinity-ii',
  33: 'trace-1310',
  34: 'novocyte',
  35: 'inspur-cluster',
  36: 'waters-lcms',
  37: 'ngc-quest-10-plus',
  38: 'cary-5000',
  39: 'quantstudio-3',
  40: 'spinsolve-80',
};

const metadataById = new Map<string, EquipmentMetadata>(equipmentData.map(item => [item.id, item]));

async function fetchEquipment<T>(path: string, language: EquipmentLanguage, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/api/equipment${path}?lang=${localeCodes[language]}`, { signal });
  if (!response.ok) throw new Error(`Equipment request failed (${response.status}).`);
  const { equipment } = await response.json() as { equipment: T };
  return equipment;
}

export async function loadEquipmentCatalog(signal: AbortSignal): Promise<CatalogEquipment[]> {
  const languages = ['en', 'zh'] as const;
  const lists = await Promise.all(languages.map(language => fetchEquipment<EquipmentSummary[]>('', language, signal)));
  const items = new Map<number, CatalogEquipment>();

  for (const [index, language] of languages.entries()) {
    for (const summary of lists[index]) {
      const { id, imageUrl } = summary;
      const metadataId = metadataIdsByEquipmentId[id];
      const item: CatalogEquipment = items.get(id) ?? {
        id,
        imageUrl,
        translations: {},
        metadata: metadataId ? metadataById.get(metadataId) : undefined,
      };
      item.translations[language] = summary;
      items.set(id, item);
    }
  }

  return [...items.values()].sort((a, b) => a.id - b.id);
}

export function loadEquipmentDetails(id: number, language: EquipmentLanguage, signal: AbortSignal) {
  return fetchEquipment<EquipmentDetails>(`/${id}`, language, signal);
}

async function changeEquipment(token: string, path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: object) {
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(`/api/management/equipment${path}`, {
    method, headers, body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.message || 'Unable to save this change. Please try again.');
  }
}

export function saveEquipment(token: string, language: EquipmentLanguage, form: FormData, id?: number) {
  return changeEquipment(token, id === undefined ? '' : `/${id}`, id === undefined ? 'POST' : 'PATCH', {
    lang: localeCodes[language], imageUrl: form.get('imageUrl'), name: form.get('name'),
    purpose: form.get('purpose'), usageScenario: form.get('usageScenario'), precautions: form.get('precautions'),
  });
}

export function removeEquipment(token: string, id: number) {
  return changeEquipment(token, `/${id}`, 'DELETE');
}

export function saveOperationStep(token: string, language: EquipmentLanguage, equipmentId: number, form: FormData, id?: number) {
  const path = `/${equipmentId}/steps${id === undefined ? '' : `/${id}`}`;
  return changeEquipment(token, path, id === undefined ? 'POST' : 'PATCH', {
    lang: localeCodes[language], stepOrder: Number(form.get('stepOrder')),
    description: form.get('description'), tip: form.get('tip'),
  });
}

export function removeOperationStep(token: string, equipmentId: number, id: number) {
  return changeEquipment(token, `/${equipmentId}/steps/${id}`, 'DELETE');
}
