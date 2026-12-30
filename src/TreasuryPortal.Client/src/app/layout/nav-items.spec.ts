import { AppPermission, AppPermissions } from '@core/auth/access.model';
import { NAV_ITEMS, NavEntry, NavLink, isNavGroup, isUnderPath, visibleNav } from './nav-items';

/** Пускает пункт так же, как MainLayout: хватает любого из его прав. */
function allowedWith(...granted: AppPermission[]): (link: NavLink) => boolean {
  return link => !link.permissions?.length || link.permissions.some(permission => granted.includes(permission));
}

function titles(entries: NavEntry[]): string[] {
  return entries.flatMap(entry =>
    isNavGroup(entry) ? [entry.title, ...entry.children.map(child => `  ${child.title}`)] : [entry.title],
  );
}

describe('visibleNav', () => {
  it('без прав блоков оставляет только общие пункты, а пустой блок прячет', () => {
    expect(titles(visibleNav(NAV_ITEMS, allowedWith()))).toEqual(['Огляд']);
  });

  it('показывает блок только с теми пунктами, на которые есть право', () => {
    const nav = visibleNav(NAV_ITEMS, allowedWith(AppPermissions.SecurityDealRead));
    expect(titles(nav)).toEqual(['Огляд', 'Цінні папери', '  Угоди']);
  });

  it('право записи открывает пункт так же, как право чтения', () => {
    const nav = visibleNav(NAV_ITEMS, allowedWith(AppPermissions.SecurityDictionaryWrite));
    expect(titles(nav)).toEqual(['Огляд', 'Цінні папери', '  Довідники']);
  });

  it('у каждого блока свои права: «Ліміти» не открываются правами на цінні папери', () => {
    const nav = visibleNav(NAV_ITEMS, allowedWith(AppPermissions.LimitRead));
    expect(titles(nav)).toEqual(['Огляд', 'Ліміти', '  Дерева лімітів']);
  });

  it('«Довідники» у блоков разные: право на довідники лімітів открывает только свои', () => {
    const nav = visibleNav(NAV_ITEMS, allowedWith(AppPermissions.LimitDictionaryRead));
    expect(titles(nav)).toEqual(['Огляд', 'Ліміти', '  Довідники']);
  });

  it('не меняет исходное меню', () => {
    const before = JSON.stringify(NAV_ITEMS);
    visibleNav(NAV_ITEMS, allowedWith(AppPermissions.SecurityRead));
    expect(JSON.stringify(NAV_ITEMS)).toBe(before);
  });
});

describe('isUnderPath', () => {
  it('узнаёт сам пункт и его вложенные страницы, но не соседа с похожим именем', () => {
    expect(isUnderPath('/securities/catalog', '/securities/catalog')).toBe(true);
    expect(isUnderPath('/securities/catalog/UA4000100015', '/securities/catalog')).toBe(true);
    expect(isUnderPath('/securities/catalog?tab=1', '/securities/catalog')).toBe(true);
    expect(isUnderPath('/securities/catalogs', '/securities/catalog')).toBe(false);
  });
});
