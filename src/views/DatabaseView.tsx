import React, { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { BlueprintPlate } from "../components/BlueprintIllustrations";
import type { CopySet } from "../i18n/translations";
import type { Language, LedgerEntry, Order, Shop, User } from "../types";

interface DatabaseViewProps {
  copy: CopySet;
  language: Language;
  shop: Shop;
  users: User[];
  orders: Order[];
  ledger: LedgerEntry[];
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

function escapeSql(val: unknown): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  return `'${String(val).replace(/'/g, "''")}'`;
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const DatabaseView: React.FC<DatabaseViewProps> = ({
  copy,
  language,
  shop,
  users,
  orders,
  ledger,
}) => {
  const [section, setSection] = useState<
    "orders" | "directory" | "transactions" | "exportView"
  >("orders");
  const [previewFormat, setPreviewFormat] = useState<"json" | "sql" | "csv">(
    "json"
  );

  // Strict Shop Isolation: only records belonging to THIS owner's shop
  const shopUsers = useMemo(
    () => users.filter((u) => u.shop_id === shop.id),
    [users, shop.id]
  );
  const customers = shopUsers.filter((u) => u.role === "customer");
  const staff = shopUsers.filter((u) => u.role === "staff");
  const shopOrders = useMemo(
    () => orders.filter((o) => o.shop_id === shop.id),
    [orders, shop.id]
  );
  const shopLedger = useMemo(
    () => ledger.filter((l) => l.shop_id === shop.id),
    [ledger, shop.id]
  );

  const shopSlug = shop.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const jsonPayload = useMemo(
    () =>
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          shop,
          users: shopUsers,
          orders: shopOrders,
          ledger: shopLedger,
        },
        null,
        2
      ),
    [shop, shopUsers, shopOrders, shopLedger]
  );

  const csvPayload = useMemo(() => {
    const lines: string[] = [];
    lines.push(
      [
        "RECORD_TYPE",
        "ID",
        "SHOP_ID",
        "NAME_OR_CUSTOMER",
        "PHONE_OR_ITEM",
        "ROLE_OR_STATUS",
        "LANGUAGE_OR_PROMISED_MIN",
        "TAKEN_MIN",
        "ON_TIME",
        "TIMESTAMP",
      ].join(",")
    );

    for (const u of shopUsers) {
      lines.push(
        [
          "USER",
          u.id,
          u.shop_id,
          u.name,
          u.phone,
          u.role,
          u.language,
          "",
          "",
          "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }

    for (const o of shopOrders) {
      lines.push(
        [
          "ORDER",
          o.receipt_number || o.id,
          o.shop_id,
          o.customer_name,
          o.text_en,
          o.status,
          o.minutes ?? "",
          o.amount ?? "",
          o.status === "DONE",
          o.created_at,
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }

    for (const l of shopLedger) {
      lines.push(
        [
          "LEDGER",
          l.receipt_number || l.order_id,
          l.shop_id,
          l.customer_name,
          l.item_summary,
          "DONE",
          l.minutes_promised,
          l.minutes_taken,
          l.on_time,
          l.logged_at,
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }

    return lines.join("\n");
  }, [shopUsers, shopOrders, shopLedger]);

  const sqlPayload = useMemo(() => {
    const stmt: string[] = [];
    stmt.push(`-- ECHOX Shop Database Export (${shop.name})`);
    stmt.push(
      `CREATE TABLE IF NOT EXISTS shops (id TEXT PRIMARY KEY, name TEXT, type TEXT, keyword TEXT);`
    );
    stmt.push(
      `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT, phone TEXT, role TEXT, language TEXT, shop_id TEXT);`
    );
    stmt.push(
      `CREATE TABLE IF NOT EXISTS orders (receipt_number TEXT PRIMARY KEY, shop_id TEXT, customer_id TEXT, customer_name TEXT, spoken_language TEXT, text_en TEXT, text_ta TEXT, status TEXT, minutes INTEGER, amount NUMERIC, created_at TEXT);`
    );
    stmt.push(
      `CREATE TABLE IF NOT EXISTS ledger_entries (receipt_number TEXT PRIMARY KEY, shop_id TEXT, customer_name TEXT, item_summary TEXT, minutes_promised INTEGER, minutes_taken INTEGER, amount NUMERIC, logged_at TEXT);`
    );
    stmt.push("");
    stmt.push(
      `INSERT INTO shops VALUES (${escapeSql(shop.id)}, ${escapeSql(
        shop.name
      )}, ${escapeSql(shop.type)}, ${escapeSql(shop.keyword ?? null)});`
    );
    for (const u of shopUsers) {
      stmt.push(
        `INSERT INTO users VALUES (${escapeSql(u.id)}, ${escapeSql(
          u.name
        )}, ${escapeSql(u.phone)}, ${escapeSql(u.role)}, ${escapeSql(
          u.language
        )}, ${escapeSql(u.shop_id)});`
      );
    }
    for (const o of shopOrders) {
      stmt.push(
        `INSERT INTO orders VALUES (${escapeSql(
          o.receipt_number || o.id
        )}, ${escapeSql(o.shop_id)}, ${escapeSql(o.customer_id)}, ${escapeSql(
          o.customer_name
        )}, ${escapeSql(o.spoken_language)}, ${escapeSql(
          o.text_en
        )}, ${escapeSql(o.text_ta)}, ${escapeSql(o.status)}, ${escapeSql(
          o.minutes
        )}, ${escapeSql(o.amount)}, ${escapeSql(o.created_at)});`
      );
    }
    for (const l of shopLedger) {
      stmt.push(
        `INSERT INTO ledger_entries VALUES (${escapeSql(
          l.receipt_number || l.order_id
        )}, ${escapeSql(l.shop_id)}, ${escapeSql(
          l.customer_name
        )}, ${escapeSql(l.item_summary)}, ${escapeSql(
          l.minutes_promised
        )}, ${escapeSql(l.minutes_taken)}, ${escapeSql(l.amount)}, ${escapeSql(
          l.logged_at
        )});`
      );
    }
    return stmt.join("\n");
  }, [shop, shopUsers, shopOrders, shopLedger]);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-10 border-b border-[#102359]/18">
        <div className="lg:col-span-6 flex flex-col justify-between gap-4">
          <div>
            <p className="font-mono-tech text-xs tracking-widest uppercase text-[#4C5D8A]">
              {copy.database.kicker}
            </p>
            <h1 className="mt-3 font-display text-5xl sm:text-6xl font-extrabold uppercase tracking-tight leading-[0.95] text-[#102359] [text-wrap:balance]">
              {copy.database.heroHeadline}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#1E3882] max-w-prose">
              {copy.database.heroDeck}
            </p>
          </div>

          <div className="p-4 bg-[#102359] text-[#F3EFE2] font-mono-tech text-xs">
            {copy.database.isolationNotice}:{" "}
            <span className="text-[#C49A45] font-semibold">
              {shop.name} ({copy.shopTypes[shop.type]}
              {shop.keyword ? ` · ${shop.keyword}` : ""})
            </span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <BlueprintPlate
            tab="database"
            slotId="SLOT-DB-01"
            sizeHint="1080×680px"
            caption="Isolated shop database cylinders for customers, orders & ledger"
            figLabel="FIG. 04"
          />
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: copy.database.counts.customers, val: customers.length },
          { label: copy.database.counts.staff, val: staff.length },
          { label: copy.database.counts.orders, val: shopOrders.length },
          {
            label: copy.database.counts.transactions,
            val: shopOrders.filter((o) => o.status === "DONE").length,
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-[#FAF7EE] border border-[#102359]/22 p-4"
          >
            <span className="block font-mono-tech text-xs text-[#4C5D8A]">
              {kpi.label}
            </span>
            <span className="mt-1 block font-display text-4xl font-extrabold text-[#102359] tabular-nums">
              {kpi.val}
            </span>
          </div>
        ))}
      </div>

      {/* Section Tabs + Export Buttons */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 bg-[#FAF7EE] p-1 border border-[#102359]/20">
          {(["orders", "directory", "transactions", "exportView"] as const).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => setSection(key)}
                className={`px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  section === key
                    ? "bg-[#102359] text-[#F3EFE2]"
                    : "text-[#102359] hover:bg-[#EAE4D3]"
                }`}
              >
                {copy.database.sections[key]}
              </button>
            )
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadFile(
                jsonPayload,
                `${shopSlug}-database.json`,
                "application/json"
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#102359] text-[#F3EFE2] hover:bg-[#1E3882]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{copy.database.exports.jsonBtn}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadFile(
                "\uFEFF" + csvPayload,
                `${shopSlug}-database.csv`,
                "text/csv;charset=utf-8;"
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#102359]/30 text-[#102359] bg-[#FAF7EE] hover:bg-[#EAE4D3]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{copy.database.exports.excelBtn}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadFile(
                sqlPayload,
                `${shopSlug}-database.sql`,
                "application/sql"
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#102359]/30 text-[#102359] bg-[#FAF7EE] hover:bg-[#EAE4D3]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{copy.database.exports.sqlBtn}</span>
          </button>
        </div>
      </div>

      {/* Section 1: Orders Table */}
      {section === "orders" && (
        <div className="mt-5 overflow-x-auto bg-[#FAF7EE] border border-[#102359]/22">
          {shopOrders.length === 0 ? (
            <p className="p-6 text-sm text-[#4C5D8A]">
              {copy.database.emptyRows}
            </p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#102359]/25 bg-[#EAE4D3]/60">
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359]">
                    {copy.database.cols.id}
                  </th>
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359]">
                    {copy.database.cols.customer}
                  </th>
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359]">
                    {copy.database.cols.summary}
                  </th>
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359]">
                    {copy.database.cols.status}
                  </th>
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359] text-right">
                    {copy.database.cols.promised}
                  </th>
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359] text-right">
                    {copy.database.cols.amount}
                  </th>
                </tr>
              </thead>
              <tbody>
                {shopOrders.map((o) => (
                  <tr
                    key={o.id}
                    className="border-b border-[#102359]/12 last:border-b-0"
                  >
                    <td className="py-3 px-4 font-mono-tech text-xs font-semibold text-[#102359]">
                      {o.receipt_number || o.id}
                    </td>
                    <td className="py-3 px-4 text-sm text-[#102359]">
                      {o.customer_name}
                    </td>
                    <td className="py-3 px-4 text-sm text-[#1E3882]">
                      {language === "ta" ? o.text_ta : o.text_en}
                    </td>
                    <td className="py-3 px-4 font-mono-tech text-xs text-[#102359]">
                      {copy.statuses[o.status]}
                    </td>
                    <td className="py-3 px-4 font-mono-tech text-sm text-right tabular-nums text-[#102359]">
                      {o.minutes !== null
                        ? `${o.minutes} ${copy.desk.minSuffix}`
                        : "—"}
                    </td>
                    <td className="py-3 px-4 font-mono-tech text-sm text-right tabular-nums text-[#102359]">
                      {o.amount !== null ? `₹${o.amount}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Section 2: Customers & Staff Directory */}
      {section === "directory" && (
        <div className="mt-5 overflow-x-auto bg-[#FAF7EE] border border-[#102359]/22">
          {shopUsers.length === 0 ? (
            <p className="p-6 text-sm text-[#4C5D8A]">
              {copy.database.emptyRows}
            </p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#102359]/25 bg-[#EAE4D3]/60">
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359]">
                    {copy.database.cols.name}
                  </th>
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359]">
                    {copy.database.cols.phone}
                  </th>
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359]">
                    {copy.database.cols.role}
                  </th>
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359]">
                    {copy.database.cols.language}
                  </th>
                </tr>
              </thead>
              <tbody>
                {shopUsers.map((u) => (
                  <tr
                    key={u.id}
                    className="border-b border-[#102359]/12 last:border-b-0"
                  >
                    <td className="py-3 px-4 text-sm font-semibold text-[#102359]">
                      {u.name}
                    </td>
                    <td className="py-3 px-4 font-mono-tech text-xs text-[#4C5D8A]">
                      {u.phone}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#102359]">
                      {copy.roles[u.role]}
                    </td>
                    <td className="py-3 px-4 font-mono-tech text-xs uppercase text-[#4C5D8A]">
                      {u.language}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Section 3: Ledger Transactions */}
      {section === "transactions" && (
        <div className="mt-5 overflow-x-auto bg-[#FAF7EE] border border-[#102359]/22">
          {shopLedger.length === 0 ? (
            <p className="p-6 text-sm text-[#4C5D8A]">
              {copy.database.emptyRows}
            </p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#102359]/25 bg-[#EAE4D3]/60">
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359]">
                    {copy.database.cols.id}
                  </th>
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359]">
                    {copy.database.cols.customer}
                  </th>
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359]">
                    {copy.database.cols.summary}
                  </th>
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359] text-right">
                    {copy.database.cols.promised}
                  </th>
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359] text-right">
                    {copy.database.cols.taken}
                  </th>
                  <th className="py-3 px-4 font-mono-tech text-xs uppercase text-[#102359]">
                    {copy.database.cols.verdict}
                  </th>
                </tr>
              </thead>
              <tbody>
                {shopLedger.map((entry) => (
                  <tr
                    key={entry.order_id}
                    className="border-b border-[#102359]/12 last:border-b-0"
                  >
                    <td className="py-3 px-4 font-mono-tech text-xs font-semibold text-[#102359]">
                      {entry.receipt_number || entry.order_id}
                    </td>
                    <td className="py-3 px-4 text-sm text-[#102359]">
                      {entry.customer_name}
                    </td>
                    <td className="py-3 px-4 text-sm text-[#1E3882]">
                      {entry.item_summary}
                    </td>
                    <td className="py-3 px-4 font-mono-tech text-sm text-right tabular-nums text-[#102359]">
                      {entry.minutes_promised} {copy.desk.minSuffix}
                    </td>
                    <td className="py-3 px-4 font-mono-tech text-sm text-right tabular-nums text-[#102359]">
                      {entry.minutes_taken} {copy.desk.minSuffix}
                    </td>
                    <td className="py-3 px-4 font-mono-tech text-xs font-semibold text-[#14532D]">
                      {entry.amount !== null ? `₹${entry.amount}` : copy.statuses.DONE}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Section 4: Raw JSON / SQL / Excel Preview */}
      {section === "exportView" && (
        <div className="mt-5 bg-[#FAF7EE] border border-[#102359]/22 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono-tech text-xs uppercase text-[#4C5D8A]">
              {copy.database.exports.previewFormatLabel}
            </span>
            <div className="flex items-center gap-1 bg-[#F3EFE2] p-1 border border-[#102359]/20">
              {(["json", "csv", "sql"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setPreviewFormat(fmt)}
                  className={`px-3 py-1 text-xs font-mono-tech uppercase font-semibold ${
                    previewFormat === fmt
                      ? "bg-[#102359] text-[#F3EFE2]"
                      : "text-[#102359]"
                  }`}
                >
                  {fmt === "csv" ? "EXCEL (CSV)" : fmt}
                </button>
              ))}
            </div>
          </div>

          <pre className="p-4 bg-[#102359] text-[#F3EFE2] text-xs font-mono-tech overflow-x-auto max-h-96 leading-relaxed">
            {previewFormat === "json"
              ? jsonPayload
              : previewFormat === "csv"
              ? csvPayload
              : sqlPayload}
          </pre>
        </div>
      )}
    </section>
  );
};
