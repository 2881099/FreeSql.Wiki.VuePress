# DbFirst

```csharp
static IFreeSql fsql = new FreeSql.FreeSqlBuilder()
    .UseConnectionString(FreeSql.DataType.MySql, connectionString)
    .Build(); // Use a singleton IFreeSql instance.
```

## Retrieve All Databases

```csharp
var t1 = fsql.DbFirst.GetDatabases();
//["cccddd", "test"]
```

## Retrieve Table Information for a Specific Database

```csharp
var t2 = fsql.DbFirst.GetTablesByDatabase(fsql.DbFirst.GetDatabases()[0]);
// Returns details including tables, columns, primary keys, unique keys, indexes, foreign keys, comments, etc.

var t3 = fsql.DbFirst.GetTableByName("table1");
// Returns details including columns, primary keys, unique keys, indexes, comments, etc.
```

If your entity classes already exist, set [`UseConfigEntityFromDbFirst`](./README.md#freesqlbuilder) on the builder to import primary key, identity, and index settings from the database.

## .NET Core CLI

Use the `FreeSql.Generator` CLI to generate entity classes from an existing database. It includes two Razor templates and supports custom templates.

Install the tool:

```bash
dotnet tool install -g FreeSql.Generator
```

Update an existing installation:

```bash
dotnet tool update -g FreeSql.Generator
```

Create a new directory, open the command window quickly by typing `cmd` in the address bar, and enter the following command:

```bash
FreeSql.Generator --help
```

Run the same command again to regenerate and overwrite the entity classes. The tool runs on Windows, macOS, and Linux.

See [How FreeSql.Generator works](https://www.cnblogs.com/igeekfan/p/freesql-generator.html) for implementation details.

```
C:\WINDOWS\system32>FreeSql.Generator --help
        ____                   ____         __
       / __/  ____ ___  ___   / __/ ___ _  / /
      / _/   / __// -_)/ -_) _\ \  / _ `/ / /
     /_/    /_/   \__/ \__/ /___/  \_, / /_/
                                    /_/


  # Github # https://github.com/dotnetcore/FreeSql v2.0.105

    FreeSql Quick Generate Database Entity Classes

    Update Tool: dotnet tool update -g FreeSql.Generator


  # Quick Start #

  > FreeSql.Generator -Razor 1 -NameOptions 0,0,0,0 -NameSpace MyProject -DB "MySql,Data Source=127.0.0.1;..."

    -Razor 1                 * Select template: Entity class + attributes
    -Razor 2                 * Select template: Entity class + attributes + navigation properties
    -Razor "d:\diy.cshtml"   * Custom template file

    -NameOptions             * 4 boolean values corresponding to:
                               Capitalize the first letter
                               Capitalize the first letter, others lowercase
                               All lowercase
                               Underscore to camelCase

    -NameSpace               * Namespace

    -DB "MySql,data source=127.0.0.1;port=3306;user id=root;password=root;initial catalog=db;charset=utf8;sslmode=none;max pool size=2"
    -DB "SqlServer,data source=.;integrated security=True;initial catalog=db;pooling=true;max pool size=2"
    -DB "PostgreSQL,host=192.168.164.10;port=5432;username=postgres;password=123456;database=db;pooling=true;maximum pool size=2"
    -DB "Oracle,user id=user1;password=123456;data source=//127.0.0.1:1521/XE;pooling=true;max pool size=2"
    -DB "Sqlite,data source=document.db"
    -DB "Firebird,database=localhost:D:\fbdata\EXAMPLES.fdb;user=sysdba;password=123456;max pool size=2"
    -DB "Dameng,server=127.0.0.1;port=5236;user id=2user;password=123456789;database=2user;poolsize=2"
    -DB "KingbaseES,server=127.0.0.1;port=54321;uid=USER2;pwd=123456789;database=db"
    -DB "ShenTong,host=192.168.164.10;port=2003;database=db;username=SYSDBA;password=szoscar55;maxpoolsize=2"

   -Filter                   Table+View+StoreProcedure
                             Default: Generate tables, views, and stored procedures.
                             If you don't want to generate views and stored procedures, use -Filter View+StoreProcedure.

   -Match                    Table name or regular expression to match only specific tables, e.g., dbo\.TB_.+

   -FileName                 File name, default: {name}.cs
   -Output                   Save path, default is the current shell directory.
                             Recommended to create gen.bat in the entity directory, double-click it to regenerate all entity classes.
```

### Common Options

| Option       | Description                                                                                                                                                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| -Razor       | Choose a template: Entity class + attributes `-Razor 1` / Entity class + attributes + navigation properties `-Razor 2` / Custom template file `-Razor "d:\diy.cshtml"`                                                           |
| -NameOptions | Naming convention for the generated entities. Set only one of the four values to `1`: capitalize the first letter, capitalize the first letter and lowercase the rest, lowercase all letters, or convert underscore-separated names to camel case. |
| -NameSpace   | Namespace                                                                                                                                                                                                                        |
| -DB          | Refer to the -DB parameter section below                                                                                                                                                                                         |
| -Filter      | Table+View+StoreProcedure (default: generates tables, views, and stored procedures). To exclude views and stored procedures, use -Filter View+StoreProcedure                                                                     |
| -Match       | Table name or regular expression to match specific tables, e.g., dbo\.TB\_.+                                                                                                                                                     |
| -FileName    | File name, default: {name}.cs                                                                                                                                                                                                    |
| -Output      | Recommended to create gen.bat in the entity directory. Double-click it to regenerate all entity classes.                                                                                                                         |

### -DB Parameter

```
-DB "MySql,data source=127.0.0.1;port=3306;user id=root;password=root;initial catalog=db;charset=utf8;sslmode=none;max pool size=2"
-DB "SqlServer,data source=.;integrated security=True;initial catalog=db;pooling=true;max pool size=2"
-DB "PostgreSQL,host=192.168.164.10;port=5432;username=postgres;password=123456;database=db;pooling=true;maximum pool size=2"
-DB "Oracle,user id=user1;password=123456;data source=//127.0.0.1:1521/XE;pooling=true;max pool size=2"
-DB "Sqlite,data source=document.db"
-DB "Firebird,database=localhost:D:\fbdata\EXAMPLES.fdb;user=sysdba;password=123456;max pool size=2"
-DB "Dameng,server=127.0.0.1;port=5236;user id=2user;password=123456789;database=2user;poolsize=2"
-DB "KingbaseES,server=127.0.0.1;port=54321;uid=USER2;pwd=123456789;database=db"
-DB "ShenTong,host=192.168.164.10;port=2003;database=db;username=SYSDBA;password=szoscar55;maxpoolsize=2"
```

### Example

Generate classes from a MySQL database whose table and column names use underscores:

```bash
FreeSql.Generator -Razor 1 -NameOptions 0,0,0,1 -NameSpace LinCms.Core.Entities -DB "MySql,Data Source=127.0.0.1;Port=3306;User ID=root;Password=123456;Initial Catalog=lincms;Charset=utf8;SslMode=none;Max pool size=2"
```

- `-Razor 1` selects the template that generates entity classes with mapping attributes.
- `-NameOptions 0,0,0,1` converts underscore-separated names to follow C# naming conventions.
- `-NameSpace LinCms.Core.Entities` sets the generated namespace.
- `-DB` specifies MySQL and the connection string for the local `lincms` database on port `3306`.
- Add `-Match book` to generate only the `book` table. You can also use regular expressions, such as `^lin_user` for names beginning with `lin_user` or `^dbo\.TB` for names beginning with `TB` in the `dbo` schema.

## Windows Forms Generator (Discontinued)

The two legacy Windows Forms generators were developed by [mypeng1985](https://github.com/mypeng1985). The source is available in [FreeSql.Tools](https://github.com/2881099/FreeSql.Tools).

![FreeSql.Tools generator](https://user-images.githubusercontent.com/16286519/76141354-4790e980-609e-11ea-869b-bb2c6980d98f.png)

![Earlier FreeSql.Tools generator](https://user-images.githubusercontent.com/16286519/58793525-e0cf3300-8628-11e9-8959-d2efed685843.png)
