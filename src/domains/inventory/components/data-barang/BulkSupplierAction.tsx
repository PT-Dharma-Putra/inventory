"use client";

import { Truck } from "lucide-react";
import type { ItemListRow } from "@/domains/inventory/types";
import { useBulkSupplierAction, type SupplierMappingResult } from "./useBulkSupplierAction";
import { Button } from '@/components/ui/button';

export type { SupplierMappingResult };


// Tombol Edit Supplier untuk layar yang tidak memakai menu aksi massal.
// Hasil dikembalikan ke layar supaya bisa ditampilkan lengkap dan barang yang gagal tetap tercentang.
export default function BulkSupplierAction({
  selected,
  suppliers,
  canAssignSupplier,
  onFinished,
}: {
  selected: Map<number, ItemListRow>;
  suppliers: { id: number; name: string }[];
  canAssignSupplier: boolean;
  onFinished: (result: SupplierMappingResult) => void;
}) {
  const action = useBulkSupplierAction({ selected, suppliers, canAssignSupplier, onFinished });
  if (!action.allowed) return null;

  return (
    <>
      <Button type="button" onClick={action.open} disabled={selected.size === 0} variant="outline">
        <Truck className="w-4 h-4" />
        {`Edit Supplier (${selected.size})`}
      </Button>
      {action.modal}
    </>
  );
}
