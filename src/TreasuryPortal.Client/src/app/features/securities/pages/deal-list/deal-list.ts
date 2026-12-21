import { ChangeDetectionStrategy, Component, computed, effect, inject, viewChild } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { firstValueFrom } from 'rxjs';

import { SecuritiesAccess } from '@core/auth/access.model';
import { Auth } from '@core/auth/auth';
import { NotificationService } from '@core/notifications/notification.service';
import { Realtime } from '@core/realtime/realtime.service';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { ActionResult } from '@shared/models/action-result.model';
import { AmountPipe } from '@shared/pipes/amount.pipe';
import { AppDatePipe } from '@shared/pipes/app-date.pipe';
import { ListController, ListStateService } from '@shared/utils/list-controller';
import { SecuritiesApi } from '../../data/securities.api';
import { SECURITY_DEAL_ENTITY, SecurityDeal } from '../../data/securities.model';
import { DealCreateDialog } from '../../dialogs/deal-create-dialog/deal-create-dialog';

/**
 * Угоди з цінними паперами: список из нашей базы и создание новой угоды в окне.
 *
 * Кнопка «Нова угода» есть только у права записи — у читателя её просто нет, а не «неактивна».
 * Список перечитывает себя по событию security_deal: если функция сохранения сообщит о новой
 * угоде через pg_notify (db/README.md, раздел 7), её увидят все, у кого открыт этот экран.
 */
@Component({
  selector: 'tp-deal-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormField,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatSortModule,
    MatTableModule,
    PageHeader,
    EmptyState,
    AmountPipe,
    AppDatePipe,
  ],
  templateUrl: './deal-list.html',
  styleUrl: './deal-list.scss',
})
export class DealList {
  private readonly api = inject(SecuritiesApi);
  private readonly auth = inject(Auth);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly canCreate = computed(() => this.auth.can(SecuritiesAccess.Deals.write));

  protected readonly columns = [
    'number',
    'dealDate',
    'dealType',
    'security',
    'quantity',
    'price',
    'amount',
    'currency',
    'counterparty',
    'portfolio',
    'settlementDate',
    'status',
  ] as const;

  private readonly deals = rxResource({
    stream: () => this.api.getDeals(),
    defaultValue: [] as SecurityDeal[],
  });

  protected readonly isLoading = this.deals.isLoading;
  protected readonly hasError = computed(() => this.deals.error() !== undefined);

  private readonly paginator = viewChild(MatPaginator);
  private readonly sort = viewChild(MatSort);

  protected readonly list = new ListController<SecurityDeal>(
    {
      // При первом заходе — новые угоды сверху; дальше — как оставил пользователь
      state: inject(ListStateService).get('securities-deals', {
        sortActive: 'dealDate',
        sortDirection: 'desc',
      }),
      searchFields: [
        'number',
        'isin',
        'securityName',
        'counterparty',
        'counterpartyName',
        'dealTypeName',
        'portfolioName',
      ],
    },
    this.paginator,
    this.sort,
  );

  constructor() {
    // hasValue() обязателен: у ресурса в состоянии ошибки value() бросает исключение
    effect(() => this.list.rows.set(this.deals.hasValue() ? this.deals.value() : []));

    inject(Realtime)
      .onEntity(SECURITY_DEAL_ENTITY)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.deals.reload());
  }

  protected async create(): Promise<void> {
    const ref = this.dialog.open<DealCreateDialog, void, ActionResult>(DealCreateDialog, {
      width: '760px',
      maxWidth: '96vw',
      disableClose: true,
    });

    const result = await firstValueFrom(ref.afterClosed());
    if (!result) {
      return;
    }

    const number = result['number'];
    this.notifications.show(number ? `Угоду № ${String(number)} створено` : 'Угоду створено');
    this.deals.reload();
  }
}
