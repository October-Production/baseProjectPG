using System.ComponentModel.DataAnnotations;

namespace TreasuryPortal.Integrations.Services.Securities;

/// <summary>
/// Условия поиска в довіднику ЦП — модель портала, а не контракт сервиса. Перечни для формы
/// поиска экран берёт из справочников нашей базы (security_type, currency), а ищет по выбранным
/// кодам внешняя система: они уходят параметрами запроса getSecurities. Пустое условие поиск
/// не ограничивает и в запрос не попадает.
///
/// Приходит из адреса: GET api/securities/catalog?type=OVDP&amp;currency=UAH&amp;activeOnly=true.
/// Новое условие поиска — свойство здесь, элемент в GetSecuritiesRequest и параметр на клиенте.
/// </summary>
public sealed record SecuritySearch
{
    /// <summary>Код типа из справочника «Типи цінних паперів».</summary>
    [StringLength(50, ErrorMessage = "Код типу — не довше 50 символів")]
    public string? Type { get; init; }

    /// <summary>Літерний код валюты из справочника «Валюти».</summary>
    [RegularExpression("^[A-Z]{3}$", ErrorMessage = "Валюта — трилітерний код")]
    public string? Currency { get; init; }

    /// <summary>Только бумаги в обращении; иначе вместе с погашенными.</summary>
    public bool ActiveOnly { get; init; }
}
