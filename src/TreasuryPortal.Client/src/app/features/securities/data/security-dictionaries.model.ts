import { Deactivatable, DictionaryDraft, DictionaryEntry } from '@core/dictionaries/dictionary.model';

/**
 * Справочники блока «Цінні папери» со своими полями — запись (csen.<справочник>_list) и черновик
 * (тело POST …/<справочник>[/{id}], модель *Draft на сервере) у каждого свои. Стандартный
 * справочник блока (типи ЦП) своей модели не имеет — у него общая DictionaryItem.
 *
 * Живут здесь, у блока, а не в core/dictionaries: так имена остаются короткими, а общая папка не
 * захламляется. Понадобится справочник второму блоку — тогда его модель переезжает в core/dictionaries.
 */

// --- Типи угод: csen.security_deal_type ---------------------------------------------------------

/** Тип угоди: оба доп. поля управляют окном новой угоди — что в нём показать и что подставить. */
export interface SecurityDealType extends DictionaryEntry, Deactivatable {
  code: string;
  name: string;
  /** T+N: через сколько дней после угоди розрахунки — окно угоди подставляет дату. */
  settlementDays: number;
  /** Нужен ли контрагент: нет — окно угоди не показывает его поле. */
  requiresCounterparty: boolean;
}

/** SecurityDealTypeDraft на сервере. */
export interface SecurityDealTypeDraft extends DictionaryDraft {
  /** У существующего значения не меняется. */
  code: string;
  name: string;
  settlementDays: number;
  requiresCounterparty: boolean;
}

// --- Контрагенти: csen.counterparty --------------------------------------------------------------

export interface Counterparty extends DictionaryEntry, Deactivatable {
  code: string;
  name: string;
  /** Код ЄДРПОУ; у нерезидента может не быть. */
  edrpou: string | null;
  isResident: boolean;
}

/** CounterpartyDraft на сервере. */
export interface CounterpartyDraft extends DictionaryDraft {
  /** У существующего значения не меняется. */
  code: string;
  name: string;
  /** Обязателен у резидента — то же правило проверяют сервер и база. */
  edrpou: string | null;
  isResident: boolean;
}

// --- Валюти: csen.currency -----------------------------------------------------------------------

/** Валюта; код и цифровой код — ISO 4217. */
export interface Currency extends DictionaryEntry, Deactivatable {
  /** Літерний код: UAH. Им валюта записана в угодах и в довіднику ЦП. */
  code: string;
  name: string;
  /** Цифровий код: 980. */
  numericCode: string;
  /** Знаков после запятой в суммах: 2 у гривни, 0 у єни. */
  minorUnits: number;
}

/** CurrencyDraft на сервере. */
export interface CurrencyDraft extends DictionaryDraft {
  /** У существующего значения не меняется. */
  code: string;
  name: string;
  numericCode: string;
  minorUnits: number;
}

// --- Портфелі: csen.security_portfolio — без деактивации -----------------------------------------

/** Бізнес-модель МСФЗ 9, в которой учитывается портфель. */
export type IfrsCategory = 'AC' | 'FVOCI' | 'FVTPL';

export const IFRS_CATEGORIES: readonly { value: IfrsCategory; label: string }[] = [
  { value: 'AC', label: 'Амортизована собівартість' },
  { value: 'FVOCI', label: 'Справедлива вартість через інший сукупний дохід' },
  { value: 'FVTPL', label: 'Справедлива вартість через прибуток або збиток' },
];

/** Подпись категории; неизвестная — сам код. */
export function ifrsCategoryLabel(value: string | null | undefined): string {
  return IFRS_CATEGORIES.find(category => category.value === value)?.label ?? value ?? '';
}

/** Портфель. Справочник БЕЗ деактивации: поля isActive у записи нет, а у его API нет setActive. */
export interface SecurityPortfolio extends DictionaryEntry {
  code: string;
  name: string;
  ifrsCategory: IfrsCategory;
}

/** SecurityPortfolioDraft на сервере. */
export interface SecurityPortfolioDraft extends DictionaryDraft {
  /** У существующего значения не меняется. */
  code: string;
  name: string;
  ifrsCategory: IfrsCategory;
}
