"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getAccessBadgeState } from "@/lib/access-badge";

type WebhookStatus = {
  lastEventType: string | null;
  lastEventAt: string | null;
  lastHandled: boolean;
};

type OrganizationSummary = {
  role: string;
  organization: {
    id: string;
    name: string;
    slug: string;
    planTier: string;
    createdAt: string;
  };
};

type PropertySummary = {
  id: string;
  name: string;
  city: string;
  stateRegion: string;
  countryCode: string;
  totalUnits: number;
  createdAt: string;
  _count: {
    units: number;
  };
};

type UnitSummary = {
  id: string;
  unitNumber: string;
  bedrooms: number | null;
  bathrooms: string | null;
  squareFeet: number | null;
  status: string;
  createdAt: string;
};

type TenantSummary = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  createdAt: string;
};

type VendorSummary = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  specialty: string | null;
  createdAt: string;
};

type LeaseSummary = {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  rentAmount: string;
  dueDayOfMonth: number;
  createdAt: string;
  unit: {
    id: string;
    unitNumber: string;
    property: {
      id: string;
      name: string;
    };
  };
  tenant: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
};

type InvoiceSummary = {
  id: string;
  status: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string;
  totalAmount: string;
  createdAt: string;
  lease: {
    id: string;
    tenant: {
      id: string;
      firstName: string;
      lastName: string;
    };
    unit: {
      id: string;
      unitNumber: string;
      property: {
        id: string;
        name: string;
      };
    };
  };
};

type PaymentSummary = {
  totalBilled: number;
  totalPaid: number;
  totalOutstanding: number;
  aging: {
    current: number;
    oneToThirty: number;
    thirtyOneToSixty: number;
    sixtyOneToNinety: number;
    overNinety: number;
  };
};

type PaymentRecord = {
  id: string;
  amount: string;
  paidAt: string | null;
  createdAt: string;
  invoice: {
    id: string;
    dueDate: string;
    totalAmount: string;
    status: string;
    lease: {
      tenant: {
        firstName: string;
        lastName: string;
      };
      unit: {
        unitNumber: string;
        property: {
          name: string;
        };
      };
    };
  };
};

type TicketSummary = {
  id: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  createdAt: string;
  unit: {
    id: string;
    unitNumber: string;
    property: {
      id: string;
      name: string;
    };
  };
  tenant: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  assignedVendor: {
    id: string;
    name: string;
    specialty: string | null;
  } | null;
};

const EMPTY_PAYMENT_SUMMARY: PaymentSummary = {
  totalBilled: 0,
  totalPaid: 0,
  totalOutstanding: 0,
  aging: {
    current: 0,
    oneToThirty: 0,
    thirtyOneToSixty: 0,
    sixtyOneToNinety: 0,
    overNinety: 0,
  },
};

const TICKET_STATUS_OPTIONS = [
  "open",
  "triaged",
  "assigned",
  "in_progress",
  "blocked",
  "resolved",
  "closed",
] as const;

const CLIENT_ROLE_PERMISSIONS: Record<string, string[]> = {
  organization_owner: [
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
  property_manager: [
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
  accountant: ["organization.read", "invoice.read", "invoice.write", "report.read"],
  maintenance_coordinator: ["organization.read", "ticket.read", "ticket.write", "vendor.read", "vendor.write"],
  tenant: ["ticket.read", "ticket.write", "invoice.read"],
  vendor: ["ticket.read", "ticket.write"],
};

type ApiJson = {
  error?: string;
  [key: string]: unknown;
};

type PaginationMeta = {
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
};

async function parseApiJson(response: Response): Promise<ApiJson> {
  const rawBody = await response.text();

  if (!rawBody) {
    return {};
  }

  try {
    return JSON.parse(rawBody) as ApiJson;
  } catch {
    return {
      error: response.ok
        ? "Unexpected server response format"
        : `Request failed (${response.status})`,
    };
  }
}

function getObjectValue(input: unknown, key: string): unknown {
  if (!input || typeof input !== "object") {
    return undefined;
  }

  return (input as Record<string, unknown>)[key];
}

function clientHasPermission(role: string | null, permission: string) {
  if (!role) {
    return false;
  }

  return (CLIENT_ROLE_PERMISSIONS[role] ?? []).includes(permission);
}

function csvEscape(value: string) {
  if (value.includes(",") || value.includes("\n") || value.includes("\r") || value.includes('"')) {
    return `"${value.replaceAll('"', '""')}"`;
  }

  return value;
}

function downloadCsv(fileName: string, headers: string[], rows: string[][]) {
  const content = [headers, ...rows].map((row) => row.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([`\uFEFF${content}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export default function Home() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<string>("");
  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>("");
  const [units, setUnits] = useState<UnitSummary[]>([]);
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [vendors, setVendors] = useState<VendorSummary[]>([]);
  const [leases, setLeases] = useState<LeaseSummary[]>([]);
  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [ticketPage, setTicketPage] = useState(1);
  const [ticketPageSize, setTicketPageSize] = useState(10);
  const [ticketTotal, setTicketTotal] = useState(0);
  const [ticketPageCount, setTicketPageCount] = useState(1);
  const [invoicePage, setInvoicePage] = useState(1);
  const [invoicePageSize, setInvoicePageSize] = useState(10);
  const [invoiceTotal, setInvoiceTotal] = useState(0);
  const [invoicePageCount, setInvoicePageCount] = useState(1);
  const [updatingTicketIds, setUpdatingTicketIds] = useState<string[]>([]);
  const [paymentSummary, setPaymentSummary] = useState<PaymentSummary>(EMPTY_PAYMENT_SUMMARY);
  const [payingInvoiceIds, setPayingInvoiceIds] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>("");

  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgSlug, setNewOrgSlug] = useState("");

  const [newPropertyName, setNewPropertyName] = useState("");
  const [newPropertyCity, setNewPropertyCity] = useState("");
  const [newPropertyState, setNewPropertyState] = useState("");

  const [newUnitNumber, setNewUnitNumber] = useState("");

  const [newTenantFirstName, setNewTenantFirstName] = useState("");
  const [newTenantLastName, setNewTenantLastName] = useState("");
  const [newTenantEmail, setNewTenantEmail] = useState("");

  const [newVendorName, setNewVendorName] = useState("");
  const [newVendorEmail, setNewVendorEmail] = useState("");
  const [newVendorPhone, setNewVendorPhone] = useState("");
  const [newVendorSpecialty, setNewVendorSpecialty] = useState("");

  const [newTicketTitle, setNewTicketTitle] = useState("");
  const [newTicketDescription, setNewTicketDescription] = useState("");
  const [newTicketPriority, setNewTicketPriority] = useState("medium");
  const [selectedTicketUnitId, setSelectedTicketUnitId] = useState("");
  const [selectedTicketTenantId, setSelectedTicketTenantId] = useState("");

  const [ticketFilterStatus, setTicketFilterStatus] = useState("all");
  const [ticketFilterPriority, setTicketFilterPriority] = useState("all");
  const [ticketFilterAssignment, setTicketFilterAssignment] = useState("all");
  const [ticketFilterVendorId, setTicketFilterVendorId] = useState("all");
  const [ticketSortBy, setTicketSortBy] = useState("createdAt");
  const [ticketSortDir, setTicketSortDir] = useState("desc");

  const [invoiceSortBy, setInvoiceSortBy] = useState("createdAt");
  const [invoiceSortDir, setInvoiceSortDir] = useState("desc");

  const [selectedLeaseUnitId, setSelectedLeaseUnitId] = useState("");
  const [selectedLeaseTenantId, setSelectedLeaseTenantId] = useState("");
  const [newLeaseStartDate, setNewLeaseStartDate] = useState("2026-06-01");
  const [newLeaseEndDate, setNewLeaseEndDate] = useState("2027-05-31");
  const [newLeaseRentAmount, setNewLeaseRentAmount] = useState("1500");
  const [newLeaseDueDay, setNewLeaseDueDay] = useState("1");

  const [webhookStatus, setWebhookStatus] = useState<WebhookStatus>({
    lastEventType: null,
    lastEventAt: null,
    lastHandled: false,
  });
  const [nowMs, setNowMs] = useState<number>(0);
  const [hasHydratedFromQuery, setHasHydratedFromQuery] = useState(false);

  const normalizedOrgName = newOrgName.trim();
  const normalizedOrgSlug = newOrgSlug.trim();
  const selectedMembership = organizations.find((entry) => entry.organization.id === selectedOrganizationId);
  const selectedRole = selectedMembership?.role ?? null;

  const canWriteProperties = clientHasPermission(selectedRole, "property.write");
  const canWriteTenants = clientHasPermission(selectedRole, "tenant.write");
  const canWriteVendors = clientHasPermission(selectedRole, "vendor.write");
  const canWriteTickets = clientHasPermission(selectedRole, "ticket.write");
  const canWriteLeases = clientHasPermission(selectedRole, "lease.write");
  const canWriteInvoices = clientHasPermission(selectedRole, "invoice.write");
  const canReadProperties = clientHasPermission(selectedRole, "property.read");
  const canReadTenants = clientHasPermission(selectedRole, "tenant.read");
  const canReadVendors = clientHasPermission(selectedRole, "vendor.read");
  const canReadTickets = clientHasPermission(selectedRole, "ticket.read");
  const canReadLeases = clientHasPermission(selectedRole, "lease.read");
  const canReadInvoices = clientHasPermission(selectedRole, "invoice.read");

  const canCreateOrganization =
    normalizedOrgName.length >= 2 && /^[a-z0-9-]{2,60}$/.test(normalizedOrgSlug);

  const canCreateProperty =
    Boolean(selectedOrganizationId) &&
    canWriteProperties &&
    newPropertyName.trim().length >= 2 &&
    newPropertyCity.trim().length >= 2 &&
    newPropertyState.trim().length >= 2;

  const canCreateUnit = Boolean(selectedPropertyId) && canWriteProperties && newUnitNumber.trim().length > 0;

  const canCreateTenant =
    Boolean(selectedOrganizationId) &&
    canWriteTenants &&
    newTenantFirstName.trim().length > 0 &&
    newTenantLastName.trim().length > 0 &&
    newTenantEmail.includes("@");

  const canCreateVendor = Boolean(selectedOrganizationId) && canWriteVendors && newVendorName.trim().length >= 2;

  const canCreateTicket =
    Boolean(selectedOrganizationId) &&
    canWriteTickets &&
    Boolean(selectedTicketUnitId) &&
    newTicketTitle.trim().length >= 3 &&
    newTicketDescription.trim().length >= 5;

  const totalUnitsCount = units.length;
  const occupiedUnitsCount = units.filter((unit) => unit.status === "occupied").length;
  const occupancyRate = totalUnitsCount > 0 ? Math.round((occupiedUnitsCount / totalUnitsCount) * 100) : 0;

  const openTicketsCount = tickets.filter((ticket) => ticket.status !== "closed" && ticket.status !== "resolved").length;
  const emergencyTicketsCount = tickets.filter(
    (ticket) => ticket.priority === "emergency" && ticket.status !== "closed" && ticket.status !== "resolved"
  ).length;

  const overdueInvoicesCount = invoices.filter(
    (invoice) => invoice.status !== "paid" && new Date(invoice.dueDate).getTime() < nowMs
  ).length;

  const activePreset =
    ticketFilterPriority === "emergency" &&
    ticketFilterStatus === "all" &&
    ticketFilterAssignment === "all" &&
    ticketFilterVendorId === "all"
      ? "emergency"
      : ticketFilterAssignment === "unassigned" && ticketFilterStatus === "all" && ticketFilterPriority === "all"
        ? "unassigned"
        : invoiceSortBy === "dueDate" && invoiceSortDir === "asc"
          ? "overdue"
          : "custom";

  const renderAccessBadges = (canRead: boolean, canWrite: boolean) => {
    const access = getAccessBadgeState(canRead, canWrite);

    return (
      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wide">
        <span
          className={`rounded-full px-2 py-0.5 ${
            access.readTone === "positive"
              ? "bg-emerald-50 text-emerald-700"
              : access.readTone === "critical"
                ? "bg-rose-100 text-rose-800"
                : "bg-slate-100 text-slate-500"
          }`}
        >
          read {canRead ? "yes" : "no"}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 ${
            access.writeTone === "positive"
              ? "bg-cyan-50 text-cyan-700"
              : access.writeTone === "critical"
                ? "bg-rose-100 text-rose-800"
                : "bg-amber-100 text-amber-800"
          }`}
        >
          write {canWrite ? "yes" : "no"}
        </span>
        {access.noAccess ? <span className="rounded-full bg-rose-600 px-2 py-0.5 text-white">no access</span> : null}
      </div>
    );
  };

  const filteredTickets = tickets;

  const selectedLeaseUnit = units.find((unit) => unit.id === selectedLeaseUnitId);
  const rentAmountAsNumber = Number(newLeaseRentAmount);
  const dueDayAsNumber = Number(newLeaseDueDay);
  const canCreateLease =
    Boolean(selectedOrganizationId) &&
    canWriteLeases &&
    Boolean(selectedLeaseUnitId) &&
    Boolean(selectedLeaseTenantId) &&
    Boolean(newLeaseStartDate) &&
    Boolean(newLeaseEndDate) &&
    Number.isFinite(rentAmountAsNumber) &&
    rentAmountAsNumber > 0 &&
    Number.isInteger(dueDayAsNumber) &&
    dueDayAsNumber >= 1 &&
    dueDayAsNumber <= 28 &&
    (selectedLeaseUnit ? selectedLeaseUnit.status !== "occupied" : false);

  const loadOrganizations = useCallback(async () => {
    const response = await fetch("/api/v1/organizations", { cache: "no-store" });
    const data = await parseApiJson(response);

    if (!response.ok) {
      setStatusMessage(data.error ?? "Unable to load organizations");
      return;
    }

    const orgs = (data.organizations ?? []) as OrganizationSummary[];
    setOrganizations(orgs);
    setSelectedOrganizationId((current) => {
      if (current) {
        return current;
      }

      return orgs.length > 0 ? orgs[0].organization.id : "";
    });
  }, []);

  const loadProperties = useCallback(async (organizationId: string) => {
    if (!organizationId) {
      setProperties([]);
      return;
    }

    const response = await fetch(`/api/v1/properties?organizationId=${organizationId}`, { cache: "no-store" });
    const data = await parseApiJson(response);

    if (!response.ok) {
      setStatusMessage(data.error ?? "Unable to load properties");
      return;
    }

    const nextProperties = (data.properties ?? []) as PropertySummary[];
    setProperties(nextProperties);
    if (nextProperties.length > 0) {
      setSelectedPropertyId((current) => (current ? current : nextProperties[0].id));
      return;
    }

    setSelectedPropertyId("");
    setUnits([]);
  }, []);

  const loadUnits = useCallback(async (propertyId: string) => {
    if (!propertyId) {
      setUnits([]);
      return;
    }

    const response = await fetch(`/api/v1/properties/${propertyId}/units`, { cache: "no-store" });
    const data = await parseApiJson(response);

    if (!response.ok) {
      setStatusMessage(data.error ?? "Unable to load units");
      return;
    }

    setUnits((data.units ?? []) as UnitSummary[]);
  }, []);

  const loadTenants = useCallback(async (organizationId: string) => {
    if (!organizationId) {
      setTenants([]);
      return;
    }

    const response = await fetch(`/api/v1/tenants?organizationId=${organizationId}`, { cache: "no-store" });
    const data = await parseApiJson(response);

    if (!response.ok) {
      setStatusMessage(data.error ?? "Unable to load tenants");
      return;
    }

    setTenants((data.tenants ?? []) as TenantSummary[]);
  }, []);

  const loadVendors = useCallback(async (organizationId: string) => {
    if (!organizationId) {
      setVendors([]);
      return;
    }

    const response = await fetch(`/api/v1/vendors?organizationId=${organizationId}`, { cache: "no-store" });
    const data = await parseApiJson(response);

    if (!response.ok) {
      setStatusMessage(data.error ?? "Unable to load vendors");
      return;
    }

    setVendors((data.vendors ?? []) as VendorSummary[]);
  }, []);

  const loadLeases = useCallback(async (organizationId: string) => {
    if (!organizationId) {
      setLeases([]);
      return;
    }

    const response = await fetch(`/api/v1/leases?organizationId=${organizationId}`, { cache: "no-store" });
    const data = await parseApiJson(response);

    if (!response.ok) {
      setStatusMessage(data.error ?? "Unable to load leases");
      return;
    }

    setLeases((data.leases ?? []) as LeaseSummary[]);
  }, []);

  const loadInvoices = useCallback(async (organizationId: string) => {
    if (!organizationId) {
      setInvoices([]);
      setInvoiceTotal(0);
      setInvoicePageCount(1);
      return;
    }

    const params = new URLSearchParams({
      organizationId,
      page: String(invoicePage),
      pageSize: String(invoicePageSize),
      sortBy: invoiceSortBy,
      sortDir: invoiceSortDir,
    });

    const response = await fetch(`/api/v1/invoices?${params.toString()}`, { cache: "no-store" });
    const data = await parseApiJson(response);

    if (!response.ok) {
      setStatusMessage(data.error ?? "Unable to load invoices");
      return;
    }

    setInvoices((data.invoices ?? []) as InvoiceSummary[]);
    const pagination = (data.pagination ?? { page: invoicePage, pageSize: invoicePageSize, total: 0, pageCount: 1 }) as PaginationMeta;
    setInvoiceTotal(pagination.total);
    setInvoicePageCount(pagination.pageCount);
  }, [invoicePage, invoicePageSize, invoiceSortBy, invoiceSortDir]);

  const loadPayments = useCallback(async (organizationId: string) => {
    if (!organizationId) {
      setPayments([]);
      setPaymentSummary(EMPTY_PAYMENT_SUMMARY);
      return;
    }

    const response = await fetch(`/api/v1/payments?organizationId=${organizationId}`, { cache: "no-store" });
    const data = await parseApiJson(response);

    if (!response.ok) {
      setStatusMessage(data.error ?? "Unable to load payments");
      return;
    }

    setPayments((data.payments ?? []) as PaymentRecord[]);
    setPaymentSummary((data.summary ?? EMPTY_PAYMENT_SUMMARY) as PaymentSummary);
  }, []);

  const loadTickets = useCallback(async (organizationId: string) => {
    if (!organizationId) {
      setTickets([]);
      setTicketTotal(0);
      setTicketPageCount(1);
      return;
    }

    const params = new URLSearchParams({
      organizationId,
      page: String(ticketPage),
      pageSize: String(ticketPageSize),
      sortBy: ticketSortBy,
      sortDir: ticketSortDir,
      status: ticketFilterStatus,
      priority: ticketFilterPriority,
      assignment: ticketFilterAssignment,
      vendorId: ticketFilterVendorId,
    });

    const response = await fetch(`/api/v1/tickets?${params.toString()}`, { cache: "no-store" });
    const data = await parseApiJson(response);

    if (!response.ok) {
      setStatusMessage(data.error ?? "Unable to load tickets");
      return;
    }

    setTickets((data.tickets ?? []) as TicketSummary[]);
    const pagination = (data.pagination ?? { page: ticketPage, pageSize: ticketPageSize, total: 0, pageCount: 1 }) as PaginationMeta;
    setTicketTotal(pagination.total);
    setTicketPageCount(pagination.pageCount);
  }, [ticketFilterAssignment, ticketFilterPriority, ticketFilterStatus, ticketFilterVendorId, ticketPage, ticketPageSize, ticketSortBy, ticketSortDir]);

  useEffect(() => {
    let active = true;

    const poll = async () => {
      try {
        const response = await fetch("/api/webhooks/stripe/status", { cache: "no-store" });
        const data = (await parseApiJson(response)) as WebhookStatus;
        if (active) {
          setWebhookStatus(data);
        }
      } catch {
        // Ignore transient polling issues in local dev.
      }
    };

    void poll();
    const timer = setInterval(() => {
      void poll();
    }, 3000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const updateNow = () => {
      setNowMs(Date.now());
    };

    const initialTimer = setTimeout(() => {
      updateNow();
    }, 0);

    const timer = setInterval(() => {
      updateNow();
    }, 60000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(timer);
    };
  }, []);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (hasHydratedFromQuery) {
      return;
    }

    const queryOrgId = searchParams.get("org");
    const queryPropertyId = searchParams.get("property");
    const queryTicketStatus = searchParams.get("ticketStatus");
    const queryTicketPriority = searchParams.get("ticketPriority");
    const queryTicketAssignment = searchParams.get("ticketAssignment");
    const queryTicketVendorId = searchParams.get("ticketVendor");
    const queryTicketSortBy = searchParams.get("ticketSortBy");
    const queryTicketSortDir = searchParams.get("ticketSortDir");
    const queryTicketPage = Number(searchParams.get("ticketPage") ?? "");
    const queryTicketPageSize = Number(searchParams.get("ticketPageSize") ?? "");
    const queryInvoiceSortBy = searchParams.get("invoiceSortBy");
    const queryInvoiceSortDir = searchParams.get("invoiceSortDir");
    const queryInvoicePage = Number(searchParams.get("invoicePage") ?? "");
    const queryInvoicePageSize = Number(searchParams.get("invoicePageSize") ?? "");

    if (queryOrgId) {
      setSelectedOrganizationId(queryOrgId);
    }

    if (queryPropertyId) {
      setSelectedPropertyId(queryPropertyId);
    }

    if (queryTicketStatus) {
      setTicketFilterStatus(queryTicketStatus);
    }

    if (queryTicketPriority) {
      setTicketFilterPriority(queryTicketPriority);
    }

    if (queryTicketAssignment) {
      setTicketFilterAssignment(queryTicketAssignment);
    }

    if (queryTicketVendorId) {
      setTicketFilterVendorId(queryTicketVendorId);
    }

    if (queryTicketSortBy) {
      setTicketSortBy(queryTicketSortBy);
    }

    if (queryTicketSortDir) {
      setTicketSortDir(queryTicketSortDir);
    }

    if (Number.isInteger(queryTicketPage) && queryTicketPage > 0) {
      setTicketPage(queryTicketPage);
    }

    if (Number.isInteger(queryTicketPageSize) && [5, 10, 20].includes(queryTicketPageSize)) {
      setTicketPageSize(queryTicketPageSize);
    }

    if (queryInvoiceSortBy) {
      setInvoiceSortBy(queryInvoiceSortBy);
    }

    if (queryInvoiceSortDir) {
      setInvoiceSortDir(queryInvoiceSortDir);
    }

    if (Number.isInteger(queryInvoicePage) && queryInvoicePage > 0) {
      setInvoicePage(queryInvoicePage);
    }

    if (Number.isInteger(queryInvoicePageSize) && [5, 10, 20].includes(queryInvoicePageSize)) {
      setInvoicePageSize(queryInvoicePageSize);
    }

    setHasHydratedFromQuery(true);
  }, [hasHydratedFromQuery, searchParams]);

  useEffect(() => {
    if (!hasHydratedFromQuery) {
      return;
    }

    const nextParams = new URLSearchParams(searchParams.toString());

    const setOrDelete = (key: string, value: string, fallback: string) => {
      if (!value || value === fallback) {
        nextParams.delete(key);
        return;
      }

      nextParams.set(key, value);
    };

    setOrDelete("org", selectedOrganizationId, "");
    setOrDelete("property", selectedPropertyId, "");
    setOrDelete("ticketStatus", ticketFilterStatus, "all");
    setOrDelete("ticketPriority", ticketFilterPriority, "all");
    setOrDelete("ticketAssignment", ticketFilterAssignment, "all");
    setOrDelete("ticketVendor", ticketFilterVendorId, "all");
    setOrDelete("ticketSortBy", ticketSortBy, "createdAt");
    setOrDelete("ticketSortDir", ticketSortDir, "desc");
    setOrDelete("ticketPage", String(ticketPage), "1");
    setOrDelete("ticketPageSize", String(ticketPageSize), "10");
    setOrDelete("invoiceSortBy", invoiceSortBy, "createdAt");
    setOrDelete("invoiceSortDir", invoiceSortDir, "desc");
    setOrDelete("invoicePage", String(invoicePage), "1");
    setOrDelete("invoicePageSize", String(invoicePageSize), "10");

    const currentQuery = searchParams.toString();
    const nextQuery = nextParams.toString();
    if (currentQuery !== nextQuery) {
      const nextUrl = nextQuery ? `${pathname}?${nextQuery}` : pathname;
      router.replace(nextUrl, { scroll: false });
    }
  }, [
    hasHydratedFromQuery,
    invoicePage,
    invoicePageSize,
    invoiceSortBy,
    invoiceSortDir,
    pathname,
    router,
    searchParams,
    selectedOrganizationId,
    selectedPropertyId,
    ticketFilterAssignment,
    ticketFilterPriority,
    ticketFilterStatus,
    ticketFilterVendorId,
    ticketPage,
    ticketPageSize,
    ticketSortBy,
    ticketSortDir,
  ]);

  useEffect(() => {
    void loadOrganizations();
  }, [loadOrganizations]);

  useEffect(() => {
    void loadProperties(selectedOrganizationId);
  }, [loadProperties, selectedOrganizationId]);

  useEffect(() => {
    void loadTenants(selectedOrganizationId);
  }, [loadTenants, selectedOrganizationId]);

  useEffect(() => {
    void loadVendors(selectedOrganizationId);
  }, [loadVendors, selectedOrganizationId]);

  useEffect(() => {
    void loadLeases(selectedOrganizationId);
  }, [loadLeases, selectedOrganizationId]);

  useEffect(() => {
    void loadInvoices(selectedOrganizationId);
  }, [loadInvoices, selectedOrganizationId]);

  useEffect(() => {
    void loadPayments(selectedOrganizationId);
  }, [loadPayments, selectedOrganizationId]);

  useEffect(() => {
    void loadTickets(selectedOrganizationId);
  }, [loadTickets, selectedOrganizationId]);

  useEffect(() => {
    setTicketPage(1);
  }, [ticketFilterStatus, ticketFilterPriority, ticketFilterAssignment, ticketFilterVendorId, ticketSortBy, ticketSortDir, ticketPageSize]);

  useEffect(() => {
    setInvoicePage(1);
  }, [invoiceSortBy, invoiceSortDir, invoicePageSize]);

  useEffect(() => {
    void loadUnits(selectedPropertyId);
  }, [loadUnits, selectedPropertyId]);

  useEffect(() => {
    if (units.length === 0) {
      setSelectedLeaseUnitId("");
      return;
    }

    setSelectedLeaseUnitId((current) => {
      if (current && units.some((unit) => unit.id === current)) {
        return current;
      }

      return units[0].id;
    });
  }, [units]);

  useEffect(() => {
    if (tenants.length === 0) {
      setSelectedLeaseTenantId("");
      return;
    }

    setSelectedLeaseTenantId((current) => {
      if (current && tenants.some((tenant) => tenant.id === current)) {
        return current;
      }

      return tenants[0].id;
    });
  }, [tenants]);

  useEffect(() => {
    if (units.length === 0) {
      setSelectedTicketUnitId("");
      return;
    }

    setSelectedTicketUnitId((current) => {
      if (current && units.some((unit) => unit.id === current)) {
        return current;
      }

      return units[0].id;
    });
  }, [units]);

  useEffect(() => {
    if (tenants.length === 0) {
      setSelectedTicketTenantId("");
      return;
    }

    setSelectedTicketTenantId((current) => {
      if (current && tenants.some((tenant) => tenant.id === current)) {
        return current;
      }

      return tenants[0].id;
    });
  }, [tenants]);
  /* eslint-enable react-hooks/set-state-in-effect */

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-8 px-6 py-12 text-slate-900">
      <section className="rounded-3xl bg-gradient-to-r from-slate-900 via-cyan-900 to-emerald-900 p-8 text-white shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-200">LedgerKeys</p>
        <h1 className="mt-4 text-4xl font-semibold leading-tight md:text-5xl">Local payments test harness</h1>
        <p className="mt-4 max-w-2xl text-base text-cyan-100 md:text-lg">
          Use this page to create a Stripe Checkout session during development and verify webhook delivery with the Stripe CLI.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <h2 className="text-lg font-semibold">Setup</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-slate-700">
            <li>Run <span className="font-mono">npm run dev</span></li>
            <li>Run <span className="font-mono">stripe listen --forward-to localhost:3000/api/webhooks/stripe</span></li>
            <li>Use the button below to create a test checkout session</li>
          </ol>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <h2 className="text-lg font-semibold">Webhook endpoint</h2>
          <p className="mt-4 text-sm text-slate-700">
            POST <span className="font-mono">/api/webhooks/stripe</span>
          </p>
          <p className="mt-2 text-sm text-slate-700">
            Handled events: <span className="font-mono">checkout.session.completed</span>, <span className="font-mono">payment_intent.succeeded</span>, <span className="font-mono">payment_intent.payment_failed</span>
          </p>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <p className="text-xs uppercase tracking-wide text-slate-500">Open tickets</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{openTicketsCount}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-red-200">
          <p className="text-xs uppercase tracking-wide text-red-600">Emergency tickets</p>
          <p className="mt-2 text-2xl font-semibold text-red-700">{emergencyTicketsCount}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-amber-200">
          <p className="text-xs uppercase tracking-wide text-amber-600">Overdue invoices</p>
          <p className="mt-2 text-2xl font-semibold text-amber-700">{overdueInvoicesCount}</p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-emerald-200">
          <p className="text-xs uppercase tracking-wide text-emerald-600">Occupancy</p>
          <p className="mt-2 text-2xl font-semibold text-emerald-700">{occupancyRate}%</p>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Quick views</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className={`rounded-full border px-3 py-1.5 text-xs font-medium ${activePreset === "emergency" ? "border-red-300 bg-red-50 text-red-700" : "border-slate-300 text-slate-700"}`}
            onClick={() => {
              setTicketFilterStatus("all");
              setTicketFilterPriority("emergency");
              setTicketFilterAssignment("all");
              setTicketFilterVendorId("all");
              setTicketSortBy("createdAt");
              setTicketSortDir("desc");
              setTicketPage(1);
            }}
          >
            Emergency tickets
          </button>

          <button
            type="button"
            className={`rounded-full border px-3 py-1.5 text-xs font-medium ${activePreset === "unassigned" ? "border-amber-300 bg-amber-50 text-amber-700" : "border-slate-300 text-slate-700"}`}
            onClick={() => {
              setTicketFilterStatus("all");
              setTicketFilterPriority("all");
              setTicketFilterAssignment("unassigned");
              setTicketFilterVendorId("all");
              setTicketSortBy("createdAt");
              setTicketSortDir("desc");
              setTicketPage(1);
            }}
          >
            Unassigned tickets
          </button>

          <button
            type="button"
            className={`rounded-full border px-3 py-1.5 text-xs font-medium ${activePreset === "overdue" ? "border-cyan-300 bg-cyan-50 text-cyan-700" : "border-slate-300 text-slate-700"}`}
            onClick={() => {
              setInvoiceSortBy("dueDate");
              setInvoiceSortDir("asc");
              setInvoicePage(1);
            }}
          >
            Overdue invoices
          </button>

          <button
            type="button"
            className="rounded-full border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700"
            onClick={() => {
              setTicketFilterStatus("all");
              setTicketFilterPriority("all");
              setTicketFilterAssignment("all");
              setTicketFilterVendorId("all");
              setTicketSortBy("createdAt");
              setTicketSortDir("desc");
              setTicketPage(1);
              setInvoiceSortBy("createdAt");
              setInvoiceSortDir("desc");
              setInvoicePage(1);
            }}
          >
            Reset view
          </button>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold">Organization onboarding</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="Organization name"
            value={newOrgName}
            onChange={(event) => setNewOrgName(event.target.value)}
          />
          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="slug"
            value={newOrgSlug}
            onChange={(event) => setNewOrgSlug(event.target.value.toLowerCase())}
          />
          <button
            className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!canCreateOrganization}
            onClick={async () => {
              const response = await fetch("/api/v1/organizations", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ name: normalizedOrgName, slug: normalizedOrgSlug }),
              });
              const data = await parseApiJson(response);

              if (!response.ok) {
                setStatusMessage(data.error ?? "Unable to create organization");
                return;
              }

              const organizationName = getObjectValue(getObjectValue(data, "organization"), "name");
              setStatusMessage(
                `Organization created: ${typeof organizationName === "string" ? organizationName : "Success"}`
              );
              setNewOrgName("");
              setNewOrgSlug("");
              await loadOrganizations();
            }}
            type="button"
          >
            Create organization
          </button>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Organization button is enabled when name and slug are valid (slug: lowercase letters, numbers, hyphens).
        </p>

        <div className="mt-4">
          <label className="mb-2 block text-sm text-slate-700">Active organization</label>
          <select
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={selectedOrganizationId}
            onChange={(event) => setSelectedOrganizationId(event.target.value)}
          >
            <option value="">Select organization</option>
            {organizations.map((entry) => (
              <option key={entry.organization.id} value={entry.organization.id}>
                {entry.organization.name} ({entry.role})
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Properties and units</h2>
          {renderAccessBadges(canReadProperties, canWriteProperties)}
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="Property name"
            value={newPropertyName}
            onChange={(event) => setNewPropertyName(event.target.value)}
          />
          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="City"
            value={newPropertyCity}
            onChange={(event) => setNewPropertyCity(event.target.value)}
          />
          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="State"
            value={newPropertyState}
            onChange={(event) => setNewPropertyState(event.target.value)}
          />
          <button
            className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!canCreateProperty}
            onClick={async () => {
              if (!selectedOrganizationId) {
                setStatusMessage("Select an organization first");
                return;
              }

              const response = await fetch("/api/v1/properties", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                  organizationId: selectedOrganizationId,
                  name: newPropertyName,
                  addressLine1: "100 Main St",
                  city: newPropertyCity,
                  stateRegion: newPropertyState,
                  postalCode: "10000",
                  countryCode: "US",
                  totalUnits: 1,
                }),
              });

              const data = await parseApiJson(response);
              if (!response.ok) {
                setStatusMessage(data.error ?? "Unable to create property");
                return;
              }

              const propertyName = getObjectValue(getObjectValue(data, "property"), "name");
              setStatusMessage(`Property created: ${typeof propertyName === "string" ? propertyName : "Success"}`);
              setNewPropertyName("");
              setNewPropertyCity("");
              setNewPropertyState("");
              await loadProperties(selectedOrganizationId);
            }}
            type="button"
          >
            Create property
          </button>
        </div>
        {!selectedOrganizationId ? (
          <p className="mt-3 text-xs text-slate-500">Create/select an organization first to enable property and tenant actions.</p>
        ) : !canWriteProperties ? (
          <p className="mt-3 text-xs text-slate-500">Your current role cannot create or modify properties/units.</p>
        ) : null}

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={selectedPropertyId}
            onChange={(event) => setSelectedPropertyId(event.target.value)}
          >
            <option value="">Select property</option>
            {properties.map((property) => (
              <option key={property.id} value={property.id}>
                {property.name} - {property.city}, {property.stateRegion} ({property._count.units} units)
              </option>
            ))}
          </select>

          <div className="grid grid-cols-[1fr_auto] gap-2">
            <input
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              placeholder="Unit number"
              value={newUnitNumber}
              onChange={(event) => setNewUnitNumber(event.target.value)}
            />
            <button
              className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!canCreateUnit}
              onClick={async () => {
                if (!selectedPropertyId) {
                  setStatusMessage("Select a property first");
                  return;
                }

                const response = await fetch(`/api/v1/properties/${selectedPropertyId}/units`, {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ unitNumber: newUnitNumber }),
                });

                const data = await parseApiJson(response);
                if (!response.ok) {
                  setStatusMessage(data.error ?? "Unable to create unit");
                  return;
                }

                const unitNumber = getObjectValue(getObjectValue(data, "unit"), "unitNumber");
                setStatusMessage(`Unit created: ${typeof unitNumber === "string" ? unitNumber : "Success"}`);
                setNewUnitNumber("");
                await loadUnits(selectedPropertyId);
              }}
              type="button"
            >
              Add unit
            </button>
          </div>
        </div>

        <ul className="mt-4 space-y-2 text-sm text-slate-700">
          {units.map((unit) => (
            <li key={unit.id} className="rounded-lg border border-slate-200 px-3 py-2">
              Unit {unit.unitNumber} · status: {unit.status}
              {unit.bedrooms !== null ? ` · ${unit.bedrooms} bed` : ""}
              {unit.bathrooms !== null ? ` · ${unit.bathrooms} bath` : ""}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Tenants</h2>
          {renderAccessBadges(canReadTenants, canWriteTenants)}
        </div>
        {!selectedOrganizationId ? (
          <p className="mt-2 text-xs text-slate-500">Select an organization to add tenants.</p>
        ) : !canWriteTenants ? (
          <p className="mt-2 text-xs text-slate-500">Your current role cannot create tenants.</p>
        ) : null}
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="First name"
            value={newTenantFirstName}
            onChange={(event) => setNewTenantFirstName(event.target.value)}
          />
          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="Last name"
            value={newTenantLastName}
            onChange={(event) => setNewTenantLastName(event.target.value)}
          />
          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="Email"
            value={newTenantEmail}
            onChange={(event) => setNewTenantEmail(event.target.value)}
          />
          <button
            className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!canCreateTenant}
            onClick={async () => {
              if (!selectedOrganizationId) {
                setStatusMessage("Select an organization first");
                return;
              }

              const response = await fetch("/api/v1/tenants", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                  organizationId: selectedOrganizationId,
                  firstName: newTenantFirstName,
                  lastName: newTenantLastName,
                  email: newTenantEmail,
                }),
              });

              const data = await parseApiJson(response);
              if (!response.ok) {
                setStatusMessage(data.error ?? "Unable to create tenant");
                return;
              }

              const tenant = getObjectValue(data, "tenant");
              const firstName = getObjectValue(tenant, "firstName");
              const lastName = getObjectValue(tenant, "lastName");
              const tenantLabel = [firstName, lastName].filter((part) => typeof part === "string").join(" ").trim();
              setStatusMessage(`Tenant created: ${tenantLabel || "Success"}`);
              setNewTenantFirstName("");
              setNewTenantLastName("");
              setNewTenantEmail("");
              await loadTenants(selectedOrganizationId);
            }}
            type="button"
          >
            Add tenant
          </button>
        </div>

        <ul className="mt-4 space-y-2 text-sm text-slate-700">
          {tenants.map((tenant) => (
            <li key={tenant.id} className="rounded-lg border border-slate-200 px-3 py-2">
              {tenant.firstName} {tenant.lastName} · {tenant.email}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Vendors</h2>
          {renderAccessBadges(canReadVendors, canWriteVendors)}
        </div>
        <p className="mt-2 text-xs text-slate-500">Create and manage maintenance vendors for ticket assignment.</p>
        {selectedOrganizationId && !canWriteVendors ? (
          <p className="mt-2 text-xs text-slate-500">Your current role cannot create vendors.</p>
        ) : null}

        <div className="mt-4 grid gap-3 md:grid-cols-5">
          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="Vendor name"
            value={newVendorName}
            onChange={(event) => setNewVendorName(event.target.value)}
          />
          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="Email (optional)"
            value={newVendorEmail}
            onChange={(event) => setNewVendorEmail(event.target.value)}
          />
          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="Phone (optional)"
            value={newVendorPhone}
            onChange={(event) => setNewVendorPhone(event.target.value)}
          />
          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            placeholder="Specialty"
            value={newVendorSpecialty}
            onChange={(event) => setNewVendorSpecialty(event.target.value)}
          />
          <button
            className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!canCreateVendor}
            onClick={async () => {
              if (!selectedOrganizationId) {
                setStatusMessage("Select an organization first");
                return;
              }

              const response = await fetch("/api/v1/vendors", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                  organizationId: selectedOrganizationId,
                  name: newVendorName,
                  email: newVendorEmail || undefined,
                  phone: newVendorPhone || undefined,
                  specialty: newVendorSpecialty || undefined,
                }),
              });

              const data = await parseApiJson(response);
              if (!response.ok) {
                setStatusMessage(data.error ?? "Unable to create vendor");
                return;
              }

              const vendor = getObjectValue(data, "vendor");
              const vendorName = getObjectValue(vendor, "name");
              setStatusMessage(`Vendor created: ${typeof vendorName === "string" ? vendorName : "Success"}`);
              setNewVendorName("");
              setNewVendorEmail("");
              setNewVendorPhone("");
              setNewVendorSpecialty("");
              await loadVendors(selectedOrganizationId);
            }}
            type="button"
          >
            Add vendor
          </button>
        </div>

        <ul className="mt-4 space-y-2 text-sm text-slate-700">
          {vendors.map((vendor) => (
            <li key={vendor.id} className="rounded-lg border border-slate-200 px-3 py-2">
              {vendor.name}
              {vendor.specialty ? ` · ${vendor.specialty}` : ""}
              {vendor.email ? ` · ${vendor.email}` : ""}
              {vendor.phone ? ` · ${vendor.phone}` : ""}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">Maintenance tickets</h2>
            {renderAccessBadges(canReadTickets, canWriteTickets)}
          </div>
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={filteredTickets.length === 0}
            onClick={() => {
              const rows = filteredTickets.map((ticket) => [
                ticket.id,
                ticket.title,
                ticket.priority,
                ticket.status,
                ticket.unit.property.name,
                ticket.unit.unitNumber,
                ticket.tenant ? `${ticket.tenant.firstName} ${ticket.tenant.lastName}` : "",
                ticket.assignedVendor?.name ?? "",
                new Date(ticket.createdAt).toISOString(),
              ]);

              const dateTag = new Date().toISOString().slice(0, 10);
              downloadCsv(
                `tickets-page-${ticketPage}-${dateTag}.csv`,
                ["id", "title", "priority", "status", "property", "unit", "tenant", "assignedVendor", "createdAt"],
                rows
              );
            }}
          >
            Export CSV
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">Log property issues and track ticket status by unit and tenant.</p>
        {selectedOrganizationId && !canWriteTickets ? (
          <p className="mt-2 text-xs text-slate-500">Your current role cannot create or update tickets.</p>
        ) : selectedOrganizationId && canWriteTickets && !canWriteVendors ? (
          <p className="mt-2 text-xs text-slate-500">You can update ticket status, but vendor assignment requires vendor write permission.</p>
        ) : null}

        <div className="mt-4 grid gap-2 md:grid-cols-4">
          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={ticketSortBy}
            onChange={(event) => setTicketSortBy(event.target.value)}
          >
            <option value="createdAt">Sort: created at</option>
            <option value="priority">Sort: priority</option>
            <option value="status">Sort: status</option>
          </select>
          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={ticketSortDir}
            onChange={(event) => setTicketSortDir(event.target.value)}
          >
            <option value="desc">Order: desc</option>
            <option value="asc">Order: asc</option>
          </select>
          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={String(ticketPageSize)}
            onChange={(event) => setTicketPageSize(Number(event.target.value))}
          >
            <option value="5">Page size: 5</option>
            <option value="10">Page size: 10</option>
            <option value="20">Page size: 20</option>
          </select>
          <p className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600">
            {ticketTotal} ticket(s) total
          </p>
        </div>

        <div className="mt-4 grid gap-2 md:grid-cols-4">
          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={ticketFilterStatus}
            onChange={(event) => setTicketFilterStatus(event.target.value)}
          >
            <option value="all">All statuses</option>
            {TICKET_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={ticketFilterPriority}
            onChange={(event) => setTicketFilterPriority(event.target.value)}
          >
            <option value="all">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="emergency">Emergency</option>
          </select>

          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={ticketFilterAssignment}
            onChange={(event) => setTicketFilterAssignment(event.target.value)}
          >
            <option value="all">All assignments</option>
            <option value="assigned">Assigned only</option>
            <option value="unassigned">Unassigned only</option>
          </select>

          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={ticketFilterVendorId}
            onChange={(event) => setTicketFilterVendorId(event.target.value)}
          >
            <option value="all">All vendors</option>
            {vendors.map((vendor) => (
              <option key={vendor.id} value={vendor.id}>
                {vendor.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={selectedTicketUnitId}
            onChange={(event) => setSelectedTicketUnitId(event.target.value)}
          >
            <option value="">Select unit</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                Unit {unit.unitNumber}
              </option>
            ))}
          </select>

          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={selectedTicketTenantId}
            onChange={(event) => setSelectedTicketTenantId(event.target.value)}
          >
            <option value="">No tenant</option>
            {tenants.map((tenant) => (
              <option key={tenant.id} value={tenant.id}>
                {tenant.firstName} {tenant.lastName}
              </option>
            ))}
          </select>

          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={newTicketPriority}
            onChange={(event) => setNewTicketPriority(event.target.value)}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="emergency">Emergency</option>
          </select>

          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm md:col-span-2"
            placeholder="Ticket title"
            value={newTicketTitle}
            onChange={(event) => setNewTicketTitle(event.target.value)}
          />

          <button
            className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!canCreateTicket}
            onClick={async () => {
              if (!selectedOrganizationId) {
                setStatusMessage("Select an organization first");
                return;
              }

              const response = await fetch("/api/v1/tickets", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                  organizationId: selectedOrganizationId,
                  unitId: selectedTicketUnitId,
                  tenantId: selectedTicketTenantId || undefined,
                  title: newTicketTitle,
                  description: newTicketDescription,
                  priority: newTicketPriority,
                }),
              });

              const data = await parseApiJson(response);
              if (!response.ok) {
                setStatusMessage(data.error ?? "Unable to create ticket");
                return;
              }

              const createdTicket = getObjectValue(data, "ticket");
              const createdTitle = getObjectValue(createdTicket, "title");
              setStatusMessage(`Ticket created: ${typeof createdTitle === "string" ? createdTitle : "Success"}`);
              setNewTicketTitle("");
              setNewTicketDescription("");
              setNewTicketPriority("medium");
              await loadTickets(selectedOrganizationId);
            }}
            type="button"
          >
            Create ticket
          </button>

          <textarea
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm md:col-span-3"
            placeholder="Describe the issue"
            rows={3}
            value={newTicketDescription}
            onChange={(event) => setNewTicketDescription(event.target.value)}
          />
        </div>

        <ul className="mt-4 space-y-2 text-sm text-slate-700">
          {filteredTickets.map((ticket) => (
            <li key={ticket.id} className="rounded-lg border border-slate-200 px-3 py-2">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p>
                  {ticket.title} · {ticket.priority} · {ticket.status} · {ticket.unit.property.name} / Unit {ticket.unit.unitNumber}
                  {ticket.tenant ? ` · ${ticket.tenant.firstName} ${ticket.tenant.lastName}` : ""}
                  {ticket.assignedVendor ? ` · vendor: ${ticket.assignedVendor.name}` : ""}
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                    value={ticket.status}
                    disabled={updatingTicketIds.includes(ticket.id) || !canWriteTickets}
                    onChange={async (event) => {
                      const nextStatus = event.target.value;
                      setUpdatingTicketIds((current) => [...current, ticket.id]);
                      try {
                        const response = await fetch(`/api/v1/tickets/${ticket.id}/status`, {
                          method: "PATCH",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({ status: nextStatus }),
                        });
                        const data = await parseApiJson(response);

                        if (!response.ok) {
                          setStatusMessage(data.error ?? "Unable to update ticket status");
                          await loadTickets(selectedOrganizationId);
                          return;
                        }

                        setStatusMessage(`Ticket updated: ${ticket.title} -> ${nextStatus}`);
                        await loadTickets(selectedOrganizationId);
                      } finally {
                        setUpdatingTicketIds((current) => current.filter((id) => id !== ticket.id));
                      }
                    }}
                  >
                    {TICKET_STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>

                  <select
                    className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                    value={ticket.assignedVendor?.id ?? ""}
                    disabled={updatingTicketIds.includes(ticket.id) || !canWriteTickets || !canWriteVendors}
                    onChange={async (event) => {
                      const nextVendorId = event.target.value || null;
                      setUpdatingTicketIds((current) => [...current, ticket.id]);
                      try {
                        const response = await fetch(`/api/v1/tickets/${ticket.id}/assign-vendor`, {
                          method: "PATCH",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({ vendorId: nextVendorId }),
                        });
                        const data = await parseApiJson(response);

                        if (!response.ok) {
                          setStatusMessage(data.error ?? "Unable to assign vendor");
                          await loadTickets(selectedOrganizationId);
                          return;
                        }

                        const vendorName =
                          nextVendorId === null ? "None" : vendors.find((vendor) => vendor.id === nextVendorId)?.name ?? "Vendor";
                        setStatusMessage(`Ticket vendor updated: ${ticket.title} -> ${vendorName}`);
                        await loadTickets(selectedOrganizationId);
                      } finally {
                        setUpdatingTicketIds((current) => current.filter((id) => id !== ticket.id));
                      }
                    }}
                  >
                    <option value="">No vendor</option>
                    {vendors.map((vendor) => (
                      <option key={vendor.id} value={vendor.id}>
                        {vendor.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-3 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50"
            disabled={ticketPage <= 1}
            onClick={() => setTicketPage((current) => Math.max(1, current - 1))}
          >
            Previous
          </button>
          <p className="text-xs text-slate-600">Page {ticketPage} / {ticketPageCount}</p>
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-3 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50"
            disabled={ticketPage >= ticketPageCount}
            onClick={() => setTicketPage((current) => Math.min(ticketPageCount, current + 1))}
          >
            Next
          </button>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Leases</h2>
          {renderAccessBadges(canReadLeases, canWriteLeases)}
        </div>
        <p className="mt-2 text-xs text-slate-500">Select a property and tenant, then create an active lease for an available unit.</p>
        {selectedOrganizationId && !canWriteLeases ? (
          <p className="mt-2 text-xs text-slate-500">Your current role cannot create leases.</p>
        ) : null}

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={selectedLeaseUnitId}
            onChange={(event) => setSelectedLeaseUnitId(event.target.value)}
          >
            <option value="">Select unit</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>
                Unit {unit.unitNumber} ({unit.status})
              </option>
            ))}
          </select>

          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={selectedLeaseTenantId}
            onChange={(event) => setSelectedLeaseTenantId(event.target.value)}
          >
            <option value="">Select tenant</option>
            {tenants.map((tenant) => (
              <option key={tenant.id} value={tenant.id}>
                {tenant.firstName} {tenant.lastName}
              </option>
            ))}
          </select>

          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            type="number"
            min={1}
            max={28}
            placeholder="Due day"
            value={newLeaseDueDay}
            onChange={(event) => setNewLeaseDueDay(event.target.value)}
          />

          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            type="date"
            value={newLeaseStartDate}
            onChange={(event) => setNewLeaseStartDate(event.target.value)}
          />

          <input
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            type="date"
            value={newLeaseEndDate}
            onChange={(event) => setNewLeaseEndDate(event.target.value)}
          />

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <input
              className="min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              type="number"
              min={1}
              step="0.01"
              placeholder="Monthly rent"
              value={newLeaseRentAmount}
              onChange={(event) => setNewLeaseRentAmount(event.target.value)}
            />
            <button
              className="w-full rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              disabled={!canCreateLease}
              onClick={async () => {
                if (!selectedOrganizationId) {
                  setStatusMessage("Select an organization first");
                  return;
                }

                const response = await fetch("/api/v1/leases", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({
                    organizationId: selectedOrganizationId,
                    unitId: selectedLeaseUnitId,
                    tenantId: selectedLeaseTenantId,
                    startDate: newLeaseStartDate,
                    endDate: newLeaseEndDate,
                    rentAmount: rentAmountAsNumber,
                    dueDayOfMonth: dueDayAsNumber,
                    status: "active",
                  }),
                });

                const data = await parseApiJson(response);
                if (!response.ok) {
                  setStatusMessage(data.error ?? "Unable to create lease");
                  return;
                }

                const generatedInvoice = getObjectValue(data, "invoice");
                const generatedInvoiceId = getObjectValue(generatedInvoice, "id");
                setStatusMessage(
                  typeof generatedInvoiceId === "string"
                    ? `Lease created and invoice ${generatedInvoiceId.slice(0, 8)} generated`
                    : "Lease created"
                );
                await Promise.all([
                  loadLeases(selectedOrganizationId),
                  loadUnits(selectedPropertyId),
                  loadInvoices(selectedOrganizationId),
                ]);
              }}
              type="button"
            >
              Create lease
            </button>
          </div>
        </div>

        <ul className="mt-4 space-y-2 text-sm text-slate-700">
          {leases.map((lease) => (
            <li key={lease.id} className="rounded-lg border border-slate-200 px-3 py-2">
              {lease.tenant.firstName} {lease.tenant.lastName} · {lease.unit.property.name} / Unit {lease.unit.unitNumber} · $
              {lease.rentAmount} · due day {lease.dueDayOfMonth} · {lease.status}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">Invoices</h2>
            {renderAccessBadges(canReadInvoices, canWriteInvoices)}
          </div>
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={invoices.length === 0}
            onClick={() => {
              const rows = invoices.map((invoice) => [
                invoice.id,
                invoice.status,
                invoice.totalAmount,
                invoice.lease.tenant.firstName,
                invoice.lease.tenant.lastName,
                invoice.lease.unit.property.name,
                invoice.lease.unit.unitNumber,
                new Date(invoice.dueDate).toISOString().slice(0, 10),
                new Date(invoice.createdAt).toISOString(),
              ]);

              const dateTag = new Date().toISOString().slice(0, 10);
              downloadCsv(
                `invoices-page-${invoicePage}-${dateTag}.csv`,
                ["id", "status", "amount", "tenantFirstName", "tenantLastName", "property", "unit", "dueDate", "createdAt"],
                rows
              );
            }}
          >
            Export CSV
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">Invoices are automatically generated when an active lease is created.</p>
        {selectedOrganizationId && !canWriteInvoices ? (
          <p className="mt-2 text-xs text-slate-500">Your current role cannot record invoice payments.</p>
        ) : null}

        <div className="mt-4 grid gap-2 md:grid-cols-4">
          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={invoiceSortBy}
            onChange={(event) => setInvoiceSortBy(event.target.value)}
          >
            <option value="createdAt">Sort: created at</option>
            <option value="dueDate">Sort: due date</option>
            <option value="status">Sort: status</option>
            <option value="totalAmount">Sort: amount</option>
          </select>
          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={invoiceSortDir}
            onChange={(event) => setInvoiceSortDir(event.target.value)}
          >
            <option value="desc">Order: desc</option>
            <option value="asc">Order: asc</option>
          </select>
          <select
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            value={String(invoicePageSize)}
            onChange={(event) => setInvoicePageSize(Number(event.target.value))}
          >
            <option value="5">Page size: 5</option>
            <option value="10">Page size: 10</option>
            <option value="20">Page size: 20</option>
          </select>
          <p className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600">
            {invoiceTotal} invoice(s) total
          </p>
        </div>

        <ul className="mt-4 space-y-2 text-sm text-slate-700">
          {invoices.map((invoice) => (
            <li key={invoice.id} className="rounded-lg border border-slate-200 px-3 py-2">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p>
                  {invoice.lease.tenant.firstName} {invoice.lease.tenant.lastName} · {invoice.lease.unit.property.name} / Unit {invoice.lease.unit.unitNumber} · ${invoice.totalAmount} · due {new Date(invoice.dueDate).toLocaleDateString()} · {invoice.status}
                </p>
                <button
                  type="button"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={invoice.status === "paid" || payingInvoiceIds.includes(invoice.id) || !canWriteInvoices}
                  onClick={async () => {
                    setPayingInvoiceIds((current) => [...current, invoice.id]);
                    try {
                      const response = await fetch(`/api/v1/invoices/${invoice.id}/pay`, {
                        method: "POST",
                        headers: { "content-type": "application/json" },
                        body: JSON.stringify({}),
                      });
                      const data = await parseApiJson(response);

                      if (!response.ok) {
                        setStatusMessage(data.error ?? "Unable to record payment");
                        return;
                      }

                      setStatusMessage(`Payment recorded for invoice ${invoice.id.slice(0, 8)}`);
                      await Promise.all([loadInvoices(selectedOrganizationId), loadPayments(selectedOrganizationId)]);
                    } finally {
                      setPayingInvoiceIds((current) => current.filter((id) => id !== invoice.id));
                    }
                  }}
                >
                  {invoice.status === "paid" ? "Paid" : payingInvoiceIds.includes(invoice.id) ? "Recording..." : "Mark paid"}
                </button>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-3 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50"
            disabled={invoicePage <= 1}
            onClick={() => setInvoicePage((current) => Math.max(1, current - 1))}
          >
            Previous
          </button>
          <p className="text-xs text-slate-600">Page {invoicePage} / {invoicePageCount}</p>
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-3 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50"
            disabled={invoicePage >= invoicePageCount}
            onClick={() => setInvoicePage((current) => Math.min(invoicePageCount, current + 1))}
          >
            Next
          </button>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Payments</h2>
          {renderAccessBadges(canReadInvoices, canWriteInvoices)}
        </div>
        <p className="mt-2 text-xs text-slate-500">Latest payments and receivables aging across the selected organization.</p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 px-3 py-2">
            <p className="text-xs uppercase tracking-wide text-slate-500">Total billed</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">${paymentSummary.totalBilled.toFixed(2)}</p>
          </div>
          <div className="rounded-lg border border-slate-200 px-3 py-2">
            <p className="text-xs uppercase tracking-wide text-slate-500">Total paid</p>
            <p className="mt-1 text-sm font-semibold text-emerald-700">${paymentSummary.totalPaid.toFixed(2)}</p>
          </div>
          <div className="rounded-lg border border-slate-200 px-3 py-2">
            <p className="text-xs uppercase tracking-wide text-slate-500">Outstanding</p>
            <p className="mt-1 text-sm font-semibold text-amber-700">${paymentSummary.totalOutstanding.toFixed(2)}</p>
          </div>
        </div>

        <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-5">
          <p className="rounded-md bg-slate-50 px-2 py-1">Current: ${paymentSummary.aging.current.toFixed(2)}</p>
          <p className="rounded-md bg-slate-50 px-2 py-1">1-30: ${paymentSummary.aging.oneToThirty.toFixed(2)}</p>
          <p className="rounded-md bg-slate-50 px-2 py-1">31-60: ${paymentSummary.aging.thirtyOneToSixty.toFixed(2)}</p>
          <p className="rounded-md bg-slate-50 px-2 py-1">61-90: ${paymentSummary.aging.sixtyOneToNinety.toFixed(2)}</p>
          <p className="rounded-md bg-slate-50 px-2 py-1">90+: ${paymentSummary.aging.overNinety.toFixed(2)}</p>
        </div>

        <ul className="mt-4 space-y-2 text-sm text-slate-700">
          {payments.map((payment) => (
            <li key={payment.id} className="rounded-lg border border-slate-200 px-3 py-2">
              ${payment.amount} · {payment.invoice.lease.tenant.firstName} {payment.invoice.lease.tenant.lastName} · {payment.invoice.lease.unit.property.name} / Unit {payment.invoice.lease.unit.unitNumber} · paid {new Date(payment.paidAt ?? payment.createdAt).toLocaleDateString()}
            </li>
          ))}
        </ul>
      </section>

      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <p className="mb-3 text-sm text-slate-600">
          Last webhook event: {webhookStatus.lastEventType ?? "none yet"}
          {webhookStatus.lastEventAt ? ` at ${new Date(webhookStatus.lastEventAt).toLocaleTimeString()}` : ""}
          {webhookStatus.lastEventType ? ` (${webhookStatus.lastHandled ? "handled" : "ignored"})` : ""}
        </p>
        <button
          type="button"
          className="rounded-full bg-slate-900 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-slate-700"
          onClick={async () => {
            const response = await fetch("/api/payments/checkout-session", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ amount: 2500, currency: "usd" }),
            });

            const data = await parseApiJson(response);

            if (data.url) {
              window.location.href = data.url as string;
              return;
            }

            window.alert(data.error ?? "Unable to create checkout session");
          }}
        >
          Create Stripe Test Checkout Session
        </button>
      </div>

      {statusMessage ? (
        <p className="rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-2 text-sm text-cyan-900">{statusMessage}</p>
      ) : null}
    </main>
  );
}
