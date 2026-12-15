using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.Models;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Integrations.Services.Securities;
using TreasuryPortal.Integrations.Services.Securities.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers;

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
    /// GET api/securities/deals/lookups — выпадающие списки окна новой угоды одним запросом:
    /// { "dealTypes", "currencies", "counterparties" }, только действующие значения. Отдаются
    /// здесь, под правом записи угод, а не контроллером справочников: создавать угоды можно
    /// и без права на правку справочников.
    /// </summary>
    [HttpGet("lookups")]
    [AuthorizePerm(AppPermissions.SecurityDealWrite)]
    public async Task<IActionResult> GetLookupsAsync(CancellationToken cancellationToken) =>
        CheckResultsForErrors(
            ("dealTypes", await Uow.SecurityDealTypes.GetListAsync(Me, cancellationToken: cancellationToken)),
            ("currencies", await Uow.Currencies.GetListAsync(Me, cancellationToken: cancellationToken)),
            ("counterparties", await Uow.Counterparties.GetListAsync(Me, cancellationToken: cancellationToken)));

    /// <summary>
    /// GET api/securities/deals/securities — бумаги для выбора в новой угоде. Отдельно от
    /// <see cref="SecurityCatalogController"/>: создавать угоды можно и без права на сам довідник
    /// ЦП — каждый экран берёт нужное под своими правами.
    /// </summary>
    [HttpGet("securities")]
    [AuthorizePerm(AppPermissions.SecurityDealWrite)]
    public Task<IReadOnlyList<Security>> GetSecuritiesAsync(CancellationToken cancellationToken) =>
        securities.GetListAsync(Me, cancellationToken);

    /// <summary>POST api/securities/deals — нова угода. Ответ — { "res": { "result", "id", "number" } }.</summary>
    [HttpPost]
    [AuthorizePerm(AppPermissions.SecurityDealWrite)]
    public async Task<IActionResult> CreateAsync([FromBody] SecurityDealDraft deal, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.SecurityDeals.CreateAsync(Me, deal, cancellationToken));
}
