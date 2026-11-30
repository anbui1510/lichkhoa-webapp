# Design — F-307: Sheet email memory

## Tổng quan

```
Máy A: login + sync sổ → Bridge Script Properties sheetmap:<email>
Máy B: login, localStorage trống → resolveMySheets → tự gắn sổ
```

Catalog F-306 (nếu bật) vẫn ưu tiên; F-307 là đường tắt khi **không** có catalog / default tenant sheet.

## Thành phần

| Layer | File | Trách nhiệm |
|-------|------|-------------|
| Bridge | `google-apps-script/Code.gs` | remember + `resolveMySheets` |
| FE client | `sheetBridge.resolveMySheets` | gọi action |
| FE hook | `useRememberedSheets.js` | sau login auto/pick |
| Pure | `rememberedSheets.js` | quyết định auto/pick/empty/skip |

## Luồng dữ liệu

1. Sync thành công → `rememberSheetForEmail_(email, ss)`
2. Login không có sheet local → `resolveMySheets`
3. Verify từng ID còn trong NhanSu → prune + trả `khoas[]`
4. FE gắn URL `?sheet=` + localStorage như F-304

## Mô hình dữ liệu

Script Properties key: `sheetmap:<email>`  
Value JSON: `[{ spreadsheetId, label, at }]` (tối đa ~40 mục)

## Lỗi & edge cases

| Tình huống | Xử lý |
|------------|--------|
| Code.gs chưa New version | resolve 400/unknown → FE coi như empty, banner cũ |
| Máy A chưa sync sau deploy | Map trống đến lần sync đầu trên máy đã có sổ |
| Nhiều khoa | Dialog chọn (reuse KhoaDiscoveryDialog) |

## Bảo mật

Chỉ trả sổ mà email vẫn `resolveActor_.allowed` (hoặc NhanSu trống + đã remember khi bootstrap).
