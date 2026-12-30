import {
  ChangeDetectionStrategy,
  Component,
  afterRenderEffect,
  computed,
  input,
  model,
  untracked,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatTree, MatTreeModule } from '@angular/material/tree';

import { AmountPipe } from '@shared/pipes/amount.pipe';
import { AppDatePipe } from '@shared/pipes/app-date.pipe';
import { LimitTreeNode, buildTree, conditionText } from '../../data/limit-utils';
import { LimitIssue, LimitTree } from '../../data/limits.model';

/**
 * Узлы дерева строками: название, условия и сумма на выбранный день. Стандартное дерево Material:
 * отступы, раскрытие и стрелки на клавиатуре — его. Здесь только выбор узла — правит их панель
 * справа (LimitNodePanel).
 */
@Component({
  selector: 'tp-limit-node-tree',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatTooltipModule, MatTreeModule, AmountPipe, AppDatePipe],
  templateUrl: './limit-node-tree.html',
  styleUrl: './limit-node-tree.scss',
})
export class LimitNodeTree {
  readonly tree = input.required<LimitTree>();

  /** Выбранный узел: [(selectedId)]. */
  readonly selectedId = model.required<number>();

  protected readonly roots = computed(() => buildTree(this.tree().nodes));

  /** Худшее замечание проверки по каждому узлу — значок в строке. */
  protected readonly issueByNode = computed(() => {
    const result = new Map<number, LimitIssue>();
    for (const issue of this.tree().issues) {
      if (result.get(issue.nodeId)?.level !== 'error') {
        result.set(issue.nodeId, issue);
      }
    }
    return result;
  });

  protected readonly conditionText = conditionText;

  protected readonly childrenOf = (node: LimitTreeNode): LimitTreeNode[] => node.children;

  /** Узел узнаётся по id: после перечитывания дерева раскрытые ветки остаются раскрытыми. */
  protected readonly keyOf = (node: LimitTreeNode): number => node.id;

  private readonly matTree = viewChild.required<MatTree<LimitTreeNode, number>>(MatTree);

  constructor() {
    // Другое дерево или новый узел — раскрываем всё: структуру читают целиком. Остальные правки
    // раскрытие не трогают. После отрисовки: раньше mat-tree своих узлов ещё не знает
    const structure = computed(() => `${this.tree().id}:${this.tree().nodes.length}`);
    afterRenderEffect(() => {
      structure();
      const tree = this.matTree();
      untracked(() => tree.expandAll());
    });
  }
}
