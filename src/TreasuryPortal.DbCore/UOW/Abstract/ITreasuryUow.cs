using TreasuryPortal.DbCore.Models.Dictionaries;
using TreasuryPortal.DbCore.Models.Securities.Dictionaries;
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
    // У каждого своя таблица и свои функции. Стандартный справочник (код, название, «діє») —
    // с общей моделью DictionaryItemDraft, справочник со своими полями — со своей моделью в папке
    // блока (Models/Securities/Dictionaries). Тип свойства говорит, что справочник умеет:
    // деактивацию — только IDeactivatableDictionaryRepository.
    // Сейчас справочники разложены по частям портала: первые пять ведёт блок «Цінні папери»,
    // следующие три — «Ліміти». Понадобится справочник в другой части — она берёт то же свойство,
    // второй таблицы под него не нужно.

    /// <summary>Типи цінних паперів: csen.security_type_*. Стандартный справочник — общая модель.</summary>
    IDeactivatableDictionaryRepository<DictionaryItemDraft> SecurityTypes { get; }

    /// <summary>Типи угод з цінними паперами: csen.security_deal_type_*.</summary>
    IDeactivatableDictionaryRepository<SecurityDealTypeDraft> SecurityDealTypes { get; }

    /// <summary>Контрагенти: csen.counterparty_*.</summary>
    IDeactivatableDictionaryRepository<CounterpartyDraft> Counterparties { get; }

    /// <summary>Валюти: csen.currency_*.</summary>
    IDeactivatableDictionaryRepository<CurrencyDraft> Currencies { get; }

    /// <summary>Портфелі цінних паперів: csen.security_portfolio_*. Без деактивации.</summary>
    IDictionaryRepository<SecurityPortfolioDraft> SecurityPortfolios { get; }

    /// <summary>Підрозділи: csen.department_*. Стандартный справочник.</summary>
    IDeactivatableDictionaryRepository<DictionaryItemDraft> Departments { get; }

    /// <summary>Групи контрагентів: csen.counterparty_group_*. Стандартный справочник.</summary>
    IDeactivatableDictionaryRepository<DictionaryItemDraft> CounterpartyGroups { get; }

    /// <summary>Країни: csen.country_*. Стандартный справочник.</summary>
    IDeactivatableDictionaryRepository<DictionaryItemDraft> Countries { get; }

    // --- Сущности, по одному свойству на каждую ---------------------------------------------

    /// <summary>Угоди з цінними паперами.</summary>
    ISecurityDealRepository SecurityDeals { get; }

    /// <summary>Дерева лімітів: редакции, их ввод в действие и закрытие.</summary>
    ILimitTreeRepository LimitTrees { get; }

    /// <summary>Вузли дерева лімітів с условиями — только в чернетці.</summary>
    ILimitNodeRepository LimitNodes { get; }

    /// <summary>Суми узлов — и в чернетці, и в действующем дереве.</summary>
    ILimitAmountRepository LimitAmounts { get; }

    /// <summary>Параметри, по которым сужают лимиты: справочник csen.limit_parameter_*.</summary>
    ILimitParameterRepository LimitParameters { get; }

    // IPaymentOrderRepository PaymentOrders { get; }
}
