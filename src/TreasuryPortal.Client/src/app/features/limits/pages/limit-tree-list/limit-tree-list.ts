import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { LimitsAccess } from '@core/auth/access.model';
import { Auth } from '@core/auth/auth';
import { Realtime } from '@core/realtime/realtime.service';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { AmountPipe } from '@shared/pipes/amount.pipe';
import { AppDatePipe } from '@shared/pipes/app-date.pipe';
import { ListController, ListStateService } from '@shared/utils/list-controller';
import { LimitStatus } from '../../components/limit-status/limit-status';
import { periodText } from '../../data/limit-utils';
import { LimitsApi } from '../../data/limits.api';
import { LIMIT_TREE_ENTITY, LimitTreeSummary } from '../../data/limits.model';
import { LimitTreeDialog, LimitTreeDialogData } from '../../dialogs/limit-tree-dialog/limit-tree-dialog';

/**
 * Дерева лімітів: по строке на редакцию — чернетки, действующие и запланированные. Клик открывает
 * дерево. Закрытые редакции — по переключателю: их отдельно спрашивают у сервера.
 */
@Component({
  selector: 'tp-limit-tree-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormField,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatSlideToggleModule,
    MatSortModule,
    MatTableModule,
    PageHeader,
    EmptyState,
    LimitStatus,
    AmountPipe,
    AppDatePipe,
  ],
  templateUrl: './limit-tree-list.html',
  styleUrl: './limit-tree-list.scss',
})
export class LimitTreeList {
  private readonly api = inject(LimitsApi);
  private readonly auth = inject(Auth);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);

  protected readonly canEdit = computed(() => this.auth.can(LimitsAccess.Trees.write));

  protected readonly columns = ['name', 'status', 'validFrom', 'amount', 'nodeCount', 'changedAt'] as const;

  protected readonly periodText = periodText;

  protected readonly showClosed = signal(false);

  private readonly trees = rxResource({
    params: () => this.showClosed(),
    stream: ({ params }) => this.api.getTrees(params),
    defaultValue: [] as LimitTreeSummary[],
  });

  protected readonly isLoading = this.trees.isLoading;
  protected readonly hasError = computed(() => this.trees.error() !== undefined);

  private readonly paginator = viewChild(MatPaginator);
  private readonly sort = viewChild(MatSort);

  protected readonly list = new ListController<LimitTreeSummary>(
    { state: inject(ListStateService).get('limit-trees'), searchFields: ['name', 'code'] },
    this.paginator,
    this.sort,
  );

  constructor() {
    // hasValue() обязателен: у ресурса в состоянии ошибки value() бросает исключение
    effect(() => this.list.rows.set(this.trees.hasValue() ? this.trees.value() : []));

    inject(Realtime)
      .onEntity(LIMIT_TREE_ENTITY)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.trees.reload());
  }

  protected open(row: LimitTreeSummary): void {
    void this.router.navigate(['/limits/trees', row.id]);
  }

  /** Новое дерево сразу открывается: дальше его собирают в карточке. */
  protected async create(): Promise<void> {
    const ref = this.dialog.open<LimitTreeDialog, LimitTreeDialogData, number>(LimitTreeDialog, {
      width: '640px',
      maxWidth: '96vw',
      disableClose: true,
      data: { sources: this.trees.hasValue() ? this.trees.value() : [] },
    });

    const id = await firstValueFrom(ref.afterClosed());
    if (id) {
      await this.router.navigate(['/limits/trees', id]);
    }
  }
}
