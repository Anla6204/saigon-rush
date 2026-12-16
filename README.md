# Saigon Rush · Gỡ kẹt xe giữa phố Sài Gòn

La Nguyễn Phúc An · `LA-316447_Builder_LaNguyenPhucAn` · VNGGames Launchpad Apprentice 2026

[Chơi ngay](https://saigonrush.devcare.io.vn/) · [GitHub](https://github.com/Anla6204/saigon-rush) · [Nhật ký dùng AI](AI_USAGE.md) · [Puzzle Lab](docs/puzzle-lab/LAB_ADMIN.md) · [Trailer 45 giây](artifacts/saigon-rush-gameplay-45s.mp4)

## 1. Bạn chọn game nào, và vì sao?

Tôi chọn *Car Match – Traffic Puzzle* vì chỉ cần một lần chạm để đưa xe ra khỏi phố, nhưng chọn xe nào trước lại là một bài toán. Khi bãi gần đầy, tôi nên ghép ngay ba xe cùng màu hay dành một ô chờ để mở đường cho xe khác? Tôi chọn Sài Gòn làm bối cảnh vì cảnh xe máy chen giữa taxi và xe buýt rất hợp với câu đố này.

Tôi dùng **Three.js** vì muốn người chơi nhìn rõ từng lối ra trên một bàn chơi 3D ngay trong trình duyệt. Camera trực giao giữ cho xe ở xa không bị thu nhỏ, còn tính năng dò tia giúp xác định xe được chạm. Tôi viết luật chơi riêng bằng TypeScript để bộ giải có thể thử các nước đi mà không cần dựng cảnh.

## 2. Bạn làm được gì, chưa làm được gì?

**Đã làm được**

- Người chơi chạm xe có đường ra thẳng để đưa xe vào bãi. Ba xe cùng màu sẽ rời bãi. Dọn hết xe thì thắng. Nếu bãi vẫn đầy sau khi ghép hoặc không còn xe nào đi được thì thua. Có hướng dẫn, gợi ý, hoàn tác và chơi lại.
- Mỗi màn nằm trong một tệp JSON. Với Puzzle Lab, tôi có thể xếp xe, đặt [gara](docs/puzzle-lab/LAB_GARAGE.md), kiểm tra lời giải và thêm màn thứ sáu mà không sửa mã.
- Tôi dựng xe bằng Blender, phối tiếng phố bằng Web Audio và gộp các bộ phận xe có cùng hình dạng. Trong [phép thử 15 xe](docs/DELIVERY.md) trên Intel UHD, số lệnh vẽ mỗi khung hình giảm từ 389 xuống 111.

**Chưa làm được**

- Màn 4 đưa cả gara và xe phủ bạt vào cùng lúc. Nếu người mới bị kẹt ở đây, tôi chưa có đủ lượt chơi thực tế để biết cơ chế nào khiến họ khó hiểu.
- Sau 5 màn, người chơi có thể chơi lại hoặc tự tạo màn nhưng chưa có thử thách mới theo ngày. Tiến độ cũng chưa tự đồng bộ khi đổi thiết bị.
- Tôi đã thử trên Android và iPhone, nhưng chưa đo nhiệt độ và độ ổn định khung hình khi chơi lâu trên máy cấu hình thấp.

## 3. Màn 5 khó hơn màn 1 ở chỗ nào? Bạn tăng độ khó bằng cách nào?

Màn 1 có 6 xe, 2 màu và 4 ô chờ. Màn 2 cho ghép xe khác loại cùng màu. Màn 3 tăng lên 12 xe và có vật cản. Màn 4 đưa gara và xe phủ bạt vào cùng một bàn. Màn 5 có 12 xe thuộc 4 màu, trong đó 2 xe chờ trong gara. Dù có 6 ô chờ, người chơi phải tính thứ tự mở đường để lộ màu xe dưới bạt và đón xe từ gara.

Tôi thay đổi vị trí xe chắn, sức chứa bãi và thứ tự ra khỏi gara. [Bộ giải](src/core/solver.ts) kiểm tra từng màn theo luật của game. Tôi cho [ba bot](src/core/difficulty.ts) chơi 200 lượt mỗi bot, rồi kết hợp tỷ lệ thua, số lớp xe chắn và sức ép lên bãi để ước tính độ khó. [Điểm 5 màn](public/levels/manifest.json) lần lượt là 15, 17, 24, 33 và 43 trên 100.

## 4. Nếu có thêm một tuần, bạn làm gì trước tiên?

Trước tiên, tôi sẽ quan sát người mới chơi màn 4, rồi dùng [thống kê chơi thử](docs/puzzle-lab/LAB_PLAYTEST.md) để so sánh với phiên bản cho học gara và xe phủ bạt ở hai màn riêng.

Tiếp theo, tôi sẽ làm thử hai bản đồ mới. Ở bến xe, người chơi cần tính thứ tự xe ra khỏi gara. Ở chợ đêm, họ phải mở đường để tìm màu xe dưới bạt. Tôi cũng sẽ nghiên cứu cách tổ chức sự kiện ngắn và thử **Giờ cao điểm** với một câu đố mới mỗi ngày. Tôi muốn đo xem có bao nhiêu người giải xong hôm nay và quay lại chơi ngày mai.

## Chạy và kiểm tra

Dùng Node.js 22, chạy `npm ci` rồi `npm run dev` và mở [localhost:5173](http://localhost:5173).

Chạy `npm test` để kiểm thử hoặc `npm run build` để tạo bản phát hành.

## Nguồn tài nguyên

Năm đoạn tiếng rao và trống múa lân lấy từ [TiếngĐộng.com](https://tiengdong.com/). Tôi tạo *Sunlit Street Stall* bằng [Gemini](https://gemini.google.com/) và *Bustling Market Street* bằng [FreeMusic AI](https://www.freemusic.ai/). Xem [chi tiết âm thanh](public/audio/CREDITS.md).

Xe và cảnh phố được dựng cho dự án. Nhân vật bán xoài dùng [Tripo](https://www.tripo3d.ai/). Phông chữ [Be Vietnam Pro](https://fontsource.org/fonts/be-vietnam-pro) và [Bungee](https://fontsource.org/fonts/bungee) từ Fontsource. Biểu tượng từ [Lucide](https://lucide.dev/).
