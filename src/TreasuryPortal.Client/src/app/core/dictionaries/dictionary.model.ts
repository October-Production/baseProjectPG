/**
 * Значение простого справочника — код, название и признак «действует». Так его отдаёт функция
 * csen.<справочник>_list (db/README.md, раздел 3).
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
 * Вкладка экрана «Довідники» блока. У каждого справочника своя таблица и свой адрес
 * в контроллере блока; общего списка справочников нет — блок перечисляет свои вкладки сам.
 */
export interface DictionaryTab {
  /** Адрес справочника в контроллере блока и ключ вкладки в ?tab=: 'deal-types'. */
  key: string;
  /** Название во множественном числе — заголовок вкладки: «Валюти». */
  title: string;
  /** Одно значение — заголовок окна правки: «Валюта». */
  itemTitle: string;
}
