import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import { DictionaryEntry } from '@core/dictionaries/dictionary.model';
import { DictionaryEditorState } from './dictionary-editor-state';

/**
 * Кнопки строки справочника: «Змінити» и, у деактивируемого справочника, «Деактивувати» или
 * «Повернути в дію». Ставится в ячейку колонки actions:
 *
 *   <td mat-cell class="tp-cell-actions" *matCellDef="let row">
 *     <tp-dictionary-row-actions [state]="editor" [item]="row" />
 *   </td>
 */
@Component({
  selector: 'tp-dictionary-row-actions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatTooltipModule],
  template: `
    @let editor = state();

    <button
      matIconButton
      type="button"
      matTooltip="Змінити"
      [disabled]="busy()"
      (click)="editor.edit(item())"
    >
      <mat-icon>edit</mat-icon>
    </button>

    @if (editor.deactivatable()) {
      @if (editor.isActive(item())) {
        <button
          matIconButton
          type="button"
          matTooltip="Деактивувати"
          [disabled]="busy()"
          (click)="editor.setActive(item(), false)"
        >
          <mat-icon>block</mat-icon>
        </button>
      } @else {
        <button
          matIconButton
          type="button"
          matTooltip="Повернути в дію"
          [disabled]="busy()"
          (click)="editor.setActive(item(), true)"
        >
          <mat-icon>settings_backup_restore</mat-icon>
        </button>
      }
    }
  `,
  styles: `
    :host {
      display: inline-flex;
    }
  `,
})
export class DictionaryRowActions<T extends DictionaryEntry> {
  readonly state = input.required<DictionaryEditorState<T>>();
  readonly item = input.required<T>();

  protected readonly busy = computed(() => this.state().busyId() === this.item().id);
}
