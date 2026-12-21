import { ChangeDetectionStrategy, Component, input, viewChild } from '@angular/core';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';

import { DeactivatableDictionaryEndpoint } from '@core/dictionaries/dictionary-endpoint';
import { DictionaryItem, DictionaryItemDraft } from '@core/dictionaries/dictionary.model';
import { DictionaryEditorState } from './dictionary-editor-state';
import { DictionaryItemDialog, DictionaryItemDialogData } from './dictionary-item-dialog';
import { DictionaryNoData } from './dictionary-no-data';
import { DictionaryPanel } from './dictionary-panel';
import { DictionaryRowActions } from './dictionary-row-actions';
import { DictionaryStatus } from './dictionary-status';

/**
 * Редактор СТАНДАРТНОГО справочника — код, название, «діє». Ставится во вкладку экрана
 * «Довідники» любого блока: блок передаёт endpoint справочника из своего API и решает, можно ли
 * править. Своего кода стандартному справочнику на клиенте больше не нужно:
 *
 *   <tp-dictionary-editor [endpoint]="api.securityTypes" itemTitle="Тип цінного паперу"
 *                         [canEdit]="canEdit()" />
 *
 * Справочнику со своими полями нужен свой редактор — из тех же кирпичей (DictionaryEditorState,
 * DictionaryPanel), но со своими колонками и своей формой; образец — вкладка «Типи угод»
 * (features/securities/pages/security-dictionaries/deal-types). Расширять этот под все случаи не надо.
 */
@Component({
  selector: 'tp-dictionary-editor',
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

        <ng-container matColumnDef="name">
          <th mat-header-cell mat-sort-header *matHeaderCellDef>Назва</th>
          <td mat-cell class="tp-wrap" *matCellDef="let row">{{ row.name }}</td>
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
export class DictionaryEditor {
  /** Справочник из API блока, например SecurityDictionariesApi.securityTypes. */
  readonly endpoint = input.required<DeactivatableDictionaryEndpoint<DictionaryItem, DictionaryItemDraft>>();
  /** Одно значение — заголовок окна правки: «Тип цінного паперу». */
  readonly itemTitle = input.required<string>();
  /** Право записи блока: без него вкладка только показывает значения. */
  readonly canEdit = input(false);

  private readonly paginator = viewChild(MatPaginator);
  private readonly sort = viewChild(MatSort);

  protected readonly editor = new DictionaryEditorState<DictionaryItem>({
    endpoint: this.endpoint,
    dialog: DictionaryItemDialog,
    dialogData: (): Omit<DictionaryItemDialogData, 'item'> => ({
      endpoint: this.endpoint(),
      itemTitle: this.itemTitle(),
    }),
    canEdit: this.canEdit,
    searchFields: ['code', 'name'],
    paginator: this.paginator,
    sort: this.sort,
  });

  protected readonly columns = this.editor.columns(['code', 'name', 'isActive']);
}
