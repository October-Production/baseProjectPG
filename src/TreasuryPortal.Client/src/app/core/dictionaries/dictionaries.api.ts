import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { apiUrl } from '@core/api/api';
import { ActionResponse } from '@shared/models/action-result.model';
import { DictionaryItem, DictionaryItemDraft } from './dictionary.model';

/**
 * Правка простых справочников. Первым аргументом — адрес справочника в контроллере его блока,
 * например 'securities/dictionaries/deal-types': у каждого справочника своя таблица и свой
 * адрес, а пускают к нему права блока.
 *
 * Выпадающие списки отсюда не читаются: их отдаёт контроллер экрана, которому они нужны,
 * под своими правами (например, api/securities/deals/lookups).
 */
@Injectable({ providedIn: 'root' })
export class DictionariesApi {
  private readonly http = inject(HttpClient);

  /** Все значения вместе с неактивными — для экрана правки. */
  getAll(apiPath: string): Observable<DictionaryItem[]> {
    return this.http.get<DictionaryItem[] | null>(apiUrl(apiPath)).pipe(map(asList));
  }

  save(apiPath: string, item: DictionaryItemDraft): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl(apiPath), item);
  }

  /** Удаления у справочников нет: значение деактивируют, и оно пропадает из выпадающих списков. */
  setActive(apiPath: string, id: number, isActive: boolean): Observable<ActionResponse> {
    const action = isActive ? 'activate' : 'deactivate';
    return this.http.post<ActionResponse>(apiUrl(`${apiPath}/${id}/${action}`), {});
  }
}

/** 204 без тела — пустой справочник. */
function asList(response: DictionaryItem[] | null): DictionaryItem[] {
  return Array.isArray(response) ? response : [];
}
