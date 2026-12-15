import { DictionaryItem } from '@core/dictionaries/dictionary.model';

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
  type: string;
  issuer: string;
  currency: string;
  nominal: number;
  /** Купон, % річних; у акций — null. */
  couponRate: number | null;
  maturityDate: string | null;
  status: string;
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
  counterparty: string;
  counterpartyName?: string | null;
  status?: string | null;
  comment?: string | null;
  createdBy?: string | null;
}

/**
 * Выпадающие списки окна новой угоды: GET api/securities/deals/lookups. Только действующие
 * значения; каждый список — из своего справочника (своей таблицы).
 */
export interface SecurityDealLookups {
  dealTypes: DictionaryItem[] | null;
  currencies: DictionaryItem[] | null;
  counterparties: DictionaryItem[] | null;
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
  counterparty: string;
  comment: string | null;
}

/** Имя сущности в журнале и в событиях pg_notify — по нему список перечитывает себя. */
export const SECURITY_DEAL_ENTITY = 'security_deal';
