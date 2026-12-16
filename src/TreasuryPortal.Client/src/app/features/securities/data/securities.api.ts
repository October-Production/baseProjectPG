import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { apiUrl } from '@core/api/api';
import { ActionResponse } from '@shared/models/action-result.model';
import {
  Security,
  SecurityCard,
  SecurityCatalogLookups,
  SecurityDeal,
  SecurityDealDraft,
  SecurityDealLookups,
  SecuritySearch,
} from './securities.model';

/** Обращения раздела «Цінні папери» к API. Компоненты не знают ни адресов, ни формы ответа. */
@Injectable({ providedIn: 'root' })
export class SecuritiesApi {
  private readonly http = inject(HttpClient);

  /**
   * Поиск в довіднику ЦП. Условия уходят на сервер, а с него — запросом во внешнюю систему:
   * отбирает она, поэтому может ответить 502/504. Пустые условия не отправляются.
   */
  searchCatalog(search: SecuritySearch): Observable<Security[]> {
    let params = new HttpParams().set('activeOnly', search.activeOnly);
    if (search.type) {
      params = params.set('type', search.type);
    }
    if (search.currency) {
      params = params.set('currency', search.currency);
    }
    return this.http.get<Security[] | null>(apiUrl('securities/catalog'), { params }).pipe(map(asList));
  }

  /** Типы и валюты для фильтров и подписей довідника ЦП — из нашей базы, под правом довідника. */
  getCatalogLookups(): Observable<SecurityCatalogLookups> {
    return this.http.get<SecurityCatalogLookups>(apiUrl('securities/catalog/lookups'));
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
