"use client";

import { useCallback, useEffect, useState } from "react";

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

type ApiJson = {
  error?: string;
  [key: string]: unknown;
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

export default function Home() {
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<string>("");
  const [properties, setProperties] = useState<PropertySummary[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>("");
  const [units, setUnits] = useState<UnitSummary[]>([]);
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [leases, setLeases] = useState<LeaseSummary[]>([]);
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

  const normalizedOrgName = newOrgName.trim();
  const normalizedOrgSlug = newOrgSlug.trim();
  const canCreateOrganization =
    normalizedOrgName.length >= 2 && /^[a-z0-9-]{2,60}$/.test(normalizedOrgSlug);

  const canCreateProperty =
    Boolean(selectedOrganizationId) &&
    newPropertyName.trim().length >= 2 &&
    newPropertyCity.trim().length >= 2 &&
    newPropertyState.trim().length >= 2;

  const canCreateUnit = Boolean(selectedPropertyId) && newUnitNumber.trim().length > 0;

  const canCreateTenant =
    Boolean(selectedOrganizationId) &&
    newTenantFirstName.trim().length > 0 &&
    newTenantLastName.trim().length > 0 &&
    newTenantEmail.includes("@");

  const selectedLeaseUnit = units.find((unit) => unit.id === selectedLeaseUnitId);
  const rentAmountAsNumber = Number(newLeaseRentAmount);
  const dueDayAsNumber = Number(newLeaseDueDay);
  const canCreateLease =
    Boolean(selectedOrganizationId) &&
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

  /* eslint-disable react-hooks/set-state-in-effect */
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
    void loadLeases(selectedOrganizationId);
  }, [loadLeases, selectedOrganizationId]);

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
        <h2 className="text-lg font-semibold">Properties and units</h2>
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
        <h2 className="text-lg font-semibold">Tenants</h2>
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
        <h2 className="text-lg font-semibold">Leases</h2>
        <p className="mt-2 text-xs text-slate-500">Select a property and tenant, then create an active lease for an available unit.</p>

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

                setStatusMessage("Lease created and unit marked occupied");
                await Promise.all([loadLeases(selectedOrganizationId), loadUnits(selectedPropertyId)]);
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
