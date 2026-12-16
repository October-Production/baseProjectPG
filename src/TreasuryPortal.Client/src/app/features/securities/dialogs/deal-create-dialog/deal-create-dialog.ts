import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { map, merge, startWith } from 'rxjs';

import { DialogService } from '@core/dialogs/dialog.service';
import { ActionResult } from '@shared/models/action-result.model';
import { AmountPipe } from '@shared/pipes/amount.pipe';
import { addDays, startOfDay, toIsoDate } from '@shared/utils/date-utils';
import { markAllTouched, showFieldError } from '@shared/utils/form-utils';
import { SecuritiesApi } from '../../data/securities.api';
import { Security } from '../../data/securities.model';
import { isTradable, securityLabel } from '../../data/security-utils';

/** Сколько бумаг показывать в подсказке: больше человек всё равно не просмотрит. */
const SUGGESTIONS_LIMIT = 30;

/**
 * Нова угода з цінним папером. Окно само сохраняет угоду и закрывается только после успешного
 * ответа — с результатом сохранения ({ result, id, number }), чтобы список назвал номер.
 * Если база отказала, окно остаётся открытым вместе с введённым, а текст ошибки показывает
 * интерсептор.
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
    ReactiveFormsModule,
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

  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly showError = showFieldError;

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

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      dealType: ['', Validators.required],
      // Пока человек печатает, здесь строка; выбрал из подсказки — объект бумаги
      security: new FormControl<Security | string | null>(null, [Validators.required, selectedSecurity]),
      dealDate: new FormControl<Date | null>(this.today, Validators.required),
      settlementDate: new FormControl<Date | null>(this.today, Validators.required),
      quantity: new FormControl<number | null>(null, [Validators.required, Validators.min(1), wholeNumber]),
      price: new FormControl<number | null>(null, [Validators.required, Validators.min(0.000001)]),
      currency: ['', Validators.required],
      counterparty: ['', Validators.required],
      portfolio: ['', Validators.required],
      comment: ['', Validators.maxLength(500)],
    },
    { validators: settlementNotBeforeDeal },
  );

  private readonly securityQuery = toSignal(
    this.form.controls.security.valueChanges.pipe(
      startWith(this.form.controls.security.value),
      map(value => (typeof value === 'string' ? value : '')),
    ),
    { initialValue: '' },
  );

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

  private readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  /** Сумма угоды — подсказка до сохранения; настоящую посчитает и сохранит база. */
  protected readonly amount = computed(() => {
    const { quantity, price } = this.values();
    return quantity && price ? quantity * price : null;
  });

  /** Выбранный тип угоди: его флаги решают, что показывает окно. */
  protected readonly dealType = computed(() =>
    this.dealTypes().find(type => type.code === this.values().dealType),
  );

  /** Поле контрагента — только если тип угоди его требует; пока тип не выбран, поле есть. */
  protected readonly requiresCounterparty = computed(() => this.dealType()?.requiresCounterparty ?? true);

  /** Знаков после запятой у суммы — из справочника валют; база округляет так же. */
  protected readonly minorUnits = computed(
    () => this.currencies().find(currency => currency.code === this.values().currency)?.minorUnits ?? 2,
  );

  constructor() {
    // Сменили тип угоди или дату угоди — флаги типа применяются заново. Дату розрахунків
    // можно поправить руками: она держится до следующей смены типа или даты угоди
    const { dealType, dealDate } = this.form.controls;
    merge(dealType.valueChanges, dealDate.valueChanges)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.applyDealType());
  }

  protected readonly displaySecurity = (value: Security | string | null): string =>
    typeof value === 'string' ? value : securityLabel(value);

  /** Выбрали бумагу — валюта угоды по умолчанию её валюта; поменять можно. */
  protected onSecuritySelected(event: MatAutocompleteSelectedEvent): void {
    const security = event.option.value as Security;
    if (this.currencies().some(currency => currency.code === security.currency)) {
      this.form.controls.currency.setValue(security.currency);
    }
  }

  /** Флаги выбранного типа угоди: поле контрагента и дата розрахунків = дата угоди + T+N. */
  private applyDealType(): void {
    const type = this.dealTypes().find(item => item.code === this.form.controls.dealType.value);
    if (!type) {
      return;
    }

    // Выключенное поле не проверяется и не мешает сохранить; его значение сбрасывается
    const counterparty = this.form.controls.counterparty;
    if (type.requiresCounterparty) {
      counterparty.enable({ emitEvent: false });
    } else {
      counterparty.reset('', { emitEvent: false });
      counterparty.disable({ emitEvent: false });
    }

    const dealDate = this.form.controls.dealDate.value;
    if (dealDate) {
      this.form.controls.settlementDate.setValue(addDays(dealDate, type.settlementDays));
    }
  }

  protected async cancel(): Promise<void> {
    if (this.form.dirty && !(await this.dialogs.confirmLeave())) {
      return;
    }
    this.dialogRef.close();
  }

  protected save(): void {
    this.submitted.set(true);
    if (this.form.invalid) {
      markAllTouched(this.form);
      return;
    }

    const value = this.form.getRawValue();
    const security = value.security as Security;

    this.saving.set(true);
    this.api
      .createDeal({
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
      })
      .subscribe({
        next: response => this.dialogRef.close(response?.res ?? {}),
        // Текст ошибки уже показал интерсептор; окно остаётся открытым вместе с введённым
        error: () => this.saving.set(false),
      });
  }
}

/** Бумага выбрана из подсказки, а не просто набран текст. */
const selectedSecurity: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value: unknown = control.value;
  return value == null || value === '' || (typeof value === 'object' && 'isin' in value)
    ? null
    : { notSelected: true };
};

const wholeNumber: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
  control.value == null || Number.isInteger(control.value) ? null : { wholeNumber: true };

/** Дата расчётов не раньше даты угоды — то же правило проверяет сервер. */
const settlementNotBeforeDeal: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const deal = group.get('dealDate')?.value as Date | null;
  const settlement = group.get('settlementDate')?.value as Date | null;
  return deal && settlement && startOfDay(settlement) < startOfDay(deal)
    ? { settlementBeforeDeal: true }
    : null;
};
