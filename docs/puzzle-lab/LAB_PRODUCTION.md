# Puzzle Lab P1 · Sản xuất màn chơi

> Tài liệu lịch sử trước khi thay chiến dịch. Xem [quy trình hiện tại và điểm phủ bạt](LAB_ADMIN.md). Điểm bộ mới là 15, 21, 39, 55 và 73.

Ngày 16-12-2026. P1 ở đây là giai đoạn sản xuất màn của Puzzle Lab, tiếp nối [P0 phân tích độ khó](LAB_DIFFICULTY.md) ở [commit 8f6cb31](https://github.com/Anla6204/saigon-rush/commit/8f6cb31eb60f3d5d9050bebc84e9e5a76b77699a). [Hướng dẫn hiện tại, nguồn và kiểm thử từ Lab đến game](LAB_ADMIN.md).

## Quy trình

Mở danh sách, chọn màn hoặc tạo màn mới. Trong trình sửa, khóa vật để giữ khi tự xếp. Lưu bản sửa vào hàng chờ. Để sinh nhiều màn, dùng **Tạo hàng loạt**, kiểm tra đích, điểm đo và số lượng. Duyệt các thay đổi rồi áp dụng vào game. Chỉ bước áp dụng mới ghi manifest. Tên chương cũ được giữ trong kho trình duyệt để tương thích dữ liệu.

## Thuật toán và giới hạn

- [Bộ sinh](../../src/lab/generator.ts) dành trước chỗ cho xe khóa, làm tròn số lượng mỗi màu lên bộ ba và phân bổ phần còn lại. [Bộ xếp](../../src/lab/layout.ts) tránh các ô khóa và kiểm tra thứ tự ngược bằng GameEngine. Nếu xe khóa cần thứ tự khác, Solver có thể thử tìm đường thay thế. Thất bại của phép thử có giới hạn không chứng minh yêu cầu vô nghiệm.
- [Bộ sản xuất](../../src/lab/production.ts) dùng LCG 32 bit. Mã ứng viên bằng mã chương cộng 31 lần chỉ số mục bắt đầu từ 0 cộng chỉ số thử, lấy 32 bit thấp. Tái tạo cần cùng mã, đầu vào, khóa, phiên bản, cấu hình và danh sách loại trừ. Giới hạn thời gian Solver có thể ảnh hưởng kết quả trên máy chậm. Dùng JSON để lưu chính xác bố cục đã duyệt.
- Mỗi lần tạo tự động nội suy điểm đích và xếp kết quả theo điểm mô phỏng của [P0](../../src/core/difficulty.ts), 200 lượt mỗi bot. Mỗi ứng viên có lời giải được so theo độ lệch tuyệt đối cộng 2 cho mỗi lần điểm đó đã xuất hiện trong đợt, cộng thêm 100 cho mỗi lần từ lần thứ năm. Đây là chi phí chọn ứng viên, không cộng vào độ khó. Ngưỡng dừng sớm tăng từ 2 lên 8. Mốc 4 không chặn duyệt. Màn 15 và 17 cần điểm chính xác, tối đa 30 lần thử. Phần Dễ tiếp theo thử 31 lần, thêm tối đa 32 lần khi điểm tốt nhất đã xuất hiện 4 lần và dùng lại phương án chưa chọn sau khi kiểm tra trùng. Các vị trí khác thử tối đa 12 lần, hoặc 20 lần khi chọn khoảng điểm và tạo tối đa 10 màn, điều chỉnh sức chứa theo sai số. Chi tiết trong [Lab admin](LAB_ADMIN.md).
- Tạo chữ ký dưới tám phép xoay và phản chiếu của lưới. Chuẩn hóa nhãn màu theo thứ tự xuất hiện. So vị trí đuôi, hướng, chiều dài, nhóm màu, phủ bạt và ô vật cản. Bỏ qua tên, ID, bối cảnh, loại xe cùng chiều dài, sức chứa và hình dáng trang trí. Khi sinh mới còn loại bố cục cùng cỡ và số xe có ít nhất 85% xe giống vị trí, hướng và chiều dài trong biểu diễn chuẩn. Phép so gần này không áp dụng cho nguồn biến thể vì người thiết kế chủ đích giữ phần lớn hình học. Không có bảo đảm loại mọi puzzle tương đương chiến thuật. Bước áp dụng kiểm tra chữ ký bố cục một lần nữa.
- [Worker](../../src/lab/productionWorker.ts) tách sinh chương và biến thể khỏi luồng vẽ. [Thư viện](../../src/lab/Library.ts) ghi [IndexedDB](../../src/lab/catalog.ts) bằng giao dịch có kiểm tra phiên bản để tránh ghi đè từ tab khác. Dữ liệu gắn với trình duyệt và origin, gồm cả cổng. Không tự đồng bộ qua máy hoặc tài khoản. Đổi cổng, dùng phiên riêng tư hay xóa dữ liệu trang có thể làm thư viện không còn hiển thị. Sao lưu trước khi đổi máy. Điểm nhập từ tệp là thông tin tham khảo. Bản nháp lưu thủ công có thể chưa đủ bộ ba hoặc chưa đo.

## Nguồn nghiên cứu và phạm vi áp dụng

Đọc ngày 16-12-2026. Các ngưỡng 8 điểm, 85%, 12 lần thử và giới hạn 50 màn là lựa chọn của dự án.

| Nguồn | Phần sử dụng |
|---|---|
| [De Kegel và Haahr, Procedural Puzzle Generation: A Survey](https://doi.org/10.1109/TG.2019.2917792) | Tham khảo các phương pháp dựng trực tiếp, sinh rồi đánh giá, phối hợp giữa người thiết kế và máy. Áp dụng bằng cách dựng ngược, giữ vật khóa rồi kiểm tra với P0. |
| [Michael Fogleman, Solving Rush Hour](https://www.michaelfogleman.com/rush/) | Ý tưởng sàng lọc các trạng thái tương đương. Saigon Rush dùng chữ ký hình học và màu, chưa duyệt toàn bộ cụm trạng thái. |
| [Tiled, Working with Layers](https://docs.mapeditor.org/en/stable/manual/layers/) | Tham khảo cách khóa để tránh chỉnh nhầm, thu nhỏ phạm vi từ lớp xuống từng xe và vật cản. |
| [MDN, Using Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers) | Trao đổi dữ liệu, cập nhật tiến độ và chấm dứt tác vụ khi hủy. |
| [MDN, IndexedDB API](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) | Lưu dữ liệu có cấu trúc cục bộ và giao dịch khi ghi. |
| [Nghiên cứu P0](LAB_DIFFICULTY.md) | Kế thừa ba bot, cách chấm điểm và giới hạn của mô phỏng. Chưa có số liệu người chơi thật. |



## Thí nghiệm 50 màn và cách kiểm tra

Chọn **Thư viện → Nhập JSON** và mở [examples/saigon-50.json](../../examples/saigon-50.json). Tệp này là chương mẫu riêng, không thay đổi năm màn chiến dịch. Để sinh lại từ đầu, dùng thư viện trống, bản sao màn 1 không khóa. Chọn sinh mới, 50 màn, mã 813, đích 15–70, 6–15 xe, 2–5 màu, sức chứa tự động và luân phiên bản đồ. Những lần chạy sau trong cùng thư viện sẽ loại các màn đã lưu.

| Cách thử | Số màn nằm trong ±8 điểm so với đích |
|---|---|
| Thử năm ứng viên, sức chứa quanh số màu cộng hai | 25/50 |
| Điều chỉnh sức chứa theo kết quả, tối đa bảy ứng viên | 46/50 |
| Tối đa 12 ứng viên, cho phép đổi mẫu từ lần thứ tám | 48/50 |

Bản cuối có 50 chữ ký phân biệt và 50 lời giải. Điểm đo từ 15 đến 78, có thể bằng nhau ở các màn liền kề. Hai ngoại lệ có đích 51 và 52, đo được 42 và 63. Đây là một cấu hình thử, không phải tỷ lệ bảo đảm cho mọi yêu cầu. Ngoài lần thử này, bài kiểm tra tự động còn tạo lại trong cùng điều kiện, loại trừ chương đã có, đối chiếu màn phản chiếu và thay nhóm màu.

- `npm test` chạy [kiểm tra sản xuất](../../src/core/__tests__/production.test.ts), bao gồm chạy lại lời giải 50 màn qua GameEngine.
- `npm run build` kiểm tra kiểu và đóng gói cả Worker.
- Với Vite đang chạy ở cổng 5186 hoặc đặt GAME_URL, chạy `node tools/qa_library.mjs` để kiểm tra khóa, biến thể, lưu chương, đổi thứ tự, khôi phục, nhập xuất, tải lại, chuyển màn trong dải ảnh và chơi 3D. Playwright dùng hồ sơ riêng để tránh ghi vào thư viện cá nhân.
- Kết quả cục bộ ở `.harness-game/memory/qa/p1-50.json` và ảnh `p1-*.png`. Chưa đo trải nghiệm trên máy thật hoặc hiệu năng với hàng nghìn màn.

## Cân bằng theo bước tăng, 16-12-2026

[Quy tắc](../../src/lab/curve.ts) dùng 10 điểm làm mục tiêu gợi ý và 12 điểm làm ngưỡng phát hiện tăng nhanh. Với khoảng điểm đã chọn, [bộ sinh](../../src/lab/production.ts) cộng 4 vào chi phí chọn ứng viên cho mỗi điểm vượt ngưỡng so với điểm cao nhất đã chọn trong đợt. Ví dụ, tăng 15 điểm chịu chi phí 12. Giữ điểm đo gốc, không thay điểm mô phỏng. Sau khi xếp lại, [biểu đồ](../../src/lab/curvePanel.ts) kiểm tra toàn bộ thứ tự thực tế, kể cả ranh giới với màn cũ.

Khoảng tăng d trên 12 được chia thành ceil(d / 12) đoạn bằng nhau. Bộ sinh tìm tối đa 31 ứng viên mỗi vị trí bên trong, nhận điểm lệch tối đa 3 so với đích và nằm giữa hai vị trí kề. Ưu tiên khớp điểm đích, loại bố cục trùng, dùng cùng mô phỏng và bộ giải. Có thể còn đoạn đỏ do không tìm được màn hoặc sai lệch thực tế. Chỉ tạo màn chờ duyệt, không sửa các màn đã áp dụng.

Nguồn của thay đổi này là phản hồi về bước 17 lên 39, các thử nghiệm trong [bài kiểm tra](../../src/core/__tests__/production.test.ts) và năm lần chạy ghi tại [Lab admin](LAB_ADMIN.md). Mốc 10, 12, trọng số 4 và sai số 3 là lựa chọn thiết kế của dự án, chưa được hiệu chỉnh từ dữ liệu người chơi.
