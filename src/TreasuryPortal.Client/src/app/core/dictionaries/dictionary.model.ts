/**
 * Значение простого справочника — код, название и признак «действует». Так его отдают
 * функции csen.dictionary_* (db/README.md, раздел 3).
 */
export interface DictionaryItem {
  id: number;
  code: string;
  name: string;
  isActive: boolean;
  /** Версия записи: возвращается при сохранении, чтобы не затереть чужую правку. */
  version?: number | null;
}

/** Значение на сохранение: без id — новое. */
export interface DictionaryItemDraft {
  id?: number | null;
  code: string;
  name: string;
  version?: number | null;
}

/**
 * Имена справочников портала — те же, что на сервере (DbCore/Models/DictionaryNames.cs).
 * Строковых имён в компонентах быть не должно: опечатку видно только в рантайме.
 */
export const Dictionaries = {
  Currency: 'currency',
  SecurityType: 'securityType',
  SecurityDealType: 'securityDealType',
  Counterparty: 'counterparty',
} as const;

export type DictionaryName = (typeof Dictionaries)[keyof typeof Dictionaries];

/**
 * Вкладка экрана «Довідники» какого-нибудь блока. Блок перечисляет свои справочники сам;
 * один справочник может стоять во вкладках нескольких блоков.
 */
export interface DictionaryTab {
  name: DictionaryName;
  /** Название во множественном числе — заголовок вкладки: «Валюти». */
  title: string;
  /** Одно значение — заголовок окна правки: «Валюта». */
  itemTitle: string;
}
