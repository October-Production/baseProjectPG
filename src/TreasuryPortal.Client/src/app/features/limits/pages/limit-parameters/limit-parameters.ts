import { ChangeDetectionStrategy, Component, computed, inject, viewChild } from '@angular/core';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';

import { LimitsAccess } from '@core/auth/access.model';
import { Auth } from '@core/auth/auth';
import { DictionaryEditorState } from '@shared/components/dictionary-editor/dictionary-editor-state';
import { DictionaryNoData } from '@shared/components/dictionary-editor/dictionary-no-data';
import { DictionaryPanel } from '@shared/components/dictionary-editor/dictionary-panel';
import { DictionaryRowActions } from '@shared/components/dictionary-editor/dictionary-row-actions';
import { DictionaryStatus } from '@shared/components/dictionary-editor/dictionary-status';
import { PageHeader } from '@shared/components/page-header/page-header';
import { VALUE_TYPE } from '../../data/limit-utils';
import { LimitsApi } from '../../data/limits.api';
import { LimitParameter } from '../../data/limits.model';
import { LimitParameterDialog } from './limit-parameter-dialog';

/** Параметри: по каким признакам угоди бизнес может сузить лимит. Обычный редактор справочника. */
@Component({
  selector: 'tp-limit-parameters',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatPaginatorModule,
    MatSortModule,
    MatTableModule,
    PageHeader,
    DictionaryPanel,
    DictionaryRowActions,
    DictionaryNoData,
    DictionaryStatus,
  ],
  template: `
    <div class="tp-page">
      <tp-page-header
        title="Параметри лімітів"
        subtitle="За якими ознаками угоди можна звузити ліміт. Звідси параметри й значення беруть вузли дерев"
      />

      <tp-dictionary-panel [state]="editor">
        <table mat-table matSort class="tp-table" [dataSource]="editor.list.datasource">
          <ng-container matColumnDef="name">
            <th mat-header-cell mat-sort-header *matHeaderCellDef>Назва</th>
            <td mat-cell class="tp-wrap" *matCellDef="let row">{{ row.name }}</td>
          </ng-container>

          <ng-container matColumnDef="code">
            <th mat-header-cell mat-sort-header *matHeaderCellDef>Поле угоди</th>
            <td mat-cell class="tp-mono" *matCellDef="let row">{{ row.code }}</td>
          </ng-container>

          <ng-container matColumnDef="valueType">
            <th mat-header-cell mat-sort-header *matHeaderCellDef>Вид</th>
            <td mat-cell *matCellDef="let row">
              {{ valueTypes[row.valueType] }}{{ row.unit ? ', ' + row.unit : '' }}
            </td>
          </ng-container>

          <ng-container matColumnDef="values">
            <th mat-header-cell *matHeaderCellDef>Значення</th>
            <td mat-cell class="tp-wrap" *matCellDef="let row">{{ valuesText(row) }}</td>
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
    </div>
  `,
})
export class LimitParameters {
  private readonly auth = inject(Auth);

  private readonly paginator = viewChild(MatPaginator);
  private readonly sort = viewChild(MatSort);

  protected readonly valueTypes: Readonly<Record<string, string>> = VALUE_TYPE;

  protected readonly editor = new DictionaryEditorState<LimitParameter>({
    endpoint: inject(LimitsApi).parameters,
    dialog: LimitParameterDialog,
    dialogWidth: '720px',
    canEdit: computed(() => this.auth.can(LimitsAccess.Parameters.write)),
    searchFields: ['name', 'code'],
    paginator: this.paginator,
    sort: this.sort,
  });

  protected readonly columns = this.editor.columns(['name', 'code', 'valueType', 'values', 'isActive']);

  /** Готовый справочник — его названием, свой перечень — действующими значениями. */
  protected valuesText(parameter: LimitParameter): string {
    if (parameter.valueType !== 'LIST') {
      return '';
    }
    return parameter.dictionary
      ? `Довідник «${parameter.dictionaryName ?? parameter.dictionary}»`
      : parameter.values
          .filter(value => value.isActive)
          .map(value => value.name)
          .join(', ');
  }
}
