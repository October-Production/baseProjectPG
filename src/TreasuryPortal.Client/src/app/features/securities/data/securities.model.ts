import { DictionaryItem } from '@core/dictionaries/dictionary.model';
import { Counterparty, Currency, SecurityDealType, SecurityPortfolio } from './security-dictionaries.model';

/**
 * Модели раздела «Цінні папери». Контракты макета: поля подстроятся под настоящий сервис
 * довідника ЦП и под функции csen.security_deal_* (db/README.md).
 *
 * Даты приходят строками yyyy-MM-dd (DateOnly на сервере) — показываются через appDate.
 */

/** Цінний папір у переліку: GET api/securities/catalog. */
export interface Security {
  isin: string;
  name: string;
  /** Код типа — из справочника «Типи цінних паперів» нашей базы; название — из lookups. */
  type: string;
  issuer: string;
  /** Літерний код валюты — из справочника «Валюти». */
  currency: string;
  nominal: number;
  /** Купон, % річних; у акций — null. */
  couponRate: number | null;
  maturityDate: string | null;
  status: string;
}

/**
 * Условия поиска в довіднику ЦП: GET api/securities/catalog?type=…&currency=…&activeOnly=…
 * Коды — из справочников нашей базы (lookups), а ищет по ним внешняя система. Пустая строка —
 * условие не задано и на сервер не уходит. На сервере — SecuritySearch.
 */
export interface SecuritySearch {
  type: string;
  currency: string;
  activeOnly: boolean;
}

/** Картка паперу: GET api/securities/catalog/{isin}. */
export interface SecurityCard extends Security {
  issuerCode: string;
  couponsPerYear: number | null;
  issueDate: string | null;
  issueVolume: number | null;
  depository: string | null;
  coupons: SecurityCoupon[];
}

export interface SecurityCoupon {
  number: number;
  paymentDate: string;
  rate: number;
  amountPerSecurity: number;
}

/**
 * Угода у списку: GET api/securities/deals — так, как её отдаёт csen.security_deal_list.
 * Названия справочных значений функция кладёт рядом с кодами, чтобы список не собирал их сам.
 */
export interface SecurityDeal {
  id: number;
  number: string;
  dealDate: string;
  settlementDate: string;
  dealType: string;
  dealTypeName?: string | null;
  isin: string;
  securityName?: string | null;
  quantity: number;
  price: number;
  amount: number;
  currency: string;
  /** Знаков после запятой у валюты угоди: так показывается сумма. */
  currencyMinorUnits?: number | null;
  /** Пусто, если тип угоди контрагента не требует. */
  counterparty: string | null;
  counterpartyName?: string | null;
  portfolio: string;
  portfolioName?: string | null;
  status?: string | null;
  comment?: string | null;
  createdBy?: string | null;
}

/**
 * Справочники довідника ЦП: GET api/securities/catalog/lookups — для фильтров и подписей.
 * Вместе с неактивными: бумага остаётся во внешней системе и после деактивации её типа у нас.
 */
export interface SecurityCatalogLookups {
  /** Стандартный справочник: код, название, «діє». */
  securityTypes: DictionaryItem[] | null;
  currencies: Currency[] | null;
}

/**
 * Справочники окна новой угоды: GET api/securities/deals/lookups. Только действующие значения,
 * каждый список — из своего справочника и в своей модели: флаги типа угоди и знаки валюты окно
 * использует, а не только показывает.
 */
export interface SecurityDealLookups {
  dealTypes: SecurityDealType[] | null;
  currencies: Currency[] | null;
  counterparties: Counterparty[] | null;
  portfolios: SecurityPortfolio[] | null;
}

/** Нова угода: POST api/securities/deals — то же, что SecurityDealDraft на сервере. */
export interface SecurityDealDraft {
  dealType: string;
  isin: string;
  securityName: string | null;
  dealDate: string;
  settlementDate: string;
  quantity: number;
  price: number;
  currency: string;
  /** null, если тип угоди контрагента не требует (requiresCounterparty). */
  counterparty: string | null;
  portfolio: string;
  comment: string | null;
}

/** Имя сущности в журнале и в событиях pg_notify — по нему список перечитывает себя. */
export const SECURITY_DEAL_ENTITY = 'security_deal';
