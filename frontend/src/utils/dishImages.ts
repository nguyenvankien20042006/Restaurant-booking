const localDishImages: Record<string, string> = {
  'com ga hoi an': '/images/com_ga_hoi_an.jpg',
  'tra dao cam sa': '/images/tra_dao_cam_sa.jpg',
  'pho bo tai nam': '/images/pho_bo_tai_nam.jpg',
  'goi cuon tom thit': '/images/goi_cuon_tom_thit.jpg',
  'ca kho to': '/images/ca_kho_to.jpg',
  'dau hu sot nam chay': '/images/dau_hu_sot_nam_chay.jpg',
  'banh flan ca phe': '/images/banh_flan_ca_phe.jpg',
  'lau ga la e': '/images/lau_ga_la_e.jpg',
  'bo luc lac tieu den': '/images/bo_luc_lac_tieu_den.jpg',
  'ga xao sa ot': '/images/ga_xao_sa_ot.jpg',
  'bun bo hue dac biet': '/images/bun_bo_hue_dac_biet.jpg',
  'lau rieu cua bap bo': '/images/lau_rieu_cua_bap_bo.jpg',
  'nem ran ha noi': '/images/nem_ran_ha_noi.jpg',
  'salad bo rau cu chay': '/images/salad_bo_rau_cu_chay.jpg',
  'canh chua ca loc': '/images/canh_chua_ca_loc.jpg',
  'tra gung mat ong nong': '/images/tra_gung_mat_ong_nong.jpg',
  'nuoc chanh leo tuoi': '/images/nuoc_chanh_leo_tuoi.jpg',
  'ca phe sua da': '/images/ca_phe_sua_da.jpg',
  'che khuc bach': '/images/che_khuc_bach.jpg',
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
