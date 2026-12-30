using System.ComponentModel.DataAnnotations;
using TreasuryPortal.DbCore.Models.Dictionaries;

namespace TreasuryPortal.DbCore.Models.Limits;

/// <summary>
/// Параметр, по которому бизнес сужает лимиты: тело POST api/limits/parameters[/{id}] и запрос
/// csen.limit_parameter_create / _update. Справочник деактивируемый.
///
/// Новый параметр не требует правок ни в таблицах, ни в коде лимитов. Но рассчитать по нему можно,
/// только если угода отдаёт поле с именем <see cref="Code"/>.
/// </summary>
public sealed record LimitParameterDraft : DictionaryDraft, IValidatableObject
{
    /// <summary>Имя поля угоди: portfolio, daysToMaturity. У существующего параметра не меняется.</summary>
    [Required(ErrorMessage = "Вкажіть код")]
    [RegularExpression(
        "^[a-z][A-Za-z0-9]{0,49}$",
        ErrorMessage = "Код — латинські літери й цифри без пробілів, перша літера мала: issuerCountry")]
    public string Code { get; init; } = "";

    [Required(ErrorMessage = "Вкажіть назву")]
    [StringLength(250, ErrorMessage = "Назва — не довше 250 символів")]
    public string Name { get; init; } = "";

    /// <summary>LIST — значения из перечня, RANGE — целое «від — до», TEXT — коды, которые вводят руками.</summary>
    [AllowedValues("LIST", "RANGE", "TEXT", ErrorMessage = "Оберіть вид параметра")]
    public string ValueType { get; init; } = "";

    /// <summary>
    /// Справочник портала, из которого LIST берёт значения (csen.limit_dictionary_list). Пусто —
    /// свой перечень: <see cref="Values"/>.
    /// </summary>
    [StringLength(50)]
    public string? Dictionary { get; init; }

    /// <summary>Единица у RANGE: «дн.»</summary>
    [StringLength(20, ErrorMessage = "Одиниця — не довше 20 символів")]
    public string? Unit { get; init; }

    [StringLength(500, ErrorMessage = "Опис — не довше 500 символів")]
    public string? Description { get; init; }

    /// <summary>Свой перечень значений LIST. Значение, которого здесь нет, в базе остаётся как было.</summary>
    public IReadOnlyList<LimitParameterValueDraft> Values { get; init; } = [];

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (ValueType != "LIST" || !string.IsNullOrWhiteSpace(Dictionary))
        {
            yield break;
        }

        if (Values.Count == 0)
        {
            yield return new ValidationResult("Додайте хоча б одне значення", [nameof(Values)]);
        }

        foreach (var group in Values.GroupBy(value => value.Code).Where(group => group.Count() > 1))
        {
            yield return new ValidationResult($"Код значення «{group.Key}» повторюється", [nameof(Values)]);
        }
    }
}

/// <summary>Одно значение своего перечня. Удаления нет: ненужное деактивируют.</summary>
public sealed record LimitParameterValueDraft
{
    [Required(ErrorMessage = "Вкажіть код значення")]
    [RegularExpression("^[A-Z0-9_]{1,50}$", ErrorMessage = "Код значення — до 50 великих латинських літер, цифр або _")]
    public string Code { get; init; } = "";

    [Required(ErrorMessage = "Вкажіть назву значення")]
    [StringLength(250, ErrorMessage = "Назва значення — не довше 250 символів")]
    public string Name { get; init; } = "";

    public bool IsActive { get; init; } = true;
}
