using System.Globalization;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.Integrations.Services.Securities.Abstract;
using TreasuryPortal.Integrations.Services.Securities.Contracts;
using TreasuryPortal.Integrations.Soap;

namespace TreasuryPortal.Integrations.Services.Securities;

/// <inheritdoc cref="ISecuritiesService"/>
/// <remarks>
/// Как и <see cref="B2.B2Service"/>, сервис только заполняет контракт и переводит ответ в модель
/// портала. Конверт, вход, тайм-аут, журнал и ошибки — у <see cref="SoapClient"/>; адрес и
/// учётка — в разделе настроек <see cref="Name"/>.
///
/// Перевод ответа не бросает исключений: он идёт уже после того, как вызов записан в журнал,
/// и упавший перевод оставил бы в журнале «успешный» вызов. Нечитаемая дата становится null.
/// </remarks>
internal sealed class SecuritiesService(SoapClient soap) : ISecuritiesService
{
    /// <summary>Раздел настроек Configuration:ServiceLinks:SecuritiesService.</summary>
    public const string Name = "SecuritiesService";

    public async Task<IReadOnlyList<Security>> SearchAsync(
        IUserCredential user, SecuritySearch search, CancellationToken cancellationToken = default)
    {
        // Условия поиска — в запрос: отбирает внешняя система, а не портал после неё
        var request = new GetSecuritiesRequest
        {
            Type = Condition(search.Type),
            Currency = Condition(search.Currency),
            ActiveOnly = search.ActiveOnly,
        };

        var response = await soap.CallAsync(user, request, cancellationToken);

        return [.. response.Items.Select(ToSecurity)];
    }

    public async Task<SecurityCard?> GetCardAsync(
        IUserCredential user, string isin, CancellationToken cancellationToken = default)
    {
        var response = await soap.CallAsync(user, new GetSecurityRequest { Isin = isin }, cancellationToken);

        return response.Security is { } card ? ToCard(card) : null;
    }

    /// <summary>Пустое условие — null: такой элемент в запрос не попадает и поиск не ограничивает.</summary>
    private static string? Condition(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static Security ToSecurity(SecurityXml item) =>
        new(
            item.Isin,
            item.Name,
            item.Type,
            item.Issuer,
            item.Currency,
            item.Nominal,
            item.CouponRate,
            ParseDate(item.MaturityDate),
            item.Status);

    private static SecurityCard ToCard(SecurityCardXml item) =>
        new(
            item.Isin,
            item.Name,
            item.Type,
            item.Issuer,
            item.IssuerCode,
            item.Currency,
            item.Nominal,
            item.CouponRate,
            item.CouponsPerYear,
            ParseDate(item.IssueDate),
            ParseDate(item.MaturityDate),
            item.IssueVolume,
            item.Depository,
            item.Status,
            [
                .. item.Coupons
                    .Select(coupon => (coupon, date: ParseDate(coupon.PaymentDate)))
                    .Where(pair => pair.date is not null)
                    .Select(pair => new SecurityCoupon(pair.coupon.Number, pair.date!.Value, pair.coupon.Rate, pair.coupon.Amount)),
            ]);

    /// <summary>xsd:date или xsd:dateTime: берутся первые десять символов, часовой пояс не нужен.</summary>
    private static DateOnly? ParseDate(string? text) =>
        text is { Length: >= 10 } &&
        DateOnly.TryParseExact(text.AsSpan(0, 10), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date)
            ? date
            : null;
}
