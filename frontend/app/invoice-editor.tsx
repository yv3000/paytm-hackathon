"use client";
type Row = Record<string, any>;
const rupees = (p: number) =>
  `${Math.floor(p / 100)}.${String(p % 100).padStart(2, "0")}`;
function MoneyField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <label className="formfield">
      {label} (₹)
      <input
        type="number"
        min="0"
        step="0.01"
        value={rupees(value)}
        onChange={(e) => {
          const [r, p = ""] = e.target.value.split(".");
          onChange(Number(r || 0) * 100 + Number(p.slice(0, 2).padEnd(2, "0")));
        }}
      />
    </label>
  );
}
export default function InvoiceEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (s: string) => void;
}) {
  const data = JSON.parse(value) as Row;
  const patch = (key: string, val: unknown) =>
    onChange(JSON.stringify({ ...data, [key]: val }));
  const itemPatch = (index: number, key: string, val: unknown) =>
    patch(
      "line_items",
      data.line_items.map((i: Row, n: number) =>
        n === index ? { ...i, [key]: val } : i,
      ),
    );
  return (
    <div className="stack">
      <div className="notice">
        Manual entry · Check the fields against your invoice. These values are
        not extracted by AI.
      </div>
      <div className="formgrid">
        {[
          ["invoice_number", "Invoice number"],
          ["invoice_date", "Invoice date"],
          ["due_date", "Due date"],
          ["distributor_name", "Distributor name"],
          ["distributor_gstin", "Distributor GSTIN"],
          ["merchant_name", "Merchant name"],
          ["merchant_gstin", "Merchant GSTIN"],
        ].map(([key, label]) => (
          <label className="formfield" key={key}>
            {label}
            <input
              type={key.includes("date") ? "date" : "text"}
              value={data[key]}
              onChange={(e) => patch(key, e.target.value)}
            />
          </label>
        ))}
      </div>
      {data.line_items.map((item: Row, n: number) => (
        <div className="card" key={n}>
          <div className="row">
            <h3>Line item {n + 1}</h3>
            <button
              className="linkbtn"
              disabled={data.line_items.length === 1}
              onClick={() =>
                patch(
                  "line_items",
                  data.line_items.filter((_: Row, j: number) => j !== n),
                )
              }
            >
              Remove
            </button>
          </div>
          <div className="formgrid">
            <label className="formfield">
              Item name
              <input
                value={item.name}
                onChange={(e) => itemPatch(n, "name", e.target.value)}
              />
            </label>
            <label className="formfield">
              Quantity
              <input
                type="number"
                min="1"
                step="1"
                value={item.qty}
                onChange={(e) => itemPatch(n, "qty", Number(e.target.value))}
              />
            </label>
            <MoneyField
              label="Unit price"
              value={item.unit_price_paise}
              onChange={(v) => itemPatch(n, "unit_price_paise", v)}
            />
            <MoneyField
              label="Line amount before tax"
              value={item.amount_paise}
              onChange={(v) => itemPatch(n, "amount_paise", v)}
            />
            <label className="formfield">
              Tax rate (%)
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={item.tax_pct}
                onChange={(e) =>
                  itemPatch(n, "tax_pct", Number(e.target.value))
                }
              />
            </label>
            <MoneyField
              label="Line tax"
              value={item.tax_paise}
              onChange={(v) => itemPatch(n, "tax_paise", v)}
            />
          </div>
        </div>
      ))}
      <button
        className="button secondary"
        onClick={() =>
          patch("line_items", [
            ...data.line_items,
            {
              name: "",
              qty: 1,
              unit_price_paise: 0,
              amount_paise: 0,
              tax_paise: 0,
              tax_pct: 0,
            },
          ])
        }
      >
        Add line item
      </button>
      <div className="formgrid">
        {[
          ["subtotal_paise", "Subtotal"],
          ["tax_paise", "Total tax"],
          ["grand_total_paise", "Grand total"],
        ].map(([k, label]) => (
          <MoneyField
            key={k}
            label={label}
            value={data[k]}
            onChange={(v) => patch(k, v)}
          />
        ))}
      </div>
    </div>
  );
}
