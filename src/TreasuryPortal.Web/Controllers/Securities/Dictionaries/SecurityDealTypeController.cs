using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.Models.Securities.Dictionaries;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers.Securities.Dictionaries;

/// <summary>
/// Справочник «Типи угод» блока «Цінні папери»: таблица csen.security_deal_type и её функции
/// csen.security_deal_type_list, _create, _update, _set_active (db/README.md, раздел 3).
///
/// Пускает пара прав «Довідники» блока: читать могут обе, менять — только Write. Все изменения —
/// POST, как во всём портале: PUT и DELETE на IIS может перехватить WebDAV. Тело проверяют
/// атрибуты модели ещё до действия ([ApiController]): неверное получает 400 и до базы не доходит.
///
/// Образец контроллера справочника со своими полями и деактивацией: соседние отличаются только
/// адресом, моделью и свойством Uow. Без деактивации — <see cref="SecurityPortfolioController"/>,
/// стандартные справочники (код, название, «діє») — <see cref="SecurityDictionaryController"/>.
/// </summary>
[Route("api/securities/dictionaries/deal-types")]
[AuthorizePerm(AppPermissions.SecurityDictionaryRead, AppPermissions.SecurityDictionaryWrite)]
public sealed class SecurityDealTypeController(ITreasuryUow uow, ISettingsHolder settings, CurrentUser currentUser)
    : ControllerCore(uow, settings, currentUser)
{
    /// <summary>GET — все значения, включая неактивные.</summary>
    [HttpGet]
    public async Task<IActionResult> GetAllAsync(CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.SecurityDealTypes.GetAllAsync(Me, cancellationToken));

    /// <summary>POST — новое значение.</summary>
    [HttpPost]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> CreateAsync([FromBody] SecurityDealTypeDraft item, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.SecurityDealTypes.CreateAsync(Me, item, cancellationToken));

    /// <summary>POST {id} — правка значения.</summary>
    [HttpPost("{id:long}")]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> UpdateAsync(
        long id, [FromBody] SecurityDealTypeDraft item, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.SecurityDealTypes.UpdateAsync(Me, id, item, cancellationToken));

    /// <summary>POST {id}/deactivate — убрать из выпадающих списков.</summary>
    [HttpPost("{id:long}/deactivate")]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> DeactivateAsync(long id, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.SecurityDealTypes.SetActiveAsync(Me, id, isActive: false, cancellationToken));

    /// <summary>POST {id}/activate — вернуть в действующие.</summary>
    [HttpPost("{id:long}/activate")]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> ActivateAsync(long id, CancellationToken cancellationToken) =>
        CheckResultForErrors(await Uow.SecurityDealTypes.SetActiveAsync(Me, id, isActive: true, cancellationToken));
}
