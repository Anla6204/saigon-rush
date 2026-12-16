# Saigon Rush · Gỡ kẹt xe giữa phố Sài Gòn

La Nguyễn Phúc An · `LA-316447_Builder_LaNguyenPhucAn` · VNGGames Launchpad Apprentice 2026

[Chơi ngay](https://saigonrush.devcare.io.vn/) · [GitHub](https://github.com/Anla6204/saigon-rush) · [Nhật ký dùng AI](AI_USAGE.md) · [Puzzle Lab](docs/puzzle-lab/LAB_ADMIN.md) · [Trailer 45 giây](artifacts/saigon-rush-gameplay-45s.mp4)

## 1. Bạn chọn game nào, và vì sao?

Tôi lấy cảm hứng từ *Car Match – Traffic Puzzle*. Mỗi lượt, tôi phải cân nhắc ghép ngay ba xe cùng màu hay dành một ô chờ để mở đường. Phố Sài Gòn với xe máy xen giữa taxi và xe buýt là bối cảnh tự nhiên cho bài toán này.

## 2. Bạn làm được gì, chưa làm được gì?

- **Chơi trên web.** Chạm xe có lối ra thẳng. Ghép ba xe cùng màu để dọn bãi. Dọn hết xe để thắng. Nếu sau khi ghép bãi vẫn đầy hoặc đường bị kẹt hoàn toàn, người chơi thua. Có gợi ý, hoàn tác và chơi lại.
- **Hướng dẫn tự động** trước lần đầu ghép ba xe, ghép cùng màu khác loại, mở bạt và dùng [gara](docs/puzzle-lab/LAB_GARAGE.md).
- **Thiết kế màn.** Puzzle Lab cho phép xếp xe, đặt gara, tạo tối đa 50 màn mỗi đợt, kiểm tra lời giải và xem biểu đồ độ khó.
- **Hình ảnh và âm thanh.** Tôi dùng Blender để dựng xe, Three.js để dựng phố và Web Audio để phối tiếng xe, tiếng rao và nhạc nền. Người chơi có thể chỉnh âm lượng từng nhóm.
- **Hiệu năng.** Gộp các bộ phận xe dùng chung hình học bằng Three.js InstancedMesh. [Cảnh thử 15 xe](tools/qa_performance.mjs) trên Intel UHD giảm từ 389 xuống 111 lệnh vẽ mỗi khung hình.
- **Giới hạn.** Chưa có số đo trên điện thoại cấu hình thấp hoặc đủ lượt chơi thật để hiệu chỉnh độ khó.

## 3. Màn 5 khó hơn màn 1 ở chỗ nào? Bạn tăng độ khó bằng cách nào?

Màn 1 có 6 xe, 2 màu và 4 ô chờ. Màn 2 cho ghép xe khác loại cùng màu. Màn 3 tăng lên 12 xe và có vật cản. Màn 4 đưa gara và xe phủ bạt vào cùng một bàn. Màn 5 có 12 xe thuộc 4 màu, trong đó 2 xe chờ trong gara. Dù có 6 ô chờ, người chơi phải tính thứ tự mở đường để lộ màu xe dưới bạt và đón xe từ gara.

Tôi thay đổi vị trí xe chắn, sức chứa bãi và thứ tự ra khỏi gara. [Bộ giải](src/core/solver.ts) kiểm tra từng màn theo luật của game. [Ba bot](docs/puzzle-lab/LAB_DIFFICULTY.md) chơi mỗi loại 200 lượt để ước tính độ khó cùng với độ sâu chặn đường và mức sử dụng bãi. [Điểm 5 màn](public/levels/manifest.json) lần lượt là 15, 17, 24, 33 và 43 trên 100.

## 4. Nếu có thêm một tuần, bạn làm gì trước tiên?

Tôi sẽ đo độ ổn định khung hình và nhiệt độ khi chơi lâu trên Android cấu hình thấp và iPhone. Sau đó, tôi sẽ dùng [thống kê chơi thử](docs/puzzle-lab/LAB_PLAYTEST.md) để tìm màn thường gây đầy bãi hoặc kẹt đường, chỉnh từng yếu tố rồi thử lại.

## Chạy và kiểm tra

Dùng Node.js 22. Chạy `npm ci`, sau đó `npm run dev` và mở [localhost:5173](http://localhost:5173). Trên [bản chơi trực tuyến](https://saigonrush.devcare.io.vn/), chọn **Puzzle Lab → Tạo màn** để tự xếp xe, hoặc mở màn có sẵn làm mẫu. Chọn **Chơi thử** để kiểm tra và **Lưu** để giữ bản nháp trong trình duyệt. Chọn bản nháp rồi nhấn **Áp dụng** để chơi trong chiến dịch riêng. Thêm, sửa và xóa màn chỉ ảnh hưởng tới hồ sơ trình duyệt hiện tại trên trang này. Vào **Puzzle Lab → … → Khôi phục chiến dịch gốc** để đặt lại danh sách. Hãy xuất JSON trước khi đổi máy hoặc xóa dữ liệu trang web.

Trên máy phát triển, để thêm màn vào chiến dịch mà không sửa mã, vào **Puzzle Lab → Tạo màn → Phân tích → Chơi thử**. Quay lại Lab, **Lưu**, chọn màn chờ duyệt rồi **Áp dụng**. Lab ghi lại các tệp JSON và sắp xếp chiến dịch theo độ khó. Build lại để phát hành thay đổi.

| Lệnh | Kết quả |
| --- | --- |
| `npm test` | Chạy bộ kiểm thử tự động |
| `npm run solve-levels` | Giải và phát lại từng màn trong danh sách hiện hành |
| `npm run build` rồi `npm run preview` | Kiểm tra TypeScript, tạo và xem thử bản phát hành trong `dist/` |
| `docker build -t saigon-rush .` rồi `docker run --rm -p 8080:80 saigon-rush` | Chạy bản phát hành qua Nginx ở [localhost:8080](http://localhost:8080) |

## Nguồn tài nguyên

Năm đoạn tiếng rao và trống múa lân lấy từ [TiếngĐộng.com](https://tiengdong.com/). Tôi tạo *Sunlit Street Stall* bằng [Gemini](https://gemini.google.com/) và *Bustling Market Street* bằng [FreeMusic AI](https://www.freemusic.ai/). Xem [chi tiết âm thanh](public/audio/CREDITS.md).

Xe và cảnh phố được dựng cho dự án. Nhân vật bán xoài dùng [Tripo](https://www.tripo3d.ai/). Phông chữ [Be Vietnam Pro](https://fontsource.org/fonts/be-vietnam-pro) và [Bungee](https://fontsource.org/fonts/bungee) từ Fontsource. Biểu tượng từ [Lucide](https://lucide.dev/).
