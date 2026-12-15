import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { apiUrl } from '@core/api/api';
import { ActionResponse } from '@shared/models/action-result.model';
import { Security, SecurityCard, SecurityDeal, SecurityDealDraft, SecurityDealLookups } from './securities.model';

/** Обращения раздела «Цінні папери» к API. Компоненты не знают ни адресов, ни формы ответа. */
@Injectable({ providedIn: 'root' })
export class SecuritiesApi {
  private readonly http = inject(HttpClient);

  /** Довідник ЦП целиком — из внешней системы, поэтому может ответить 502/504. */
  getCatalog(): Observable<Security[]> {
    return this.http.get<Security[] | null>(apiUrl('securities/catalog')).pipe(map(asList));
  }

  getCard(isin: string): Observable<SecurityCard> {
    return this.http.get<SecurityCard>(apiUrl(`securities/catalog/${encodeURIComponent(isin)}`));
  }

  getDeals(): Observable<SecurityDeal[]> {
    return this.http.get<SecurityDeal[] | null>(apiUrl('securities/deals')).pipe(map(asList));
  }

  /** Бумаги для выбора в новой угоде — под правом записи угод, а не довідника ЦП. */
  getDealSecurities(): Observable<Security[]> {
    return this.http.get<Security[] | null>(apiUrl('securities/deals/securities')).pipe(map(asList));
  }

  /** Выпадающие списки окна новой угоды одним запросом — тоже под правом записи угод. */
  getDealLookups(): Observable<SecurityDealLookups> {
    return this.http.get<SecurityDealLookups>(apiUrl('securities/deals/lookups'));
  }

  createDeal(draft: SecurityDealDraft): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl('securities/deals'), draft);
  }
}

/** 204 без тела — пустой список. */
function asList<T>(response: T[] | null): T[] {
  return Array.isArray(response) ? response : [];
}
