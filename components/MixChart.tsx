"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { money } from "@/lib/utils";

/** Horizontal bars, one per row. Height follows the number of rows so a short list stays compact. */
export function MixChart({ data, label = "Sales (ZMW)" }: { data: { name: string; value: number }[]; label?: string }) {
  const height = Math.max(140, Math.min(320, 56 + data.length * 34));
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 24, right: 12 }}>
          <CartesianGrid stroke="#12211f14" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 12 }} />
          <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} />
          <Tooltip formatter={(value) => [money(Number(value), "ZMW"), label]} />
          <Bar dataKey="value" fill="#16554c" radius={[0, 8, 8, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
