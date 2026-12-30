import {
  AppPermission,
  AppRole,
  LimitsAccess,
  SecuritiesAccess,
  viewPermissions,
} from '@core/auth/access.model';

/**
 * Пункт меню-ссылка. Показывается, только если у пользователя есть хоть одно из перечисленных
 * прав (или ролей) — поэтому меню само по себе не врёт о доступности раздела.
 *
 * Пункты без permissions и roles видны всем, кто вообще вошёл в портал.
 */
export interface NavLink {
  path: string;
  title: string;
  /** Имя иконки Material Icons. */
  icon: string;
  permissions?: AppPermission[];
  roles?: AppRole[];
}

/**
 * Блок меню: раскрывается и показывает свои пункты. Своих прав у блока нет — его видно, если
 * видно хоть один пункт внутри.
 */
export interface NavGroup {
  /** Ключ блока: под ним запоминается, раскрыт ли он. */
  id: string;
  title: string;
  icon: string;
  children: readonly NavLink[];
}

export type NavEntry = NavLink | NavGroup;

export function isNavGroup(entry: NavEntry): entry is NavGroup {
  return 'children' in entry;
}

/**
 * Меню, которое видит пользователь: пункты без прав выброшены, блоки без единого видимого
 * пункта — тоже. Чистая функция, чтобы проверять её тестом без компонента.
 */
export function visibleNav(entries: readonly NavEntry[], allowed: (link: NavLink) => boolean): NavEntry[] {
  const result: NavEntry[] = [];
  for (const entry of entries) {
    if (isNavGroup(entry)) {
      const children = entry.children.filter(allowed);
      if (children.length) {
        result.push({ ...entry, children });
      }
    } else if (allowed(entry)) {
      result.push(entry);
    }
  }
  return result;
}

/** Адрес внутри пункта меню: сам пункт или любая его вложенная страница (карточка). */
export function isUnderPath(url: string, path: string): boolean {
  const clean = url.split(/[?#]/)[0];
  return clean === path || clean.startsWith(`${path}/`);
}

/**
 * Меню портала. Добавляя раздел, впишите его сюда и в маршруты — права в обоих местах должны
 * совпадать, иначе пользователь увидит пункт, который приведёт его на /forbidden. Для пункта
 * с парой прав берите viewPermissions(...): им пользуются и маршруты.
 */
export const NAV_ITEMS: readonly NavEntry[] = [
  {
    path: '/dashboard',
    title: 'Огляд',
    icon: 'dashboard',
  },
  {
    id: 'securities',
    title: 'Цінні папери',
    icon: 'show_chart',
    children: [
      {
        path: '/securities/catalog',
        title: 'Довідник цінних паперів',
        icon: 'menu_book',
        permissions: viewPermissions(SecuritiesAccess.Catalog),
      },
      {
        path: '/securities/deals',
        title: 'Угоди',
        icon: 'handshake',
        permissions: viewPermissions(SecuritiesAccess.Deals),
      },
      {
        path: '/securities/dictionaries',
        title: 'Довідники',
        icon: 'list_alt',
        permissions: viewPermissions(SecuritiesAccess.Dictionaries),
      },
    ],
  },
  {
    id: 'limits',
    title: 'Ліміти',
    icon: 'speed',
    children: [
      {
        path: '/limits/trees',
        title: 'Дерева лімітів',
        icon: 'account_tree',
        permissions: viewPermissions(LimitsAccess.Trees),
      },
      {
        path: '/limits/parameters',
        title: 'Параметри',
        icon: 'tune',
        permissions: viewPermissions(LimitsAccess.Parameters),
      },
      {
        path: '/limits/dictionaries',
        title: 'Довідники',
        icon: 'list_alt',
        permissions: viewPermissions(LimitsAccess.Dictionaries),
      },
    ],
  },

  // Следующий блок строится так же, со своими «Довідниками» и своими правами. Справочники сейчас
  // разложены по частям портала; понадобится блоку чужой справочник — он подключит его у себя:
  // {
  //   id: 'deposits',
  //   title: 'Депозити',
  //   icon: 'savings',
  //   children: [
  //     { path: '/deposits/contracts', title: 'Договори', icon: 'description', permissions: viewPermissions(DepositsAccess.Contracts) },
  //     { path: '/deposits/dictionaries', title: 'Довідники', icon: 'list_alt', permissions: viewPermissions(DepositsAccess.Dictionaries) },
  //   ],
  // },
];
