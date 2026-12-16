import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { Router } from '@angular/router';

import { SecuritiesAccess } from '@core/auth/access.model';
import { Auth } from '@core/auth/auth';
import { DictionaryEditor } from '@shared/components/dictionary-editor/dictionary-editor';
import { PageHeader } from '@shared/components/page-header/page-header';
import { SecurityDictionariesApi } from '../../data/security-dictionaries.api';
import { CounterpartyEditor } from './counterparties/counterparty-editor';
import { CurrencyEditor } from './currencies/currency-editor';
import { DealTypeEditor } from './deal-types/deal-type-editor';
import { PortfolioEditor } from './portfolios/portfolio-editor';

/** Вкладки по порядку; ключ — адрес справочника на сервере и значение ?tab= в адресе страницы. */
const TABS = [
  { key: 'security-types', title: 'Типи цінних паперів' },
  { key: 'deal-types', title: 'Типи угод' },
  { key: 'counterparties', title: 'Контрагенти' },
  { key: 'currencies', title: 'Валюти' },
  { key: 'portfolios', title: 'Портфелі' },
] as const;

/**
 * Довідники блоку «Цінні папери»: по вкладке на справочник. Справочники двух видов:
 *  * стандартный (код, название, «діє») — общий редактор <tp-dictionary-editor>, которому
 *    передают endpoint справочника; новому стандартному справочнику хватает строки здесь;
 *  * со своими полями — свой редактор рядом (deal-types/, counterparties/…): свои колонки и форма
 *    на общих кирпичах из shared/components/dictionary-editor.
 *
 * Открытая вкладка — в адресе (?tab=currencies): ссылкой можно поделиться, «назад» возвращает
 * на ту же вкладку. Содержимое вкладки создаётся при открытии, поэтому справочник грузится,
 * только когда его действительно смотрят.
 */
@Component({
  selector: 'tp-security-dictionaries',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatTabsModule,
    PageHeader,
    DictionaryEditor,
    DealTypeEditor,
    CounterpartyEditor,
    CurrencyEditor,
    PortfolioEditor,
  ],
  template: `
    <div class="tp-page">
      <tp-page-header
        title="Довідники цінних паперів"
        subtitle="Значення для угод і довідника ЦП. Видалення немає: значення, що вийшли з ужитку, деактивують"
      />

      <mat-tab-group
        mat-stretch-tabs="false"
        mat-align-tabs="start"
        animationDuration="0ms"
        [selectedIndex]="selectedIndex()"
        (selectedIndexChange)="select($event)"
      >
        @for (item of tabs; track item.key) {
          <mat-tab [label]="item.title">
            <ng-template matTabContent>
              <div class="editor">
                @switch (item.key) {
                  @case ('security-types') {
                    <tp-dictionary-editor
                      [endpoint]="api.securityTypes"
                      itemTitle="Тип цінного паперу"
                      [canEdit]="canEdit()"
                    />
                  }
                  @case ('deal-types') {
                    <tp-deal-type-editor [canEdit]="canEdit()" />
                  }
                  @case ('counterparties') {
                    <tp-counterparty-editor [canEdit]="canEdit()" />
                  }
                  @case ('currencies') {
                    <tp-currency-editor [canEdit]="canEdit()" />
                  }
                  @case ('portfolios') {
                    <tp-portfolio-editor [canEdit]="canEdit()" />
                  }
                }
              </div>
            </ng-template>
          </mat-tab>
        }
      </mat-tab-group>
    </div>
  `,
  styles: `
    .editor {
      padding-top: var(--tp-gap);
    }
  `,
})
export class SecurityDictionaries {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  protected readonly api = inject(SecurityDictionariesApi);
  protected readonly tabs = TABS;

  /** ?tab= из адреса — приходит во input так же, как параметры маршрута. */
  readonly tab = input<string>();

  protected readonly selectedIndex = computed(() =>
    Math.max(
      0,
      this.tabs.findIndex(item => item.key === this.tab()),
    ),
  );

  protected readonly canEdit = computed(() => this.auth.can(SecuritiesAccess.Dictionaries.write));

  protected select(index: number): void {
    void this.router.navigate([], {
      queryParams: { tab: this.tabs[index]?.key },
      replaceUrl: true,
    });
  }
}
