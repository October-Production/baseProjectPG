import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { apiUrl } from '@core/api/api';
import { ActionResponse } from '@shared/models/action-result.model';
import { Deactivatable, DictionaryDraft, DictionaryEntry } from './dictionary.model';

/**
 * Обращения к одному справочнику по его адресу в контроллере: значения, добавление, правка.
 * У каждого справочника свой экземпляр со своими моделями — их перечисляет API блока, например
 * features/securities/data/security-dictionaries.api.ts.
 *
 * Все изменения — POST, как во всём портале: PUT и DELETE на IIS может перехватить WebDAV.
 * Выпадающие списки отсюда не читаются: их отдаёт контроллер экрана, которому они нужны,
 * под своими правами (например, api/securities/deals/lookups).
 */
export class DictionaryEndpoint<T extends DictionaryEntry, TDraft extends DictionaryDraft> {
  constructor(
    protected readonly http: HttpClient,
    /** Адрес справочника в контроллере блока: 'securities/dictionaries/currencies'. */
    readonly path: string,
  ) {}

  /** Значения для экрана правки; у справочника с деактивацией — вместе с неактивными. */
  getAll(): Observable<T[]> {
    // 204 без тела — пустой справочник
    return this.http
      .get<T[] | null>(apiUrl(this.path))
      .pipe(map(response => (Array.isArray(response) ? response : [])));
  }

  create(item: TDraft): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl(this.path), item);
  }

  /** Правка значения: id — в адресе, из тела сервер его не берёт. */
  update(id: number, item: TDraft): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl(`${this.path}/${id}`), item);
  }

  /** Из окна правки: есть запись — правка, нет — добавление. */
  save(existing: T | null | undefined, item: TDraft): Observable<ActionResponse> {
    return existing ? this.update(existing.id, item) : this.create(item);
  }
}

/**
 * Справочник с деактивацией — плюс деактивация и возврат в действующие. Деактивация есть не
 * у всех справочников: у кого её нет, тот — просто DictionaryEndpoint, и setActive у него
 * не вызвать, как и на сервере.
 */
export class DeactivatableDictionaryEndpoint<
  T extends DictionaryEntry & Deactivatable,
  TDraft extends DictionaryDraft,
> extends DictionaryEndpoint<T, TDraft> {
  setActive(id: number, isActive: boolean): Observable<ActionResponse> {
    const action = isActive ? 'activate' : 'deactivate';
    return this.http.post<ActionResponse>(apiUrl(`${this.path}/${id}/${action}`), {});
  }
}
