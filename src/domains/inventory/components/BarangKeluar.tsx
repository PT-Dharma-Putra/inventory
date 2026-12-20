"use client";

import { useSavedRow } from "@/shared/hooks/useSavedRow";
import { useState } from "react";
import { useDisableGlobalScan } from "@/domains/auth/global-scan";
import { X } from "lucide-react";
import { useAuthUser, useCan } from "@/domains/auth/user-context";
import type { OutboundRow } from "@/domains/inventory/types";
import { useItemSearch } from "@/domains/inventory/use-item-search";
import Pagination from "@/shared/components/Pagination";
import SelectionBanner from "@/shared/components/SelectionBanner";
import RiwayatEditBarangKeluar from "./RiwayatEditBarangKeluar";
import BarangKeluarTable from "./barang-keluar/BarangKeluarTable";
import BarangKeluarToolbar from "./barang-keluar/BarangKeluarToolbar";
import BarangKeluarFormModal from "./barang-keluar/modals/BarangKeluarFormModal";
import PeringatanEditModal from "./barang-keluar/modals/PeringatanEditModal";
import PreviewBarangKeluarModal from "./barang-keluar/modals/PreviewBarangKeluarModal";
import RincianTrxSheet from "./barang-keluar/modals/RincianTrxSheet";
import { detailNav, useDetailParam } from "@/shared/hooks/useDetailParam";
import AjukanEditModal from "./barang-keluar/modals/AjukanEditModal";
import { useAjukanEdit } from "./barang-keluar/useAjukanEdit";
import { useBarangKeluarList } from "./barang-keluar/useBarangKeluarList";
import { useEditBarangKeluar } from "./barang-keluar/useEditBarangKeluar";
import { useFormBarangKeluar } from "./barang-keluar/useFormBarangKeluar";
import Notice from "@/shared/components/Notice";
import PageTitle from '@/shared/components/PageTitle';

export default function BarangKeluarGudang() {
  useDisableGlobalScan(); // halaman ini menangani scan sendiri
  const canCreate = useCan("outbound.create");
  const canUpdate = useCan("outbound.update");
  const canExport = useCan("report.view");
  const userId = useAuthUser()?.id;
  // Pesan error di luar modal (mis. dialog cetak gagal dibuka setelah data tersimpan)
  const [actionError, setActionError] = useState("");
  const [pilihJenis, setPilihJenis] = useState(false);
  const [historyId, setHistoryId] = useState<number | null>(null);
  // Transaksi yang rinciannya tampil di panel kanan; id-nya ada di URL (?detail=)
  const detail = useDetailParam();

  const list = useBarangKeluarList({ setActionError });
  const nav = detailNav(list.rows, (r) => r.id, detail.detailId);
  // Saat daftar dimuat ulang (mis. setelah batal/ajukan), panel tetap menampilkan transaksi terakhir.
  const [lastTrx, setLastTrx] = useState<OutboundRow | null>(null);
  if (nav.row && nav.row !== lastTrx) setLastTrx(nav.row);
  const detailTrx = detail.detailId !== null && String(lastTrx?.id) === detail.detailId ? lastTrx : null;
  // Satu pencarian barang dipakai bersama form tambah dan form edit.
  const itemSearch = useItemSearch();
  const saved = useSavedRow();
  const form = useFormBarangKeluar({ itemSearch, reload: list.reload, setActionError, onSaved: saved.flash });
  const edit = useEditBarangKeluar({ userId, itemSearch, reload: list.reload, setActionError, onSaved: saved.flash });
  const { requesting, ajukanEdit, pending: ajukanPending, batal: batalAjukan, kirim: kirimAjukan } = useAjukanEdit({
    reload: list.reload,
    setActionError,
    onUpdated: (updated) => setLastTrx((current) => (current?.id === updated.id ? updated : current)),
  });

  return (
    <div className="flex flex-col">
      {ajukanPending && (
        <AjukanEditModal no={ajukanPending.noTransaksi ?? ajukanPending.id} busy={requesting !== null} onCancel={batalAjukan} onSubmit={(r) => void kirimAjukan(r)} />
      )}
      {historyId !== null && <RiwayatEditBarangKeluar id={historyId} onClose={() => setHistoryId(null)} />}
      <PageTitle title="Barang keluar" notice={{ dismissKey: "barang-keluar-edit", title: "Edit perlu persetujuan superadmin" }} />

      <Notice tone="warning" title="Edit perlu persetujuan superadmin" dismissKey="barang-keluar-edit" className="mb-4">
        Ajukan edit ke superadmin maksimal 24 jam sejak transaksi dicatat. Setelah disetujui, transaksi hanya dapat diedit satu kali dan semua perubahan tersimpan di riwayat edit.
      </Notice>

      {actionError && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 p-3 bg-red-50 text-red-600 text-sm rounded-lg"
        >
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError("")} aria-label="Tutup pesan aksi">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {list.downloadError && (
        <p role="alert" className="mb-4 text-sm text-red-600">
          {list.downloadError}
        </p>
      )}

      <div className="list-card">
        <BarangKeluarToolbar
          tableId="inventory.barang-keluar"
          searchQuery={list.searchQuery}
          onSearch={list.setSearchQuery}
          printing={list.printing}
          printDisabled={list.printing || (list.selectedCount === 0 && (list.loading || !!list.error || list.rows.length === 0))}
          onPrint={list.printSelected}
          canCreate={canCreate}
          pilihJenis={pilihJenis}
          onPilihJenis={setPilihJenis}
          onOpenForm={form.open}
          canExport={canExport}
          downloading={list.downloading}
          exportDisabled={list.downloading || list.loading || !!list.error || list.total === 0}
          onExport={list.handleDownload}
          showFilter={list.showFilter}
          onToggleFilter={() => list.setShowFilter((v) => !v)}
          day={list.filterDay}
          month={list.filterMonth}
          year={list.filterYear}
          onDayChange={list.setFilterDay}
          onMonthChange={list.setFilterMonth}
          onYearChange={list.setFilterYear}
          onResetFilter={list.resetDateFilter}
        />

        <SelectionBanner count={list.selectedCount} onClear={list.clearSelection} className="mx-4" selectAll={{ total: list.total, onSelectAll: list.selectAllResults, busy: list.selectingAll }} />

        <BarangKeluarTable
          rows={list.rows}
          noOffset={(list.page - 1) * list.pageSize}
          loading={list.loading}
          error={list.error}
          sort={list.sort}
          onSort={list.toggle}
          isSelected={list.isSelected}
          allChecked={list.allChecked}
          selectedCount={list.selectedCount}
          onToggle={list.toggleSelected}
          onToggleAll={list.toggleAllSelected}
          canUpdate={canUpdate}
          userId={userId}
          requesting={requesting}
          openedId={detailTrx?.id}
          savedClass={saved.rowClass}
          onRincian={(trx) => detail.openDetail(trx.id)}
          onEdit={edit.open}
          onAjukan={ajukanEdit}
          onRiwayat={setHistoryId}
        />

        {form.previewOpen && (
          <PreviewBarangKeluarModal
            form={form.form}
            detailItem={form.detailItem}
            mode={form.modeKeluar}
            saving={form.saving}
            disabled={form.scan.pendingScans > 0}
            cetak={form.previewCetak}
            error={form.modalError}
            onBack={form.kembaliEdit}
            onConfirm={form.konfirmasiSimpan}
          />
        )}

        <Pagination page={list.page} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} />

      </div>

      {form.isOpen && <BarangKeluarFormModal mode="create" f={form} itemSearch={itemSearch} onBack={() => { if (form.saving) return; form.close(); setPilihJenis(true); }} />}
      <BarangKeluarFormModal mode="edit" edit={edit} itemSearch={itemSearch} />
      {detailTrx && (
        <RincianTrxSheet
          trx={detailTrx}
          position={nav.index >= 0 ? { index: nav.index, total: list.rows.length } : undefined}
          onPrev={nav.prev ? () => detail.setDetail(nav.prev!.id) : undefined}
          onNext={nav.next ? () => detail.setDetail(nav.next!.id) : undefined}
          canUpdate={canUpdate}
          userId={userId}
          requesting={requesting}
          onClose={detail.closeDetail}
          onCancelled={(updated) => {
            setLastTrx(updated);
            list.reload();
          }}
          onEdit={edit.open}
          onAjukan={ajukanEdit}
          onRiwayat={setHistoryId}
        />
      )}
      {edit.peringatan && <PeringatanEditModal pesan={edit.peringatan} onClose={() => edit.setPeringatan("")} />}
    </div>
  );
}
