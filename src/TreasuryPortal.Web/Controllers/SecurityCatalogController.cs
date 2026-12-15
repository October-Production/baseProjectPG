using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Integrations.Services.Securities;
using TreasuryPortal.Integrations.Services.Securities.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers;

/// <summary>
/// Довідник цінних паперів. Данные — из другой системы через <see cref="ISecuritiesService"/>,
/// как у <see cref="B2Controller"/>: контроллер только передаёт параметры, а сбой той стороны
/// ApiExceptionHandler превращает в 502 или 504 с понятным текстом.
///
/// Справочник только читается, поэтому оба права пункта меню пускают к одному и тому же.
/// </summary>
[Route("api/securities/catalog")]
[AuthorizePerm(AppPermissions.SecurityRead, AppPermissions.SecurityWrite)]
public sealed class SecurityCatalogController(
    ISecuritiesService securities, ITreasuryUow uow, ISettingsHolder settings, CurrentUser currentUser)
    : ControllerCore(uow, settings, currentUser)
{
    /// <summary>GET api/securities/catalog — весь перелік.</summary>
    [HttpGet]
    public Task<IReadOnlyList<Security>> GetListAsync(CancellationToken cancellationToken) =>
        securities.GetListAsync(Me, cancellationToken);

    /// <summary>GET api/securities/catalog/{isin} — картка паперу.</summary>
    [HttpGet("{isin}")]
    public async Task<ActionResult<SecurityCard>> GetCardAsync(string isin, CancellationToken cancellationToken)
    {
        var card = await securities.GetCardAsync(Me, isin.Trim().ToUpperInvariant(), cancellationToken);
        if (card is null)
        {
            return Problem(
                detail: $"Цінний папір {isin} не знайдено в довіднику",
                statusCode: StatusCodes.Status404NotFound);
        }

        return card;
    }
}
