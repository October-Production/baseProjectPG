using System.ComponentModel.DataAnnotations;
using TreasuryPortal.DbCore.Models.Dictionaries;

namespace TreasuryPortal.DbCore.Models.Securities.Dictionaries;

/// <summary>
/// Контрагент: тело POST api/securities/dictionaries/counterparties[/{id}] и запрос
/// csen.counterparty_create / _update. Справочник деактивируемый.
/// </summary>
public sealed record CounterpartyDraft : DictionaryDraft, IValidatableObject
{
    /// <summary>Код, которым контрагент записан в угодах. У существующего значения не меняется.</summary>
    [Required(ErrorMessage = "Вкажіть код")]
    [RegularExpression("^[A-Z0-9_]{1,20}$", ErrorMessage = "Код — до 20 великих латинських літер, цифр або _")]
    public string Code { get; init; } = "";

    [Required(ErrorMessage = "Вкажіть назву")]
    [StringLength(250, ErrorMessage = "Назва — не довше 250 символів")]
    public string Name { get; init; } = "";

    /// <summary>Код ЄДРПОУ. Обязателен у резидента; у нерезидента его может не быть.</summary>
    [RegularExpression("^[0-9]{8}$", ErrorMessage = "Код ЄДРПОУ — 8 цифр")]
    public string? Edrpou { get; init; }

    public bool IsResident { get; init; }

    /// <summary>То же правило держат окно правки на клиенте и ограничение таблицы в базе.</summary>
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (IsResident && string.IsNullOrWhiteSpace(Edrpou))
        {
            yield return new ValidationResult("Для резидента вкажіть код ЄДРПОУ", [nameof(Edrpou)]);
        }
    }
}
