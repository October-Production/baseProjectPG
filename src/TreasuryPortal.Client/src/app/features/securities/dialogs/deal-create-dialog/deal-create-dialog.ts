import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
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
import { map, startWith } from 'rxjs';

import { DialogService } from '@core/dialogs/dialog.service';
import { DictionariesApi } from '@core/dictionaries/dictionaries.api';
import { Dictionaries, DictionaryItem, DictionaryName } from '@core/dictionaries/dictionary.model';
import { ActionResult } from '@shared/models/action-result.model';
import { AmountPipe } from '@shared/pipes/amount.pipe';
import { startOfDay, toIsoDate } from '@shared/utils/date-utils';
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
 * Справочники для выпадающих списков приходят одним запросом (api/dictionaries, только
 * действующие значения), бумаги — из контроллера угод: создать угоду можно и без права
 * на сам довідник ЦП.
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
  private readonly dictionaries = inject(DictionariesApi);
  private readonly dialogs = inject(DialogService);

  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly showError = showFieldError;

  private readonly lookups = rxResource({
    stream: () =>
      this.dictionaries.getActiveMany([
        Dictionaries.SecurityDealType,
        Dictionaries.Currency,
        Dictionaries.Counterparty,
      ]),
  });

  private readonly securities = rxResource({
    stream: () => this.api.getDealSecurities(),
    defaultValue: [] as Security[],
  });

  protected readonly isLoading = computed(() => this.lookups.isLoading() || this.securities.isLoading());

  protected readonly dealTypes = computed(() => this.lookup(Dictionaries.SecurityDealType));
  protected readonly currencies = computed(() => this.lookup(Dictionaries.Currency));
  protected readonly counterparties = computed(() => this.lookup(Dictionaries.Counterparty));

  /** Погашенные бумаги в новую угоду не берём. */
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

  protected readonly displaySecurity = (value: Security | string | null): string =>
    typeof value === 'string' ? value : securityLabel(value);

  /** Выбрали бумагу — валюта угоды по умолчанию её валюта; поменять можно. */
  protected onSecuritySelected(event: MatAutocompleteSelectedEvent): void {
    const security = event.option.value as Security;
    if (this.currencies().some(currency => currency.code === security.currency)) {
      this.form.controls.currency.setValue(security.currency);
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
        counterparty: value.counterparty,
        comment: value.comment.trim() || null,
      })
      .subscribe({
        next: response => this.dialogRef.close(response?.res ?? {}),
        // Текст ошибки уже показал интерсептор; окно остаётся открытым вместе с введённым
        error: () => this.saving.set(false),
      });
  }

  private lookup(name: DictionaryName): DictionaryItem[] {
    return (this.lookups.hasValue() ? this.lookups.value()?.[name] : undefined) ?? [];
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
  return deal && settlement && startOfDay(settlement) < startOfDay(deal) ? { settlementBeforeDeal: true } : null;
};
