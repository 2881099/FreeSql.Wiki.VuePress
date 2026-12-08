import { sidebar } from "vuepress-theme-hope";

export const enSidebarConfig = sidebar({
  "/en/": [
    {
      text: "Guide",
      link: "/en/guide/",
      icon: "lightbulb",
    },
  ],

  "/en/guide/": [
    {
      text: "Basics",
      collapsible: true,
      children: [
        "",
        "insert",
        "delete",
        "update",
        "insert-or-update",
        "entity-attribute",
        "navigate-attribute",
      ],
    },
    {
      text: "Query ✨",
      collapsible: true,
      children: [
        "select",
        "paging",
        "select-single-table",
        "select-multi-table",
        "withtempquery",
        "unionall",
        "select-group-by",
        "select-return-data",
        "select-lazy-loading",
        "select-include",
        "select-as-tree",
      ],
    },
    {
      text: "Repository ✨",
      collapsible: true,
      children: [
        "repository",
        "unit-of-work",
        "cascade-saving",
        "cascade-delete",
        "unitofwork-manager",
        "aggregateroot",
      ],
    },
    {
      text: "Database Providers",
      collapsible: true,
      children: [
        "freesql-provider-custom",
        "freesql-provider-postgresql",
        "freesql-provider-firebird",
        "freesql-provider-questdb",
        "freesql-provider-iotdb",
        "freesql-provider-sonnetdb",
      ],
    },
    "expression-function",
    "transaction",
    "filters",
    "ado",
    "aop",
    {
      text: "CodeFirst",
      collapsible: true,
      children: ["code-first", "fluent-api", "type-mapping"],
    },
    "db-first",
    "more",
    {
      text: "Advanced Features",
      collapsible: true,
      children: [
        "read-write-splitting",
        "sharding",
        "multi-tenancy",
        "performance",
        "dynamic",
        "lowcode",
      ],
    },
  ],
  "/en/reference/": ["api", "change-log", "faq", "awesome-freesql"],
  "/en/extra/": ["aop-freesql-autofac", "freesql-cap"],
});
