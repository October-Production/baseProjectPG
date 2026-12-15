using System.Xml.Serialization;
using TreasuryPortal.Integrations.Soap;

namespace TreasuryPortal.Integrations.Services.Securities.Contracts;

/// <summary>Картка цінного паперу — операция getSecurity. Контракт макета.</summary>
[XmlRoot("getSecurity", Namespace = SecuritiesXml.Namespace)]
[SoapAction("getSecurity")]
public sealed class GetSecurityRequest : ISoapRequest<GetSecurityResponse>
{
    [XmlElement("isin")]
    public string Isin { get; set; } = "";
}

[XmlRoot("getSecurityResponse", Namespace = SecuritiesXml.Namespace)]
public sealed class GetSecurityResponse
{
    /// <summary>Элемента нет — бумаги с таким ISIN в справочнике нет.</summary>
    [XmlElement("security")]
    public SecurityCardXml? Security { get; set; }
}

/// <summary>Всё, что в переліку, плюс параметры выпуска и график купонов.</summary>
[XmlType(Namespace = SecuritiesXml.Namespace)]
public sealed class SecurityCardXml : SecurityXml
{
    [XmlElement("couponsPerYear")]
    public int? CouponsPerYear { get; set; }

    [XmlElement("issueVolume")]
    public long? IssueVolume { get; set; }

    [XmlElement("depository")]
    public string? Depository { get; set; }

    [XmlArray("coupons", Namespace = SecuritiesXml.Namespace)]
    [XmlArrayItem("coupon", Namespace = SecuritiesXml.Namespace)]
    public List<CouponXml> Coupons { get; set; } = [];
}

[XmlType(Namespace = SecuritiesXml.Namespace)]
public sealed class CouponXml
{
    [XmlElement("number")]
    public int Number { get; set; }

    [XmlElement("paymentDate")]
    public string PaymentDate { get; set; } = "";

    [XmlElement("rate")]
    public decimal Rate { get; set; }

    [XmlElement("amount")]
    public decimal Amount { get; set; }
}
