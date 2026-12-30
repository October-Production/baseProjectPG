using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.Models.Limits;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers.Limits;

/// <summary>
/// Дерева лімітів: список, дерево целиком и его жизнь — чернетка → действует → закрыто
/// (db/README.md, раздел 8). Узлы и суммы меняют соседние контроллеры:
/// <see cref="LimitNodeController"/> и <see cref="LimitAmountController"/>.
///
/// Смотреть пускает любое право пары «Дерева лімітів», менять — только Write.
/// </summary>
[Route("api/limits/trees")]
[AuthorizePerm(AppPermissions.LimitRead, AppPermissions.LimitWrite)]
public sealed class LimitTreeController(ITreasuryUow uow, ISettingsHolder settings, CurrentUser currentUser)
    : ControllerCore(uow, settings, currentUser)
{
    /// <summary>GET ?includeClosed=true — список; без параметра прошлых редакций в нём нет.</summary>
    [HttpGet]
    public async Task<IActionResult> GetListAsync(
        [FromQuery] bool includeClosed, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitTrees.GetListAsync(Me, includeClosed, cancellationToken));

    /// <summary>GET {id}?onDate=2027-02-01 — дерево целиком: узлы, условия, суммы и замечания проверки.</summary>
    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetAsync(
        long id, [FromQuery] DateOnly? onDate, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitTrees.GetAsync(Me, id, onDate, cancellationToken));

    /// <summary>
    /// GET lookups — списки для окон дерева, узла и суммы одним запросом: { "parameters", "currencies" }.
    /// Параметры — вместе с неактивными: старое условие могло остаться с таким параметром, и окно
    /// узла должно его показать. Не предлагать неактивный для нового условия — дело окна.
    /// </summary>
    [HttpGet("lookups")]
    [AuthorizePerm(AppPermissions.LimitWrite)]
    public async Task<IActionResult> GetLookupsAsync(CancellationToken cancellationToken) =>
        CheckResultsForErrors(
            ("parameters", await Uow.LimitParameters.GetAllAsync(Me, cancellationToken)),
            ("currencies", await Uow.Currencies.GetListAsync(Me, cancellationToken)));

    /// <summary>POST — новое дерево, сразу чернеткой.</summary>
    [HttpPost]
    [AuthorizePerm(AppPermissions.LimitWrite)]
    public async Task<IActionResult> CreateAsync([FromBody] LimitTreeDraft tree, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitTrees.CreateAsync(Me, tree, cancellationToken));

    /// <summary>POST {id} — правка «шапки» чернетки.</summary>
    [HttpPost("{id:long}")]
    [AuthorizePerm(AppPermissions.LimitWrite)]
    public async Task<IActionResult> UpdateAsync(
        long id, [FromBody] LimitTreeDraft tree, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitTrees.UpdateAsync(Me, id, tree, cancellationToken));

    /// <summary>POST {id}/revise — новая редакция. Ответ — id чернетки: новой или уже начатой.</summary>
    [HttpPost("{id:long}/revise")]
    [AuthorizePerm(AppPermissions.LimitWrite)]
    public async Task<IActionResult> ReviseAsync(long id, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitTrees.ReviseAsync(Me, id, cancellationToken));

    /// <summary>POST {id}/activate — ввести чернетку в действие с даты.</summary>
    [HttpPost("{id:long}/activate")]
    [AuthorizePerm(AppPermissions.LimitWrite)]
    public async Task<IActionResult> ActivateAsync(
        long id, [FromBody] LimitTreeActivation activation, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitTrees.ActivateAsync(Me, id, activation, cancellationToken));

    /// <summary>POST {id}/recall — вернуть в чернетки, пока редакция не начала действовать.</summary>
    [HttpPost("{id:long}/recall")]
    [AuthorizePerm(AppPermissions.LimitWrite)]
    public async Task<IActionResult> RecallAsync(long id, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitTrees.RecallAsync(Me, id, cancellationToken));

    /// <summary>POST {id}/close — закрыть лимит без замены.</summary>
    [HttpPost("{id:long}/close")]
    [AuthorizePerm(AppPermissions.LimitWrite)]
    public async Task<IActionResult> CloseAsync(
        long id, [FromBody] LimitTreeClosing closing, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitTrees.CloseAsync(Me, id, closing, cancellationToken));

    /// <summary>POST {id}/delete — удалить чернетку.</summary>
    [HttpPost("{id:long}/delete")]
    [AuthorizePerm(AppPermissions.LimitWrite)]
    public async Task<IActionResult> DeleteAsync(long id, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.LimitTrees.DeleteAsync(Me, id, cancellationToken));
}
