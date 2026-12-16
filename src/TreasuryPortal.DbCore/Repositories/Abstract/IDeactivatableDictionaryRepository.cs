using System.Text.Json;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Models.Dictionaries;

namespace TreasuryPortal.DbCore.Repositories.Abstract;

/// <summary>
/// Справочник с деактивацией: значение не удаляют, а выводят из употребления — из выпадающих
/// списков оно пропадает, в старых документах остаётся. К функциям справочника добавляется
/// csen.&lt;справочник&gt;_set_active и признак isActive у записи.
///
/// Деактивация есть не у всех справочников. У кого её нет, тот в <see cref="UOW.Abstract.ITreasuryUow"/>
/// объявлен просто <see cref="IDictionaryRepository{TDraft}"/> — и вызвать её у него не даст компилятор.
/// </summary>
public interface IDeactivatableDictionaryRepository<in TDraft> : IDictionaryRepository<TDraft>
    where TDraft : DictionaryDraft
{
    /// <summary>
    /// Все значения вместе с неактивными: csen.&lt;справочник&gt;_list с {"includeInactive": true}.
    /// Для экрана правки и для подписей к данным, где значение могло остаться после деактивации.
    /// </summary>
    Task<JsonElement> GetAllAsync(IUserCredential user, CancellationToken cancellationToken = default);

    /// <summary>Деактивация значения или возврат в действующие: csen.&lt;справочник&gt;_set_active.</summary>
    Task<JsonElement> SetActiveAsync(
        IUserCredential user, long id, bool isActive, CancellationToken cancellationToken = default);
}
