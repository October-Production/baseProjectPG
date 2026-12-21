import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { DictionaryEntry } from '@core/dictionaries/dictionary.model';
import { EmptyState } from '../empty-state/empty-state';
import { DictionaryEditorState } from './dictionary-editor-state';

/**
 * Что показать в пустой таблице справочника — содержимое её строки *matNoDataRow. Строку
 * таблица выводит сама, когда показывать нечего: значений нет или стандартный фильтр по строке
 * поиска ничего не нашёл. Пока справочник грузится, строка пустая — идёт индикатор загрузки.
 *
 *   <tr *matNoDataRow>
 *     <td [attr.colspan]="columns().length"><tp-dictionary-no-data [state]="editor" /></td>
 *   </tr>
 */
@Component({
  selector: 'tp-dictionary-no-data',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyState],
  template: `
    @let editor = state();

    @if (!editor.isLoading()) {
      @if (editor.hasError()) {
        <tp-empty-state icon="cloud_off" message="Не вдалося завантажити довідник" />
      } @else if (editor.list.isFiltered()) {
        <tp-empty-state icon="search_off" message="Нічого не знайдено" />
      } @else {
        <tp-empty-state message="У довіднику немає записів" />
      }
    }
  `,
})
export class DictionaryNoData<T extends DictionaryEntry> {
  readonly state = input.required<DictionaryEditorState<T>>();
}
