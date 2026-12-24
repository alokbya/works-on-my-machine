---
format: 1
address: csharp-handbook.example/classes-and-properties
kind: documentation
title: "Classes and properties: adding a field to your data"
author: Handbook editors
date: 2015-06-29
usefulness: helpful
foundBy:
  - c# add property to class
  - c# get set
  - "error CS0117: 'Customer' does not contain a definition for 'LastContacted'"
  - c# new object with properties
leadsTo:
  - mission: mission-3
    answer: fix
    edit: use the names from your own code
---
A class describes one kind of thing. Its properties are the values that belong to it:

```csharp
public class Book
{
    public string Title { get; set; }
    public int Year { get; set; }
    public DateTime? LastBorrowedOn { get; set; }
}
```

`{ get; set; }` means that the value can be read and changed. Copy it as it is. By convention, names of properties start with a capital letter.

`LastBorrowedOn` has a question mark behind its type because some books have never been borrowed. Without it, C# insists on a date, and the program stops at the first book that has none. See [Values that may be missing](csharp-handbook.example/nullable-values).

## Making one

```csharp
var book = new Book
{
    Title = "Bridges of the Upper Midwest",
    Year = 1987,
    LastBorrowedOn = null
};
```

There is a comma between the lines. A missing one gives CS1003, `',' expected`, and the message points at the *next* line.

## From the database to the page

A new value has to travel through every layer, and each layer has a list of names in it:

```text
column in the database → SELECT → property of the class → data for the page → the page
```

1. **The query.** If the column is not in the `SELECT`, it does not arrive.
2. **The class.** One more property.
3. **The place where a row becomes an object.** There is one line for each property. Copy the last one and change the names. Check whether the line reads a value that may be missing. Libraries often have a separate method for that.
4. **The data for the page**, if the program makes a copy for it.

If you forget number 2, the compiler tells you: CS0117 or CS1061, *does not contain a definition for*. If you forget one of the others, nobody tells you. The page is just empty in that place.
