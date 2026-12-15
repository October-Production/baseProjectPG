namespace TreasuryPortal.DbCore.Models;

/// <summary>
/// Имена справочников — те же, что понимают функции csen.dictionary_* (db/README.md, раздел 3).
/// На клиенте такой же список — Dictionaries в core/dictionaries/dictionary.model.ts.
///
/// Один справочник может входить в несколько блоков меню (валюты нужны и ценным бумагам,
/// и депозитам): данные у него одни, а пускает к правке право того блока, через который пришли.
/// </summary>
public static class DictionaryNames
{
    public const string Currency = "currency";

    public const string SecurityType = "securityType";

    public const string SecurityDealType = "securityDealType";

    public const string Counterparty = "counterparty";
}
