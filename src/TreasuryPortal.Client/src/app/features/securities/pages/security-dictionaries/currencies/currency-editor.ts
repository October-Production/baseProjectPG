import { ChangeDetectionStrategy, Component, inject, input, viewChild } from '@angular/core';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';

import { DictionaryEditorState } from '@shared/components/dictionary-editor/dictionary-editor-state';
import { DictionaryNoData } from '@shared/components/dictionary-editor/dictionary-no-data';
import { DictionaryPanel } from '@shared/components/dictionary-editor/dictionary-panel';
import { DictionaryRowActions } from '@shared/components/dictionary-editor/dictionary-row-actions';
import { DictionaryStatus } from '@shared/components/dictionary-editor/dictionary-status';
import { Currency } from '../../../data/security-dictionaries.model';
import { SecurityDictionariesApi } from '../../../data/security-dictionaries.api';
import { CurrencyDialog } from './currency-dialog';

/** Вкладка «Валюти»: коды ISO 4217 и знаки после запятой, по которым считаются суммы угод. */
@Component({
  selector: 'tp-currency-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatPaginatorModule,
    MatSortModule,
    MatTableModule,
    DictionaryPanel,
    DictionaryRowActions,
    DictionaryNoData,
    DictionaryStatus,
  ],
  template: `
    <tp-dictionary-panel [state]="editor">
      <table mat-table matSort class="tp-table" [dataSource]="editor.list.datasource">
        <ng-container matColumnDef="code">
          <th mat-header-cell mat-sort-header *matHeaderCellDef>Код</th>
          <td mat-cell class="tp-mono" *matCellDef="let row">{{ row.code }}</td>
        </ng-container>

        <ng-container matColumnDef="numericCode">
          <th mat-header-cell mat-sort-header *matHeaderCellDef>Цифровий код</th>
          <td mat-cell class="tp-mono" *matCellDef="let row">{{ row.numericCode }}</td>
        </ng-container>

        <ng-container matColumnDef="name">
          <th mat-header-cell mat-sort-header *matHeaderCellDef>Назва</th>
          <td mat-cell class="tp-wrap" *matCellDef="let row">{{ row.name }}</td>
        </ng-container>

        <ng-container matColumnDef="minorUnits">
          <th mat-header-cell mat-sort-header arrowPosition="before" *matHeaderCellDef>Знаків після коми</th>
          <td mat-cell class="tp-num" *matCellDef="let row">{{ row.minorUnits }}</td>
        </ng-container>

        <ng-container matColumnDef="isActive">
          <th mat-header-cell mat-sort-header *matHeaderCellDef>Стан</th>
          <td mat-cell *matCellDef="let row"><tp-dictionary-status [active]="row.isActive" /></td>
        </ng-container>

        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell class="tp-cell-actions" *matCellDef="let row">
            <tp-dictionary-row-actions [state]="editor" [item]="row" />
          </td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columns(); sticky: true"></tr>
        <tr mat-row [class.tp-row-inactive]="!row.isActive" *matRowDef="let row; columns: columns()"></tr>
        <tr *matNoDataRow>
          <td [attr.colspan]="columns().length"><tp-dictionary-no-data [state]="editor" /></td>
        </tr>
      </table>

      <mat-paginator showFirstLastButtons (page)="editor.list.onPage($event)" />
    </tp-dictionary-panel>
  `,
})
export class CurrencyEditor {
  readonly canEdit = input(false);

  private readonly paginator = viewChild(MatPaginator);
  private readonly sort = viewChild(MatSort);

  protected readonly editor = new DictionaryEditorState<Currency>({
    endpoint: inject(SecurityDictionariesApi).currencies,
    dialog: CurrencyDialog,
    canEdit: this.canEdit,
    searchFields: ['code', 'numericCode', 'name'],
    label: currency => `${currency.code} · ${currency.name}`,
    paginator: this.paginator,
    sort: this.sort,
  });

  protected readonly columns = this.editor.columns(['code', 'numericCode', 'name', 'minorUnits', 'isActive']);
}
