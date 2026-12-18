import { useEffect, useState } from "react";
import { exportOutboundReport, listOutbound } from "@/domains/inventory/api";
import { OUTBOUND_EDIT_NOTIFICATION_TYPES, type Notification } from "@/domains/notification/types";
import { currentMonthFilter, toDateRange } from "@/domains/inventory/date";
import type { OutboundRow } from "@/domains/inventory/types";
import { useSort } from "@/shared/components/SortableTh";
import { ApiError } from "@/shared/lib/api-client";
import { useApiData } from "@/shared/lib/use-api-data";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { useClampPage, usePage } from "@/shared/lib/use-page";
import { fetchAllPagesResult } from "@/shared/lib/fetch-all";
import { exportToExcel } from "@/shared/lib/export-excel";
import { useSelection } from "@/shared/lib/use-selection";
import { usePageSize } from "@/shared/lib/use-page-size";
import { toast } from "sonner";
import { cetakTransaksi } from "./cetak";
import { formatDate } from "@/shared/lib/format-date";


// Daftar transaksi: cari, filter tanggal, urut, pilihan baris, cetak, dan ekspor.
// Tabel memuat satu halaman dari server; cari dikirim sebagai `search`, dan cetak/ekspor mengambil semua yang cocok.
export function useBarangKeluarList({ setActionError }: { setActionError: (message: string) => void }) {
  const pageSize = usePageSize();
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery).trim();
  const search = debouncedSearch || undefined;
  const { sort, toggle, params: sortParams } = useSort();
  const [showFilter, setShowFilter] = useState(false);
  const [filterDay, setFilterDay] = useState("");
  const [filterMonth, setFilterMonth] = useState(() => currentMonthFilter().month);
  const [filterYear, setFilterYear] = useState(() => currentMonthFilter().year);
  const dateRange = toDateRange(filterDay, filterMonth, filterYear);

  // Pencarian, filter tanggal, atau urutan berubah: kembali ke halaman 1.
  const filterKey = JSON.stringify([search, filterDay, filterMonth, filterYear, sortParams]);
  const [page, setPage] = usePage(filterKey);
  const { data: result, loading, error, reload } = useApiData(
    () => listOutbound({ page, pageSize, search, ...dateRange, ...sortParams }),
    `${filterKey}|${page}`,
    "Gagal memuat data barang keluar.",
  );
  const rows = result?.rows ?? [];
  const total = result?.total ?? 0;
  useClampPage(page, total, pageSize, setPage);

  // Persetujuan edit masuk saat tab kembali aktif, atau saat bel notifikasi menerima notifikasi edit baru.
  useEffect(() => {
    const refresh = () => reload();
    const onNotifications = (event: Event) => {
      const { notifications } = (event as CustomEvent<{ notifications: Notification[] }>).detail;
      if (notifications.some((n) => OUTBOUND_EDIT_NOTIFICATION_TYPES.includes(n.type))) reload();
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("notifications:new", onNotifications);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("notifications:new", onNotifications);
    };
  }, [reload]);

  // Pilihan bertahan lintas pencarian/filter/urutan; hilang saat layar ditutup.
  const selection = useSelection<OutboundRow>();
  const allChecked = selection.allSelected(rows);
  const toggleSelected = selection.toggle;
  const toggleAllSelected = () => selection.toggleMany(rows);

  // Semua transaksi yang cocok dengan pencarian dan filter, lintas halaman (untuk cetak dan ekspor).
  const fetchAllFiltered = async () => {
    const toastId = toast.loading(`Menyiapkan ${total.toLocaleString("id-ID")} baris…`);
    try {
      return await fetchAllRows();
    } finally {
      toast.dismiss(toastId);
    }
  };
  const fetchAllRows = async () =>
    (await fetchAllPagesResult((p, pageSize) => listOutbound({ page: p, pageSize, search, ...dateRange, ...sortParams }))).rows;

  const [selectingAll, setSelectingAll] = useState(false);
  const selectAllResults = async () => {
    setSelectingAll(true);
    try {
      const all = await fetchAllFiltered();
      selection.setMap((prev) => { const next = new Map(prev); all.forEach((r) => next.set(r.id, r)); return next; });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Gagal mengambil semua hasil.");
    } finally {
      setSelectingAll(false);
    }
  };

  const [printing, setPrinting] = useState(false);
  const printSelected = async () => {
    if (printing) return;
    setPrinting(true);
    setActionError("");
    try {
      // Tanpa pilihan: cetak seluruh transaksi terfilter, bukan hanya halaman yang tampak.
      const transactions = selection.size > 0 ? selection.rows : await fetchAllFiltered();
      if (transactions.length === 0) return;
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
      if (search) {
        const matched = await fetchAllFiltered();
        await exportToExcel({
          filename: "rekap-barang-keluar.xlsx",
          sheetName: "Barang Keluar",
          headers: ["No", "No. Transaksi", "Tanggal", "SPK", "Nama Produk/Proyek", "Informasi Barang", "Lokasi", "Asal Gudang", "Tujuan / Penerima", "Pengambil", "Jumlah", "Catatan"],
          rows: matched.flatMap((trx, index) =>
            trx.lines.map((line) => [
              index + 1, trx.noTransaksi ?? trx.id, formatDate(trx.date), trx.spk, trx.itemName,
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
    rows, total, page, setPage, pageSize, loading, error, reload,
    filterDay, setFilterDay, filterMonth, setFilterMonth, filterYear, setFilterYear, resetDateFilter,
    selectedCount: selection.size, isSelected: selection.isSelected, allChecked, toggleSelected, toggleAllSelected, clearSelection: selection.clear, selectAllResults, selectingAll,
    printing, printSelected,
    downloading, downloadError, handleDownload,
  };
}
