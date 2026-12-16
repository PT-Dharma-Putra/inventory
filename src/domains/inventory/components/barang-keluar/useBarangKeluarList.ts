import { useEffect, useMemo, useState } from "react";
import { exportOutboundReport, listOutbound } from "@/domains/inventory/api";
import { displayDate, toDateRange } from "@/domains/inventory/date";
import type { OutboundRow } from "@/domains/inventory/types";
import { useSort } from "@/shared/components/SortableTh";
import { ApiError } from "@/shared/lib/api-client";
import { useApiData } from "@/shared/lib/use-api-data";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { fetchAllPagesResult } from "@/shared/lib/fetch-all";
import { exportToExcel } from "@/shared/lib/export-excel";
import { useSelection } from "@/shared/lib/use-selection";
import { cetakTransaksi } from "./cetak";
import { filterBarangKeluar } from "./search";

// Daftar transaksi: cari, filter tanggal, urut, pilihan baris, cetak, dan ekspor.
// Semua baris terfilter dimuat dan dirender dalam satu tabel scroll.
export function useBarangKeluarList({ setActionError }: { setActionError: (message: string) => void }) {
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery);
  const { sort, toggle, params: sortParams } = useSort();
  const [showFilter, setShowFilter] = useState(false);
  const [filterDay, setFilterDay] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterYear, setFilterYear] = useState("");
  const dateRange = toDateRange(filterDay, filterMonth, filterYear);

  const filterKey = JSON.stringify([filterDay, filterMonth, filterYear, sortParams]);
  const { data: result, loading, error, reload } = useApiData(
    () =>
      fetchAllPagesResult((page, pageSize) =>
        listOutbound({
          page,
          pageSize,
          ...dateRange,
          ...sortParams,
        }),
      ),
    `${filterKey}|all`,
    "Gagal memuat data barang keluar.",
  );
  const rows = useMemo(() => filterBarangKeluar(result?.rows ?? [], debouncedSearch), [result, debouncedSearch]);
  const total = rows.length;

  // Persetujuan superadmin masuk saat tab kembali aktif, atau lewat polling selama ada pengajuan menunggu.
  const hasPendingEdit = result?.rows.some((row) => row.editRequest?.status === "PENDING") ?? false;
  useEffect(() => {
    const refresh = () => reload();
    window.addEventListener("focus", refresh);
    const timer = hasPendingEdit ? setInterval(refresh, 15_000) : undefined;
    return () => {
      window.removeEventListener("focus", refresh);
      if (timer) clearInterval(timer);
    };
  }, [hasPendingEdit, reload]);

  // Pilihan bertahan lintas pencarian/filter/urutan; hilang saat layar ditutup.
  const selection = useSelection<OutboundRow>();
  const allChecked = selection.allSelected(rows);
  const toggleSelected = selection.toggle;
  const toggleAllSelected = () => selection.toggleMany(rows);

  const [printing, setPrinting] = useState(false);
  const printSelected = async () => {
    if (printing) return;
    // Tanpa pilihan: cetak seluruh transaksi terfilter, bukan hanya yang tampak.
    const transactions = selection.size > 0 ? selection.rows : rows;
    if (transactions.length === 0) return;
    setPrinting(true);
    setActionError("");
    try {
      await cetakTransaksi(transactions);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal menyiapkan dokumen cetak.");
    } finally {
      setPrinting(false);
    }
  };

  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const handleDownload = async () => {
    setDownloading(true);
    setDownloadError("");
    try {
      if (searchQuery.trim()) {
        await exportToExcel({
          filename: "rekap-barang-keluar.xlsx",
          sheetName: "Barang Keluar",
          headers: ["No", "No. Transaksi", "Tanggal", "SPK", "Nama Produk/Proyek", "Informasi Barang", "Lokasi", "Asal Gudang", "Tujuan / Penerima", "Pengambil", "Jumlah", "Catatan"],
          rows: filterBarangKeluar(result?.rows ?? [], searchQuery).flatMap((trx, index) =>
            trx.lines.map((line) => [
              index + 1, trx.noTransaksi ?? trx.id, displayDate(trx.date), trx.spk, trx.itemName,
              line.itemCode ? `${line.itemCode} - ${line.itemName}` : line.itemName,
              line.locationCode ?? "", trx.warehouseType, `${trx.recipientType} - ${trx.clientName}`,
              line.pic, line.qty, trx.notes ?? "",
            ]),
          ),
        });
      } else await exportOutboundReport({ ...dateRange });
    } catch (err) {
      setDownloadError(err instanceof ApiError || err instanceof Error ? err.message : "Gagal mengunduh data barang keluar.");
    } finally {
      setDownloading(false);
    }
  };

  const resetDateFilter = () => {
    setFilterDay("");
    setFilterMonth("");
    setFilterYear("");
  };

  return {
    searchQuery, setSearchQuery,
    sort, toggle,
    showFilter, setShowFilter,
    rows, total, loading, error, reload,
    filterDay, setFilterDay, filterMonth, setFilterMonth, filterYear, setFilterYear, resetDateFilter,
    selectedCount: selection.size, isSelected: selection.isSelected, allChecked, toggleSelected, toggleAllSelected, clearSelection: selection.clear,
    printing, printSelected,
    downloading, downloadError, handleDownload,
  };
}
