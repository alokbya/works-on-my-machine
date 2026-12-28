namespace Rungs;

/// <summary>Somebody looked for a number that no rung holds.</summary>
public sealed class OffTheLadderException : Exception
{
    public OffTheLadderException(decimal number) : base($"There is no rung for {number}.")
    {
        Number = number;
    }

    /// <summary>The number that no rung holds.</summary>
    public decimal Number { get; }
}
