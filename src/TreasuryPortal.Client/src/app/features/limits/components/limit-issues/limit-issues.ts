import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

import { LimitIssue } from '../../data/limits.model';

/**
 * Замечания проверки дерева списком: с ошибкой (error) дерево не ввести в действие, остальное —
 * подсказки. Клик сообщает, к какому узлу относится замечание. Одинаково в карточке дерева и в окне
 * ввода в действие.
 */
@Component({
  selector: 'tp-limit-issues',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <ul>
      @for (issue of issues(); track $index) {
        <li [class.error]="issue.level === 'error'">
          <mat-icon>{{ issue.level === 'error' ? 'error' : 'warning' }}</mat-icon>
          @if (selectable()) {
            <button type="button" (click)="nodeSelected.emit(issue.nodeId)">{{ issue.message }}</button>
          } @else {
            <span>{{ issue.message }}</span>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 4px 0;
    }

    mat-icon {
      flex: 0 0 auto;
      width: 20px;
      height: 20px;
      color: var(--tp-warning);
      font-size: 20px;
    }

    .error mat-icon {
      color: var(--mat-sys-error);
    }

    button {
      padding: 0;
      border: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: start;
      cursor: pointer;

      &:hover {
        text-decoration: underline;
      }
    }
  `,
})
export class LimitIssues {
  readonly issues = input.required<readonly LimitIssue[]>();

  /** Можно ли перейти к узлу: в окне переходить некуда. */
  readonly selectable = input(false);

  readonly nodeSelected = output<number>();
}
