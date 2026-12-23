import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  layout("routes/keyverse.tsx", [
    index("routes/studio.tsx"),
    route("tester", "routes/tester.tsx"),
    route("rgb", "routes/rgb.tsx"),
    route("themes", "routes/themes.tsx"),
    route("settings", "routes/settings.tsx"),
  ]),
  route("builder", "routes/builder.tsx"),
] satisfies RouteConfig;
