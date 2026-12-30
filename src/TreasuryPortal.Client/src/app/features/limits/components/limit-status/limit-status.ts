import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { TREE_STATUS } from '../../data/limit-utils';
import { LimitTreeStatus } from '../../data/limits.model';

/** Стан редакции дерева: «Чернетка», «Діє»… Одинаково в списке и в карточке. */
@Component({
  selector: 'tp-limit-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-status]': 'status()' },
  template: `{{ text() }}`,
  styles: `
    :host {
      display: inline-block;
      padding: 2px 8px;
      border: 1px solid currentColor;
      border-radius: var(--mat-sys-corner-small);
      color: var(--tp-neutral);
      font: var(--mat-sys-label-medium);
      white-space: nowrap;
    }

    :host([data-status='ACTIVE']) {
      color: var(--tp-positive);
    }

    :host([data-status='DRAFT']) {
      color: var(--tp-warning);
    }

    :host([data-status='PLANNED']) {
      color: var(--mat-sys-primary);
    }
  `,
})
export class LimitStatus {
  readonly status = input.required<LimitTreeStatus>();

  protected readonly text = computed(() => TREE_STATUS[this.status()]);
}
