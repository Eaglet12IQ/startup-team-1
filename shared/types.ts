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

// Проверка блоков из внешнего источника (файл импорта). Возвращает null, если данные
// корректны, иначе текст причины по первому нарушению. Правила повторяют типы BlockData:
// координаты и размеры — числа от 0 до 100, у текста и картинки — свои обязательные поля.
export function validateBlocks(blocks: unknown): string | null {
  if (!Array.isArray(blocks)) return 'блоки макета должны быть массивом';
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const where = `блок ${i + 1}`;
    if (typeof block !== 'object' || block === null || Array.isArray(block)) {
      return `${where}: элемент не является объектом`;
    }
    const b = block as Record<string, unknown>;
    if (b.type !== 'text' && b.type !== 'image') {
      return `${where}: неизвестный тип «${String(b.type)}»`;
    }
    for (const field of ['x', 'y', 'width', 'height'] as const) {
      const v = b[field];
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        return `${where}: поле «${field}» должно быть числом`;
      }
      if (v < 0 || v > 100) {
        return `${where}: поле «${field}» должно быть в диапазоне от 0 до 100`;
      }
    }
    if (b.type === 'text') {
      if (typeof b.content !== 'string') return `${where}: поле «content» должно быть строкой`;
      if (typeof b.fontSize !== 'number' || !Number.isFinite(b.fontSize)) {
        return `${where}: поле «fontSize» должно быть числом`;
      }
      if (typeof b.fontWeight !== 'string') return `${where}: поле «fontWeight» должно быть строкой`;
      if (typeof b.color !== 'string') return `${where}: поле «color» должно быть строкой`;
      if (b.textAlign !== 'left' && b.textAlign !== 'center' && b.textAlign !== 'right') {
        return `${where}: поле «textAlign» должно быть left, center или right`;
      }
      if (b.verticalAlign !== 'top' && b.verticalAlign !== 'center' && b.verticalAlign !== 'bottom') {
        return `${where}: поле «verticalAlign» должно быть top, center или bottom`;
      }
      if (typeof b.fitText !== 'boolean') return `${where}: поле «fitText» должно быть true или false`;
    } else {
      if (typeof b.src !== 'string') return `${where}: поле «src» должно быть строкой`;
      if (b.objectFit !== 'cover' && b.objectFit !== 'contain' && b.objectFit !== 'fill') {
        return `${where}: поле «objectFit» должно быть cover, contain или fill`;
      }
    }
  }
  return null;
}
