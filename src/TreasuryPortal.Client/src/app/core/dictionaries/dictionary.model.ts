/**
 * Общее у справочников. Справочники бывают двух видов:
 *  * стандартный — код, название, «діє»: одни модели на всех (DictionaryItem и DictionaryItemDraft
 *    ниже) и общий редактор shared/components/dictionary-editor;
 *  * со своими полями и флагами — свои модели и свой редактор в разделе блока
 *    (features/securities/data/security-dictionaries.model.ts). Сюда, в core, модель справочника
 *    переезжает, только когда он понадобится второму блоку: общая папка не захламляется.
 *
 * У справочника две модели: запись — то, что отдаёт csen.<справочник>_list (DictionaryItem,
 * Currency…), и черновик — тело POST на добавление и правку (*Draft). На сервере есть только
 * черновики: ответ _list он не разбирает и отдаёт как есть. isActive есть только у записи, и только
 * у справочника с деактивацией (добавка Deactivatable). В черновике его нет ни здесь, ни на сервере:
 * «діє» меняют отдельно — POST …/{id}/deactivate и …/activate.
 *
 * Имя поля — ключ JSON как есть: camelCase, ровно так его отдаёт функция csen.<справочник>_list
 * и так называет модель на сервере (SettlementDays → settlementDays). Атрибутов переименования
 * в TypeScript нет — интерфейс только описывает JSON, поэтому имя здесь обязано совпадать с ключом
 * в ответе. Понадобится другое имя — переименовывают в *.api.ts через map(), а не в модели.
 */

/** Что есть у значения любого справочника: id записи и, если справочник ведёт версии, её версия. */
export interface DictionaryEntry {
  id: number;
  /**
   * Версия записи: уходит обратно при правке, чтобы не затереть чужую (db/README.md, раздел 3).
   * У справочника без версий её нет: _list поле не отдаёт, окно правки шлёт null, а _update
   * сохраняет без проверки. Версии можно добавить позже — клиент менять не придётся.
   */
  version?: number | null;
}

/** Значение справочника с деактивацией. У справочника без неё (портфели) этого поля нет. */
export interface Deactivatable {
  isActive: boolean;
}

/**
 * Общее у черновика любого справочника — модели на сохранение.
 *
 * id здесь нет намеренно: при правке он идёт в адресе — POST …/{id}, DictionaryEndpoint.update.
 * У серверного DictionaryDraft поле Id есть, но из тела запроса оно не читается: его заполняет
 * репозиторий из того же адреса, а у нового значения оно пустое и в запрос к базе не попадает.
 */
export interface DictionaryDraft {
  /** Версия, которую видел пользователь; при добавлении и у справочника без версий — null. */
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
