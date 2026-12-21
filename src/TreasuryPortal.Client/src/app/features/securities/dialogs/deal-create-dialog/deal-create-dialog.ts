import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import {
  FormField,
  FormRoot,
  form,
  hidden,
  maxLength,
  min,
  minDate,
  required,
  validate,
} from '@angular/forms/signals';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';

import { DialogService } from '@core/dialogs/dialog.service';
import { ActionResult } from '@shared/models/action-result.model';
import { AmountPipe } from '@shared/pipes/amount.pipe';
import { addDays, startOfDay, toIsoDate } from '@shared/utils/date-utils';
import { fieldError } from '@shared/utils/form-utils';
import { SecuritiesApi } from '../../data/securities.api';
import { Security } from '../../data/securities.model';
import { isTradable, securityLabel } from '../../data/security-utils';

/** Сколько бумаг показывать в подсказке: больше человек всё равно не просмотрит. */
const SUGGESTIONS_LIMIT = 30;

const QUANTITY_ERROR = 'Ціле число, не менше 1';
const PRICE_ERROR = 'Ціна має бути більшою за нуль';

/** Модель формы новой угоды. */
interface DealForm {
  dealType: string;
  /** Пока человек печатает, здесь строка; выбрал из подсказки — объект бумаги. */
  security: Security | string | null;
  dealDate: Date | null;
  settlementDate: Date | null;
  quantity: number | null;
  price: number | null;
  currency: string;
  counterparty: string;
  portfolio: string;
  comment: string;
}

/**
 * Нова угода з цінним папером. Окно само сохраняет угоду и закрывается только после успешного
 * ответа — с результатом сохранения ({ result, id, number }), чтобы список назвал номер.
 * Если база отказала, окно остаётся открытым вместе с введённым, а текст ошибки показывает
 * интерсептор.
 *
 * Форма — Signal Form: модель — сигнал DealForm, проверки — в схеме form(…), отправку ведёт
 * <form [formRoot]>: submit() помечает поля тронутыми и до сохранения доходит, только если
 * ошибок нет.
 *
 * Выпадающие списки и бумаги отдаёт контроллер угод под правом записи угод
 * (api/securities/deals/lookups и …/securities): создать угоду можно без прав на справочники
 * блока и на сам довідник ЦП. Каждый список — из своего справочника, только действующие значения.
 *
 * Справочники здесь не только подписи — их флаги решают, что показывает окно:
 *  * тип угоди: requiresCounterparty — есть ли поле контрагента, settlementDays — дата розрахунків
 *    по умолчанию (дата угоди + N днів);
 *  * валюта: minorUnits — сколько знаков у суммы.
 * Те же правила проверяет и применяет csen.security_deal_save: база форме не доверяет.
 */
@Component({
  selector: 'tp-deal-create-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormField,
    FormRoot,
    MatAutocompleteModule,
    MatButtonModule,
    MatDatepickerModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    AmountPipe,
  ],
  templateUrl: './deal-create-dialog.html',
  styleUrl: './deal-create-dialog.scss',
})
export class DealCreateDialog {
  protected readonly dialogRef = inject<MatDialogRef<DealCreateDialog, ActionResult>>(MatDialogRef);
  private readonly api = inject(SecuritiesApi);
  private readonly dialogs = inject(DialogService);

  /** Текст ошибки поля для <mat-error>. */
  protected readonly fieldError = fieldError;

  private readonly lookups = rxResource({ stream: () => this.api.getDealLookups() });

  /** hasValue() обязателен: у ресурса в состоянии ошибки value() бросает исключение. */
  private readonly lookupValues = computed(() =>
    this.lookups.hasValue() ? this.lookups.value() : undefined,
  );

  private readonly securities = rxResource({
    stream: () => this.api.getDealSecurities(),
    defaultValue: [] as Security[],
  });

  protected readonly isLoading = computed(() => this.lookups.isLoading() || this.securities.isLoading());

  protected readonly dealTypes = computed(() => this.lookupValues()?.dealTypes ?? []);
  protected readonly currencies = computed(() => this.lookupValues()?.currencies ?? []);
  protected readonly counterparties = computed(() => this.lookupValues()?.counterparties ?? []);
  protected readonly portfolios = computed(() => this.lookupValues()?.portfolios ?? []);

  /**
   * Погашенные бумаги в новую угоду не берём: их отсеивает внешняя система (activeOnly),
   * здесь — страховка по дате.
   */
  private readonly tradable = computed(() =>
    (this.securities.hasValue() ? this.securities.value() : []).filter(security => isTradable(security)),
  );

  private readonly today = startOfDay(new Date());

  private readonly model = signal<DealForm>({
    dealType: '',
    security: null,
    dealDate: this.today,
    settlementDate: this.today,
    quantity: null,
    price: null,
    currency: '',
    counterparty: '',
    portfolio: '',
    comment: '',
  });

  /** Выбранный тип угоди: его флаги решают, что показывает окно. */
  protected readonly dealType = computed(() =>
    this.dealTypes().find(type => type.code === this.model().dealType),
  );

  /** Поле контрагента — только если тип угоди его требует; пока тип не выбран, поле есть. */
  protected readonly requiresCounterparty = computed(() => this.dealType()?.requiresCounterparty ?? true);

  protected readonly form = form(
    this.model,
    p => {
      required(p.dealType, { message: 'Оберіть тип угоди' });

      required(p.security, { message: 'Оберіть цінний папір' });
      validate(p.security, ({ value }) => {
        const security = value();
        return typeof security === 'string' && security !== ''
          ? { kind: 'notSelected', message: 'Оберіть папір зі списку' }
          : undefined;
      });

      required(p.dealDate, { message: 'Вкажіть дату угоди' });
      required(p.settlementDate, { message: 'Вкажіть дату розрахунків' });
      // Дата розрахунків не раньше даты угоды — то же правило проверяет сервер
      minDate(
        p.settlementDate,
        ({ valueOf }) => {
          const dealDate = valueOf(p.dealDate);
          return dealDate ? startOfDay(dealDate) : undefined;
        },
        { message: 'Не раніше дати угоди' },
      );

      // Типу угоди контрагент не нужен — поле скрыто и не проверяется
      hidden(p.counterparty, () => !this.requiresCounterparty());
      required(p.counterparty, { message: 'Оберіть контрагента' });

      required(p.portfolio, { message: 'Оберіть портфель' });

      required(p.quantity, { message: QUANTITY_ERROR });
      min(p.quantity, 1, { message: QUANTITY_ERROR });
      validate(p.quantity, ({ value }) => {
        const quantity = value();
        return quantity == null || Number.isInteger(quantity)
          ? undefined
          : { kind: 'integer', message: QUANTITY_ERROR };
      });

      required(p.price, { message: PRICE_ERROR });
      min(p.price, 0, { message: PRICE_ERROR });
      validate(p.price, ({ value }) =>
        value() === 0 ? { kind: 'positive', message: PRICE_ERROR } : undefined,
      );

      required(p.currency, { message: 'Оберіть валюту' });
      maxLength(p.comment, 500);
    },
    { submission: { action: () => this.save() } },
  );

  /** Текст, который человек набрал в поле бумаги, — по нему подсказка. */
  private readonly securityQuery = computed(() => {
    const security = this.model().security;
    return typeof security === 'string' ? security : '';
  });

  protected readonly suggestions = computed(() => {
    const query = this.securityQuery().trim().toLocaleLowerCase('uk');
    const all = this.tradable();
    const found = query
      ? all.filter(
          security =>
            security.isin.toLocaleLowerCase('uk').includes(query) ||
            security.name.toLocaleLowerCase('uk').includes(query),
        )
      : all;
    return found.slice(0, SUGGESTIONS_LIMIT);
  });

  /** Сумма угоды — подсказка до сохранения; настоящую посчитает и сохранит база. */
  protected readonly amount = computed(() => {
    const { quantity, price } = this.model();
    return quantity && price ? quantity * price : null;
  });

  /** Знаков после запятой у суммы — из справочника валют; база округляет так же. */
  protected readonly minorUnits = computed(
    () => this.currencies().find(currency => currency.code === this.model().currency)?.minorUnits ?? 2,
  );

  protected readonly displaySecurity = (value: Security | string | null): string =>
    typeof value === 'string' ? value : securityLabel(value);

  /** Выбрали бумагу — валюта угоды по умолчанию её валюта; поменять можно. */
  protected onSecuritySelected(event: MatAutocompleteSelectedEvent): void {
    const security = event.option.value as Security;
    if (this.currencies().some(currency => currency.code === security.currency)) {
      this.form.currency().value.set(security.currency);
    }
  }

  /**
   * Сменили тип угоди или дату угоди — дата розрахунків = дата угоди + T+N типа. Её можно
   * поправить руками: она держится до следующей смены типа или даты угоди.
   */
  protected applyDealType(): void {
    const type = this.dealType();
    const dealDate = this.model().dealDate;
    if (type && dealDate) {
      this.form.settlementDate().value.set(addDays(dealDate, type.settlementDays));
    }
  }

  protected async cancel(): Promise<void> {
    if (this.form().dirty() && !(await this.dialogs.confirmLeave())) {
      return;
    }
    this.dialogRef.close();
  }

  /** Сохранение — action отправки формы: сюда доходит только форма без ошибок. */
  private async save(): Promise<void> {
    const value = this.model();
    const security = value.security as Security;

    try {
      const response = await firstValueFrom(
        this.api.createDeal({
          dealType: value.dealType,
          isin: security.isin,
          securityName: security.name,
          dealDate: toIsoDate(value.dealDate)!,
          settlementDate: toIsoDate(value.settlementDate)!,
          quantity: value.quantity!,
          price: value.price!,
          currency: value.currency,
          counterparty: this.requiresCounterparty() ? value.counterparty : null,
          portfolio: value.portfolio,
          comment: value.comment.trim() || null,
        }),
      );
      this.dialogRef.close(response?.res ?? {});
    } catch {
      // Текст ошибки уже показал интерсептор; окно остаётся открытым вместе с введённым
    }
  }
}
