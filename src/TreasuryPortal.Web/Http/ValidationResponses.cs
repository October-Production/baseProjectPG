using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Infrastructure;

namespace TreasuryPortal.Web.Http;

/// <summary>
/// Ответ 400 на тело запроса, которое не прошло проверку атрибутов ([Required], [Range]…).
/// Форма та же, что у ASP.NET по умолчанию, — ValidationProblemDetails с ошибками по полям, — но
/// сообщения ещё и собраны в detail: его клиент показывает пользователю (api-error.interceptor.ts),
/// а заголовок по умолчанию английский и казначею ничего не скажет.
/// </summary>
internal static class ValidationResponses
{
    public static IActionResult Create(ActionContext context)
    {
        var messages = context.ModelState.Values
            .SelectMany(entry => entry.Errors)
            .Select(error => string.IsNullOrWhiteSpace(error.ErrorMessage) ? error.Exception?.Message : error.ErrorMessage)
            .Where(message => !string.IsNullOrWhiteSpace(message))
            .Distinct();

        var problem = context.HttpContext.RequestServices
            .GetRequiredService<ProblemDetailsFactory>()
            .CreateValidationProblemDetails(
                context.HttpContext,
                context.ModelState,
                statusCode: StatusCodes.Status400BadRequest,
                title: "Дані не пройшли перевірку",
                detail: string.Join("; ", messages));

        return new BadRequestObjectResult(problem) { ContentTypes = { "application/problem+json" } };
    }
}
