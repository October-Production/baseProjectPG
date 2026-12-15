import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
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
import { MatTooltipModule } from '@angular/material/tooltip';
import { firstValueFrom } from 'rxjs';

import { DialogService } from '@core/dialogs/dialog.service';
import { DictionariesApi } from '@core/dictionaries/dictionaries.api';
import { DictionaryItem } from '@core/dictionaries/dictionary.model';
import { NotificationService } from '@core/notifications/notification.service';
import { EmptyState } from '../empty-state/empty-state';
import { ListController, createListState } from '../../utils/list-controller';
import { DictionaryItemDialog, DictionaryItemDialogData } from './dictionary-item-dialog';

/**
 * Правка одного простого справочника — код, название, «діє». Ставится во вкладку экрана
 * «Довідники» любого блока: блок передаёт адрес справочника в своём контроллере (у каждого
 * справочника своя таблица и свой адрес) и решает, можно ли править.
 *
 * Сознательно умеет только простые справочники. Справочнику с собственными полями и правилами
 * нужна своя вкладка со своим компонентом — расширять этот под все случаи не надо.
 *
 * Применение:
 *   <tp-dictionary-editor apiPath="securities/dictionaries/deal-types" itemTitle="Тип угоди"
 *                         [canEdit]="canEdit()" />
 */
@Component({
  selector: 'tp-dictionary-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatSlideToggleModule,
    MatSortModule,
    MatTableModule,
    MatTooltipModule,
    EmptyState,
  ],
  templateUrl: './dictionary-editor.html',
  styleUrl: './dictionary-editor.scss',
})
export class DictionaryEditor {
  private readonly api = inject(DictionariesApi);
  private readonly dialog = inject(MatDialog);
  private readonly dialogs = inject(DialogService);
  private readonly notifications = inject(NotificationService);

  /** Адрес справочника в контроллере его блока, например 'securities/dictionaries/deal-types'. */
  readonly apiPath = input.required<string>();
  /** Одно значение — заголовок окна правки: «Тип угоди». */
  readonly itemTitle = input.required<string>();
  /** Право записи блока: без него экран только показывает значения. */
  readonly canEdit = input(false);

  protected readonly showInactive = signal(false);

  /** Строка, над которой сейчас идёт деактивация: её кнопки блокируются. */
  protected readonly busyId = signal<number | null>(null);

  protected readonly columns = computed(() =>
    this.canEdit() ? ['code', 'name', 'isActive', 'actions'] : ['code', 'name', 'isActive'],
  );

  private readonly items = rxResource({
    params: () => this.apiPath(),
    stream: ({ params }) => this.api.getAll(params),
    defaultValue: [] as DictionaryItem[],
  });

  protected readonly isLoading = this.items.isLoading;
  protected readonly hasError = computed(() => this.items.error() !== undefined);
  protected readonly inactiveCount = computed(() =>
    this.items.hasValue() ? this.items.value().filter(item => !item.isActive).length : 0,
  );

  private readonly paginator = viewChild(MatPaginator);
  private readonly sort = viewChild(MatSort);

  protected readonly list = new ListController<DictionaryItem>(
    {
      // Своё состояние у каждой вкладки: поиск во «Валютах» не должен оказаться в «Контрагентах»
      state: createListState(),
      key: row => String(row.id),
      searchFields: ['code', 'name'],
      filter: () => {
        const showInactive = this.showInactive();
        return row => showInactive || row.isActive;
      },
    },
    this.paginator,
    this.sort,
  );

  constructor() {
    // hasValue() обязателен: у ресурса в состоянии ошибки value() бросает исключение
    effect(() => this.list.rows.set(this.items.hasValue() ? this.items.value() : []));
  }

  protected add(): void {
    void this.openItem();
  }

  protected edit(item: DictionaryItem): void {
    void this.openItem(item);
  }

  protected async setActive(item: DictionaryItem, isActive: boolean): Promise<void> {
    if (!isActive) {
      const confirmed = await this.dialogs.confirm(
        `Деактивувати «${item.name}»?\nЗначення зникне з випадаючих списків, а в наявних документах залишиться.`,
        { title: 'Деактивація', confirmText: 'Деактивувати', cancelText: 'Відміна' },
      );
      if (!confirmed) {
        return;
      }
    }

    this.busyId.set(item.id);
    try {
      await firstValueFrom(this.api.setActive(this.apiPath(), item.id, isActive));
      this.notifications.show(isActive ? 'Значення знову діє' : 'Значення деактивовано');
      this.items.reload();
    } catch {
      // текст ошибки показал интерсептор
    } finally {
      this.busyId.set(null);
    }
  }

  private async openItem(item?: DictionaryItem): Promise<void> {
    const ref = this.dialog.open<DictionaryItemDialog, DictionaryItemDialogData, boolean>(DictionaryItemDialog, {
      width: '480px',
      disableClose: true,
      data: { apiPath: this.apiPath(), itemTitle: this.itemTitle(), item },
    });

    if (await firstValueFrom(ref.afterClosed())) {
      this.notifications.show(item ? 'Зміни збережено' : 'Значення додано');
      this.items.reload();
    }
  }
}
