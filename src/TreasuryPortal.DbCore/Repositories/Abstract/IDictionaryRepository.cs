using System.Text.Json;
using TreasuryPortal.DbCore.Models;
using TreasuryPortal.DbCore.Models.Abstract;

namespace TreasuryPortal.DbCore.Repositories.Abstract;

/// <summary>
/// Простой справочник — код, название и признак «действует». Каждый справочник живёт в своей
/// таблице со своими функциями csen.&lt;справочник&gt;_list, _save и _set_active
/// (db/README.md, раздел 3). Общего списка справочников и доступа по имени нет: справочник —
/// такое же свойство <see cref="UOW.Abstract.ITreasuryUow"/>, как любая сущность.
///
/// Удаления нет намеренно: на значение справочника ссылаются документы, поэтому его только
/// деактивируют — из выпадающих списков оно пропадёт, а в старых документах останется.
/// </summary>
public interface IDictionaryRepository
{
    /// <summary>
    /// Значения справочника: csen.&lt;справочник&gt;_list. Без includeInactive — только
    /// действующие, для выпадающих списков; с ним — все, для экрана правки.
    /// </summary>
    Task<JsonElement> GetListAsync(
        IUserCredential user, bool includeInactive = false, CancellationToken cancellationToken = default);

    /// <summary>Добавление (без Id) или правка значения: csen.&lt;справочник&gt;_save.</summary>
    Task<JsonElement> SaveAsync(
        IUserCredential user, DictionaryItemDraft item, CancellationToken cancellationToken = default);

    /// <summary>Деактивация значения или возврат в действующие: csen.&lt;справочник&gt;_set_active.</summary>
    Task<JsonElement> SetActiveAsync(
        IUserCredential user, long id, bool isActive, CancellationToken cancellationToken = default);
}
