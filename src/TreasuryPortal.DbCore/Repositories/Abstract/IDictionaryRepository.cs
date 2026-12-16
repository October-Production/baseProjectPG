using System.Text.Json;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Models.Dictionaries;

namespace TreasuryPortal.DbCore.Repositories.Abstract;

/// <summary>
/// Справочник. У каждого своя таблица, своя модель (общая DictionaryItemDraft у стандартных,
/// у остальных — в папке блока, Models/Securities/Dictionaries) и свой набор функций
/// csen.&lt;справочник&gt;_list, _create и _update (db/README.md, раздел 3). Общего списка
/// справочников и доступа по имени нет: справочник — свойство <see cref="UOW.Abstract.ITreasuryUow"/>,
/// как любая сущность.
///
/// Удаления нет намеренно: на значение ссылаются документы. Справочник, значения которого
/// выводят из употребления, — <see cref="IDeactivatableDictionaryRepository{TDraft}"/>.
/// </summary>
/// <typeparam name="TDraft">Модель значения на сохранение — своя у каждого справочника.</typeparam>
public interface IDictionaryRepository<in TDraft>
    where TDraft : DictionaryDraft
{
    /// <summary>
    /// Значения для выбора: csen.&lt;справочник&gt;_list с пустым запросом. У деактивируемого
    /// справочника — только действующие.
    /// </summary>
    Task<JsonElement> GetListAsync(IUserCredential user, CancellationToken cancellationToken = default);

    /// <summary>Новое значение: csen.&lt;справочник&gt;_create. Ответ — { "res": { "result", "id" } }.</summary>
    Task<JsonElement> CreateAsync(IUserCredential user, TDraft item, CancellationToken cancellationToken = default);

    /// <summary>
    /// Правка значения <paramref name="id"/>: csen.&lt;справочник&gt;_update. Id берётся отсюда,
    /// а не из тела запроса, — в модели его не задать.
    /// </summary>
    Task<JsonElement> UpdateAsync(
        IUserCredential user, long id, TDraft item, CancellationToken cancellationToken = default);
}
