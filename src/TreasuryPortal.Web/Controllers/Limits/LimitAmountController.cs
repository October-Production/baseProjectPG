using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.Models.Limits;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers.Limits;

/// <summary>
/// Суми узлов дерева лімітів. Меняются и в действующем дереве, но не правятся: новая сумма —
/// новая запись, ошибочную отменяют с причиной.
/// </summary>
[Route("api/limits/trees/{treeId:long}/amounts")]
[AuthorizePerm(AppPermissions.LimitWrite)]
public sealed class LimitAmountController(ITreasuryUow uow, ISettingsHolder settings, CurrentUser currentUser)
    : ControllerCore(uow, settings, currentUser)
{
    /// <summary>POST — новая сумма узла: основная, тимчасова или индивидуальная.</summary>
    [HttpPost]
    public async Task<IActionResult> CreateAsync(
        long treeId, [FromBody] LimitAmountDraft amount, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitAmounts.CreateAsync(Me, treeId, amount, cancellationToken));

    /// <summary>POST {id}/cancel — отменить сумму: лимит возвращается к прежней.</summary>
    [HttpPost("{id:long}/cancel")]
    public async Task<IActionResult> CancelAsync(
        long treeId, long id, [FromBody] LimitAmountCancellation cancellation, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitAmounts.CancelAsync(Me, treeId, id, cancellation, cancellationToken));
}
