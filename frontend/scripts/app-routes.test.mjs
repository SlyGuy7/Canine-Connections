import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { staticRoutes } from "./app-routes.mjs";

describe("staticRoutes", () => {
  const routes = staticRoutes(readFileSync("src/main.jsx", "utf8"));

  it("includes public and logged-in pages", () => {
    expect(routes).toEqual(expect.arrayContaining(["landing", "browse-dogs", "quiz", "apply", "dashboard", "admin/dashboard"]));
  });

  it("leaves out the root, parameter and catch-all routes", () => {
    expect(routes.filter(r => !r || /[:*]/.test(r))).toEqual([]);
  });
});
