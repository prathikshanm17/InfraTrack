"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";

export interface CitizenUserRow {
  id: string;
  full_name: string;
  phone: string | null;
  role: string;
  created_at: string;
  feedbackCount: number;
}

interface UsersTableProps {
  users: CitizenUserRow[];
}

export function UsersTable({ users }: UsersTableProps) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.full_name.toLowerCase().includes(q) ||
        (u.phone ?? "").toLowerCase().includes(q)
    );
  }, [users, search]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-brand-navy">
            Registered Citizens ({filtered.length})
          </h2>
          <p className="text-xs text-slate-500">
            Read-only directory. Admin roles can only be modified directly in
            the database.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor="admin-users-search" className="sr-only">
            Search citizens
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="admin-users-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or phone..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500">
          No citizen profiles found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Full Name</th>
                <th className="px-4 py-3 font-semibold">Phone</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold text-center">
                  Feedback Submitted
                </th>
                <th className="px-4 py-3 font-semibold">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((user) => (
                <tr key={user.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-brand-navy">
                    {user.full_name}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {user.phone ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-block rounded-full bg-brand-tint px-2.5 py-0.5 text-xs font-semibold capitalize text-brand-navy">
                      {user.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center font-bold text-brand-blue">
                    {user.feedbackCount}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">
                    {new Intl.DateTimeFormat("en-US", {
                      dateStyle: "medium",
                    }).format(new Date(user.created_at))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
