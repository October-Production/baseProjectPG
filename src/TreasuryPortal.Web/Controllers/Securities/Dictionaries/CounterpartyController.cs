using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.Models.Securities.Dictionaries;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers.Securities.Dictionaries;

/// <summary>
/// Справочник «Контрагенти» блока «Цінні папери»: таблица csen.counterparty и её функции
/// csen.counterparty_list, _create, _update, _set_active (db/README.md, раздел 3).
///
/// Пускает пара прав «Довідники» блока: читать могут обе, менять — только Write. Все изменения —
/// POST, как во всём портале: PUT и DELETE на IIS может перехватить WebDAV. Тело проверяют
/// атрибуты модели ещё до действия ([ApiController]): неверное получает 400 и до базы не доходит.
/// </summary>
[Route("api/securities/dictionaries/counterparties")]
[AuthorizePerm(AppPermissions.SecurityDictionaryRead, AppPermissions.SecurityDictionaryWrite)]
public sealed class CounterpartyController(ITreasuryUow uow, ISettingsHolder settings, CurrentUser currentUser)
    : ControllerCore(uow, settings, currentUser)
{
    /// <summary>GET — все значения, включая неактивные.</summary>
    [HttpGet]
    public async Task<IActionResult> GetAllAsync(CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.Counterparties.GetAllAsync(Me, cancellationToken));

    /// <summary>POST — новое значение.</summary>
    [HttpPost]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> CreateAsync([FromBody] CounterpartyDraft item, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.Counterparties.CreateAsync(Me, item, cancellationToken));

    /// <summary>POST {id} — правка значения.</summary>
    [HttpPost("{id:long}")]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> UpdateAsync(
        long id, [FromBody] CounterpartyDraft item, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.Counterparties.UpdateAsync(Me, id, item, cancellationToken));

    /// <summary>POST {id}/deactivate — убрать из выпадающих списков.</summary>
    [HttpPost("{id:long}/deactivate")]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> DeactivateAsync(long id, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.Counterparties.SetActiveAsync(Me, id, isActive: false, cancellationToken));

    /// <summary>POST {id}/activate — вернуть в действующие.</summary>
    [HttpPost("{id:long}/activate")]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> ActivateAsync(long id, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.Counterparties.SetActiveAsync(Me, id, isActive: true, cancellationToken));
}
