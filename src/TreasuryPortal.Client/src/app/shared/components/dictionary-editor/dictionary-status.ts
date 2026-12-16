import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Стан значения деактивируемого справочника: «Діє» или «Неактивне». */
@Component({
  selector: 'tp-dictionary-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.inactive]': '!active()' },
  template: `{{ active() ? 'Діє' : 'Неактивне' }}`,
  styles: `
    :host {
      color: var(--tp-positive);
      font-weight: 500;
    }

    :host(.inactive) {
      color: var(--tp-neutral);
      font-weight: 400;
    }
  `,
})
export class DictionaryStatus {
  readonly active = input.required<boolean>();
}
