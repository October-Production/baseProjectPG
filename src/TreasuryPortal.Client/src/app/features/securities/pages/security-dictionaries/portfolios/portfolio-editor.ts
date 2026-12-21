import { ChangeDetectionStrategy, Component, inject, input, viewChild } from '@angular/core';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';

import { DictionaryEditorState } from '@shared/components/dictionary-editor/dictionary-editor-state';
import { DictionaryNoData } from '@shared/components/dictionary-editor/dictionary-no-data';
import { DictionaryPanel } from '@shared/components/dictionary-editor/dictionary-panel';
import { DictionaryRowActions } from '@shared/components/dictionary-editor/dictionary-row-actions';
import { ifrsCategoryLabel, SecurityPortfolio } from '../../../data/security-dictionaries.model';
import { SecurityDictionariesApi } from '../../../data/security-dictionaries.api';
import { PortfolioDialog } from './portfolio-dialog';

/**
 * Вкладка «Портфелі» — образец справочника БЕЗ деактивации: нет ни колонки «Стан», ни
 * «Показати неактивні», ни кнопки деактивации. Переключатель и кнопку панель и строка убирают
 * сами — по типу endpoint'а (DictionaryEndpoint, а не DeactivatableDictionaryEndpoint). Колонки
 * «Стан» просто нет в списке колонок ниже: у SecurityPortfolio нет isActive.
 */
@Component({
  selector: 'tp-portfolio-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatPaginatorModule,
    MatSortModule,
    MatTableModule,
    DictionaryNoData,
    DictionaryPanel,
    DictionaryRowActions,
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

        <ng-container matColumnDef="ifrsCategory">
          <th mat-header-cell mat-sort-header *matHeaderCellDef>Бізнес-модель МСФЗ 9</th>
          <td mat-cell class="tp-wrap" *matCellDef="let row">
            <span class="tp-mono">{{ row.ifrsCategory }}</span>
            <span class="tp-muted"> · {{ categoryLabel(row.ifrsCategory) }}</span>
          </td>
        </ng-container>

        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell class="tp-cell-actions" *matCellDef="let row">
            <tp-dictionary-row-actions [state]="editor" [item]="row" />
          </td>
        </ng-container>

        <tr mat-header-row *matHeaderRowDef="columns(); sticky: true"></tr>
        <tr mat-row *matRowDef="let row; columns: columns()"></tr>
        <tr *matNoDataRow>
          <td [attr.colspan]="columns().length"><tp-dictionary-no-data [state]="editor" /></td>
        </tr>
      </table>

      <mat-paginator showFirstLastButtons (page)="editor.list.onPage($event)" />
    </tp-dictionary-panel>
  `,
})
export class PortfolioEditor {
  readonly canEdit = input(false);

  private readonly paginator = viewChild(MatPaginator);
  private readonly sort = viewChild(MatSort);

  protected readonly editor = new DictionaryEditorState<SecurityPortfolio>({
    endpoint: inject(SecurityDictionariesApi).portfolios,
    dialog: PortfolioDialog,
    canEdit: this.canEdit,
    searchFields: ['code', 'name', 'ifrsCategory'],
    paginator: this.paginator,
    sort: this.sort,
  });

  protected readonly columns = this.editor.columns(['code', 'name', 'ifrsCategory']);

  protected readonly categoryLabel = ifrsCategoryLabel;
}
