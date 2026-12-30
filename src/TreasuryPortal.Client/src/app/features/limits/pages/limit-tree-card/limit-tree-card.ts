import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepicker, MatDatepickerInput, MatDatepickerToggle } from '@angular/material/datepicker';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { LimitsAccess } from '@core/auth/access.model';
import { Auth } from '@core/auth/auth';
import { DialogService } from '@core/dialogs/dialog.service';
import { NotificationService } from '@core/notifications/notification.service';
import { Realtime } from '@core/realtime/realtime.service';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { AppDatePipe } from '@shared/pipes/app-date.pipe';
import { formatDate, toDate, toIsoDate } from '@shared/utils/date-utils';
import { LimitIssues } from '../../components/limit-issues/limit-issues';
import { LimitStatus } from '../../components/limit-status/limit-status';
import { MEASURE, RATE_MODE, editionText, isPastDay } from '../../data/limit-utils';
import { LimitsApi } from '../../data/limits.api';
import { LIMIT_TREE_ENTITY, LimitNode, LimitTree } from '../../data/limits.model';
import {
  LimitActivateDialog,
  LimitActivateDialogData,
} from '../../dialogs/limit-activate-dialog/limit-activate-dialog';
import { LimitCloseDialog, LimitCloseDialogData } from '../../dialogs/limit-close-dialog/limit-close-dialog';
import { LimitTreeDialog, LimitTreeDialogData } from '../../dialogs/limit-tree-dialog/limit-tree-dialog';
import { LimitNodePanel } from './limit-node-panel';
import { LimitNodeTree } from './limit-node-tree';

/**
 * Дерево лімітів — одна редакция: слева узлы, справа выбранный узел с условиями и суммами.
 *
 * Что можно менять, решает стан редакции: в чернетке — всё, в действующей — только суммы. Другая
 * структура — это новая редакция: чернетка-копия, которую вводят в действие с даты.
 */
@Component({
  selector: 'tp-limit-tree-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    MatButtonModule,
    // Три директивы, а не MatDatepickerModule: на странице маршрута модуль приносит свои английские
    // подписи календаря поверх наших.
    MatDatepicker,
    MatDatepickerInput,
    MatDatepickerToggle,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    PageHeader,
    EmptyState,
    LimitStatus,
    LimitIssues,
    LimitNodeTree,
    LimitNodePanel,
    AppDatePipe,
  ],
  templateUrl: './limit-tree-card.html',
  styleUrl: './limit-tree-card.scss',
})
export class LimitTreeCard {
  private readonly api = inject(LimitsApi);
  private readonly auth = inject(Auth);
  private readonly dialog = inject(MatDialog);
  private readonly dialogs = inject(DialogService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  /** Из адреса: /limits/trees/:id. */
  readonly id = input.required<string>();

  protected readonly editionText = editionText;
  protected readonly isPastDay = isPastDay;

  /** На какой день показать суммы; null — день выбирает база. У другой редакции — заново. */
  protected readonly onDate = linkedSignal<string, Date | null>({ source: this.id, computation: () => null });

  private readonly item = rxResource({
    params: () => ({ id: Number(this.id()), onDate: toIsoDate(this.onDate()) }),
    stream: ({ params }) => this.api.getTree(params.id, params.onDate),
  });

  protected readonly isLoading = this.item.isLoading;
  protected readonly hasError = computed(() => this.item.error() !== undefined);

  /**
   * Пока грузится другой день или другая редакция, на экране остаётся прежнее дерево: иначе
   * страница мигала бы пустотой. hasValue() обязателен: при ошибке value() бросает исключение.
   */
  protected readonly tree = linkedSignal<LimitTree | undefined, LimitTree | undefined>({
    source: () => (this.item.hasValue() ? this.item.value() : undefined),
    computation: (tree, previous) => tree ?? (this.hasError() ? undefined : previous?.value),
  });

  /** Выбранный узел. Его больше нет или открыли другую редакцию — корень. */
  protected readonly selectedId = linkedSignal<LimitNode[], number>({
    source: () => this.tree()?.nodes ?? [],
    computation: (nodes, previous) =>
      (nodes.find(node => node.id === previous?.value) ?? nodes.find(node => node.parentId == null))?.id ?? 0,
  });

  /** Только что добавленного узла в дереве ещё нет — до перечитывания остаётся прежний. */
  protected readonly node = linkedSignal<LimitNode | undefined, LimitNode | undefined>({
    source: () => this.tree()?.nodes.find(node => node.id === this.selectedId()),
    computation: (node, previous) => node ?? previous?.value,
  });

  protected readonly canEdit = computed(() => this.auth.can(LimitsAccess.Trees.write));

  private readonly lookupsResource = rxResource({
    // Читателю списки не нужны, и права на них у него нет
    params: () => (this.canEdit() ? true : undefined),
    stream: () => this.api.getLookups(),
  });
  protected readonly lookups = computed(() =>
    this.lookupsResource.hasValue() ? this.lookupsResource.value() : undefined,
  );

  protected readonly subtitle = computed(() => {
    const tree = this.tree();
    return tree
      ? `${tree.code} · ${MEASURE[tree.measure]} · ${tree.currency}, ${RATE_MODE[tree.rateMode].toLowerCase()}`
      : '';
  });

  protected readonly shownDate = computed(() => this.onDate() ?? toDate(this.tree()?.onDate));

  /** Чернетка этого же лимита, если её уже готовят. */
  protected readonly draft = computed(() =>
    this.tree()?.editions.find(edition => edition.status === 'DRAFT'),
  );

  /** Идёт действие над деревом: кнопки блокируются, а сигналы сервера ждут его конца. */
  protected readonly busy = signal(false);

  constructor() {
    inject(Realtime)
      .onEntity(LIMIT_TREE_ENTITY)
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        if (!this.busy()) {
          this.item.reload();
        }
      });
  }

  /** Панель изменила узел или сумму. */
  protected onChanged(selectId: number): void {
    this.selectedId.set(selectId);
    this.item.reload();
  }

  protected open(id: number): Promise<boolean> {
    return this.router.navigate(['/limits/trees', id]);
  }

  // --- Чернетка -------------------------------------------------------------------------------------

  protected async edit(tree: LimitTree): Promise<void> {
    const ref = this.dialog.open<LimitTreeDialog, LimitTreeDialogData, number>(LimitTreeDialog, {
      width: '640px',
      maxWidth: '96vw',
      disableClose: true,
      data: { tree },
    });

    if (await firstValueFrom(ref.afterClosed())) {
      this.item.reload();
    }
  }

  protected async activate(tree: LimitTree): Promise<void> {
    const ref = this.dialog.open<LimitActivateDialog, LimitActivateDialogData, string>(LimitActivateDialog, {
      width: '640px',
      maxWidth: '96vw',
      disableClose: true,
      data: { tree },
    });

    const validFrom = await firstValueFrom(ref.afterClosed());
    if (validFrom) {
      this.notifications.show(
        validFrom > toIsoDate(new Date())!
          ? `Заплановано: діятиме з ${formatDate(validFrom)}`
          : 'Дерево введено в дію',
      );
      this.onDate.set(null);
      this.item.reload();
    }
  }

  /** После удаления — к редакции, которая действует; нет её — к списку. */
  protected async remove(tree: LimitTree): Promise<void> {
    const confirmed = await this.dialogs.confirmDelete(
      `Видалити чернетку «${tree.name}» з усіма вузлами та сумами?`,
    );
    if (!confirmed) {
      return;
    }

    await this.run(async () => {
      await firstValueFrom(this.api.deleteTree(tree.id));
      this.notifications.show('Чернетку видалено');
      const current = tree.editions.find(edition => edition.status === 'ACTIVE');
      await (current ? this.open(current.id) : this.router.navigate(['/limits/trees']));
    });
  }

  // --- Введённая редакция ----------------------------------------------------------------------------

  protected async revise(tree: LimitTree): Promise<void> {
    await this.run(async () => {
      const response = await firstValueFrom(this.api.reviseTree(tree.id));
      this.notifications.show(
        response.res?.['isNew']
          ? 'Створено чернетку. Діюча редакція працює, доки ви не введете нову'
          : 'Чернетку вже почали готувати — її відкрито',
      );
      await this.open(Number(response.res?.['id']));
    });
  }

  protected async recall(tree: LimitTree): Promise<void> {
    const confirmed = await this.dialogs.confirm(
      'Повернути редакцію в чернетки? Вона не почне діяти, доки її не введуть у дію знову.',
      { title: 'Повернення в чернетку', confirmText: 'Повернути', cancelText: 'Відміна' },
    );
    if (confirmed) {
      await this.run(async () => {
        await firstValueFrom(this.api.recallTree(tree.id));
        this.item.reload();
      });
    }
  }

  protected async close(tree: LimitTree): Promise<void> {
    const ref = this.dialog.open<LimitCloseDialog, LimitCloseDialogData, boolean>(LimitCloseDialog, {
      width: '520px',
      maxWidth: '96vw',
      disableClose: true,
      data: { tree },
    });

    if (await firstValueFrom(ref.afterClosed())) {
      this.item.reload();
    }
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
    } catch {
      // Текст ошибки уже показал интерсептор
    } finally {
      this.busy.set(false);
    }
  }
}
