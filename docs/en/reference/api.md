# API Reference

## FreeSqlBuilder

| Method | Returns | Description |
| --- | --- | --- |
| UseConnectionString | this | Sets the connection string. |
| UseCustomTableEntityCacheFactory | this | Sets a custom `TableInfo` cache factory for scenarios where multiple instances map the same entity type to different tables. |
| UseAdoConnectionPool | this | Configures connection pooling. Defaults to `false`. Use `true` for remote database connections. |
| UseSlave | this | Configures one or more read replicas. |
| UseSlaveWeight | this | Sets the weights for read replicas. |
| UseConnectionFactory | this | Supplies a custom database connection factory and bypasses the built-in object pool. |
| UseAutoSyncStructure | this | Automatically synchronizes database tables with entity definitions at runtime, creating or altering tables as needed. Intended for development. |
| UseConfigEntityFromDbFirst | this | Imports primary key, auto-increment, and index settings from the database for DbFirst development. |
| UseNoneCommandParameter | this | Disables command parameterization for inserts and updates. To disable it for an individual operation, use `NoneParameter()` on `IInsert` or `IUpdate`. |
| UseGenerateCommandParameterWithLambda | this | Generates command parameters when translating lambda expressions. |
| UseLazyLoading | this | Enables lazy loading. |
| UseMonitorCommand | this | Monitors SQL commands globally before and after execution. |
| UseMappingPriority | this | Sets the mapping priority. The default is `Aop < FluentApi < Attribute`. |
| **UseNameConvert** | this | Automatically converts entity names to database names. |
| UseQuoteSqlName | this | Controls whether SQL identifiers are quoted with delimiters such as `[]`, `` ` ``, or `"`. |
| UseExitAutoDisposePool | this | Automatically disposes the connection pool on `AppDomain.CurrentDomain.ProcessExit` or `Console.CancelKeyPress`. Defaults to `true`. |
| Build\<T\> | IFreeSql\<T\> | Creates an `IFreeSql` instance. Create it once and reuse it as a singleton. |

## IFreeSql

| Property | Returns | Description |
| --- | --- | --- |
| [Ado](../guide/ado.md) | IAdo | Provides database access methods such as `ExecuteNonQuery`, `ExecuteScalar`, and `ExecuteConnectTest`. |
| [Aop](../guide/aop.md) | IAop | Provides AOP interception hooks. |
| [CodeFirst](../guide/code-first.md) | ICodeFirst | Provides CodeFirst development methods. |
| [DbFirst](../guide/db-first.md) | IDbFirst | Provides DbFirst development methods. |
| [GlobalFilter](../guide/filters.md) | GlobalFilter | Configures global filters that can be applied by default to select, update, and delete statements. |

| Method | Returns | Parameters | Description |
| --- | --- | --- | --- |
| Select\<TEntity\> | ISelect\<TEntity\> | None | Starts a query. |
| Insert\<TEntity\> | IInsert\<TEntity\> | None / TEntity / TEntity[] | Starts an insert. |
| Update\<TEntity\> | IUpdate\<TEntity\> | None | Starts an update. |
| Delete\<TEntity\> | IDelete\<TEntity\> | None | Starts a delete. |
| InsertOrUpdate\<TEntity\> | IInsertOrUpdate\<TEntity\> | None | Starts an insert or update. |
| Transaction | void | Action | Runs a synchronous transaction. See [other transaction APIs](../guide/transaction.md) for more options. |

| Extension method | Returns | Parameters | Description |
| --- | --- | --- | --- |
| Select\<T1, T2, ... T10\> | ISelect | None | Starts a multi-table query. |
| [CreateDbContext](../../guide/db-context.md) | DbContext | None | Creates a data context similar to EF Core's `DbContext`. |
| SetDbContextOptions | - | Action | Configures `DbContext` options for this `IFreeSql` instance. |
| [GetRepository](../guide/repository.md)\<TEntity, TKey\> | BaseRepository | None | Returns the default repository implementation. |
| [CreateUnitOfWork](../guide/unit-of-work.md) | IUnitOfWork | None | Creates a unit of work for the repository. Always wrap it in `using`. |

---

## BaseRepository\<TEntity, TKey\>

| Property | Returns | Description |
| --- | --- | --- |
| EntityType | Type | The entity type the repository currently operates on. It can differ from `TEntity`. |
| UnitOfWork | IUnitOfWork | The current unit of work. |
| Orm | IFreeSql | The current ORM instance. |
| DbContextOptions | DbContextOptions | The current `DbContext` settings. Changes apply only to this repository. |
| DataFilter | IDataFilter\<TEntity\> | Data filters scoped to this repository. |
| Select | ISelect\<TEntity\> | Starts a query. |

| Method | Returns | Parameters | Description |
| --- | --- | --- | --- |
| AsType | void | Type | Changes the entity type the repository operates on. |
| Get | TEntity | TKey | Finds an entity by primary key. |
| Find | TEntity | TKey | Finds an entity by primary key. |
| Delete | int | TKey | Deletes an entity by primary key. |
| Delete | int | Lambda | Deletes entities that match a lambda expression. |
| Delete | int | TEntity | Deletes an entity. |
| Delete | int | IEnumerable\<TEntity\> | Deletes a batch of entities. |
| Insert | - | TEntity | Inserts an entity and populates its auto-increment property if it has one. |
| Insert | - | IEnumerable\<TEntity\> | Inserts a batch of entities. |
| Update | - | TEntity | Updates an entity. |
| Update | - | IEnumerable\<TEntity\> | Updates a batch of entities. |
| InsertOrUpdate | - | TEntity | Inserts or updates an entity. |
| FlushState | - | None | Clears tracked entity state. |
| Attach | - | TEntity | Starts tracking an entity so it can be updated or deleted without querying it first. |
| Attach | - | IEnumerable\<TEntity\> | Starts tracking a batch of entities. |
| AttachOnlyPrimary | - | TEntity | Tracks only the entity's primary key values. |
| SaveMany | - | TEntity, string | Saves the specified `ManyToMany` or `OneToMany` navigation property by comparing the full collection. |
| BeginEdit | - | List\<TEntity\> | Begins editing a list of entities. |
| EndEdit | int | None | Finishes editing and saves the changes. |

> Change tracking lets `Update` write only the fields that changed. Use `Attach` to start tracking an existing entity before editing it.

`DbContext` and `BaseRepository` provide similar functionality. `DbContext` manages a transaction for its operations. To use a transaction with `BaseRepository`, assign its `UnitOfWork` property.

---

## ICodeFirst

| Property | Returns | Description |
| --- | --- | --- |
| IsAutoSyncStructure | bool | Automatically synchronizes the database schema with entity definitions. At runtime, FreeSql checks for the mapped table and creates or alters it as needed. Intended for development. |
| IsSyncStructureToLower | bool | Maps names to lowercase, useful for PostgreSQL. |
| IsSyncStructureToUpper | bool | Maps names to uppercase, useful for Oracle and Dameng. |
| IsNoneCommandParameter | bool | Disables command parameterization for inserts and updates. |
| IsGenerateCommandParameterWithLambda | bool | Generates command parameters when translating `Where` lambda expressions. |
| IsLazyLoading | bool | Enables lazy loading for navigation properties declared `virtual`. |
| IsConfigEntityFromDbFirst | bool | Imports primary key, auto-increment, and index settings from the database so DbFirst entity types can omit `[Column(IsPrimary)]`. Supported by MySQL, SQL Server, PostgreSQL, and Oracle. This setting affects the speed of the first `IFreeSql` access. If you create indexes directly in the database after creating indexes with CodeFirst, enable this setting to preserve those indexes during the next CodeFirst migration. |

| Method | Returns | Parameters | Description |
| --- | --- | --- | --- |
| GetComparisonDDLStatements\<TEntity\> | string | None | Compares an entity type against the database and returns the DDL statements. |
| GetComparisonDDLStatements | string | Type[] | Compares multiple entity types against the database and returns the DDL statements. |
| GetComparisonDDLStatements | string | Type, string | Compares an entity type against the named table and returns the DDL statements. |
| GetComparisonDDLStatements | string | TableInfo, string | Compares table metadata against the named table and returns the DDL statements. |
| SyncStructure\<TEntity\> | void | None | Synchronizes the schema for an entity type. |
| SyncStructure | void | Type[] | Synchronizes the schema for multiple entity types. |
| SyncStructure | void | Type, string, bool | Synchronizes the schema for an entity type using the specified table name. Synchronization can be forced. |
| SyncStructure | void | TableInfo, string, bool | Synchronizes the schema from table metadata. Synchronization can be forced. |
| GetDbInfo | DbInfoResult | Type | Gets database information for an entity type. |
| ConfigEntity\<T\> | ICodeFirst | Action\<TableFluent\<T\>\> | Configures entity mapping with the Fluent API. |
| ConfigEntity | ICodeFirst | Type, Action\<TableFluent\> | Configures entity mapping dynamically with the Fluent API. |
| GetConfigEntity | TableAttribute | Type | Gets entity metadata configured through the Fluent API. |
| GetTableByEntity | TableInfo | Type | Gets the ORM's internal metadata for an entity type. |

---

## IDbFirst

| Method | Returns | Parameters | Description |
| --- | --- | --- | --- |
| GetDatabases | List\<string\> | None | Lists all databases. |
| GetTablesByDatabase | List\<DbTableInfo\> | string[] | Gets table metadata for the specified databases, including column details, primary keys, unique keys, indexes, foreign keys, and comments. |
| GetTableByName | DbTableInfo | string name, bool ignoreCase = true | Gets metadata for a named table, including column details, primary keys, unique keys, indexes, and comments. |
| ExistsTable | bool | string name, bool ignoreCase = true | Checks whether a table with the given name exists. |
| GetDbType | int | DbColumnInfo | Gets the integer value of the database type enum. |
| GetCsConvert | string | DbColumnInfo | Gets the C# conversion expression, such as `(int)` or `(long)`. |
| GetCsTypeValue | string | DbColumnInfo | Gets the C# expression for the type's default value. |
| GetCsType | string | DbColumnInfo | Gets the C# type name, such as `int` or `long`. |
| GetCsTypeInfo | Type | DbColumnInfo | Gets the C# `Type` object. |
| GetDataReaderMethod | string | DbColumnInfo | Gets the ADO.NET reader method name, such as `GetBoolean` or `GetInt64`. |
| GetCsStringify | string | DbColumnInfo | Gets the serialization expression. |
| GetCsParse | string | DbColumnInfo | Gets the deserialization expression. |
| GetEnumsByDatabase | List\<DbEnumInfo\> | string[] | Gets database enum types for PostgreSQL. |

---

## ISelect

| Method | Returns | Parameters | Description |
| --- | --- | --- | --- |
| ToSql | string | | Returns the SQL that would be executed. |
| ToList | List\<T1\> | | Executes the query and returns all fields of the `T1` entities, including any navigation properties in the query. Returns an empty list when no rows match. |
| ToList\<T\> | List\<T\> | Lambda | Executes the query and returns the selected fields. Returns an empty list when no rows match. |
| ToList\<T\> | List\<T\> | string field | Executes the query and returns the fields specified by `field` as tuples or primitive values such as `int`, `string`, or `long`. Returns an empty list when no rows match. |
| ToOne | T1 | | Executes the query and returns the first `T1` entity with all fields, or `null` if no row matches. |
| Any | bool | | Checks whether the query matches any rows. |
| Sum | decimal | Lambda | Returns the sum of the selected column. |
| Min | T | Lambda | Returns the minimum value of the selected column. |
| Max | T | Lambda | Returns the maximum value of the selected column. |
| Avg | double | Lambda | Returns the average value of the selected column. |
| **Pagination** | | | |
| Count | long | | Returns the number of matching rows. |
| Count | \<this\> | out long | Returns the number of matching rows through the `out` parameter. |
| Skip | \<this\> | int offset | Skips the specified number of rows. |
| Offset | \<this\> | int offset | Skips the specified number of rows. |
| Limit | \<this\> | int limit | Limits the number of rows returned. |
| Take | \<this\> | int limit | Limits the number of rows returned. |
| Page | \<this\> | int pageIndex, int pageSize | Selects a page of results. |
| **Conditions** | | | |
| Where | \<this\> | Lambda | Applies a predicate that can reference multiple tables. Multiple calls combine predicates with `AND`. |
| WhereIf | \<this\> | bool, Lambda | Conditionally applies a predicate that can reference multiple tables. |
| Where | \<this\> | string, parms | Applies a raw SQL predicate, for example `Where("id = ?id", new { id = 1 })`. |
| WhereIf | \<this\> | bool, string, parms | Conditionally applies a raw SQL predicate, for example `WhereIf(true, "id = ?id", new { id = 1 })`. |
| WhereCascade | \<this\> | Lambda | Applies a predicate to each table in a multi-table query. |
| **Grouping** | | | |
| GroupBy | \<this\> | Lambda | Groups by selected columns, for example `GroupBy(a => a.Name)` or `GroupBy(a => new{a.Name,a.Time})`. |
| GroupBy | \<this\> | string, parms | Groups by a raw SQL expression, for example `GroupBy("concat(name, ?cc)", new { cc = 1 })`. |
| Having | \<this\> | string, parms | Filters grouped results with a raw SQL predicate, for example `Having("count(name) = ?cc", new { cc = 1 })`. |
| Distinct | \<this\> | | Returns distinct values for the selected fields, for example `.Distinct().ToList(x => x.GroupName)`. |
| **Sorting** | | | |
| OrderBy | \<this\> | Lambda | Sorts by a column, for example `OrderBy(a => a.Time)`. Call it multiple times to sort by multiple columns. |
| OrderByDescending | \<this\> | Lambda | Sorts by a column in descending order, for example `OrderByDescending(a => a.Time)`. |
| OrderBy | \<this\> | string, parms | Sorts by a raw SQL expression, for example `OrderBy("count(name) + ?cc", new { cc = 1 })`. |
| OrderByPropertyName | \<this\> | string property, bool isAscending = true | Sorts by a property name supplied as a string. Supports navigation properties. |
| OrderByPropertyNameIf | \<this\> | bool condition, string property, bool isAscending = true | Conditionally sorts by a property name supplied as a string. Supports navigation properties. |
| **Joins** | | | |
| LeftJoin | \<this\> | Lambda | Adds a left join using a navigation property or a specified related entity type. |
| InnerJoin | \<this\> | Lambda | Adds an inner join using a navigation property or a specified related entity type. |
| RightJoin | \<this\> | Lambda | Adds a right join using a navigation property or a specified related entity type. |
| LeftJoin | \<this\> | string, parms | Adds a raw SQL left join, for example `LeftJoin("type b on b.id = a.id and b.clicks > ?clicks", new { clicks = 1 })`. |
| InnerJoin | \<this\> | string, parms | Adds a raw SQL inner join, for example `InnerJoin("type b on b.id = a.id and b.clicks > ?clicks", new { clicks = 1 })`. |
| RightJoin | \<this\> | string, parms | Adds a raw SQL right join, for example `RightJoin("type b on b.id = a.id and b.clicks > ?clicks", new { clicks = 1 })`. |
| From | \<this\> | Lambda | Builds a multi-table query. Useful for queries with three or more tables, with a maximum of ten tables. |
| **Other operations** | | | |
| As | \<this\> | string alias = "a" | Sets the table alias. |
| Master | \<this\> | | Runs the query against the primary database. Queries use a read replica by default when replicas are configured. |
| CommandTimeout | \<this\> | int | Sets the command timeout in seconds. |
| WithTransaction | \<this\> | DbTransaction | Uses the specified transaction. |
| WithConnection | \<this\> | DbConnection | Uses the specified connection. |
| WithLock | \<this\> | Enum | Sets database-specific lock hints such as SQL Server's `NoLock`. |
| ForUpdate | \<this\> | bool | Acquires an exclusive update lock. See the API comments for database-specific behavior. |
| AsQueryable | IQueryable | | Converts `ISelect` to `IQueryable` for integrations such as ABP's `IRepository.GetAll()`. Avoid this conversion where possible because it also exposes the full `IQueryable` API. |
| ToTreeList() | List\<TEntity\> | None | Returns parent-child data as a tree list. |
| AsTreeCte() | ISelect | (up, pathSelector, level) | Queries parent-child data recursively. |

---

## IInsert

| Method | Returns | Parameters | Description |
| --- | --- | --- | --- |
| AppendData | \<this\> | T1 \| IEnumerable\<T1\> | Adds entities to the insert. |
| InsertIdentity | \<this\> | None | Includes the identity column in the insert. |
| InsertColumns | \<this\> | Lambda | Inserts only the specified columns. |
| IgnoreColumns | \<this\> | Lambda | Excludes the specified columns. |
| CommandTimeout | \<this\> | int | Sets the command timeout in seconds. |
| WithTransaction | \<this\> | DbTransaction | Uses the specified transaction. |
| WithConnection | \<this\> | DbConnection | Uses the specified connection. |
| ToSql | string | | Returns the SQL that would be executed. |
| OnDuplicateKeyUpdate | OnDuplicateKeyUpdate\<T1\> | None | Uses MySQL's `ON DUPLICATE KEY UPDATE` clause. |
| OnConflictDoUpdate | OnConflictDoUpdate\<T1\> | None | Uses PostgreSQL's `ON CONFLICT DO UPDATE` clause. |
| ExecuteAffrows | int | | Executes the SQL and returns the number of affected rows. |
| ExecuteIdentity | long | | Executes the SQL and returns the generated identity value. |
| ExecuteInserted | List\<T1\> | | Executes the SQL and returns the inserted records. |
| ExecuteSqlBulkCopy | void | | Bulk inserts rows into SQL Server with `SqlBulkCopy`. |
| ExecutePgCopy | void | | Bulk imports rows into PostgreSQL with `COPY`. |

---

## IUpdate

| Method | Returns | Parameters | Description |
| --- | --- | --- | --- |
| SetSource | \<this\> | T1 \| IEnumerable\<T1\> | Sets the entities to update. |
| IgnoreColumns | \<this\> | Lambda | Excludes the specified columns. |
| Set | \<this\> | Lambda, value | Sets a new column value, for example `Set(a => a.Name, "newvalue")`. |
| Set | \<this\> | Lambda | Computes the new value from the current one. For example, `Set(a => a.Clicks + 1)` produces `clicks=clicks+1`. |
| SetDto | \<this\> | object | Updates column values from a DTO. |
| SetByPropertyName | \<this\> | string column, object value | Sets a column value by property name. |
| SetByPropertyNameIf | \<this\> | bool condition, string column, object value | Conditionally sets a column value by property name. |
| SetRaw | \<this\> | string, parms | Sets values with raw SQL, for example `SetRaw("title = ?title", new { title = "newtitle" })`. |
| Where | \<this\> | Lambda | Applies a predicate on scalar entity properties. Navigation properties are excluded. |
| Where | \<this\> | string, parms | Applies a raw SQL predicate, for example `Where("id = ?id", new { id = 1 })`. |
| Where | \<this\> | T1 \| IEnumerable\<T1\> | Filters by the primary keys of the supplied entity or collection. |
| WhereExists | \<this\> | ISelect | Adds an `EXISTS` predicate for the subquery. |
| CommandTimeout | \<this\> | int | Sets the command timeout in seconds. |
| WithTransaction | \<this\> | DbTransaction | Uses the specified transaction. |
| WithConnection | \<this\> | DbConnection | Uses the specified connection. |
| ToSql | string | | Returns the SQL that would be executed. |
| ExecuteAffrows | int | | Executes the SQL and returns the number of affected rows. |
| ExecuteUpdated | List\<T1\> | | Executes the SQL and returns the updated records. |
| Join | IUpdateJoin | | Updates rows using a join. |

---

## IDelete

| Method | Returns | Parameters | Description |
| --- | --- | --- | --- |
| Where | \<this\> | Lambda | Applies a predicate on scalar entity properties. Navigation properties are excluded. |
| Where | \<this\> | string, parms | Applies a raw SQL predicate, for example `Where("id = ?id", new { id = 1 })`. |
| Where | \<this\> | T1 \| IEnumerable\<T1\> | Filters by the primary keys of the supplied entity or collection. |
| WhereExists | \<this\> | ISelect | Adds an `EXISTS` predicate for the subquery. |
| CommandTimeout | \<this\> | int | Sets the command timeout in seconds. |
| WithTransaction | \<this\> | DbTransaction | Uses the specified transaction. |
| WithConnection | \<this\> | DbConnection | Uses the specified connection. |
| ToSql | string | | Returns the SQL that would be executed. |
| ExecuteAffrows | int | | Executes the SQL and returns the number of affected rows. |
| ExecuteDeleted | List\<T1\> | | Executes the SQL and returns the deleted records. |
