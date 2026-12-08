import { navbar } from "vuepress-theme-hope";

export const enNavbarConfig = navbar([
  {
    text: "Documentation",
    icon: "lightbulb",
    link: "/en/guide/",
  },
  {
    text: "Reference",
    icon: "book",
    prefix: "/en/reference/",
    children: [
      "api",
      "change-log",
      "faq",
      "awesome-freesql",
      {
        text: "API Browser",
        link: "https://dotnetcore.github.io/FreeSql/api/index.html",
      },
    ],
  },
  {
    text: "Integrations",
    prefix: "/en/extra/",
    children: ["aop-freesql-autofac", "freesql-cap"],
  },
  {
    text: "NuGet",
    link: "https://www.nuget.org/packages?q=freesql",
  },
  {
    text: "Redis Client",
    link: "https://www.github.com/2881099/FreeRedis",
  },
  {
    text: "Donate",
    icon: "hand-holding-dollar",
    link: "/reference/service-support.md",
  },
]);
