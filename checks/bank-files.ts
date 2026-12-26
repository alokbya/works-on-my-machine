// Where the files of the bank's code are that the checks read, open or change.

const core = "src/CustomerLookup.Core";
const data = "src/CustomerLookup.Data";
const server = "src/CustomerLookup.Server";
const pages = "src/CustomerLookup.Pages";

export const BANK = {
  /** The crash of mission 1. */
  accountRow: `${server}/Models/AccountRow.cs`,
  /** The wrong total of mission 2. */
  statement: `${core}/Statements/Statement.cs`,
  /** The missing column of mission 3. */
  customer: `${core}/Customers/Customer.cs`,
  customerRepository: `${data}/CustomerRepository.cs`,
  accountRepository: `${data}/AccountRepository.cs`,
  transactionRepository: `${data}/TransactionRepository.cs`,
  customerList: `${pages}/pages/CustomerList.tsx`,
  customerPage: `${pages}/pages/CustomerPage.tsx`,
  layout: `${pages}/components/Layout.tsx`,
  program: `${server}/Program.cs`,
  startup: `${server}/Startup.cs`,
  customersController: `${server}/Controllers/CustomersController.cs`,
  controllerFactory: `${server}/Infrastructure/ControllerFactory.cs`,
  serverProject: `${server}/CustomerLookup.Server.csproj`,
  serverConfig: `${server}/App.config`,
  customerPageTests: "tests/CustomerLookup.Tests/CustomerPageTests.cs",
  statementTests: "tests/CustomerLookup.Tests/StatementTests.cs",
  testsConfig: "tests/CustomerLookup.Tests/App.config",
  schema: "database/schema.sql",
} as const;
