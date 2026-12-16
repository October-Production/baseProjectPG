using System.ComponentModel.DataAnnotations;

namespace TreasuryPortal.DbCore.Models.Securities;

/// <summary>
/// Новая угода з цінним папером: тело POST api/securities/deals и запрос csen.security_deal_save.
///
/// Контракт макета — поля поменяются под настоящий процесс. Проверки здесь — вторая линия:
/// первую делает форма на клиенте, последнюю — сама функция, которой база доверяет больше всех.
/// </summary>
public sealed record SecurityDealDraft : IValidatableObject
{
    /// <summary>Код из справочника security_deal_type: BUY, SELL…</summary>
    [Required(ErrorMessage = "Вкажіть тип угоди")]
    [StringLength(20)]
    public string DealType { get; init; } = "";

    [Required(ErrorMessage = "Оберіть цінний папір")]
    [RegularExpression("^[A-Z]{2}[A-Z0-9]{9}[0-9]$", ErrorMessage = "ISIN — 12 символів: код країни, 9 літер або цифр і контрольна цифра")]
    public string Isin { get; init; } = "";

    /// <summary>
    /// Название бумаги на момент угоды. Справочник ЦП живёт в другой системе, поэтому угода
    /// хранит название сама — список угод не ходит за ним во внешний сервис.
    /// </summary>
    [StringLength(250)]
    public string? SecurityName { get; init; }

    [Required(ErrorMessage = "Вкажіть дату угоди")]
    public DateOnly? DealDate { get; init; }

    [Required(ErrorMessage = "Вкажіть дату розрахунків")]
    public DateOnly? SettlementDate { get; init; }

    [Range(1, 1_000_000_000, ErrorMessage = "Кількість — від 1 до 1 000 000 000")]
    public long Quantity { get; init; }

    /// <summary>
    /// Ціна одного паперу у валюті угоди. Границы — числами, а не строками с typeof(decimal):
    /// строки разбирались бы по культуре сервера, и на uk-UA «0.000001» не читается.
    /// </summary>
    [Range(0.000001, 1_000_000_000_000d, ErrorMessage = "Ціна має бути більшою за нуль")]
    public decimal Price { get; init; }

    /// <summary>Код из справочника currency: UAH, USD…</summary>
    [Required(ErrorMessage = "Вкажіть валюту")]
    [StringLength(3, MinimumLength = 3, ErrorMessage = "Валюта — трилітерний код")]
    public string Currency { get; init; } = "";

    /// <summary>
    /// Код из справочника counterparty. Нужен ли он, решает тип угоди (флаг requiresCounterparty),
    /// поэтому обязательность проверяет функция, а не атрибут: модели этот флаг не виден.
    /// </summary>
    [StringLength(50)]
    public string? Counterparty { get; init; }

    /// <summary>Код из справочника security_portfolio: в какой портфель ложится угода.</summary>
    [Required(ErrorMessage = "Оберіть портфель")]
    [StringLength(50)]
    public string Portfolio { get; init; } = "";

    [StringLength(500, ErrorMessage = "Коментар — не довше 500 символів")]
    public string? Comment { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (DealDate is { } deal && SettlementDate is { } settlement && settlement < deal)
        {
            yield return new ValidationResult(
                "Дата розрахунків не може бути раніше дати угоди", [nameof(SettlementDate)]);
        }
    }
}
