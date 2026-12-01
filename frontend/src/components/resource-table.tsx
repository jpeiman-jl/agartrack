import Link from "next/link";

export interface Column<T> {
  key: string;
  label: string;
  render: (row: T) => React.ReactNode;
}

export function ResourceTable<T extends { id: string }>({
  rows,
  columns,
  detailHref
}: {
  rows: T[];
  columns: Column<T>[];
  detailHref?: (row: T) => string;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
          <tr>{columns.map((column) => <th className="px-4 py-3 font-semibold" key={column.key}>{column.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {rows.map((row) => (
            <tr className="hover:bg-stone-50" key={row.id}>
              {columns.map((column, index) => (
                <td className="px-4 py-3" key={column.key}>
                  {index === 0 && detailHref ? <Link className="font-semibold text-forest hover:underline" href={detailHref(row)}>{column.render(row)}</Link> : column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
