import { ROLES, hasPermission } from "@/lib/rbac";

describe("rbac", () => {
  it("allows organization owners to manage organizations", () => {
    expect(hasPermission(ROLES.organization_owner, "organization.manage")).toBe(true);
  });

  it("blocks vendors from organization management", () => {
    expect(hasPermission(ROLES.vendor, "organization.manage")).toBe(false);
  });
});
