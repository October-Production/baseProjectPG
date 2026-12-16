import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';

import { nameByCode } from '@core/dictionaries/dictionary.model';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { AmountPipe } from '@shared/pipes/amount.pipe';
import { AppDatePipe } from '@shared/pipes/app-date.pipe';
import { startOfDay, toDate } from '@shared/utils/date-utils';
import { SecuritiesApi } from '../../data/securities.api';
import { SecurityCard } from '../../data/securities.model';

/**
 * Картка цінного паперу: параметры выпуска и график купонов. Только просмотр — справочник
 * ведёт внешняя система. Название типа — из справочника блока в нашей базе, как в списке.
 *
 * ISIN приходит из адреса (/securities/catalog/:isin) прямо во input: так настроен роутер
 * (withComponentInputBinding), ActivatedRoute здесь не нужен.
 */
@Component({
  selector: 'tp-security-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTableModule,
    PageHeader,
    EmptyState,
    AmountPipe,
    AppDatePipe,
  ],
  templateUrl: './security-card.html',
  styleUrl: './security-card.scss',
})
export class SecurityCardPage {
  private readonly api = inject(SecuritiesApi);

  readonly isin = input.required<string>();

  protected readonly couponColumns = ['number', 'paymentDate', 'rate', 'amountPerSecurity'] as const;

  private readonly card = rxResource({
    params: () => this.isin(),
    stream: ({ params }) => this.api.getCard(params),
  });

  private readonly lookups = rxResource({ stream: () => this.api.getCatalogLookups() });

  protected readonly isLoading = this.card.isLoading;

  /** hasValue() обязателен: у ресурса в состоянии ошибки value() бросает исключение. */
  protected readonly value = computed<SecurityCard | undefined>(() =>
    this.card.hasValue() ? this.card.value() : undefined,
  );

  protected readonly hasError = computed(() => this.card.error() !== undefined);

  /** Название типа по коду; справочник не ответил — сам код. */
  protected readonly typeName = computed(() =>
    nameByCode(this.lookups.hasValue() ? this.lookups.value().securityTypes : null, this.value()?.type),
  );

  /** Ближайший купон, который ещё не выплачен, — его строку видно сразу. */
  protected readonly nextCouponNumber = computed(() => {
    const today = startOfDay(new Date()).getTime();
    return (
      this.value()?.coupons.find(coupon => (toDate(coupon.paymentDate)?.getTime() ?? 0) >= today)?.number ??
      null
    );
  });
}
