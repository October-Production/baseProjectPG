using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.Models;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers;

/// <summary>
/// Довідники блоку «Цінні папери»: все значения вместе с неактивными, добавление, правка и
/// деактивация. Удаления нет намеренно — на значения ссылаются угоди.
///
/// Справочники блока перечислены в <see cref="Names"/>: чужое имя — 404, даже если такой
/// справочник в базе есть, иначе право этого блока открывало бы правку справочников всех
/// остальных. Справочник, нужный нескольким блокам (валюты), перечислен в контроллере каждого
/// из них, и править его может держатель права любого из этих блоков.
///
/// Новый блок со своими справочниками = копия этого контроллера: свой адрес, свои права, свой
/// список имён. Действующие значения для выпадающих списков отдаёт не он, а общий
/// <see cref="DictionaryController"/>.
/// </summary>
[Route("api/securities/dictionaries/{name}")]
[AuthorizePerm(AppPermissions.SecurityDictionaryRead, AppPermissions.SecurityDictionaryWrite)]
public sealed class SecurityDictionaryController(ITreasuryUow uow, ISettingsHolder settings, CurrentUser currentUser)
    : ControllerCore(uow, settings, currentUser)
{
    /// <summary>Справочники блока. Тот же состав — во вкладках экрана features/securities.</summary>
    public static readonly IReadOnlySet<string> Names = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        DictionaryNames.SecurityType,
        DictionaryNames.SecurityDealType,
        DictionaryNames.Counterparty,
        DictionaryNames.Currency,
    };

    /// <summary>GET api/securities/dictionaries/{name} — все значения, включая неактивные.</summary>
    [HttpGet]
    public async Task<IActionResult> GetAllAsync(string name, CancellationToken cancellationToken) =>
        Names.Contains(name)
            ? CheckResultForErrors(await Uow.Dictionaries.GetAllAsync(Me, name, cancellationToken))
            : UnknownDictionary(name);

    /// <summary>POST api/securities/dictionaries/{name} — новое значение (без id) или правка.</summary>
    [HttpPost]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> SaveAsync(
        string name, [FromBody] DictionaryItemDraft item, CancellationToken cancellationToken) =>
        Names.Contains(name)
            ? CheckResultForErrors(await Uow.Dictionaries.SaveAsync(Me, name, item, cancellationToken))
            : UnknownDictionary(name);

    /// <summary>POST api/securities/dictionaries/{name}/{id}/deactivate — убрать из выпадающих списков.</summary>
    [HttpPost("{id:long}/deactivate")]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public Task<IActionResult> DeactivateAsync(string name, long id, CancellationToken cancellationToken) =>
        SetActiveAsync(name, id, isActive: false, cancellationToken);

    /// <summary>POST api/securities/dictionaries/{name}/{id}/activate — вернуть в действующие.</summary>
    [HttpPost("{id:long}/activate")]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public Task<IActionResult> ActivateAsync(string name, long id, CancellationToken cancellationToken) =>
        SetActiveAsync(name, id, isActive: true, cancellationToken);

    private async Task<IActionResult> SetActiveAsync(
        string name, long id, bool isActive, CancellationToken cancellationToken) =>
        Names.Contains(name)
            ? CheckResultForErrors(await Uow.Dictionaries.SetActiveAsync(Me, name, id, isActive, cancellationToken))
            : UnknownDictionary(name);

    private ObjectResult UnknownDictionary(string name) =>
        Problem(
            detail: $"Довідника «{name}» немає в розділі «Цінні папери»",
            statusCode: StatusCodes.Status404NotFound);
}
