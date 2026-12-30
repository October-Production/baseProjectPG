import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Observable, firstValueFrom } from 'rxjs';

import { DialogService } from '@core/dialogs/dialog.service';
import { ActionResponse } from '@shared/models/action-result.model';
import { AmountPipe } from '@shared/pipes/amount.pipe';
import { AppDatePipe } from '@shared/pipes/app-date.pipe';
import {
  AMOUNT_STATE,
  ancestorsOf,
  conditionValueText,
  isLiveAmount,
  isPastDay,
  periodText,
} from '../../data/limit-utils';
import { LimitsApi } from '../../data/limits.api';
import { LimitAmount, LimitLookups, LimitNode, LimitTree } from '../../data/limits.model';
import {
  LimitAmountCancelDialog,
  LimitAmountCancelDialogData,
} from '../../dialogs/limit-amount-cancel-dialog/limit-amount-cancel-dialog';
import {
  LimitAmountDialog,
  LimitAmountDialogData,
} from '../../dialogs/limit-amount-dialog/limit-amount-dialog';
import { LimitNodeDialog, LimitNodeDialogData } from '../../dialogs/limit-node-dialog/limit-node-dialog';

/**
 * Выбранный узел: что в него попадает и какие у него суммы — вместе с правкой. Структуру (узел,
 * условия, порядок) меняют только в чернетке, суммы — и в действующем дереве.
 *
 * После любого изменения просит карточку перечитать дерево: проверку и действующие суммы считает
 * база, и правка одного узла может поменять замечания у других.
 */
@Component({
  selector: 'tp-limit-node-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatTooltipModule, AmountPipe, AppDatePipe],
  templateUrl: './limit-node-panel.html',
  styleUrl: './limit-node-panel.scss',
})
export class LimitNodePanel {
  private readonly api = inject(LimitsApi);
  private readonly dialog = inject(MatDialog);
  private readonly dialogs = inject(DialogService);

  readonly tree = input.required<LimitTree>();
  readonly node = input.required<LimitNode>();

  /** Списки для окон; нет — у пользователя нет права записи или они ещё грузятся. */
  readonly lookups = input<LimitLookups>();

  /** Дерево изменилось; число — какой узел выбрать после перечитывания. */
  readonly changed = output<number>();

  protected readonly periodText = periodText;
  protected readonly conditionValueText = conditionValueText;
  protected readonly amountState = AMOUNT_STATE;
  protected readonly isLive = isLiveAmount;

  /** Идёт запрос: кнопки панели блокируются, чтобы не отправить его дважды. */
  protected readonly busy = signal(false);

  protected readonly showHistory = signal(false);

  protected readonly canEditNode = computed(() => !!this.lookups() && this.tree().status === 'DRAFT');

  protected readonly canEditAmounts = computed(
    () => !!this.lookups() && this.tree().status !== 'CLOSED' && !isPastDay(this.tree()),
  );

  protected readonly cancelLabel = computed(() =>
    this.tree().status === 'DRAFT' ? 'Видалити суму' : 'Скасувати суму',
  );

  protected readonly isRoot = computed(() => this.node().parentId == null);

  /** Условия узлов выше действуют и здесь — от корня к узлу. */
  protected readonly inherited = computed(() =>
    ancestorsOf(this.tree().nodes, this.node())
      .reverse()
      .filter(node => node.conditions.length > 0),
  );

  private readonly siblings = computed(() =>
    this.tree().nodes.filter(node => node.parentId === this.node().parentId),
  );
  protected readonly isFirst = computed(() => this.siblings().at(0)?.id === this.node().id);
  protected readonly isLast = computed(() => this.siblings().at(-1)?.id === this.node().id);

  protected readonly liveAmounts = computed(() => this.node().amounts.filter(isLiveAmount));
  protected readonly pastAmounts = computed(() =>
    this.node().amounts.filter(amount => !isLiveAmount(amount)),
  );
  protected readonly shownAmounts = computed(() =>
    this.showHistory() ? [...this.liveAmounts(), ...this.pastAmounts()] : this.liveAmounts(),
  );

  // --- Структура ----------------------------------------------------------------------------------

  protected addChild(): Promise<void> {
    return this.openNodeDialog({ parentId: this.node().id });
  }

  protected edit(): Promise<void> {
    return this.openNodeDialog({ node: this.node() });
  }

  protected move(up: boolean): Promise<void> {
    return this.run(this.api.moveNode(this.tree().id, this.node().id, up), this.node().id);
  }

  protected async remove(): Promise<void> {
    const { id, name, parentId } = this.node();
    const hasChildren = this.tree().nodes.some(node => node.parentId === id);
    const confirmed = await this.dialogs.confirmDelete(
      hasChildren
        ? `Видалити вузол «${name}» разом з усіма вкладеними та їхніми сумами?`
        : `Видалити вузол «${name}» та його суми?`,
    );
    if (confirmed) {
      await this.run(this.api.deleteNode(this.tree().id, id), parentId!);
    }
  }

  private async openNodeDialog(target: Pick<LimitNodeDialogData, 'node' | 'parentId'>): Promise<void> {
    const ref = this.dialog.open<LimitNodeDialog, LimitNodeDialogData, number>(LimitNodeDialog, {
      width: '820px',
      maxWidth: '96vw',
      disableClose: true,
      data: { tree: this.tree(), lookups: this.lookups()!, ...target },
    });

    const id = await firstValueFrom(ref.afterClosed());
    if (id) {
      this.changed.emit(id);
    }
  }

  // --- Суми -----------------------------------------------------------------------------------------

  protected async addAmount(): Promise<void> {
    const ref = this.dialog.open<LimitAmountDialog, LimitAmountDialogData, boolean>(LimitAmountDialog, {
      width: '560px',
      maxWidth: '96vw',
      disableClose: true,
      data: { tree: this.tree(), node: this.node(), lookups: this.lookups()! },
    });

    if (await firstValueFrom(ref.afterClosed())) {
      this.changed.emit(this.node().id);
    }
  }

  /** В чернетке сумма просто удаляется, в действующем дереве — отменяется с причиной. */
  protected async cancelAmount(amount: LimitAmount): Promise<void> {
    const treeId = this.tree().id;

    if (this.tree().status === 'DRAFT') {
      if (await this.dialogs.confirmDelete('Видалити цю суму з чернетки?')) {
        await this.run(this.api.cancelAmount(treeId, amount.id, null), this.node().id);
      }
      return;
    }

    const ref = this.dialog.open<LimitAmountCancelDialog, LimitAmountCancelDialogData, boolean>(
      LimitAmountCancelDialog,
      {
        width: '520px',
        maxWidth: '96vw',
        disableClose: true,
        data: { tree: this.tree(), amount },
      },
    );

    if (await firstValueFrom(ref.afterClosed())) {
      this.changed.emit(this.node().id);
    }
  }

  private async run(request: Observable<ActionResponse>, selectId: number): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(request);
      this.changed.emit(selectId);
    } catch {
      // Текст ошибки уже показал интерсептор
    } finally {
      this.busy.set(false);
    }
  }
}
