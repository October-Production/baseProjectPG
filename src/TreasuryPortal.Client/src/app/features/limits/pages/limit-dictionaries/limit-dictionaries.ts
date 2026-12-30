import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { Router } from '@angular/router';

import { LimitsAccess } from '@core/auth/access.model';
import { Auth } from '@core/auth/auth';
import { DictionaryEditor } from '@shared/components/dictionary-editor/dictionary-editor';
import { PageHeader } from '@shared/components/page-header/page-header';
import { LimitDictionariesApi } from '../../data/limit-dictionaries.api';

/**
 * Довідники блоку «Ліміти»: значения, из которых собирают условия лимитов. Все справочники здесь
 * стандартные, поэтому новый — это одна строка в tabs. Портфели, валюты и контрагентов ведёт блок
 * «Цінні папери», второй раз они здесь не заводятся.
 *
 * Открытая вкладка — в адресе (?tab=countries), как на странице справочников цінних паперів.
 */
@Component({
  selector: 'tp-limit-dictionaries',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatTabsModule, PageHeader, DictionaryEditor],
  template: `
    <div class="tp-page">
      <tp-page-header
        title="Довідники лімітів"
        subtitle="Значення для умов лімітів. Портфелі, валюти й контрагенти — у довідниках цінних паперів"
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
                <tp-dictionary-editor
                  [endpoint]="item.endpoint"
                  [itemTitle]="item.itemTitle"
                  [canEdit]="canEdit()"
                />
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
export class LimitDictionaries {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly api = inject(LimitDictionariesApi);

  /** Вкладки по порядку; key — значение ?tab= в адресе страницы, itemTitle — заголовок окна правки. */
  protected readonly tabs = [
    {
      key: 'departments',
      title: 'Підрозділи',
      itemTitle: 'Підрозділ',
      endpoint: this.api.departments,
    },
    {
      key: 'counterparty-groups',
      title: 'Групи контрагентів',
      itemTitle: 'Група контрагентів',
      endpoint: this.api.counterpartyGroups,
    },
    { key: 'countries', title: 'Країни', itemTitle: 'Країна', endpoint: this.api.countries },
  ];

  /** ?tab= из адреса — приходит во input так же, как параметры маршрута. */
  readonly tab = input<string>();

  protected readonly selectedIndex = computed(() =>
    Math.max(
      0,
      this.tabs.findIndex(item => item.key === this.tab()),
    ),
  );

  protected readonly canEdit = computed(() => this.auth.can(LimitsAccess.Dictionaries.write));

  protected select(index: number): void {
    void this.router.navigate([], {
      queryParams: { tab: this.tabs[index]?.key },
      replaceUrl: true,
    });
  }
}
