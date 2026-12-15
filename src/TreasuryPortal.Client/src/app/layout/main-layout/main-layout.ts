import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

import { Auth } from '@core/auth/auth';
import { Realtime } from '@core/realtime/realtime.service';
import { ThemeService } from '@core/theme/theme.service';
import { NAV_ITEMS, NavEntry, NavGroup, NavLink, isNavGroup, isUnderPath, visibleNav } from '../nav-items';

const SIDENAV_KEY = 'tp-sidenav-collapsed';
const OPEN_GROUPS_KEY = 'tp-nav-open-groups';

/**
 * Каркас портала: верхняя панель, боковое меню и место под страницу.
 *
 * Меню строится из NAV_ITEMS и фильтруется правами пользователя, поэтому лишних пунктов
 * на экране не бывает. Свёрнутое состояние запоминается: казначей работает в широких таблицах
 * и обычно держит меню свёрнутым.
 *
 * Блоки меню раскрываются по щелчку, а блок текущей страницы раскрывается сам. В свёрнутом меню
 * от текста остаются одни иконки, поэтому щелчок по иконке блока открывает его пункты
 * выпадающим списком — разворачивать всё меню ради одного перехода не нужно.
 */
@Component({
  selector: 'tp-main-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatTooltipModule,
    MatDividerModule,
  ],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  private readonly auth = inject(Auth);
  private readonly themeService = inject(ThemeService);
  private readonly realtime = inject(Realtime);
  private readonly router = inject(Router);

  protected readonly collapsed = signal(readCollapsed());

  /** Раскрытые блоки меню; запоминаются, как и свёрнутое состояние. */
  protected readonly openGroups = signal<ReadonlySet<string>>(readOpenGroups());

  /** Состояние связи с сервером: точка в шапке. */
  protected readonly realtimeStatus = this.realtime.status;

  protected readonly realtimeHint = computed(
    () =>
      ({
        online: "Зв'язок із сервером активний: зміни надходять одразу",
        connecting: 'Підключення до сервера…',
        reconnecting: "Зв'язок перервано, відновлюємо…",
        offline: "Немає зв'язку з сервером: оновлюйте сторінку вручну",
      })[this.realtimeStatus()],
  );

  protected readonly theme = this.themeService.theme;
  protected readonly displayName = this.auth.displayName;
  protected readonly login = this.auth.login;

  protected readonly user = this.auth.user;

  /** Пункты и блоки, на которые у пользователя есть права. */
  protected readonly items = computed(() => {
    // user() в зависимостях — список пересчитается, когда придут права
    this.auth.user();
    return visibleNav(NAV_ITEMS, link => this.isAllowed(link));
  });

  private readonly url = toSignal(
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      map(event => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  constructor() {
    // Блок текущей страницы раскрывается сам: человек мог прийти по ссылке или из закладки
    effect(() => {
      const active = this.items().find(entry => isNavGroup(entry) && this.containsUrl(entry));
      if (active && isNavGroup(active) && !this.openGroups().has(active.id)) {
        this.setOpenGroups(new Set([...this.openGroups(), active.id]));
      }
    });
  }

  /** Блок или null — для @if (asGroup(entry); as group) в шаблоне. */
  protected asGroup(entry: NavEntry): NavGroup | null {
    return isNavGroup(entry) ? entry : null;
  }

  protected asLink(entry: NavEntry): NavLink | null {
    return isNavGroup(entry) ? null : entry;
  }

  protected entryKey(entry: NavEntry): string {
    return isNavGroup(entry) ? `group:${entry.id}` : entry.path;
  }

  protected isOpen(group: NavGroup): boolean {
    return this.openGroups().has(group.id);
  }

  /** В блоке открыта страница: подсвечиваем его, пока он свёрнут или меню узкое. */
  protected isGroupActive(group: NavGroup): boolean {
    return this.containsUrl(group);
  }

  protected toggleGroup(group: NavGroup): void {
    const next = new Set(this.openGroups());
    if (!next.delete(group.id)) {
      next.add(group.id);
    }
    this.setOpenGroups(next);
  }

  protected toggleSidenav(): void {
    this.collapsed.update(value => {
      const next = !value;
      writeStorage(SIDENAV_KEY, String(next));
      return next;
    });
  }

  protected toggleTheme(): void {
    this.themeService.toggle();
  }

  private containsUrl(group: NavGroup): boolean {
    const url = this.url();
    return group.children.some(child => isUnderPath(url, child.path));
  }

  private setOpenGroups(groups: ReadonlySet<string>): void {
    this.openGroups.set(groups);
    writeStorage(OPEN_GROUPS_KEY, JSON.stringify([...groups]));
  }

  private isAllowed(item: NavLink): boolean {
    if (item.permissions?.length && !this.auth.can(...item.permissions)) {
      return false;
    }
    if (item.roles?.length && !this.auth.hasRole(...item.roles)) {
      return false;
    }
    return true;
  }
}

function readCollapsed(): boolean {
  return readStorage(SIDENAV_KEY) === 'true';
}

function readOpenGroups(): ReadonlySet<string> {
  try {
    const value: unknown = JSON.parse(readStorage(OPEN_GROUPS_KEY) ?? '[]');
    return new Set(Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    // приватный режим — состояние просто не запомнится
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // приватный режим — состояние просто не запомнится
  }
}
