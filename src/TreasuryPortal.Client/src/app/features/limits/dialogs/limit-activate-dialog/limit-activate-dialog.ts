import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormField, FormRoot, form, minDate, required } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { firstValueFrom } from 'rxjs';

import { startOfDay, toDate, toIsoDate } from '@shared/utils/date-utils';
import { fieldError } from '@shared/utils/form-utils';
import { LimitIssues } from '../../components/limit-issues/limit-issues';
import { activationNotes } from '../../data/limit-utils';
import { LimitsApi } from '../../data/limits.api';
import { LimitTree } from '../../data/limits.model';

export interface LimitActivateDialogData {
  tree: LimitTree;
}

/**
 * Ввод чернетки в действие. Замечания проверки зависят от дня: сумма могла ещё не начаться, —
 * поэтому дерево перечитывается на выбранную дату. С ошибкой кнопка закрыта; то же ещё раз
 * проверит база. Возвращает день, с которого редакция действует, — yyyy-MM-dd.
 */
@Component({
  selector: 'tp-limit-activate-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatDatepickerModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    LimitIssues,
  ],
  template: `
    <h2 mat-dialog-title>Введення в дію</h2>

    <form [formRoot]="form">
      <mat-dialog-content class="tp-form-stack">
        <mat-form-field>
          <mat-label>Діє з</mat-label>
          <input matInput [formField]="form.validFrom" [matDatepicker]="validFromPicker" />
          <mat-datepicker-toggle matIconSuffix [for]="validFromPicker" />
          <mat-datepicker #validFromPicker />
          <mat-error>{{ fieldError(form.validFrom) }}</mat-error>
        </mat-form-field>

        @for (note of notes(); track note) {
          <p>{{ note }}</p>
        }
        <p>Після цього вузли й умови не змінюють, а суми — можна.</p>

        @if (check.isLoading()) {
          <mat-progress-bar mode="indeterminate" />
        } @else if (issues().length) {
          <section>
            <h3>{{ hasErrors() ? 'Спершу виправте помилки' : 'Зверніть увагу' }}</h3>
            <tp-limit-issues [issues]="issues()" />
          </section>
        }
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button matButton type="button" [disabled]="form().submitting()" (click)="dialogRef.close()">
          Скасувати
        </button>
        <button matButton="filled" type="submit" [disabled]="form().submitting() || !canActivate()">
          Ввести в дію
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    p {
      margin: 0;
    }

    h3 {
      margin: 0 0 4px;
      font: var(--mat-sys-title-small);
    }
  `,
})
export class LimitActivateDialog {
  private readonly data = inject<LimitActivateDialogData>(MAT_DIALOG_DATA);
  protected readonly dialogRef = inject<MatDialogRef<LimitActivateDialog, string>>(MatDialogRef);
  private readonly api = inject(LimitsApi);

  protected readonly fieldError = fieldError;

  private readonly today = startOfDay(new Date());

  /** По умолчанию — день, на который дерево только что смотрели в карточке. */
  private readonly model = signal<{ validFrom: Date | null }>({
    validFrom: notBefore(this.today, toDate(this.data.tree.onDate)),
  });

  protected readonly form = form(
    this.model,
    p => {
      required(p.validFrom, { message: 'Вкажіть дату' });
      minDate(p.validFrom, this.today, { message: 'Не раніше сьогоднішньої дати' });
    },
    { submission: { action: () => this.save() } },
  );

  protected readonly check = rxResource({
    params: () => (this.form().valid() ? (toIsoDate(this.model().validFrom) ?? undefined) : undefined),
    stream: ({ params }) => this.api.getTree(this.data.tree.id, params),
  });

  /** hasValue() обязателен: у ресурса в состоянии ошибки value() бросает исключение. */
  protected readonly issues = computed(() => (this.check.hasValue() ? this.check.value().issues : []));
  protected readonly hasErrors = computed(() => this.issues().some(issue => issue.level === 'error'));
  protected readonly canActivate = computed(() => this.check.hasValue() && !this.hasErrors());

  /** Что станет с действующей и запланированной редакциями. */
  protected readonly notes = computed(() => {
    const validFrom = toIsoDate(this.model().validFrom);
    return validFrom ? activationNotes(this.data.tree.editions, validFrom) : [];
  });

  /** Версия — та, что была в карточке: чужие правки, которых пользователь не видел, база не пропустит. */
  private async save(): Promise<void> {
    const { id, version } = this.data.tree;
    const validFrom = toIsoDate(this.model().validFrom)!;
    try {
      await firstValueFrom(this.api.activateTree(id, validFrom, version));
      this.dialogRef.close(validFrom);
    } catch {
      // Текст ошибки уже показал интерсептор
    }
  }
}

function notBefore(min: Date, date: Date | null): Date {
  return date && date > min ? date : min;
}
