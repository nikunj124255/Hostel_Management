namespace HostelManagement.Application.Common.Models;

public class JwtSettings
{
    public const string SectionName = "JwtSettings";

    public string Secret { get; set; } = "GreenViewSuperSecureSecretKeyThatIsAtLeast32BytesLong!";
    public string Issuer { get; set; } = "GreenViewHostelAPI";
    public string Audience { get; set; } = "GreenViewClients";
    public int AccessTokenExpirationMinutes { get; set; } = 15;
    public int RefreshTokenExpirationDays { get; set; } = 7;
}
