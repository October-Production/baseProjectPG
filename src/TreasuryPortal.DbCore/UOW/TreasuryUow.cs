using TreasuryPortal.DbCore.Log.Abstract;
using TreasuryPortal.DbCore.Models.Dictionaries;
using TreasuryPortal.DbCore.Models.Securities.Dictionaries;
using TreasuryPortal.DbCore.Repositories;
using TreasuryPortal.DbCore.Repositories.Abstract;
using TreasuryPortal.DbCore.UOW.Abstract;

namespace TreasuryPortal.DbCore.UOW;

/// <inheritdoc cref="ITreasuryUow"/>
/// <remarks>
/// Репозитории создаются лениво и держат <see cref="PgDataSource"/>, а не готовый пул:
/// строку подключения приносит Vault и может поменять её на ходу. Без строки подключения
/// приложение всё равно стартует, а понятная ошибка приходит на первом обращении к данным —
/// это нужно для локальной отладки интерфейса с подменой прав (Auth:Dev).
/// </remarks>
public sealed class TreasuryUow(PgDataSource dataSource, ISystemLog log) : ITreasuryUow
{
    private readonly Lazy<IAuthorizationRepository> _authorization =
        new(() => new AuthorizationRepository(dataSource, log));

    // Справочник — одно поле и одно свойство: имя его сущности в базе и его модель.
    // Деактивируемый — DeactivatableDictionaryRepository, без деактивации — DictionaryRepository.
    private readonly Lazy<IDeactivatableDictionaryRepository<DictionaryItemDraft>> _securityTypes =
        new(() => new DeactivatableDictionaryRepository<DictionaryItemDraft>(dataSource, log, "security_type"));

    private readonly Lazy<IDeactivatableDictionaryRepository<SecurityDealTypeDraft>> _securityDealTypes =
        new(() => new DeactivatableDictionaryRepository<SecurityDealTypeDraft>(dataSource, log, "security_deal_type"));

    private readonly Lazy<IDeactivatableDictionaryRepository<CounterpartyDraft>> _counterparties =
        new(() => new DeactivatableDictionaryRepository<CounterpartyDraft>(dataSource, log, "counterparty"));

    private readonly Lazy<IDeactivatableDictionaryRepository<CurrencyDraft>> _currencies =
        new(() => new DeactivatableDictionaryRepository<CurrencyDraft>(dataSource, log, "currency"));

    private readonly Lazy<IDictionaryRepository<SecurityPortfolioDraft>> _securityPortfolios =
        new(() => new DictionaryRepository<SecurityPortfolioDraft>(dataSource, log, "security_portfolio"));

    private readonly Lazy<IDeactivatableDictionaryRepository<DictionaryItemDraft>> _departments =
        new(() => new DeactivatableDictionaryRepository<DictionaryItemDraft>(dataSource, log, "department"));

    private readonly Lazy<IDeactivatableDictionaryRepository<DictionaryItemDraft>> _counterpartyGroups =
        new(() => new DeactivatableDictionaryRepository<DictionaryItemDraft>(dataSource, log, "counterparty_group"));

    private readonly Lazy<IDeactivatableDictionaryRepository<DictionaryItemDraft>> _countries =
        new(() => new DeactivatableDictionaryRepository<DictionaryItemDraft>(dataSource, log, "country"));

    // Новая сущность добавляется одним полем и одним свойством
    private readonly Lazy<ISecurityDealRepository> _securityDeals =
        new(() => new SecurityDealRepository(dataSource, log));

    private readonly Lazy<ILimitTreeRepository> _limitTrees =
        new(() => new LimitTreeRepository(dataSource, log));

    private readonly Lazy<ILimitNodeRepository> _limitNodes =
        new(() => new LimitNodeRepository(dataSource, log));

    private readonly Lazy<ILimitAmountRepository> _limitAmounts =
        new(() => new LimitAmountRepository(dataSource, log));

    private readonly Lazy<ILimitParameterRepository> _limitParameters =
        new(() => new LimitParameterRepository(dataSource, log));

    public IAuthorizationRepository Authorization => _authorization.Value;

    public IDeactivatableDictionaryRepository<DictionaryItemDraft> SecurityTypes => _securityTypes.Value;

    public IDeactivatableDictionaryRepository<SecurityDealTypeDraft> SecurityDealTypes => _securityDealTypes.Value;

    public IDeactivatableDictionaryRepository<CounterpartyDraft> Counterparties => _counterparties.Value;

    public IDeactivatableDictionaryRepository<CurrencyDraft> Currencies => _currencies.Value;

    public IDictionaryRepository<SecurityPortfolioDraft> SecurityPortfolios => _securityPortfolios.Value;

    public IDeactivatableDictionaryRepository<DictionaryItemDraft> Departments => _departments.Value;

    public IDeactivatableDictionaryRepository<DictionaryItemDraft> CounterpartyGroups => _counterpartyGroups.Value;

    public IDeactivatableDictionaryRepository<DictionaryItemDraft> Countries => _countries.Value;

    public ISecurityDealRepository SecurityDeals => _securityDeals.Value;

    public ILimitTreeRepository LimitTrees => _limitTrees.Value;

    public ILimitNodeRepository LimitNodes => _limitNodes.Value;

    public ILimitAmountRepository LimitAmounts => _limitAmounts.Value;

    public ILimitParameterRepository LimitParameters => _limitParameters.Value;
}
