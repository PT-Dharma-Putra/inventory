"use client";

import Modal from "@/shared/components/Modal";
import { getOutboundEditHistory } from "../api";
import { outboundEditChanges } from "../outbound-edit-history";
import { useApiData } from "@/shared/lib/use-api-data";
import { formatDateTime } from "@/shared/lib/format-date";
import { THEAD } from '@/shared/components/table-styles';

export default function RiwayatEditBarangKeluar({
  id,
  onClose,
}: {
  id: number;
  onClose: () => void;
}) {
  const { data, loading, error, reload } = useApiData(
    () => getOutboundEditHistory(id),
    String(id),
    "Gagal memuat riwayat edit.",
  );
  const before = data?.beforeValues;
  const after = data?.afterValues;
  const changes = before && after ? outboundEditChanges(before, after) : [];

  return (
    <Modal title={`Riwayat Edit Barang Keluar #${id}`} onClose={onClose} size="lg">
      <div>
        {loading && <p className="mt-4 text-gray-500">Memuat riwayat...</p>}
        {error && (
          <div role="alert" className="mt-4 text-red-600">
            {error}{" "}
            <button type="button" onClick={reload} className="underline">
              Coba lagi
            </button>
          </div>
        )}
        {!loading && !error && !data && (
          <p className="mt-4 text-gray-500">Belum ada pengajuan edit.</p>
        )}
        {!loading && !error && data && (
          <>
            <dl className="my-4 space-y-2 text-sm">
              <div>
                <dt className="inline font-semibold">Diajukan: </dt>
                <dd className="inline">
                  {data.requestedByName} · {formatDateTime(data.requestedAt)}
                </dd>
              </div>
              {data.reason && (
                <div>
                  <dt className="inline font-semibold">Alasan: </dt>
                  <dd className="inline">{data.reason}</dd>
                </div>
              )}
              {data.reviewedAt && (
                <div>
                  <dt className="inline font-semibold">
                    {data.status === "REJECTED" ? "Ditolak" : "Disetujui"}:{" "}
                  </dt>
                  <dd className="inline">
                    {data.reviewedByName} · {formatDateTime(data.reviewedAt)}
                  </dd>
                </div>
              )}
              {data.editedAt && (
                <div>
                  <dt className="inline font-semibold">Diedit: </dt>
                  <dd className="inline">
                    {data.requestedByName} · {formatDateTime(data.editedAt)}
                  </dd>
                </div>
              )}
            </dl>
            {data.status === "PENDING" && (
              <p className="text-sm text-amber-700">Menunggu persetujuan superadmin.</p>
            )}
            {data.status === "APPROVED" && (
              <p className="text-sm text-green-700">
                Disetujui. Izin edit satu kali belum digunakan.
              </p>
            )}
            {before && after && (
              <div className="mt-5">
                <h3 className="font-semibold text-gray-900">Rincian Perubahan</h3>
                <p className="mb-3 mt-1 text-sm text-gray-500">
                  {changes.length} data diubah oleh gudang.
                </p>
                {changes.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table
                      aria-label="Data yang diubah oleh gudang"
                      className="w-full text-left text-sm"
                    >
                      <thead className={THEAD}>
                        <tr>
                          <th scope="col" className="p-3">
                            Data
                          </th>
                          <th scope="col" className="p-3">
                            Sebelum
                          </th>
                          <th scope="col" className="p-3">
                            Sesudah
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {changes.map((change, index) => (
                          <tr key={index}>
                            <th scope="row" className="p-3 font-medium">
                              {change.field}
                            </th>
                            <td className="whitespace-pre-wrap break-words p-3 text-gray-600">
                              {change.before}
                            </td>
                            <td className="whitespace-pre-wrap break-words bg-green-50/50 p-3 font-medium text-green-800">
                              {change.after}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
                    Transaksi disimpan tanpa perubahan data.
                  </p>
                )}
              </div>
            )}
            {data.status === "USED" && (!before || !after) && (
              <p role="status" className="mt-4 text-sm text-gray-500">
                Rincian perubahan belum tersedia untuk transaksi ini.
              </p>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
