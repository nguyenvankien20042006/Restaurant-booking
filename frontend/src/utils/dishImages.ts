const localDishImages: Record<string, string> = {
  'com ga hoi an': '/images/com_ga_hoi_an.jpg',
  'tra dao cam sa': '/images/tra_dao_cam_sa.jpg',
  'pho bo tai nam': '/images/pho_bo_tai_nam.jpg',
  'goi cuon tom thit': '/images/goi_cuon_tom_thit.jpg',
  'ca kho to': '/images/ca_kho_to.jpg',
  'dau hu sot nam chay': '/images/dau_hu_sot_nam_chay.jpg',
  'banh flan ca phe': '/images/banh_flan_ca_phe.jpg',
  'lau ga la e': '/images/lau_ga_la_e.jpg',
}

function normalizeDishName(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .trim()
    .toLowerCase()
}

export function resolveDishImageUrl(nameVi: string, imageUrl?: string | null) {
  const trimmed = imageUrl?.trim()
  if (trimmed) return trimmed
  return localDishImages[normalizeDishName(nameVi)] ?? null
}
