namespace TreasuryPortal.Integrations.Services.Securities;

/// <summary>
/// Цінний папір у переліку довідника — модель портала, а не контракт сервиса: экран не знает,
/// как называются поля в WSDL. Набор полей — макет, подстроится под настоящий сервис.
/// </summary>
/// <param name="Type">
/// Код типа — тот же, что в справочнике «Типи цінних паперів» нашей базы (csen.security_type):
/// по нему экран подписывает и фильтрует бумаги.
/// </param>
/// <param name="Currency">Літерний код валюты — как в справочнике «Валюти».</param>
/// <param name="CouponRate">Купон, % річних; у акций — null.</param>
public sealed record Security(
    string Isin,
    string Name,
    string Type,
    string Issuer,
    string Currency,
    decimal Nominal,
    decimal? CouponRate,
    DateOnly? MaturityDate,
    string Status);

/// <summary>Картка цінного паперу: всё, что в переліку, плюс параметры выпуска и график купонов.</summary>
public sealed record SecurityCard(
    string Isin,
    string Name,
    string Type,
    string Issuer,
    string IssuerCode,
    string Currency,
    decimal Nominal,
    decimal? CouponRate,
    int? CouponsPerYear,
    DateOnly? IssueDate,
    DateOnly? MaturityDate,
    long? IssueVolume,
    string? Depository,
    string Status,
    IReadOnlyList<SecurityCoupon> Coupons)
{
    /// <summary>Строка переліку по карточке.</summary>
    public Security ToListItem() =>
        new(Isin, Name, Type, Issuer, Currency, Nominal, CouponRate, MaturityDate, Status);
}

/// <summary>Купонний період: номер, дата виплати, ставка й сума на один папір.</summary>
public sealed record SecurityCoupon(int Number, DateOnly PaymentDate, decimal Rate, decimal AmountPerSecurity);
