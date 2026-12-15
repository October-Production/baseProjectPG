using TreasuryPortal.DbCore.Repositories.Abstract;

namespace TreasuryPortal.DbCore.UOW.Abstract;

/// <summary>
/// Единственная точка входа в данные портала. Приложение берёт это из DI и никогда не создаёт
/// репозиторий само — иначе каждая сущность начала бы собирать строку подключения по-своему.
///
/// Добавляя сущность или справочник, допишите сюда одно свойство и одну строку в <see cref="TreasuryUow"/>.
/// </summary>
public interface ITreasuryUow
{
    /// <summary>Веб-роли и права пользователя.</summary>
    IAuthorizationRepository Authorization { get; }

    // --- Справочники ------------------------------------------------------------------------
    // Каждый — в своей таблице со своими функциями. Сейчас справочники разложены по частям
    // портала: эти ведёт блок «Цінні папери». Понадобится справочник в другой части — она берёт
    // то же свойство, второй таблицы под него не нужно.

    /// <summary>Типи цінних паперів: csen.security_type_*.</summary>
    IDictionaryRepository SecurityTypes { get; }

    /// <summary>Типи угод з цінними паперами: csen.security_deal_type_*.</summary>
    IDictionaryRepository SecurityDealTypes { get; }

    /// <summary>Контрагенти: csen.counterparty_*.</summary>
    IDictionaryRepository Counterparties { get; }

    /// <summary>Валюти: csen.currency_*.</summary>
    IDictionaryRepository Currencies { get; }

    // --- Сущности, по одному свойству на каждую ---------------------------------------------

    /// <summary>Угоди з цінними паперами.</summary>
    ISecurityDealRepository SecurityDeals { get; }

    // IPaymentOrderRepository PaymentOrders { get; }
}
