import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { Router } from '@angular/router';

import { SecuritiesAccess } from '@core/auth/access.model';
import { Auth } from '@core/auth/auth';
import { DictionaryEditor } from '@shared/components/dictionary-editor/dictionary-editor';
import { PageHeader } from '@shared/components/page-header/page-header';
import { SECURITY_DICTIONARIES_PATH, SECURITY_DICTIONARY_TABS } from '../../data/security-dictionaries';

/**
 * Довідники блоку «Цінні папери»: по вкладке на справочник. Вкладки перечислены в
 * security-dictionaries.ts, а каждую обслуживает общий редактор простого справочника.
 * Другой блок заводит такую же страницу со своим списком и своими правами.
 *
 * Открытая вкладка — в адресе (?tab=currency): ссылкой можно поделиться, «назад» возвращает
 * на ту же вкладку. Содержимое вкладки создаётся при открытии, поэтому справочник грузится,
 * только когда его действительно смотрят.
 */
@Component({
  selector: 'tp-security-dictionaries',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatTabsModule, PageHeader, DictionaryEditor],
  template: `
    <div class="tp-page">
      <tp-page-header
        title="Довідники цінних паперів"
        subtitle="Значення для угод і карток. Видалення немає: значення деактивують, і воно зникає з випадаючих списків"
      />

      <mat-tab-group
        mat-stretch-tabs="false"
        mat-align-tabs="start"
        animationDuration="0ms"
        [selectedIndex]="selectedIndex()"
        (selectedIndexChange)="select($event)"
      >
        @for (item of tabs; track item.name) {
          <mat-tab [label]="item.title">
            <ng-template matTabContent>
              <tp-dictionary-editor class="editor" [blockPath]="path" [tab]="item" [canEdit]="canEdit()" />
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

  protected readonly tabs = SECURITY_DICTIONARY_TABS;
  protected readonly path = SECURITY_DICTIONARIES_PATH;

  /** ?tab= из адреса — приходит во input так же, как параметры маршрута. */
  readonly tab = input<string>();

  protected readonly selectedIndex = computed(() =>
    Math.max(
      0,
      this.tabs.findIndex(item => item.name === this.tab()),
    ),
  );

  protected readonly canEdit = computed(() => this.auth.can(SecuritiesAccess.Dictionaries.write));

  protected select(index: number): void {
    void this.router.navigate([], {
      queryParams: { tab: this.tabs[index]?.name },
      replaceUrl: true,
    });
  }
}
