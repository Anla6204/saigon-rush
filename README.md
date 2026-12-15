# SAIGON RUSH — *Untangle the streets. Feel the city.*

**Bài nộp:** `LA-316447_Builder_LaNguyenPhucAn`  
**Ứng viên:** La Nguyễn Phúc An (`LA-316447`) — VNGGames Launchpad Apprentice 2026 (Vị trí: Builder)  
**Công nghệ:** Three.js + TypeScript (Strict) + Vite + GSAP + Web Audio API + Web Worker + Blender 5.3.0 + Vitest + Playwright + Docker/Nginx  
**Link chơi trực tiếp:** `[CẬP NHẬT LINK DEPLOY TRƯỚC KHI NỘP]`

---

## 1. Bạn chọn game nào, và vì sao?

Tôi chọn **Car Match – Traffic Puzzle** làm cảm hứng về thể loại (Traffic Jam + Match-3 Holding Dock) vì 3 lý do:
1. **Chiều sâu chiến thuật từ luật chơi đơn giản:** Chỉ với 2 quy tắc (1 chạm giải phóng xe nếu đường thẳng phía trước trống + bãi chờ (4, 5, 6, 7, 7 ô theo thứ tự màn) tự động gom nhóm 3 xe cùng màu), game tạo ra bài toán quy hoạch thứ tự (ordering & resource pressure) rõ ràng, dễ hiểu trong 10 giây đầu nhưng có chiều sâu thực sự ở màn cao.
2. **Kiểm chứng được bằng thuật toán:** Không gian trạng thái rời rạc cho phép tách hoàn toàn `src/core/` (pure TypeScript) khỏi renderer, dùng chung 1 bộ luật duy nhất giữa gameplay và **Puzzle Solver** (chứng minh lời giải & đo độ khó định lượng).
3. **Bản sắc nguyên bản Sài Gòn:** Thay vì bãi đỗ xe phương Tây generic, **SAIGON RUSH** tái hiện mô hình đô thị Sài Gòn thu nhỏ (diorama 3D góc nhìn Orthographic 3/4) với đội xe quen thuộc tại Việt Nam (xe máy, shipper, taxi điện phong cách Xanh SG/Sài Gòn, xe tải nhỏ, xe buýt tuyến `01 Bến Thành`), nhà phố mái hiên, quán cà phê vỉa hè, xe bánh mì và ánh sáng chuyển từ sáng sớm đến hoàng hôn giờ tan tầm.

---

## 2. Bạn làm được gì, chưa làm được gì?

### Đã hoàn thành & kiểm chứng
- **Core Gameplay hoàn chỉnh (P0):** Cơ chế 1-direction Ray-to-Exit + Auto-Group Match-3 Holding Dock; quy tắc **Match-3 trên ô cuối luôn giải phóng trước khi kiểm tra thua tràn khay**; phát hiện đủ 2 điều kiện thua (`lost_dock_full` và `lost_gridlock`); chiến thắng khi dọn sạch phố; Restart tức thì không reload trang; 3 lượt Undo/màn (hỗ trợ lùi cả sau khi Match-3 hoặc vừa thua) + Hint dựa trên Solver.
- **Data-Driven 100% (P0):** 5 màn chơi tách rời hoàn toàn trong `public/levels/manifest.json` và `level-01.json..level-05.json`, có JSON Schema/Rule Validator (`src/core/levelValidator.ts`). Thêm Màn 6 chỉ cần thêm file JSON và 1 mục trong `manifest.json`, **không sửa mã nguồn**.
- **Puzzle Solver điểm cộng (P1):** Chạy chung luật `src/core/rules.ts` với gameplay; tối ưu tìm **áp lực khay tối thiểu (`minPeakDockUsed`)** bằng Dijkstra/Best-First + canonical dock hashing + deadlock pruning; chạy được cả qua CLI (`npm run solve-levels`), Web Worker (`src/solver/solverWorker.ts`), bảng Solver Inspector và **Auto-Solve Playback** trong game.
- **3D Art & Game Feel Sài Gòn (P1):** 5 mẫu xe Việt Nam dựng gốc bằng Blender 5.3.0 (`public/assets/models/*.glb`) với hệ xương bánh xe/đánh lái (`FL/FR/RL/RR`), kết hợp diorama nhà phố Sài Gòn, 2-pass raycasting chính xác theo mesh 3D, hoạt ảnh lái xe vào cua + nhún giảm xóc + va chạm báo còi khi bị chặn, chế độ hỗ trợ người khó phân biệt màu (ký hiệu hình học trên từng nhóm màu) và âm thanh procedural Web Audio API.
- **Puzzle Lab (P2)** mở trực tiếp trên đường phố 3D. Đổi bản đồ bằng hai mũi tên cạnh tên phố, bấm tên phố để chỉnh lưới và bãi chờ. Kéo xe hoặc vật cản từ bãi vào ô đường. Chạm vào xe để đổi hướng, loại hoặc màu, kéo để di chuyển. Để tạo cả bàn, bấm **Tự sinh màn**. Chọn Dễ, Vừa hoặc Khó, từ 3 đến 24 xe theo bộ ba, 1–6 màu và 3–10 ô chờ. Bấm **Tạo màn mới** để dựng lại cả bàn, giữ tên và bối cảnh. Mỗi màn được chơi thử bằng GameEngine đến khi thắng trước khi hiển thị. Có thể tạo lại, hoàn tác, sửa xe và vật cản, kiểm tra lời giải, xuất nhập JSON hoặc chơi thử 3D.
  - Mức Dễ dùng một loại xe cho mỗi màu. Mức Vừa và Khó trộn loại xe, thêm vật cản và ưu tiên bố cục có nhiều xe bị chắn hơn. Độ khó thực tế còn phụ thuộc số màu và số ô chờ.
- **Kiểm thử tự động:** Unit tests (`npm test`: 29/29 passed) + Playwright E2E playtest thật trên desktop & mobile portrait (`node tools/qa_playtest.mjs`: 0 console errors).

### Chưa làm được / Hạn chế hiện tại
- **Tối ưu Draw Call cho máy di động cấu hình thấp:** Ở Màn 5 (18 xe + nhà phố + diorama), tổng draw calls hiện ở mức ~555 (chủ yếu do mỗi xe dùng nhiều slot vật liệu riêng trên chassis và 4 bánh xe). Trên desktop và máy tầm trung chạy mượt, nhưng cần gộp texture atlas / instancing sâu hơn để đưa xuống dưới 120 draw calls cho máy yếu.
- **Cơ chế `garage` (hầm xe nhả xe theo hàng đợi):** Đã cài đặt và unit-test đầy đủ trong `src/core/` và `Solver`, nhưng chưa đưa vào bộ 5 màn chính để giữ đường cong học luật tập trung vào kích thước xe (`1×1`, `1×2`, `1×3`) và xe phủ bạt (`mystery`).
- **Âm thanh môi trường thực tế:** Hiện dùng Web Audio API tổng hợp (procedural SFX + nhạc nền ngũ cung nhẹ), chưa có bộ âm thanh đường phố Sài Gòn thu mẫu thực tế (tiếng rao, tiếng quán cà phê).
- **Chưa xuất video gameplay 1 phút:** Sẽ quay bổ sung nếu cần trước hạn nộp.

---

## 3. Màn 5 khó hơn màn 1 ở chỗ nào? Bạn tăng độ khó bằng cách nào?

Trong **Puzzle Lab**, bấm tên bản đồ → **Mở bản sao để chỉnh sửa** → chọn màn → **Phân tích**. Mỗi bot chạy 200 lượt, cho điểm lần lượt **13, 35, 47, 53, 70**. Nút ±1 ô thay đổi bản nháp và chạy lại. Xem [cách đo, dữ liệu trước và sau, nguồn nghiên cứu](LAB_DIFFICULTY.md). Tỷ lệ mô phỏng chưa được hiệu chỉnh bằng dữ liệu người chơi.

| Màn | Bối cảnh Sài Gòn | Số xe | Số màu | Vật cản | Cơ chế mới | Đỉnh khay tối ưu (`minPeakDock`) | Trạng thái Solver duyệt |
| :--- | :--- | :---: | :---: | :---: | :--- | :---: | :---: |
| **Màn 1** | Hẻm Nhỏ Buổi Sáng | 6 | 2 | 0 | Một loại xe cho mỗi màu | **3 / 4** | 18 |
| **Màn 2** | Chợ Sáng | 9 | 3 | 2 | Vật cản cố định + phụ thuộc 2 lớp | **4 / 5** | 67 |
| **Màn 3** | Phố Cà Phê | 12 | 4 | 3 | Ngã tư đan chéo + bẫy thứ tự màu | **5 / 6** | 141 |
| **Màn 4** | Trung Tâm Thành Phố | 15 | 5 | 3 | **Xe buýt dài `1×3`** + **Xe phủ bạt (`mystery`)** | **5 / 7** | 174 |
| **Màn 5** | Sài Gòn Giờ Cao Điểm | 18 | 6 | 4 | **6 nhóm màu**, 2 xe buýt `1×3`, 3 xe phủ bạt, chuỗi khóa sâu | **6 / 7** | 1.367 |

- **Áp lực bãi chờ** Ở Màn 1, gom ba xe cùng màu sẽ giải phóng chỗ ngay cả khi vừa lấp ô thứ tư. Chọn hai xe mỗi màu sẽ làm đầy bãi và thua. Từ Màn 2, xe khác loại có thể cùng màu. Bãi tăng lên 5, 6 và 7 ô, giữ 7 ô ở Màn 5.
- **Khóa không gian đa kích thước & thông tin ẩn:** Màn 5 kết hợp 2 xe buýt dài `1×3` chắn nhiều làn đường đồng thời và 3 xe phủ bạt (`mystery`) chỉ lộ màu khi lối thoát phía trước được dọn sạch, buộc người chơi phải lập kế hoạch giải phóng làn ưu tiên thay vì bấm ngẫu nhiên.

---

## 4. Nếu có thêm 1 tuần, bạn làm gì trước tiên?

1. **Gộp Texture Atlas & Instancing (Ưu tiên #1):** Bake các vật liệu phụ của xe vào 1 atlas duy nhất + dùng `InstancedMesh` cho bánh xe và đạo cụ đường phố để kéo draw calls Màn 5 từ ~555 xuống `< 120`, đảm bảo 60 FPS ổn định trên điện thoại Android tầm thấp.
2. **Mở rộng bộ màn 6–15 với cơ chế `garage` & kiểm thử người chơi thật:** Khai thác cơ chế `garage` đã có sẵn trong `src/core/`, kết hợp playtest trên điện thoại thực tế để tinh chỉnh nhịp camera, vùng chạm (touch hitbox) và độ cong khó.
3. **Nâng cấp sức sống thành phố & Audio Sài Gòn:** Bổ sung người đi bộ băng qua vạch kẻ đường, dòng xe nền chạy quanh viền khi giải tỏa tắc đường và âm thanh ambient Sài Gòn tinh tế (có nút bật/tắt riêng).

---

## Hướng dẫn chạy, build, thêm Màn 6 & chạy Solver

### Chạy local & Build
```bash
npm install
npm run dev          # Chạy dev server tại http://localhost:5173
npm run typecheck    # Kiểm tra TypeScript strict
npm run build        # Build production vào thư mục dist/
npm run preview      # Xem trước bản build production
```

### Chạy bằng Docker + Nginx
```bash
docker build -t saigon-rush .
docker run -p 8080:80 saigon-rush   # Mở http://localhost:8080
```

### Chạy Puzzle Solver & Automated Tests
```bash
npm test                  # Chạy toàn bộ 19 unit tests (Core rules + Solver + 5 Levels)
npm run solve-levels      # Chạy Solver kiểm tra toàn bộ manifest levels & in chỉ số độ khó
node tools/qa_playtest.mjs # Chạy Playwright E2E kiểm thử bấm 3D thật, thắng/thua/Undo & Puzzle Lab
```

### Cách thêm Màn 6 mà KHÔNG sửa mã nguồn
1. Tạo file `public/levels/level-06.json` (hoặc thiết kế trực tiếp trong **Puzzle Lab** trên trình duyệt, dùng **Xếp giúp** để gợi ý bố cục, bấm **Phân tích** rồi chọn **Tên bản đồ → Xuất JSON**).
2. Mở `public/levels/manifest.json` và thêm 1 đối tượng vào mảng `"levels"`:
   ```json
   { "id": "level-06", "file": "level-06.json", "name": "Ngã Tư Bến Thành", "subtitle": "Màn 6 mở rộng", "theme": "sunset" }
   ```
3. Tải lại trình duyệt (hoặc chạy `npm run solve-levels`) — Màn 6 tự động xuất hiện trong màn hình Chọn Màn, được Validate và giải tự động bởi Solver mà không cần sửa bất kỳ dòng code `.ts` nào.

---

## Nguồn Asset & Giấy phép
- **Toàn bộ mô hình 3D (`.glb`)** (`saigon_taxi.glb`, `saigon_motorbike.glb`, `saigon_delivery_bike.glb`, `saigon_pickup.glb`, `saigon_bus.glb`): **100% nguyên bản**, được dựng trực tiếp bằng script Blender 5.3.0 trong `tools/blender/` cho dự án này (không dùng asset bên thứ ba, không sao chép tài nguyên của game gốc).
- **Diorama, texture biển hiệu, vạch đường & âm thanh:** 100% tạo thủ tục bằng Three.js CanvasTexture & Web Audio API với các thương hiệu hư cấu (`XANH SG`, `SÀI GÒN EXPRESS`, `CÀ PHÊ SỮA ĐÁ`, `BÁNH MÌ SÀI GÒN`).
- **Thư viện mã nguồn mở:** `three` (MIT), `gsap` (Standard No-Charge License), `vite` / `vitest` / `typescript` / `playwright` (MIT / Apache-2.0).
