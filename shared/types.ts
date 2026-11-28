// Единственное описание формата блока макета: редактор, общие компоненты и типы API
// берут его отсюда. Серверный рендер (Python) и сборщик образа (JavaScript) читают те же поля.
export interface ModuleProps {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TextBlockData extends ModuleProps {
  type: 'text';
  content: string;
  fontSize: number;
  fontWeight: string;
  color: string;
  textAlign: 'left' | 'center' | 'right';
  verticalAlign: 'top' | 'center' | 'bottom';
  fitText: boolean;
}

export interface ImageBlockData extends ModuleProps {
  type: 'image';
  src: string;
  objectFit: 'cover' | 'contain' | 'fill';
}

export type BlockData = TextBlockData | ImageBlockData;

// Запись макета устроена одинаково в файле экспорта, в ответе API и в файле git-репозитория:
// payload — плоский массив блоков
export interface SchemaRecord {
  schema_name: string;
  schema_id: string | number;
  payload: BlockData[];
}

// В записях старого вида блоки лежали во вложенном объекте { blocks: [...] } — они тоже читаются
export function extractBlocks(payload: unknown): BlockData[] | null {
  if (Array.isArray(payload)) return payload as BlockData[];
  const nested = (payload as { blocks?: unknown } | null | undefined)?.blocks;
  return Array.isArray(nested) ? nested as BlockData[] : null;
}
