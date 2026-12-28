using System;

namespace CustomerLookup.Core.Customers
{
    /// <summary>Somebody who has, or once had, an account at the bank.</summary>
    public class Customer
    {
        public int Id { get; set; }
        public string Name { get; set; }
        public string City { get; set; }
        public string Branch { get; set; }
        public string Phone { get; set; }
        public int CustomerSince { get; set; }

        /// <summary>When somebody last talked to the customer, or null for never.</summary>
        public DateTime? LastContactedOn { get; set; }
    }
}
