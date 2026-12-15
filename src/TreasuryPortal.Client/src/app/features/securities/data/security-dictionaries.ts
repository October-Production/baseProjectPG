import { DictionaryTab } from '@core/dictionaries/dictionary.model';

/** Адрес контроллера справочников блока (SecurityDictionaryController). */
export const SECURITY_DICTIONARIES_PATH = 'securities/dictionaries';

/**
 * Справочники блока «Цінні папери» — вкладки его экрана «Довідники». У каждого своя таблица и свой
 * адрес: ключ вкладки — это адрес справочника в контроллере блока. Те же адреса перечислены на
 * сервере в SecurityDictionaryController: справочник, которого нет там, сервер не отдаст.
 *
 * Сейчас справочники разложены по частям портала. Понадобится этот же справочник другому блоку —
 * тот подключит его у себя, таблица и функции у справочника останутся одни.
 */
export const SECURITY_DICTIONARY_TABS: readonly DictionaryTab[] = [
  { key: 'security-types', title: 'Типи цінних паперів', itemTitle: 'Тип цінного паперу' },
  { key: 'deal-types', title: 'Типи угод', itemTitle: 'Тип угоди' },
  { key: 'counterparties', title: 'Контрагенти', itemTitle: 'Контрагент' },
  { key: 'currencies', title: 'Валюти', itemTitle: 'Валюта' },
];
