using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.Models.Securities;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Integrations.Services.Securities;
using TreasuryPortal.Integrations.Services.Securities.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers.Securities;

/// <summary>
/// Угоди з цінними паперами — сущность в нашей базе. Образец контроллера с парой прав: чтение
/// закрыто «Read или Write» на контроллере, запись — одним Write на действии.
///
/// Тело POST проверяют атрибуты <see cref="SecurityDealDraft"/> ещё до действия ([ApiController]):
/// неверное тело получает 400 с текстом ошибок и до базы не доходит.
/// </summary>
[Route("api/securities/deals")]
[AuthorizePerm(AppPermissions.SecurityDealRead, AppPermissions.SecurityDealWrite)]
public sealed class SecurityDealController(
    ISecuritiesService securities, ITreasuryUow uow, ISettingsHolder settings, CurrentUser currentUser)
    : ControllerCore(uow, settings, currentUser)
{
    /// <summary>GET api/securities/deals — список угод.</summary>
    [HttpGet]
    public async Task<IActionResult> GetListAsync(CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.SecurityDeals.GetListAsync(Me, cancellationToken));

    /// <summary>
    /// GET api/securities/deals/lookups — справочники окна новой угоди одним запросом:
    /// { "dealTypes", "currencies", "counterparties", "portfolios" }. Каждый — из своей таблицы
    /// и в своей модели: флаги типа угоди и знаки валюты окно использует, а не только показывает.
    /// Только действующие значения. Отдаются здесь, под правом записи угод, а не контроллерами
    /// справочников: создавать угоды можно и без права на правку справочников.
    /// </summary>
    [HttpGet("lookups")]
    [AuthorizePerm(AppPermissions.SecurityDealWrite)]
    public async Task<IActionResult> GetLookupsAsync(CancellationToken cancellationToken) =>
        CheckResultsForErrors(
            ("dealTypes", await Uow.SecurityDealTypes.GetListAsync(Me, cancellationToken)),
            ("currencies", await Uow.Currencies.GetListAsync(Me, cancellationToken)),
            ("counterparties", await Uow.Counterparties.GetListAsync(Me, cancellationToken)),
            ("portfolios", await Uow.SecurityPortfolios.GetListAsync(Me, cancellationToken)));

    /// <summary>
    /// GET api/securities/deals/securities — бумаги для выбора в новой угоде: только в обращении,
    /// их отбирает внешняя система. Отдельно от <see cref="SecurityCatalogController"/>: создавать
    /// угоды можно и без права на сам довідник ЦП — каждый экран берёт нужное под своими правами.
    /// </summary>
    [HttpGet("securities")]
    [AuthorizePerm(AppPermissions.SecurityDealWrite)]
    public Task<IReadOnlyList<Security>> GetSecuritiesAsync(CancellationToken cancellationToken) =>
        securities.SearchAsync(Me, new SecuritySearch { ActiveOnly = true }, cancellationToken);

    /// <summary>POST api/securities/deals — нова угода. Ответ — { "res": { "result", "id", "number" } }.</summary>
    [HttpPost]
    [AuthorizePerm(AppPermissions.SecurityDealWrite)]
    public async Task<IActionResult> CreateAsync([FromBody] SecurityDealDraft deal, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.SecurityDeals.CreateAsync(Me, deal, cancellationToken));
}
