import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';

import { Counterparty } from '../../../data/security-dictionaries.model';
import { SecurityDictionariesApi } from '../../../data/security-dictionaries.api';
import { CounterpartyDialog } from './counterparty-dialog';

// Окно целиком, через DOM: Signal Form, поля Material и отправка — как у пользователя

function setup(item?: Counterparty) {
  const save = vi.fn(() => of({ res: { result: 1 } }));
  const close = vi.fn();
  TestBed.configureTestingModule({
    imports: [CounterpartyDialog],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: { item } },
      { provide: MatDialogRef, useValue: { close } },
      { provide: SecurityDictionariesApi, useValue: { counterparties: { save } } },
    ],
  });
  const fixture = TestBed.createComponent(CounterpartyDialog);
  fixture.detectChanges();
  return { fixture, save, close };
}

function input(fixture: ComponentFixture<unknown>, label: string): HTMLInputElement {
  const fields = [...(fixture.nativeElement as HTMLElement).querySelectorAll('mat-form-field')];
  const field = fields.find(f => f.querySelector('mat-label')?.textContent?.trim() === label);
  return field!.querySelector('input')!;
}

function type(fixture: ComponentFixture<unknown>, label: string, value: string): void {
  const element = input(fixture, label);
  element.value = value;
  element.dispatchEvent(new Event('input'));
  element.dispatchEvent(new Event('blur'));
}

async function submit(fixture: ComponentFixture<unknown>): Promise<void> {
  (fixture.nativeElement as HTMLElement).querySelector('form')!.dispatchEvent(new Event('submit'));
  await new Promise(resolve => setTimeout(resolve));
  fixture.detectChanges();
}

function errors(fixture: ComponentFixture<unknown>): string[] {
  return [...(fixture.nativeElement as HTMLElement).querySelectorAll('mat-error')].map(
    error => error.textContent?.trim() ?? '',
  );
}

describe('CounterpartyDialog', () => {
  it('пока поля не трогали, ошибок не видно; пустую форму не сохраняет и показывает тексты из схемы', async () => {
    const { fixture, save } = setup();
    expect(errors(fixture)).toEqual([]);

    await submit(fixture);

    expect(save).not.toHaveBeenCalled();
    expect(errors(fixture)).toEqual(['Вкажіть код', 'Вкажіть назву', 'Для резидента вкажіть код ЄДРПОУ']);
  });

  it('ЄДРПОУ обязателен только у резидента и всегда — 8 цифр', async () => {
    const { fixture } = setup();
    type(fixture, 'Код', 'BANK');
    type(fixture, 'Назва', 'Банк');
    await submit(fixture);
    expect(errors(fixture)).toEqual(['Для резидента вкажіть код ЄДРПОУ']);

    // Сняли «Резидент» — правило снялось вместе с флагом
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('mat-checkbox input')!.click();
    fixture.detectChanges();
    expect(errors(fixture)).toEqual([]);

    type(fixture, 'Код ЄДРПОУ', '123');
    fixture.detectChanges();
    expect(errors(fixture)).toEqual(['8 цифр']);
  });

  it('сохраняет черновик из формы и закрывается с true', async () => {
    const { fixture, save, close } = setup();
    type(fixture, 'Код', 'bank_1');
    type(fixture, 'Назва', '  Банк  ');
    type(fixture, 'Код ЄДРПОУ', '12345678');

    await submit(fixture);

    expect(save).toHaveBeenCalledWith(undefined, {
      code: 'BANK_1',
      name: 'Банк',
      edrpou: '12345678',
      isResident: true,
      version: null,
    });
    expect(close).toHaveBeenCalledWith(true);
  });

  it('при правке код заблокирован, а версия записи уходит с черновиком', async () => {
    const item: Counterparty = {
      id: 5,
      code: 'NONRES',
      name: 'Іноземний банк',
      edrpou: null,
      isResident: false,
      isActive: true,
      version: 3,
    };
    const { fixture, save } = setup(item);
    expect(input(fixture, 'Код').disabled).toBe(true);

    await submit(fixture);

    expect(save).toHaveBeenCalledWith(item, {
      code: 'NONRES',
      name: 'Іноземний банк',
      edrpou: null,
      isResident: false,
      version: 3,
    });
  });
});
