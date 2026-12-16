using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.Models.Securities.Dictionaries;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers.Securities.Dictionaries;

/// <summary>
/// Справочник «Портфелі» блока «Цінні папери»: таблица csen.security_portfolio и её функции
/// csen.security_portfolio_list, _create, _update (db/README.md, раздел 3).
///
/// Образец справочника БЕЗ деактивации: действий deactivate и activate нет, а свойство
/// Uow.SecurityPortfolios их и не умеет. Остальное — как у <see cref="SecurityDealTypeController"/>:
/// та же пара прав «Довідники» блока, все изменения — POST.
/// </summary>
[Route("api/securities/dictionaries/portfolios")]
[AuthorizePerm(AppPermissions.SecurityDictionaryRead, AppPermissions.SecurityDictionaryWrite)]
public sealed class SecurityPortfolioController(ITreasuryUow uow, ISettingsHolder settings, CurrentUser currentUser)
    : ControllerCore(uow, settings, currentUser)
{
    /// <summary>GET — все портфели: неактивных у этого справочника не бывает.</summary>
    [HttpGet]
    public async Task<IActionResult> GetAllAsync(CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.SecurityPortfolios.GetListAsync(Me, cancellationToken));

    /// <summary>POST — новый портфель.</summary>
    [HttpPost]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> CreateAsync(
        [FromBody] SecurityPortfolioDraft item, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.SecurityPortfolios.CreateAsync(Me, item, cancellationToken));

    /// <summary>POST {id} — правка портфеля.</summary>
    [HttpPost("{id:long}")]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> UpdateAsync(
        long id, [FromBody] SecurityPortfolioDraft item, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.SecurityPortfolios.UpdateAsync(Me, id, item, cancellationToken));
}
