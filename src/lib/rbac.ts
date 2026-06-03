export const ROLES = {
  organization_owner: "organization_owner",
  property_manager: "property_manager",
  accountant: "accountant",
  maintenance_coordinator: "maintenance_coordinator",
  tenant: "tenant",
  vendor: "vendor",
} as const;

export type MembershipRole = (typeof ROLES)[keyof typeof ROLES];

const rolePermissions: Record<MembershipRole, string[]> = {
  [ROLES.organization_owner]: [
    "organization.read",
    "organization.manage",
    "property.read",
    "property.write",
    "tenant.read",
    "tenant.write",
    "lease.read",
    "lease.write",
    "invoice.read",
    "invoice.write",
    "ticket.read",
    "ticket.write",
    "vendor.read",
    "vendor.write",
    "report.read",
  ],
  [ROLES.property_manager]: [
    "organization.read",
    "property.read",
    "property.write",
    "tenant.read",
    "tenant.write",
    "lease.read",
    "lease.write",
    "invoice.read",
    "ticket.read",
    "ticket.write",
    "vendor.read",
    "vendor.write",
    "report.read",
  ],
  [ROLES.accountant]: [
    "organization.read",
    "invoice.read",
    "invoice.write",
    "report.read",
  ],
  [ROLES.maintenance_coordinator]: [
    "organization.read",
    "ticket.read",
    "ticket.write",
    "vendor.read",
    "vendor.write",
  ],
  [ROLES.tenant]: ["ticket.read", "ticket.write", "invoice.read"],
  [ROLES.vendor]: ["ticket.read", "ticket.write"],
};

export function hasPermission(role: MembershipRole, permission: string) {
  return rolePermissions[role].includes(permission);
}

export function assertPermission(role: MembershipRole, permission: string) {
  if (!hasPermission(role, permission)) {
    throw new Error(`Permission denied for role=${role} on ${permission}`);
  }
}
