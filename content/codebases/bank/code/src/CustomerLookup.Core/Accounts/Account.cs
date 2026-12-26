using System;

namespace CustomerLookup.Core.Accounts
{
    public class Account
    {
        public int Id { get; set; }

        /// <summary>What the customer calls the account, such as "Kitchen fund".</summary>
        public string Nickname { get; set; }

        public DateTime OpenedOn { get; set; }
        public DateTime? ClosedOn { get; set; }
    }
}
