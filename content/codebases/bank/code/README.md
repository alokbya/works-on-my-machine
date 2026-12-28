# Customer lookup

The internal web app that the branches use to look up customers, their accounts, their monthly statements and their certificates.

## Projects

| Project | What is in it |
|---|---|
| `src/CustomerLookup.Core` | Customers, accounts, statements, branches, certificates and wires. Knows nothing about databases or web pages. |
| `src/CustomerLookup.Data` | Reads all of that from the customer database. |
| `src/CustomerLookup.Server` | The web server. `Program.cs` starts it, `Startup.cs` lists the addresses, and `Controllers` answer them. |
| `src/CustomerLookup.Pages` | The pages that people see, in React and TypeScript. |
| `tests/CustomerLookup.Tests` | The tests. Build Mule runs them after every push. |

A request goes through them like this:

```
Program.cs -> Startup.cs -> a controller -> a repository -> the database
                                 |
                                 v
                              a model -> a page in CustomerLookup.Pages
```

## Addresses

| Address | Controller | Page |
|---|---|---|
| `/customers` | `CustomersController.Index` | `CustomerList.tsx` |
| `/customers/{id}` | `CustomersController.Details` | `CustomerPage.tsx` |
| `/customers/{id}/statements/{month}` | `StatementsController.Month` | `StatementPage.tsx` |
| `/branches` | `BranchesController.Index` | `BranchList.tsx` |
| `/months/{month}` | `MonthsController.Month` | `MonthPage.tsx` |
| `/certificates` | `CertificatesController.Index` | `CertificateList.tsx` |
| `/wires/{amount}` | `WiresController.Fee` | `WirePage.tsx` |

## Packages

`CustomerLookup.Core` uses one package that isn't ours: Rungs, for the price list of wires. Its version is in two files, in
`packages.config` and in the project file, and they have to agree. `pack list` in Rash shows what we have.

## The database

`database/schema.sql` has the tables as they are now. Every change to them is also a file of its own in `database/changes`,
because the branches already have customers and would like to keep them.

## House rules

- Build and run the tests before you push. Build Mule will do it anyway, but it tells everybody.
- One ticket, one commit. The ticket's number goes first.
- If the tests are red, that is today's work.

Questions go to Marcus. So do cookies.
