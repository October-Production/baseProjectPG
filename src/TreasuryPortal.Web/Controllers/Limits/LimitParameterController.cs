using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.Models.Limits;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers.Limits;

/// <summary>
/// Параметри лімітів: по каким признакам угоди бизнес сужает лимиты. Обычный деактивируемый
/// справочник (как <see cref="Securities.Dictionaries.SecurityDealTypeController"/>) со своей парой
/// прав: строить деревья можно и без права менять сам набор параметров.
/// </summary>
[Route("api/limits/parameters")]
[AuthorizePerm(AppPermissions.LimitParameterRead, AppPermissions.LimitParameterWrite)]
public sealed class LimitParameterController(ITreasuryUow uow, ISettingsHolder settings, CurrentUser currentUser)
    : ControllerCore(uow, settings, currentUser)
{
    /// <summary>GET — все параметры со значениями, включая неактивные.</summary>
    [HttpGet]
    public async Task<IActionResult> GetAllAsync(CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitParameters.GetAllAsync(Me, cancellationToken));

    /// <summary>GET dictionaries — справочники портала, которые можно подключить к параметру.</summary>
    [HttpGet("dictionaries")]
    public async Task<IActionResult> GetDictionariesAsync(CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitParameters.GetDictionariesAsync(Me, cancellationToken));

    /// <summary>POST — новый параметр вместе со своими значениями.</summary>
    [HttpPost]
    [AuthorizePerm(AppPermissions.LimitParameterWrite)]
    public async Task<IActionResult> CreateAsync(
        [FromBody] LimitParameterDraft parameter, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitParameters.CreateAsync(Me, parameter, cancellationToken));

    /// <summary>POST {id} — правка параметра и его значений.</summary>
    [HttpPost("{id:long}")]
    [AuthorizePerm(AppPermissions.LimitParameterWrite)]
    public async Task<IActionResult> UpdateAsync(
        long id, [FromBody] LimitParameterDraft parameter, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitParameters.UpdateAsync(Me, id, parameter, cancellationToken));

    /// <summary>POST {id}/deactivate — не предлагать для новых условий. В деревьях параметр остаётся.</summary>
    [HttpPost("{id:long}/deactivate")]
    [AuthorizePerm(AppPermissions.LimitParameterWrite)]
    public async Task<IActionResult> DeactivateAsync(long id, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitParameters.SetActiveAsync(Me, id, isActive: false, cancellationToken));

    /// <summary>POST {id}/activate — вернуть в действующие.</summary>
    [HttpPost("{id:long}/activate")]
    [AuthorizePerm(AppPermissions.LimitParameterWrite)]
    public async Task<IActionResult> ActivateAsync(long id, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitParameters.SetActiveAsync(Me, id, isActive: true, cancellationToken));
}
