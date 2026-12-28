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
  /** The price list of mission 7, and what says which version of its package the bank uses. */
  wireFee: `${core}/Wires/WireFee.cs`,
  wireModel: `${server}/Models/WireModel.cs`,
  coreProject: `${core}/CustomerLookup.Core.csproj`,
  corePackages: `${core}/packages.config`,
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
  wireFeeTests: "tests/CustomerLookup.Tests/WireFeeTests.cs",
  testsConfig: "tests/CustomerLookup.Tests/App.config",
  schema: "database/schema.sql",
} as const;
