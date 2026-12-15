import { startOfDay, toDate } from '@shared/utils/date-utils';
import { Security } from './securities.model';

/**
 * Бумага ещё в обращении: срок погашения не наступил или его нет вовсе (акции). Считается
 * по дате, а не по тексту статуса — статус приходит из внешней системы, и его формулировки
 * портал не выбирает.
 */
export function isTradable(security: Pick<Security, 'maturityDate'>, today = new Date()): boolean {
  const maturity = toDate(security.maturityDate);
  return !maturity || startOfDay(maturity).getTime() >= startOfDay(today).getTime();
}

/** Подпись бумаги в полях выбора и в списках: «UA4000100031 · ОВДП 17.03.2027». */
export function securityLabel(security: Pick<Security, 'isin' | 'name'> | null | undefined): string {
  return security ? `${security.isin} · ${security.name}` : '';
}
