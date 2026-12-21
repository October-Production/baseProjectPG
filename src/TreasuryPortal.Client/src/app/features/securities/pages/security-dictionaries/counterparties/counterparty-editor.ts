import { ChangeDetectionStrategy, Component, inject, input, viewChild } from '@angular/core';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';

import { DictionaryEditorState } from '@shared/components/dictionary-editor/dictionary-editor-state';
import { DictionaryNoData } from '@shared/components/dictionary-editor/dictionary-no-data';
import { DictionaryPanel } from '@shared/components/dictionary-editor/dictionary-panel';
import { DictionaryRowActions } from '@shared/components/dictionary-editor/dictionary-row-actions';
import { DictionaryStatus } from '@shared/components/dictionary-editor/dictionary-status';
import { YesNoPipe } from '@shared/pipes/yes-no.pipe';
import { Counterparty } from '../../../data/security-dictionaries.model';
import { SecurityDictionariesApi } from '../../../data/security-dictionaries.api';
import { CounterpartyDialog } from './counterparty-dialog';

/** Вкладка «Контрагенти». */
@Component({
  selector: 'tp-counterparty-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatPaginatorModule,
    MatSortModule,
    MatTableModule,
    DictionaryPanel,
    DictionaryRowActions,
    DictionaryNoData,
    DictionaryStatus,
    YesNoPipe,
  ],
  template: `
    <tp-dictionary-panel [state]="editor">
      <table mat-table matSort class="tp-table" [dataSource]="editor.list.datasource">
        <ng-container matColumnDef="code">
          <th mat-header-cell mat-sort-header *matHeaderCellDef>Код</th>
          <td mat-cell class="tp-mono" *matCellDef="let row">{{ row.code }}</td>
        </ng-container>

        <ng-container matColumnDef="name">
          <th mat-header-cell mat-sort-header *matHeaderCellDef>Назва</th>
          <td mat-cell class="tp-wrap" *matCellDef="let row">{{ row.name }}</td>
        </ng-container>

        <ng-container matColumnDef="edrpou">
          <th mat-header-cell mat-sort-header *matHeaderCellDef>ЄДРПОУ</th>
          <td mat-cell class="tp-mono" *matCellDef="let row">{{ row.edrpou || '—' }}</td>
        </ng-container>

        <ng-container matColumnDef="isResident">
          <th mat-header-cell mat-sort-header *matHeaderCellDef>Резидент</th>
          <td mat-cell *matCellDef="let row">{{ row.isResident | yesNo }}</td>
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
export class CounterpartyEditor {
  readonly canEdit = input(false);

  private readonly paginator = viewChild(MatPaginator);
  private readonly sort = viewChild(MatSort);

  protected readonly editor = new DictionaryEditorState<Counterparty>({
    endpoint: inject(SecurityDictionariesApi).counterparties,
    dialog: CounterpartyDialog,
    canEdit: this.canEdit,
    searchFields: ['code', 'name', 'edrpou'],
    paginator: this.paginator,
    sort: this.sort,
  });

  protected readonly columns = this.editor.columns(['code', 'name', 'edrpou', 'isResident', 'isActive']);
}
