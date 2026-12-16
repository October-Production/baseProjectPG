using System.ComponentModel.DataAnnotations;
using TreasuryPortal.DbCore.Models.Dictionaries;

namespace TreasuryPortal.DbCore.Models.Securities.Dictionaries;

/// <summary>
/// Валюта: тело POST api/securities/dictionaries/currencies[/{id}] и запрос
/// csen.currency_create / _update. Справочник деактивируемый.
/// </summary>
public sealed record CurrencyDraft : DictionaryDraft
{
    /// <summary>
    /// Літерний код ISO 4217: UAH. Им валюта записана в угодах и в довіднику ЦП.
    /// У существующего значения не меняется.
    /// </summary>
    [Required(ErrorMessage = "Вкажіть код валюти")]
    [RegularExpression("^[A-Z]{3}$", ErrorMessage = "Код валюти — три великі латинські літери (ISO 4217)")]
    public string Code { get; init; } = "";

    [Required(ErrorMessage = "Вкажіть назву")]
    [StringLength(250, ErrorMessage = "Назва — не довше 250 символів")]
    public string Name { get; init; } = "";

    /// <summary>Цифровий код ISO 4217: 980.</summary>
    [Required(ErrorMessage = "Вкажіть цифровий код")]
    [RegularExpression("^[0-9]{3}$", ErrorMessage = "Цифровий код — три цифри (ISO 4217)")]
    public string NumericCode { get; init; } = "";

    /// <summary>
    /// Знаков после запятой в суммах: 2 у гривни, 0 у єни. По нему база округляет суму угоди,
    /// а клиент её показывает.
    /// </summary>
    [Range(0, 4, ErrorMessage = "Знаків після коми — від 0 до 4")]
    public int MinorUnits { get; init; }
}
