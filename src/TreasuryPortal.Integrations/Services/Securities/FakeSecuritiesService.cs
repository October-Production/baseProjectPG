using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.Integrations.Services.Securities.Abstract;

namespace TreasuryPortal.Integrations.Services.Securities;

/// <summary>
/// ТОЛЬКО ДЛЯ ОТЛАДКИ (Development): отвечает вместо <see cref="SecuritiesService"/>, когда
/// настоящего сервиса на машине разработчика нет. Включается именем сервиса в списке
/// Integrations:Fake (appsettings.Development.json) и только в Development — см. AddIntegrations.
///
/// Данные выдуманы: ISIN, эмитенты и коды не настоящие. Статус считается от сегодняшней даты,
/// поэтому часть бумаг со временем станет «Погашено» — так и задумано.
///
/// Условия поиска подделка выполняет сама, как обещает настоящий сервис: так на машине разработчика
/// видно, что коды из формы действительно доходят до той стороны.
/// </summary>
internal sealed class FakeSecuritiesService : ISecuritiesService
{
    // Коды типов — как в справочнике security_type нашей базы: названия экран берёт оттуда
    private const string Ovdp = "OVDP";
    private const string OvdpFx = "OVDP_FX";
    private const string Corporate = "CORP";
    private const string Municipal = "MUNI";
    private const string Shares = "SHARE";

    private const string MinFin = "Міністерство фінансів України";
    private const string Depository = "Центральний депозитарій";

    private static readonly IReadOnlyList<SecurityCard> Cards = Create();

    public Task<IReadOnlyList<Security>> SearchAsync(
        IUserCredential user, SecuritySearch search, CancellationToken cancellationToken = default)
    {
        var today = DateOnly.FromDateTime(DateTime.Today);

        IReadOnlyList<Security> found =
        [
            .. Cards
                .Where(card => Matches(search.Type, card.Type) && Matches(search.Currency, card.Currency))
                .Where(card => !search.ActiveOnly || card.MaturityDate is null || card.MaturityDate >= today)
                .Select(card => card.ToListItem()),
        ];

        return Task.FromResult(found);
    }

    public Task<SecurityCard?> GetCardAsync(
        IUserCredential user, string isin, CancellationToken cancellationToken = default) =>
        Task.FromResult(Cards.FirstOrDefault(card => string.Equals(card.Isin, isin, StringComparison.OrdinalIgnoreCase)));

    /// <summary>Пустое условие не ограничивает; коды сравниваются без учёта регистра.</summary>
    private static bool Matches(string? condition, string value) =>
        string.IsNullOrWhiteSpace(condition) ||
        string.Equals(condition.Trim(), value, StringComparison.OrdinalIgnoreCase);

    private static List<SecurityCard> Create() =>
    [
        Bond("UA4000100015", "ОВДП 11.03.2026", Ovdp, MinFin, "10000000", "UAH", 1000m, 15.60m, new(2023, 3, 15), new(2026, 3, 11), 2, 12_000_000_000),
        Bond("UA4000100023", "ОВДП 09.09.2026", Ovdp, MinFin, "10000000", "UAH", 1000m, 16.10m, new(2024, 3, 13), new(2026, 9, 9), 2, 15_000_000_000),
        Bond("UA4000100031", "ОВДП 17.03.2027", Ovdp, MinFin, "10000000", "UAH", 1000m, 15.90m, new(2024, 9, 18), new(2027, 3, 17), 2, 20_000_000_000),
        Bond("UA4000100049", "ОВДП 15.09.2027", Ovdp, MinFin, "10000000", "UAH", 1000m, 16.40m, new(2025, 3, 19), new(2027, 9, 15), 2, 18_000_000_000),
        Bond("UA4000100056", "ОВДП 12.04.2028", Ovdp, MinFin, "10000000", "UAH", 1000m, 16.75m, new(2025, 10, 15), new(2028, 4, 12), 2, 10_000_000_000),
        Bond("UA4000100064", "ОВДП 06.12.2028", Ovdp, MinFin, "10000000", "UAH", 1000m, 17.20m, new(2026, 6, 10), new(2028, 12, 6), 2, 8_000_000_000),
        Bond("UA4000200013", "ОВДП USD 04.06.2026", OvdpFx, MinFin, "10000000", "USD", 1000m, 4.25m, new(2024, 6, 5), new(2026, 6, 4), 2, 500_000_000),
        Bond("UA4000200021", "ОВДП USD 02.12.2027", OvdpFx, MinFin, "10000000", "USD", 1000m, 4.70m, new(2025, 12, 3), new(2027, 12, 2), 2, 750_000_000),
        Bond("UA4000300011", "ОВДП EUR 18.11.2027", OvdpFx, MinFin, "10000000", "EUR", 1000m, 3.45m, new(2025, 11, 19), new(2027, 11, 18), 2, 300_000_000),
        Bond("UA4000400019", "Облігації ПрАТ «Приклад-Енерго» серії A", Corporate, "ПрАТ «Приклад-Енерго»", "20000001", "UAH", 1000m, 18.50m, new(2025, 2, 1), new(2028, 1, 31), 4, 400_000_000),
        Bond("UA4000400027", "Облігації ТОВ «Демо-Агро» серії B", Corporate, "ТОВ «Демо-Агро»", "20000002", "UAH", 1000m, 19.00m, new(2024, 7, 1), new(2027, 6, 30), 4, 250_000_000),
        Bond("UA4000500017", "Облігації внутрішньої місцевої позики м. Прикладне", Municipal, "Прикладна міська рада", "30000001", "UAH", 1000m, 17.00m, new(2025, 5, 20), new(2029, 5, 20), 4, 600_000_000),
        Share("UA4000600015", "Акції прості ПрАТ «Приклад-Енерго»", "ПрАТ «Приклад-Енерго»", "20000001", 0.25m, 1_200_000_000),
        Share("UA4000600023", "Акції прості АТ «Тестбуд»", "АТ «Тестбуд»", "20000003", 1.00m, 80_000_000),
    ];

    private static SecurityCard Bond(
        string isin, string name, string type, string issuer, string issuerCode, string currency,
        decimal nominal, decimal rate, DateOnly issueDate, DateOnly maturityDate, int couponsPerYear, long issueVolume)
    {
        // При 0 купонов шаг не посчитать, а больше 12 дают шаг 0 месяцев, и цикл ниже не кончится
        if (couponsPerYear is < 1 or > 12)
        {
            throw new ArgumentOutOfRangeException(nameof(couponsPerYear), couponsPerYear, "Купонов в году — от 1 до 12");
        }

        var step = 12 / couponsPerYear;
        var amount = Math.Round(nominal * rate / 100m / couponsPerYear, 2);

        var coupons = new List<SecurityCoupon>();
        for (var (number, date) = (1, issueDate.AddMonths(step)); date <= maturityDate; number++, date = date.AddMonths(step))
        {
            coupons.Add(new SecurityCoupon(number, date, rate, amount));
        }

        var status = maturityDate < DateOnly.FromDateTime(DateTime.Today) ? "Погашено" : "В обігу";

        return new SecurityCard(
            isin, name, type, issuer, issuerCode, currency, nominal, rate, couponsPerYear,
            issueDate, maturityDate, issueVolume, Depository, status, coupons);
    }

    private static SecurityCard Share(
        string isin, string name, string issuer, string issuerCode, decimal nominal, long issueVolume) =>
        new(
            isin, name, Shares, issuer, issuerCode, "UAH", nominal, CouponRate: null, CouponsPerYear: null,
            IssueDate: null, MaturityDate: null, issueVolume, Depository, "В обігу", Coupons: []);
}
