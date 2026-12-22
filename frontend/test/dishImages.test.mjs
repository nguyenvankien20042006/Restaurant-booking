import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveDishImageUrl } from '../src/utils/dishImages.ts'

test('resolves local Stitch dish images when imageUrl is null and preserves explicit https imageUrl', () => {
  assert.equal(resolveDishImageUrl('Cơm gà Hội An', null), '/images/com_ga_hoi_an.jpg')
  assert.equal(resolveDishImageUrl('Đậu hũ sốt nấm chay', ''), '/images/dau_hu_sot_nam_chay.jpg')
  assert.equal(resolveDishImageUrl('Trà đào cam sả', undefined), '/images/tra_dao_cam_sa.jpg')
  assert.equal(resolveDishImageUrl('Món chưa có ảnh', null), null)
  assert.equal(
    resolveDishImageUrl('Cơm gà Hội An', 'https://example.com/custom.jpg'),
    'https://example.com/custom.jpg',
  )
})
