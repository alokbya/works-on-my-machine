using CustomerLookup.Core.Accounts;

namespace CustomerLookup.Server.Models
{
    /// <summary>One row in the table of accounts, as the page shows it.</summary>
    public class AccountRow
    {
        public AccountRow(Account account)
        {
            Number = account.Id;
            Nickname = account.Nickname;
            Opened = account.OpenedOn.ToString("MMM d, yyyy");
            Closed = ClosingDate(account);
        }

        public int Number { get; }
        public string Nickname { get; }
        public string Opened { get; }
        public string Closed { get; }

        private static string ClosingDate(Account account)
        {
            if (account.ClosedOn == null) return "Open";
            return string.Format(System.Globalization.CultureInfo.GetCultureInfo("en-US"), "{0:MMM d, yyyy}", account.ClosedOn);
        }
    }
}
