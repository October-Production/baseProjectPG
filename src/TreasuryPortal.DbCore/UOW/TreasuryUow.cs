using TreasuryPortal.DbCore.Log.Abstract;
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

    // Справочник — одно поле и одно свойство; строка — имя его сущности в базе
    private readonly Lazy<IDictionaryRepository> _securityTypes =
        new(() => new DictionaryRepository(dataSource, log, "security_type"));

    private readonly Lazy<IDictionaryRepository> _securityDealTypes =
        new(() => new DictionaryRepository(dataSource, log, "security_deal_type"));

    private readonly Lazy<IDictionaryRepository> _counterparties =
        new(() => new DictionaryRepository(dataSource, log, "counterparty"));

    private readonly Lazy<IDictionaryRepository> _currencies =
        new(() => new DictionaryRepository(dataSource, log, "currency"));

    // Новая сущность добавляется одним полем и одним свойством
    private readonly Lazy<ISecurityDealRepository> _securityDeals =
        new(() => new SecurityDealRepository(dataSource, log));

    public IAuthorizationRepository Authorization => _authorization.Value;

    public IDictionaryRepository SecurityTypes => _securityTypes.Value;

    public IDictionaryRepository SecurityDealTypes => _securityDealTypes.Value;

    public IDictionaryRepository Counterparties => _counterparties.Value;

    public IDictionaryRepository Currencies => _currencies.Value;

    public ISecurityDealRepository SecurityDeals => _securityDeals.Value;
}
