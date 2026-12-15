using System.ComponentModel.DataAnnotations;

namespace TreasuryPortal.DbCore.Models;

/// <summary>
/// Значение простого справочника на сохранение: тело POST api/&lt;блок&gt;/dictionaries/&lt;справочник&gt;
/// и запрос csen.&lt;справочник&gt;_save. Без <see cref="Id"/> — новое значение.
///
/// Простой справочник — это код, название и признак «действует». Справочнику, которому нужно
/// больше полей и своя логика (эмитенты с ЄДРПОУ и рейтингом), место не здесь: он заводится
/// отдельной сущностью со своими функциями и своей вкладкой.
/// </summary>
public sealed record DictionaryItemDraft
{
    public long? Id { get; init; }

    [Required(ErrorMessage = "Вкажіть код")]
    [StringLength(50, ErrorMessage = "Код — не довше 50 символів")]
    public string Code { get; init; } = "";

    [Required(ErrorMessage = "Вкажіть назву")]
    [StringLength(250, ErrorMessage = "Назва — не довше 250 символів")]
    public string Name { get; init; } = "";

    /// <summary>
    /// Версия записи, которую видел пользователь. Функция меняет запись, только если версия та же,
    /// иначе отвечает «Запис змінено іншим користувачем» (db/README.md, раздел 6).
    /// </summary>
    public int? Version { get; init; }
}
