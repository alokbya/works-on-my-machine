namespace Rungs;

/// <summary>Numbers in steps, such as a price list. Every rung begins at a number, and goes on until the next one begins.</summary>
public sealed class Ladder<T>
{
    private readonly List<Rung> _rungs = [];

    /// <summary>The first number after the last rung. Null while the last rung goes on forever.</summary>
    private decimal? _end;

    /// <summary>Whether <see cref="Until"/> has ended the ladder for good.</summary>
    private bool _isFinished;

    /// <summary>Adds a rung that begins at a number. The number itself belongs to this rung.</summary>
    public Ladder<T> From(decimal start, T value) => Add(new Rung(start, true, value));

    /// <summary>Adds a rung that begins right after a number. The number itself still belongs to the rung below.</summary>
    public Ladder<T> Above(decimal limit, T value) => Add(new Rung(limit, false, value));

    /// <summary>Ends the ladder at a number. The number itself has no rung anymore, and neither has anything after it.</summary>
    public Ladder<T> Until(decimal end)
    {
        if (_isFinished || _rungs.Count == 0)
        {
            throw new InvalidOperationException(_isFinished ? "This ladder has already ended." : "A ladder needs a rung before it can end.");
        }

        if (end <= _rungs[^1].Start)
        {
            throw new ArgumentException($"The ladder cannot end at {end}, because its last rung begins at {_rungs[^1].Start}.");
        }

        _end = end;
        _isFinished = true;
        return this;
    }

    /// <summary>Adds a rung for the numbers below a limit. The limit itself belongs to the next rung.</summary>
    [Obsolete("A rung now says where it begins: use From or Above. UpTo goes away in version 3.")]
    public Ladder<T> UpTo(decimal limit, T value)
    {
        if (limit <= _end)
        {
            throw new ArgumentException($"The limits have to go up, and {limit} comes after {_end}.");
        }

        Add(new Rung(_end ?? decimal.MinValue, true, value));
        _end = limit;
        return this;
    }

    /// <summary>Adds the last rung, for every number from the highest limit on.</summary>
    [Obsolete("A rung now says where it begins: use From or Above. Otherwise goes away in version 3.")]
    public Ladder<T> Otherwise(T value) => Add(new Rung(_end ?? decimal.MinValue, true, value));

    /// <summary>The value of the rung that holds a number. Throws an <see cref="OffTheLadderException"/> if there is none.</summary>
    public T Find(decimal number) => TryFind(number, out var value) ? value : throw new OffTheLadderException(number);

    /// <summary>Looks for the rung that holds a number. Returns false if there is none.</summary>
    public bool TryFind(decimal number, out T value)
    {
        var rung = number >= _end ? null : _rungs.FindLast(candidate => candidate.IsAtOrBelow(number));
        value = rung is null ? default : rung.Value;
        return rung is not null;
    }

    private Ladder<T> Add(Rung rung)
    {
        if (_isFinished)
        {
            throw new InvalidOperationException("This ladder has already ended.");
        }

        if (_rungs.Count > 0 && !rung.IsAbove(_rungs[^1]))
        {
            throw new ArgumentException($"The rungs have to go up, and {rung.Start} comes after {_rungs[^1].Start}.");
        }

        _rungs.Add(rung);
        _end = null;
        return this;
    }

    private sealed class Rung(decimal start, bool holdsStart, T value)
    {
        public decimal Start => start;
        public T Value => value;

        public bool IsAtOrBelow(decimal number) => holdsStart ? start <= number : start < number;
        public bool IsAbove(Rung other) => start > other.Start || start == other.Start && !holdsStart && other.IsAtOrBelow(start);
    }
}
