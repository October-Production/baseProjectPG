using System.Text.Json.Serialization;

namespace TreasuryPortal.DbCore.Models.Dictionaries;

/// <summary>
/// Общее у значения любого справочника на сохранение — только то, что нужно для правки: какая
/// запись и какую её версию видел пользователь. Всё остальное у каждого справочника своё и описано
/// в его модели — в папке его блока (Models/Securities/Dictionaries): свои поля, флаги, проверки.
///
/// Модель справочника — тело POST api/&lt;блок&gt;/dictionaries/&lt;справочник&gt;[/{id}] и запрос его
/// функций csen.&lt;справочник&gt;_create и _update. Имя поля в JSON — имя свойства в camelCase
/// (SettlementDays → settlementDays): так его присылает клиент и так его читает функция, поэтому
/// атрибуты не нужны. [JsonPropertyName] ставят, только если в контракте поле названо иначе, —
/// как FullName → "fio" у <see cref="Abstract.IUserCredential"/>.
/// </summary>
public abstract record DictionaryDraft
{
    /// <summary>
    /// Id изменяемой записи. Из тела запроса не читается — сеттер не публичный: id берут из адреса
    /// …/{id}, и подставляет его репозиторий. При добавлении пуст и в запрос к базе не попадает.
    /// </summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public long? Id { get; internal init; }

    /// <summary>
    /// Версия записи, которую видел пользователь. Функция _update меняет запись, только если версия
    /// та же, иначе отвечает «Запис змінено іншим користувачем» (db/README.md, разделы 3 и 6).
    /// При добавлении пуста. Пуста и у справочника без версий: его _update сохраняет без проверки.
    /// </summary>
    public int? Version { get; init; }

    /// <summary>Копия для csen.&lt;справочник&gt;_update — с id записи из адреса.</summary>
    internal DictionaryDraft WithId(long id) => this with { Id = id };
}
