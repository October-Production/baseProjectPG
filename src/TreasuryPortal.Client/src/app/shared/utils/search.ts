/**
 * Поиск по таблице — предикат для стандартного фильтра Material
 * (MatTableDataSource.filterPredicate). Как и предикат Material по умолчанию, ищет подстроку
 * без учёта регистра в каждом значении по отдельности, но только в перечисленных полях: id,
 * версия, «діє» и даты в поиск не попадают, иначе «1» находила бы половину списка.
 *
 *   datasource.filterPredicate = searchPredicate(['code', 'name']);
 *   datasource.filter = 'usd';
 */
export function searchPredicate<T extends object>(
  fields: readonly string[],
): (row: T, filter: string) => boolean {
  return (row, filter) => {
    const query = filter.trim().toLowerCase();
    if (!query) {
      return true;
    }

    const values = row as Record<string, unknown>;
    return fields.some(field => {
      const value = values[field];
      return value != null && !(value instanceof Date) && String(value).toLowerCase().includes(query);
    });
  };
}
