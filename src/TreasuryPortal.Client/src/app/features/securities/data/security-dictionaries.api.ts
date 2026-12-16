import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

import { DeactivatableDictionaryEndpoint, DictionaryEndpoint } from '@core/dictionaries/dictionary-endpoint';
import { DictionaryItem, DictionaryItemDraft } from '@core/dictionaries/dictionary.model';
import {
  Counterparty,
  CounterpartyDraft,
  Currency,
  CurrencyDraft,
  SecurityDealType,
  SecurityDealTypeDraft,
  SecurityPortfolio,
  SecurityPortfolioDraft,
} from './security-dictionaries.model';

/**
 * Справочники блока на сервере (Controllers/Securities/Dictionaries): стандартные обслуживает общий
 * SecurityDictionaryController по адресу …/{справочник}, у каждого справочника со своими полями —
 * свой контроллер с тем же адресом. Клиенту разницы нет.
 */
const PATH = 'securities/dictionaries';

/**
 * Правка справочников блока «Цінні папери» — по свойству на справочник, каждое со своими моделями.
 * Тип свойства говорит, что справочник умеет: деактивацию — только DeactivatableDictionaryEndpoint,
 * как и на сервере (IDeactivatableDictionaryRepository).
 *
 * Модели — рядом, в security-dictionaries.model.ts. Понадобится справочник другому блоку — его
 * модель переезжает в core/dictionaries, а выпадающие списки тот блок берёт у своего контроллера
 * под своими правами.
 */
@Injectable({ providedIn: 'root' })
export class SecurityDictionariesApi {
  private readonly http = inject(HttpClient);

  /** Стандартный справочник: общая модель DictionaryItem и общий редактор. */
  readonly securityTypes = new DeactivatableDictionaryEndpoint<DictionaryItem, DictionaryItemDraft>(
    this.http,
    `${PATH}/security-types`,
  );

  readonly dealTypes = new DeactivatableDictionaryEndpoint<SecurityDealType, SecurityDealTypeDraft>(
    this.http,
    `${PATH}/deal-types`,
  );

  readonly counterparties = new DeactivatableDictionaryEndpoint<Counterparty, CounterpartyDraft>(
    this.http,
    `${PATH}/counterparties`,
  );

  readonly currencies = new DeactivatableDictionaryEndpoint<Currency, CurrencyDraft>(
    this.http,
    `${PATH}/currencies`,
  );

  /** Без деактивации: setActive у портфелей нет — как нет и такого действия на сервере. */
  readonly portfolios = new DictionaryEndpoint<SecurityPortfolio, SecurityPortfolioDraft>(
    this.http,
    `${PATH}/portfolios`,
  );
}
