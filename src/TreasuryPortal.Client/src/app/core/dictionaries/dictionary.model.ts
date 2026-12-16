/**
 * Общее у справочников. Справочники бывают двух видов:
 *  * стандартный — код, название, «діє»: одна модель на всех (DictionaryItem ниже) и общий
 *    редактор shared/components/dictionary-editor;
 *  * со своими полями и флагами — своя модель и свой редактор в разделе блока
 *    (features/securities/data/security-dictionaries.model.ts). Сюда, в core, модель справочника
 *    переезжает, только когда он понадобится второму блоку: общая папка не захламляется.
 *
 * Имя поля — ключ JSON как есть: camelCase, ровно так его отдаёт функция csen.<справочник>_list
 * и так называет модель на сервере (SettlementDays → settlementDays). Атрибутов переименования
 * в TypeScript нет — интерфейс только описывает JSON, поэтому имя здесь обязано совпадать с ключом
 * в ответе. Понадобится другое имя — переименовывают в *.api.ts через map(), а не в модели.
 */

/** Что есть у значения любого справочника: id записи и её версия (db/README.md, раздел 6). */
export interface DictionaryEntry {
  id: number;
  /** Версия записи: уходит обратно при правке, чтобы не затереть чужую. */
  version: number;
}

/** Значение справочника с деактивацией. У справочника без неё (портфели) этого поля нет. */
export interface Deactivatable {
  isActive: boolean;
}

/** Общее у черновика любого справочника — модели на сохранение. */
export interface DictionaryDraft {
  /** Версия, которую видел пользователь; при добавлении — null. */
  version: number | null;
}

/**
 * Значение СТАНДАРТНОГО справочника — код, название, «діє»: запись csen.<справочник>_list.
 * Одна модель на все стандартные справочники, у них одинаковый контракт (db/README.md, раздел 3).
 */
export interface DictionaryItem extends DictionaryEntry, Deactivatable {
  code: string;
  name: string;
}

/** Тело POST …/<справочник>[/{id}] стандартного справочника — DictionaryItemDraft на сервере. */
export interface DictionaryItemDraft extends DictionaryDraft {
  /** У существующего значения не меняется. */
  code: string;
  name: string;
}

/** Код и название — так устроено большинство справочников. */
export interface CodeName {
  code: string;
  name: string;
}

/**
 * Название по коду. Нет такого значения — сам код: в документе или во внешних данных мог
 * остаться код, которого в справочнике уже нет.
 */
export function nameByCode(
  items: readonly CodeName[] | null | undefined,
  code: string | null | undefined,
): string {
  if (!code) {
    return '';
  }
  return items?.find(item => item.code === code)?.name ?? code;
}

/** Значение действует. У справочника без деактивации действуют все. */
export function isActiveEntry(entry: object): boolean {
  return (entry as Partial<Deactivatable>).isActive !== false;
}
