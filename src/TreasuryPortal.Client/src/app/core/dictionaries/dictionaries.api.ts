import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { apiUrl } from '@core/api/api';
import { ActionResponse } from '@shared/models/action-result.model';
import { DictionaryItem, DictionaryItemDraft, DictionaryName } from './dictionary.model';

/**
 * Справочники: действующие значения для выпадающих списков и правка справочников блока.
 *
 * Чтение для выпадающих списков общее для всего портала (api/dictionaries, право
 * TPDictionaryRead). Правка идёт через контроллер блока — его адрес передаётся первым
 * аргументом (blockPath, например 'securities/dictionaries'), и пускают туда права блока.
 *
 * Сервис в core/, а не в разделе: справочники нужны карточкам всех разделов.
 */
@Injectable({ providedIn: 'root' })
export class DictionariesApi {
  private readonly http = inject(HttpClient);

  /** Действующие значения одного справочника. Функция отдаёт массив — его и возвращаем. */
  getActive(name: DictionaryName): Observable<DictionaryItem[]> {
    return this.http
      .get<DictionaryItem[] | null>(apiUrl(`dictionaries/${encodeURIComponent(name)}`))
      .pipe(map(asList));
  }

  /** Несколько справочников одним запросом — карточке их нужно сразу несколько. */
  getActiveMany(names: readonly DictionaryName[]): Observable<Partial<Record<DictionaryName, DictionaryItem[]>>> {
    let params = new HttpParams();
    for (const name of names) {
      params = params.append('names', name);
    }

    return this.http
      .get<Partial<Record<DictionaryName, DictionaryItem[]>> | null>(apiUrl('dictionaries'), { params })
      .pipe(map(response => response ?? {}));
  }

  /** Все значения вместе с неактивными — для экрана правки. */
  getAll(blockPath: string, name: DictionaryName): Observable<DictionaryItem[]> {
    return this.http.get<DictionaryItem[] | null>(apiUrl(itemsUrl(blockPath, name))).pipe(map(asList));
  }

  save(blockPath: string, name: DictionaryName, item: DictionaryItemDraft): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl(itemsUrl(blockPath, name)), item);
  }

  /** Удаления у справочников нет: значение деактивируют, и оно пропадает из выпадающих списков. */
  setActive(blockPath: string, name: DictionaryName, id: number, isActive: boolean): Observable<ActionResponse> {
    const action = isActive ? 'activate' : 'deactivate';
    return this.http.post<ActionResponse>(apiUrl(`${itemsUrl(blockPath, name)}/${id}/${action}`), {});
  }
}

function itemsUrl(blockPath: string, name: DictionaryName): string {
  return `${blockPath}/${encodeURIComponent(name)}`;
}

/** 204 без тела — пустой справочник. */
function asList(response: DictionaryItem[] | null): DictionaryItem[] {
  return Array.isArray(response) ? response : [];
}
