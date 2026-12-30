import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { apiUrl } from '@core/api/api';
import { DeactivatableDictionaryEndpoint } from '@core/dictionaries/dictionary-endpoint';
import { CodeName } from '@core/dictionaries/dictionary.model';
import { ActionResponse } from '@shared/models/action-result.model';
import {
  LimitAmountDraft,
  LimitLookups,
  LimitNodeDraft,
  LimitParameter,
  LimitParameterDraft,
  LimitTree,
  LimitTreeDraft,
  LimitTreeSummary,
} from './limits.model';

/**
 * Обращения блока «Ліміти» к API (Controllers/Limits). Все изменения — POST, как во всём портале.
 *
 * Узлы и суммы живут внутри дерева: читаются вместе с ним (getTree), а меняются своими адресами.
 * После любой правки экран перечитывает дерево целиком — проверку и действующие суммы считает база.
 */
@Injectable({ providedIn: 'root' })
export class LimitsApi {
  private readonly http = inject(HttpClient);

  /** Справочник параметров: обычный деактивируемый, со своим экраном и своими правами. */
  readonly parameters = new DeactivatableDictionaryEndpoint<LimitParameter, LimitParameterDraft>(
    this.http,
    'limits/parameters',
  );

  /** Справочники портала, из которых параметр может брать значения. */
  getDictionaries(): Observable<CodeName[]> {
    return this.http.get<CodeName[] | null>(apiUrl('limits/parameters/dictionaries')).pipe(map(asList));
  }

  // --- Дерева -----------------------------------------------------------------------------------

  /** Чернетки, действующие и запланированные; includeClosed — и прошлые редакции. */
  getTrees(includeClosed: boolean): Observable<LimitTreeSummary[]> {
    const params = new HttpParams().set('includeClosed', includeClosed);
    return this.http.get<LimitTreeSummary[] | null>(apiUrl('limits/trees'), { params }).pipe(map(asList));
  }

  /** onDate (yyyy-MM-dd) — на какой день показать суммы; null — день выбирает база. */
  getTree(id: number, onDate: string | null = null): Observable<LimitTree> {
    const params = onDate ? new HttpParams().set('onDate', onDate) : undefined;
    return this.http.get<LimitTree>(apiUrl(`limits/trees/${id}`), { params });
  }

  /** Списки для окон — под правом записи: читателю они не нужны. */
  getLookups(): Observable<LimitLookups> {
    return this.http.get<LimitLookups>(apiUrl('limits/trees/lookups'));
  }

  createTree(draft: LimitTreeDraft): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl('limits/trees'), draft);
  }

  updateTree(id: number, draft: LimitTreeDraft): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl(`limits/trees/${id}`), draft);
  }

  /** Новая редакция. В ответе id чернетки: новой или той, что уже начата (isNew: false). */
  reviseTree(id: number): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl(`limits/trees/${id}/revise`), {});
  }

  /** version — версия чернетки, которую пользователь видел и проверил. */
  activateTree(id: number, validFrom: string, version: number): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl(`limits/trees/${id}/activate`), { validFrom, version });
  }

  /** Вернуть в чернетки, пока редакция не начала действовать. */
  recallTree(id: number): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl(`limits/trees/${id}/recall`), {});
  }

  /** Закрыть лимит без замены; validTo — последний день действия. */
  closeTree(id: number, validTo: string): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl(`limits/trees/${id}/close`), { validTo });
  }

  deleteTree(id: number): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl(`limits/trees/${id}/delete`), {});
  }

  // --- Вузли: только в чернетке -------------------------------------------------------------------

  /** nodeId пуст — новый узел. */
  saveNode(treeId: number, nodeId: number | null, draft: LimitNodeDraft): Observable<ActionResponse> {
    const path = `limits/trees/${treeId}/nodes`;
    return this.http.post<ActionResponse>(apiUrl(nodeId == null ? path : `${path}/${nodeId}`), draft);
  }

  moveNode(treeId: number, nodeId: number, up: boolean): Observable<ActionResponse> {
    const action = up ? 'move-up' : 'move-down';
    return this.http.post<ActionResponse>(apiUrl(`limits/trees/${treeId}/nodes/${nodeId}/${action}`), {});
  }

  /** Вместе со всеми, кто под ним. */
  deleteNode(treeId: number, nodeId: number): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl(`limits/trees/${treeId}/nodes/${nodeId}/delete`), {});
  }

  // --- Суми: и в чернетке, и в действующем дереве -----------------------------------------------------

  createAmount(treeId: number, draft: LimitAmountDraft): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl(`limits/trees/${treeId}/amounts`), draft);
  }

  /** Причина обязательна у введённого в действие дерева; в чернетке сумма просто удаляется. */
  cancelAmount(treeId: number, amountId: number, reason: string | null): Observable<ActionResponse> {
    return this.http.post<ActionResponse>(apiUrl(`limits/trees/${treeId}/amounts/${amountId}/cancel`), {
      reason,
    });
  }
}

/** 204 без тела — пустой список. */
function asList<T>(response: T[] | null): T[] {
  return Array.isArray(response) ? response : [];
}
