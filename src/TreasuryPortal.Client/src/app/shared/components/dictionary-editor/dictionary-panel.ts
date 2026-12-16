import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { DictionaryEntry } from '@core/dictionaries/dictionary.model';
import { EmptyState } from '../empty-state/empty-state';
import { DictionaryEditorState } from './dictionary-editor-state';

/**
 * Обвязка экрана правки справочника: поиск, «Показати неактивні» (только у деактивируемого),
 * «Додати» (только у права записи), индикатор загрузки и пустой список. Таблицу и пагинатор
 * справочник кладёт внутрь сам — колонки у каждого свои:
 *
 *   <tp-dictionary-panel [state]="editor">
 *     <table mat-table matSort …>…</table>
 *     <mat-paginator … />
 *   </tp-dictionary-panel>
 *
 * Таблица и пагинатор остаются в шаблоне справочника, поэтому его viewChild(MatSort) и
 * viewChild(MatPaginator) их видят.
 */
@Component({
  selector: 'tp-dictionary-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSlideToggleModule,
    EmptyState,
  ],
  template: `
    @let editor = state();

    <div class="tp-toolbar-row">
      <mat-form-field class="search">
        <mat-label>Пошук</mat-label>
        <input
          matInput
          type="search"
          autocomplete="off"
          [ngModel]="editor.list.searchText()"
          (ngModelChange)="editor.list.searchText.set($event)"
        />
        <mat-icon matSuffix>search</mat-icon>
      </mat-form-field>

      @if (editor.deactivatable()) {
        <mat-slide-toggle
          [checked]="editor.showInactive()"
          (change)="editor.showInactive.set($event.checked)"
        >
          Показати неактивні{{ editor.inactiveCount() ? ' (' + editor.inactiveCount() + ')' : '' }}
        </mat-slide-toggle>
      }

      <span class="tp-spacer"></span>
      <span class="tp-muted">Записів: {{ editor.list.filtered().length }}</span>

      @if (editor.canEdit()) {
        <button matButton="filled" type="button" (click)="editor.add()">
          <mat-icon>add</mat-icon>
          Додати
        </button>
      }
    </div>

    @if (editor.isLoading()) {
      <mat-progress-bar mode="indeterminate" />
    }

    <div class="tp-table-wrap">
      <ng-content select="table" />

      @if (!editor.isLoading() && editor.list.isEmpty()) {
        @if (editor.hasError()) {
          <tp-empty-state icon="cloud_off" message="Не вдалося завантажити довідник" />
        } @else {
          <tp-empty-state message="У довіднику немає записів" />
        }
      }
    </div>

    <ng-content select="mat-paginator" />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--tp-gap);
    }

    .search {
      width: 320px;
    }

    mat-progress-bar {
      margin-top: -8px;
    }
  `,
})
export class DictionaryPanel<T extends DictionaryEntry> {
  readonly state = input.required<DictionaryEditorState<T>>();
}
