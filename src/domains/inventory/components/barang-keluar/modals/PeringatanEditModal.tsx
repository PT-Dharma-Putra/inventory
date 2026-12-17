import { Lock } from "lucide-react";
import Modal from "@/shared/components/Modal";
import { Button } from '@/components/ui/button';

// Peringatan data sudah tidak bisa diedit
export default function PeringatanEditModal({ pesan, onClose }: { pesan: string; onClose: () => void }) {
  return (
    <Modal
      title="Tidak Bisa Diedit"
      onClose={onClose}
      size="sm"
      footer={
        <Button type="button" onClick={onClose} className="w-full">
          Mengerti
        </Button>
      }
    >
      <div className="text-center">
        <div className="mx-auto mb-4 w-12 h-12 flex items-center justify-center rounded-full bg-red-50 text-red-500">
          <Lock className="w-6 h-6" />
        </div>
        <p className="text-sm text-gray-600">{pesan}</p>
      </div>
    </Modal>
  );
}
