using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.Models.Limits;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers.Limits;

/// <summary>
/// Вузли чернетки: добавить, поправить, переставить, удалить. Только запись — читаются узлы вместе
/// с деревом (<see cref="LimitTreeController"/>). Что дерево ещё чернетка, проверяет база.
/// </summary>
[Route("api/limits/trees/{treeId:long}/nodes")]
[AuthorizePerm(AppPermissions.LimitWrite)]
public sealed class LimitNodeController(ITreasuryUow uow, ISettingsHolder settings, CurrentUser currentUser)
    : ControllerCore(uow, settings, currentUser)
{
    /// <summary>POST — новый узел внутри parentId.</summary>
    [HttpPost]
    public async Task<IActionResult> CreateAsync(
        long treeId, [FromBody] LimitNodeDraft node, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitNodes.CreateAsync(Me, treeId, node, cancellationToken));

    /// <summary>POST {id} — правка узла и его условий; другой parentId — перенос ветки.</summary>
    [HttpPost("{id:long}")]
    public async Task<IActionResult> UpdateAsync(
        long treeId, long id, [FromBody] LimitNodeDraft node, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitNodes.UpdateAsync(Me, treeId, id, node, cancellationToken));

    /// <summary>POST {id}/move-up — выше среди соседей.</summary>
    [HttpPost("{id:long}/move-up")]
    public async Task<IActionResult> MoveUpAsync(long treeId, long id, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitNodes.MoveAsync(Me, treeId, id, up: true, cancellationToken));

    /// <summary>POST {id}/move-down — ниже среди соседей.</summary>
    [HttpPost("{id:long}/move-down")]
    public async Task<IActionResult> MoveDownAsync(long treeId, long id, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitNodes.MoveAsync(Me, treeId, id, up: false, cancellationToken));

    /// <summary>POST {id}/delete — удалить узел со всеми, кто под ним.</summary>
    [HttpPost("{id:long}/delete")]
    public async Task<IActionResult> DeleteAsync(long treeId, long id, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitNodes.DeleteAsync(Me, treeId, id, cancellationToken));
}
