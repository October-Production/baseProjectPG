import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { DeactivatableDictionaryEndpoint } from '@core/dictionaries/dictionary-endpoint';
import { DictionaryItem, DictionaryItemDraft } from '@core/dictionaries/dictionary.model';

/**
 * Правка справочников блока «Ліміти» — по свойству на справочник (Controllers/Limits,
 * LimitDictionaryController). Все стандартные: общая модель и общий редактор. Справочнику, которому
 * понадобятся свои поля, заводят свою модель и свой редактор — как в блоке «Цінні папери».
 */
@Injectable({ providedIn: 'root' })
export class LimitDictionariesApi {
  private readonly http = inject(HttpClient);

  readonly departments = this.standard('departments');
  readonly counterpartyGroups = this.standard('counterparty-groups');
  readonly countries = this.standard('countries');

  private standard(dictionary: string) {
    return new DeactivatableDictionaryEndpoint<DictionaryItem, DictionaryItemDraft>(
      this.http,
      `limits/dictionaries/${dictionary}`,
    );
  }
}
