namespace Rungs;

/// <summary>Numbers in steps, such as a price list. Every rung has a limit and a value.</summary>
public sealed class Ladder<T>
{
    private readonly List<KeyValuePair<decimal, T>> _rungs = [];
    private bool _hasTop;
    private T _top;

    /// <summary>How many rungs the ladder has.</summary>
    public int Count => _rungs.Count + (_hasTop ? 1 : 0);

    /// <summary>Adds a rung for the numbers up to a limit. The limit itself belongs to this rung.</summary>
    public Ladder<T> UpTo(decimal limit, T value)
    {
        if (_rungs.Count > 0 && limit <= _rungs[^1].Key)
        {
            throw new ArgumentException($"The limits have to go up, and {limit} comes after {_rungs[^1].Key}.");
        }

        _rungs.Add(new KeyValuePair<decimal, T>(limit, value));
        return this;
    }

    /// <summary>Adds the last rung, for every number above the highest limit.</summary>
    public Ladder<T> Otherwise(T value)
    {
        _hasTop = true;
        _top = value;
        return this;
    }

    /// <summary>The value of the rung that holds a number.</summary>
    public T Find(decimal number)
    {
        foreach (var rung in _rungs)
        {
            if (number <= rung.Key)
            {
                return rung.Value;
            }
        }

        return _hasTop ? _top : throw new InvalidOperationException($"There is no rung for {number}.");
    }
}
