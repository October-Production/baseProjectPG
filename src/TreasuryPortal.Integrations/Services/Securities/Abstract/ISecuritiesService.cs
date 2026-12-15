using TreasuryPortal.DbCore.Models.Abstract;

namespace TreasuryPortal.Integrations.Services.Securities.Abstract;

/// <summary>
/// Довідник цінних паперів из другой системы (SOAP). Портал его только читает: список и карточка.
///
/// Контракт — макет: имена операций, полей и пространство имён в Contracts/ замените на те, что
/// в WSDL настоящего сервиса (их можно сгенерировать: dotnet-svcutil --serializer XmlSerializer).
/// Этот интерфейс и модели <see cref="Security"/> и <see cref="SecurityCard"/> при этом меняются,
/// только если экрану нужны другие поля.
///
/// На машине разработчика сервиса нет — ему отвечает подделка с выдуманными данными
/// (Integrations:Fake в appsettings.Development.json).
/// </summary>
public interface ISecuritiesService
{
    /// <summary>Весь перечень бумаг. Сбой той стороны — <see cref="ExternalServiceException"/>.</summary>
    Task<IReadOnlyList<Security>> GetListAsync(IUserCredential user, CancellationToken cancellationToken = default);

    /// <summary>Карточка бумаги; null — такого ISIN в справочнике нет.</summary>
    Task<SecurityCard?> GetCardAsync(IUserCredential user, string isin, CancellationToken cancellationToken = default);
}
