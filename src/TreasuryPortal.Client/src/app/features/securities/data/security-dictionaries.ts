import { Dictionaries, DictionaryTab } from '@core/dictionaries/dictionary.model';

/** Адрес контроллера справочников блока (SecurityDictionaryController). */
export const SECURITY_DICTIONARIES_PATH = 'securities/dictionaries';

/**
 * Справочники блока «Цінні папери» — вкладки его экрана «Довідники». Тот же список — на сервере
 * в SecurityDictionaryController.Names: справочник, которого нет там, сервер не отдаст.
 *
 * Валюты нужны не только этому блоку: другой блок просто перечислит их у себя.
 */
export const SECURITY_DICTIONARY_TABS: readonly DictionaryTab[] = [
  { name: Dictionaries.SecurityType, title: 'Типи цінних паперів', itemTitle: 'Тип цінного паперу' },
  { name: Dictionaries.SecurityDealType, title: 'Типи угод', itemTitle: 'Тип угоди' },
  { name: Dictionaries.Counterparty, title: 'Контрагенти', itemTitle: 'Контрагент' },
  { name: Dictionaries.Currency, title: 'Валюти', itemTitle: 'Валюта' },
];
