import { getCompanyProfile } from '@/domains/superadmin/api';
import { useApiData } from '@/shared/lib/use-api-data';

export function useCompanyProfile() {
  return useApiData(getCompanyProfile, 'company-profile', 'Gagal memuat profil perusahaan.');
}
