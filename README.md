# Saigon Rush · Gỡ kẹt xe giữa phố Sài Gòn

La Nguyễn Phúc An · `LA-316447_Builder_LaNguyenPhucAn` · VNGGames Launchpad Apprentice 2026

[Video gameplay 45 giây](artifacts/saigon-rush-gameplay-45s.mp4) · [Puzzle Lab](LAB_ADMIN.md) · [Nhật ký sử dụng AI](AI_USAGE.md)

## 1. Bạn chọn game nào, và vì sao?

Tôi lấy cảm hứng từ *Car Match – Traffic Puzzle*. Mỗi lượt, tôi phải cân nhắc ghép ngay ba xe cùng màu hay dành một ô chờ để mở đường. Phố Sài Gòn với xe máy xen giữa taxi và xe buýt là bối cảnh tự nhiên cho bài toán này.

## 2. Bạn làm được gì, chưa làm được gì?

- **Chơi trên web.** Chạm xe có lối ra thẳng. Ghép ba xe cùng màu để dọn bãi. Dọn hết xe để thắng. Nếu sau khi ghép bãi vẫn đầy hoặc đường bị kẹt hoàn toàn, người chơi thua. Có gợi ý, hoàn tác và chơi lại.
- **Hướng dẫn tự động** trước lần đầu ghép ba xe, ghép cùng màu khác loại, mở bạt và dùng [gara](LAB_GARAGE.md).
- **Thiết kế màn.** Admin xếp xe trực tiếp trên đường, chọn 1–5 xe cho gara, đặt vị trí và hướng ra. Lab có thể tạo tới 50 màn mỗi lần, kiểm tra lời giải và vẽ biểu đồ độ khó.
- **Hình ảnh và âm thanh.** Năm mẫu xe dựng bằng [Blender](tools/blender), nhà phố và biển hiệu dựng bằng Three.js. Web Audio tạo hiệu ứng xe và phối [tiếng phố, tiếng rao và hai bản nhạc](public/audio/CREDITS.md). Sau lần bấm đầu tiên, Sunlit Street Stall phát trước, tiếp theo là Bustling Market Street rồi lặp lại. Vào **Cài đặt** ở menu hoặc **Tạm dừng** trong màn để chỉnh và tắt riêng từng nhóm âm thanh. Trình duyệt lưu các mức này trên thiết bị.
- **Hiệu năng.** Gộp các bộ phận xe dùng chung hình học bằng Three.js InstancedMesh. [Cảnh thử 15 xe](tools/qa_performance.mjs) trên Intel UHD giảm từ 389 xuống 111 lệnh vẽ mỗi khung hình.
- **Giới hạn.** Chưa có số đo trên điện thoại cấu hình thấp hoặc đủ lượt chơi thật để hiệu chỉnh độ khó.

## 3. Màn 5 khó hơn màn 1 ở chỗ nào? Bạn tăng độ khó bằng cách nào?

Màn 1 có 6 xe, 2 màu và 4 ô chờ. Mỗi màu ứng với một loại xe. Đến màn 5, số xe và số màu ít nhất gấp đôi, lại có xe phủ bạt. Muốn biết màu ẩn, người chơi phải mở đường trước và giữ chỗ cho bộ ba tiếp theo.

Tôi điều chỉnh vị trí xe chắn đường, số ô chờ và thứ tự ra khỏi gara. [Bộ giải](src/core/solver.ts) tìm lời giải theo cùng luật với game. Lab chạy [ba cách chơi mô phỏng](LAB_DIFFICULTY.md), mỗi cách 200 lượt, rồi kết hợp tỷ lệ thắng với độ sâu chặn đường và số ô chờ đã dùng. [Danh sách màn](public/levels/manifest.json) lưu thứ tự và độ khó ước tính của bản đang chạy.

## 4. Nếu có thêm một tuần, bạn làm gì trước tiên?

Tôi sẽ đo độ ổn định khung hình và nhiệt độ khi chơi lâu trên Android cấu hình thấp và iPhone. Sau đó, tôi sẽ dùng [thống kê chơi thử](LAB_PLAYTEST.md) để tìm màn thường gây đầy bãi hoặc kẹt đường, chỉnh từng yếu tố rồi thử lại.

## Chạy và kiểm tra

Dùng Node.js 22. Chạy `npm ci`, sau đó `npm run dev` và mở [localhost:5173](http://localhost:5173). Trên [bản chơi trực tuyến](https://saigonrush.devcare.io.vn/), chọn **Puzzle Lab → Tạo màn** để tự xếp xe, hoặc mở màn có sẵn làm mẫu. Chọn **Chơi thử** để kiểm tra và **Lưu** để giữ bản nháp trong trình duyệt. Chọn bản nháp rồi nhấn **Áp dụng** để chơi trong chiến dịch riêng. Thêm, sửa và xóa màn chỉ ảnh hưởng tới hồ sơ trình duyệt hiện tại trên trang này. Vào **Puzzle Lab → … → Khôi phục chiến dịch gốc** để đặt lại danh sách. Hãy xuất JSON trước khi đổi máy hoặc xóa dữ liệu trang web.

Trên máy phát triển, để thêm màn vào chiến dịch mà không sửa mã, vào **Puzzle Lab → Tạo màn → Phân tích → Chơi thử**. Quay lại Lab, **Lưu**, chọn màn chờ duyệt rồi **Áp dụng**. Lab ghi lại các tệp JSON và sắp xếp chiến dịch theo độ khó. Build lại để phát hành thay đổi.

| Lệnh | Kết quả |
| --- | --- |
| `npm test` | Chạy bộ kiểm thử tự động |
| `npm run solve-levels` | Giải và phát lại từng màn trong danh sách hiện hành |
| `npm run build` rồi `npm run preview` | Kiểm tra TypeScript, tạo và xem thử bản phát hành trong `dist/` |
| `docker build -t saigon-rush .` rồi `docker run --rm -p 8080:80 saigon-rush` | Chạy bản phát hành qua Nginx ở [localhost:8080](http://localhost:8080) |

Mô hình xe, biển hiệu và cảnh phố được tạo cho dự án. Xem [nguồn giọng rao](public/audio/CREDITS.md) và [cách ghi hình, đo hiệu năng](DELIVERY.md).
