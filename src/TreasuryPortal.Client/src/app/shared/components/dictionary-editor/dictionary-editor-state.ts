import { ComponentType } from '@angular/cdk/portal';
import { ResourceRef, Signal, computed, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { firstValueFrom } from 'rxjs';

import { DialogService } from '@core/dialogs/dialog.service';
import { DeactivatableDictionaryEndpoint, DictionaryEndpoint } from '@core/dictionaries/dictionary-endpoint';
import { DictionaryDraft, DictionaryEntry, isActiveEntry } from '@core/dictionaries/dictionary.model';
import { NotificationService } from '@core/notifications/notification.service';
import { ListController, createListState } from '../../utils/list-controller';

/** Что получает окно правки справочника: нет item — добавление нового значения. */
export interface DictionaryDialogData<T> {
  item?: T;
}

export interface DictionaryEditorOptions<T extends DictionaryEntry> {
  /**
   * Обращения к справочнику — сам endpoint или сигнал с ним (input стандартного редактора).
   * У деактивируемого (DeactivatableDictionaryEndpoint) появляются «Показати неактивні»
   * и кнопки деактивации — так же, как на сервере, по типу.
   */
  endpoint: DictionaryEndpoint<T, DictionaryDraft> | (() => DictionaryEndpoint<T, DictionaryDraft>);
  /** Окно добавления и правки: получает DictionaryDialogData, закрывается с true после сохранения. */
  dialog: ComponentType<unknown>;
  /** Что ещё передать окну, кроме item, — например, endpoint и подпись стандартного справочника. */
  dialogData?: () => object;
  dialogWidth?: string;
  /** Право записи блока: без него экран только показывает значения. */
  canEdit: Signal<boolean>;
  /** Поля, по которым ищет строка поиска (стандартный фильтр таблицы, ListController). */
  searchFields: readonly string[];
  /** Как назвать значение в вопросе о деактивации; по умолчанию — его name. */
  label?: (item: T) => string;
  paginator: Signal<MatPaginator | undefined>;
  sort: Signal<MatSort | undefined>;
}

/**
 * Поведение экрана правки одного справочника — всё, что у справочников одинаково: загрузка,
 * поиск, «Показати неактивні», окно добавления и правки, деактивация с подтверждением.
 * Чем справочники различаются — колонками и формой, — живёт в компонентах самого справочника:
 * <справочник>-editor (таблица) и <справочник>-dialog (форма).
 *
 * Создаётся в инициализаторе поля компонента: ему нужен контекст внедрения.
 *
 *   protected readonly editor = new DictionaryEditorState<Currency>({
 *     endpoint: inject(SecurityDictionariesApi).currencies, dialog: CurrencyDialog,
 *     canEdit: this.canEdit, searchFields: ['code', 'name'], paginator: this.paginator, sort: this.sort });
 */
export class DictionaryEditorState<T extends DictionaryEntry> {
  private readonly dialog = inject(MatDialog);
  private readonly dialogs = inject(DialogService);
  private readonly notifications = inject(NotificationService);

  /** Есть ли у справочника деактивация — по типу его endpoint'а. */
  readonly deactivatable: Signal<boolean>;

  readonly canEdit: Signal<boolean>;

  readonly showInactive = signal(false);

  /** Строка, над которой сейчас идёт деактивация: её кнопки блокируются. */
  readonly busyId = signal<number | null>(null);

  private readonly items: ResourceRef<T[]>;

  readonly isLoading: Signal<boolean>;
  readonly hasError: Signal<boolean>;
  readonly inactiveCount: Signal<number>;

  readonly list: ListController<T>;

  /** Endpoint читается при обращении: input стандартного редактора ещё не задан, пока строится поле. */
  private readonly endpoint: () => DictionaryEndpoint<T, DictionaryDraft>;

  constructor(private readonly options: DictionaryEditorOptions<T>) {
    const endpoint = options.endpoint;
    this.endpoint = typeof endpoint === 'function' ? endpoint : () => endpoint;
    this.deactivatable = computed(() => this.endpoint() instanceof DeactivatableDictionaryEndpoint);
    this.canEdit = options.canEdit;

    this.items = rxResource({
      params: () => this.endpoint(),
      stream: ({ params }) => params.getAll(),
      defaultValue: [] as T[],
    });
    this.isLoading = this.items.isLoading;
    this.hasError = computed(() => this.items.error() !== undefined);
    this.inactiveCount = computed(() =>
      this.items.hasValue() ? this.items.value().filter(item => !isActiveEntry(item)).length : 0,
    );

    this.list = new ListController<T>(
      {
        // Своё состояние у каждой вкладки: поиск в «Валютах» не должен оказаться в «Контрагентах»
        state: createListState(),
        key: row => String(row.id),
        searchFields: options.searchFields,
        // Неактивные в таблицу не попадают, пока не попросили; поиск — уже среди попавших
        include: () => {
          const showInactive = this.showInactive();
          return row => showInactive || isActiveEntry(row);
        },
      },
      options.paginator,
      options.sort,
    );

    // hasValue() обязателен: у ресурса в состоянии ошибки value() бросает исключение
    effect(() => this.list.rows.set(this.items.hasValue() ? this.items.value() : []));
  }

  /** Колонки таблицы: колонка кнопок — только у права записи. */
  columns(base: readonly string[]): Signal<string[]> {
    return computed(() => (this.canEdit() ? [...base, 'actions'] : [...base]));
  }

  isActive(item: T): boolean {
    return isActiveEntry(item);
  }

  add(): void {
    void this.openDialog();
  }

  edit(item: T): void {
    void this.openDialog(item);
  }

  async setActive(item: T, isActive: boolean): Promise<void> {
    const endpoint = this.endpoint();
    if (!(endpoint instanceof DeactivatableDictionaryEndpoint)) {
      return;
    }

    if (!isActive) {
      const label = this.options.label?.(item) ?? (item as { name?: string }).name ?? String(item.id);
      const confirmed = await this.dialogs.confirm(
        `Деактивувати «${label}»?\nЗначення зникне з випадаючих списків, а в наявних документах залишиться.`,
        { title: 'Деактивація', confirmText: 'Деактивувати', cancelText: 'Відміна' },
      );
      if (!confirmed) {
        return;
      }
    }

    this.busyId.set(item.id);
    try {
      await firstValueFrom(endpoint.setActive(item.id, isActive));
      this.notifications.show(isActive ? 'Значення знову діє' : 'Значення деактивовано');
      this.items.reload();
    } catch {
      // текст ошибки показал интерсептор
    } finally {
      this.busyId.set(null);
    }
  }

  private async openDialog(item?: T): Promise<void> {
    const ref = this.dialog.open<unknown, DictionaryDialogData<T>, boolean>(this.options.dialog, {
      width: this.options.dialogWidth ?? '480px',
      disableClose: true,
      data: { ...this.options.dialogData?.(), item },
    });

    if (await firstValueFrom(ref.afterClosed())) {
      this.notifications.show(item ? 'Зміни збережено' : 'Значення додано');
      this.items.reload();
    }
  }
}
