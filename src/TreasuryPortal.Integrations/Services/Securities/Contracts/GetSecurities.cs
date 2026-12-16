using System.Xml.Serialization;
using TreasuryPortal.Integrations.Soap;

namespace TreasuryPortal.Integrations.Services.Securities.Contracts;

/// <summary>
/// Пространство имён операций довідника ЦП. Значение макета — настоящее возьмите из WSDL.
/// </summary>
public static class SecuritiesXml
{
    public const string Namespace = "urn:treasury:securities";
}

/// <summary>
/// Поиск в переліку цінних паперів — операция getSecurities: условия поиска уходят сюда, и бумаги
/// отбирает сама внешняя система. Контракт макета: один файл на операцию, запрос, ответ и их части
/// рядом, как у B2. Имена и порядок элементов возьмите из WSDL: строгий сервис проверяет и порядок.
/// </summary>
[XmlRoot("getSecurities", Namespace = SecuritiesXml.Namespace)]
[SoapAction("getSecurities")]
public sealed class GetSecuritiesRequest : ISoapRequest<GetSecuritiesResponse>
{
    /// <summary>
    /// Код типа — из справочника «Типи цінних паперів» нашей базы. null — любой тип: элемент
    /// со значением null XmlSerializer не пишет вовсе.
    /// </summary>
    [XmlElement("type")]
    public string? Type { get; set; }

    /// <summary>Літерний код валюты — из справочника «Валюти». null — любая валюта.</summary>
    [XmlElement("currency")]
    public string? Currency { get; set; }

    /// <summary>true — только бумаги в обращении; по умолчанию вместе с погашенными.</summary>
    [XmlElement("activeOnly")]
    public bool ActiveOnly { get; set; }
}

[XmlRoot("getSecuritiesResponse", Namespace = SecuritiesXml.Namespace)]
public sealed class GetSecuritiesResponse
{
    [XmlElement("security")]
    public List<SecurityXml> Items { get; set; } = [];
}

/// <summary>
/// Бумага в ответе сервиса. Даты строками, как у B2: формат даты на той стороне задаёт WSDL,
/// разбирает их сервис портала (<see cref="SecuritiesService"/>), не роняя ответ из-за одной даты.
/// </summary>
[XmlType(Namespace = SecuritiesXml.Namespace)]
public class SecurityXml
{
    [XmlElement("isin")]
    public string Isin { get; set; } = "";

    [XmlElement("name")]
    public string Name { get; set; } = "";

    [XmlElement("type")]
    public string Type { get; set; } = "";

    [XmlElement("issuer")]
    public string Issuer { get; set; } = "";

    [XmlElement("issuerCode")]
    public string IssuerCode { get; set; } = "";

    [XmlElement("currency")]
    public string Currency { get; set; } = "";

    [XmlElement("nominal")]
    public decimal Nominal { get; set; }

    /// <summary>Купон, % річних. У акций элемента нет.</summary>
    [XmlElement("couponRate")]
    public decimal? CouponRate { get; set; }

    [XmlElement("issueDate")]
    public string? IssueDate { get; set; }

    [XmlElement("maturityDate")]
    public string? MaturityDate { get; set; }

    [XmlElement("status")]
    public string Status { get; set; } = "";
}
