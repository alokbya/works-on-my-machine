namespace CustomerLookup.Core.Branches
{
    /// <summary>One branch, and how much of the bank it is.</summary>
    public class BranchShare
    {
        public string Branch { get; set; }
        public int Customers { get; set; }

        /// <summary>How many of all customers the branch has, from 0 to 100.</summary>
        public decimal Percent { get; set; }
    }
}
