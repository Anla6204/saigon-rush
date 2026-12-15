# Puzzle Lab trên điện thoại

Ngày 16-12-2026 · [Phân tích độ khó](LAB_DIFFICULTY.md) · [Thư viện và sinh chương](LAB_PRODUCTION.md)

## Đối chiếu ảnh giao diện

Đã xem hình trên các trang dưới đây trước khi sửa Lab. Các nhận xét mô tả những gì nhìn thấy trong ảnh. Cách áp dụng cho Sài Gòn là lựa chọn thiết kế của dự án. Không đưa hình, nhân vật hay tài sản của game tham khảo vào bản dựng.

| Nguồn hình | Quan sát | Quyết định trong Lab |
| --- | --- | --- |
| Nintendo, [Super Mario Maker 2 – Make](https://supermariomaker.nintendo.com/make/), [ảnh chỉnh sửa](https://supermariomaker.nintendo.com/assets/img/make/make-partner-up.jpg) | Dải vật thể có hình, khung đánh dấu vật đang chọn và nút chơi tách khỏi lưới | Đặt khay xe trong tầm ngón cái, tô vàng xe hoặc vật cản đang chọn. Nút Chơi thử có hình tam giác và chữ. |
| Butterscotch Shenanigans, [Levelhead](https://www.bscotch.net/games/levelhead), ảnh mục Build Incredible Levels | Các công cụ bám cạnh, vùng dựng màn ở giữa, nút chơi nổi bật góc dưới phải | Giữ phần đường ở giữa. Dọc đặt thao tác phía dưới, ngang chuyển khay sang phải khi đủ rộng. |
| Roblox, [Studio](https://create.roblox.com/docs/studio/overview), [ảnh cửa sổ 3D](https://prod.docsiteassets.roblox.com/assets/studio/general/Editor-Window.jpg) | Đường viền và tay nắm nằm ngay trên vật đang sửa | Giữ viền trên xe được chạm, chỉ đưa khóa, xóa và hoàn tất ra khi đã chọn. Đây là ví dụ máy tính, áp dụng riêng nguyên tắc chọn trực tiếp. |
| Martin Magni, [Mekorama Press Kit](https://www.mekorama.com/press/), phần Screenshots | Ảnh dọc và ngang dùng hình vật liệu sát mép cảnh 3D. Level Cards lấy ảnh màn làm nội dung chính. | Dùng chính cảnh Three.js để xem từng màn, ảnh thu nhỏ để chuyển nhanh. Đưa thao tác ít dùng vào menu. |

## Thay đổi theo vai trò admin

Sau phản hồi ngày 16-12, [luồng quản lý chiến dịch](LAB_ADMIN.md) thay thế trình duyệt màn cá nhân và hai thẻ nguồn. Màn đầu là danh sách. Chạm từng dòng để vào trình sửa 3D. Không tạo màn số 6 mặc định khi vào Lab. [Tham khảo Keynote](https://support.apple.com/guide/keynote-iphone/create-a-presentation-tan317e80e8c/15.4/ios/1.0) ở lần thử trước giúp phân biệt bản gốc và bản sao nhưng không đáp ứng việc duyệt và đưa màn vào chiến dịch. Quyết định mới dựa trên luồng công cụ quản trị, có nguồn và kết quả thử trong tài liệu trên.
