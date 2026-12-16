# Âm thanh đường phố Sài Gòn

Năm đoạn âm thanh trong game được trích từ bốn tệp tải từ [TiếngĐộng.com](https://tiengdong.com/). Hai tiếng rao bắp xào và hột gà nướng dùng hai khoảng khác nhau trong cùng một bản ghi. Các đoạn được cắt, lọc, cân âm lượng và làm mềm đầu cuối bằng FFmpeg.

| Khu phố | Tệp gốc | Đoạn dùng | Tệp trong game |
| --- | --- | --- | --- |
| Hẻm buổi sáng | ve chai.mp3 | 1,98–7,85 giây | [Rao thu mua ve chai](street/scrap.mp3) |
| Chợ Bến Thành | Chợ Bến Thành.mp3 | 4,00–17,00 giây | [Tiếng rao ở chợ](street/market.mp3) |
| Phố cà phê | Hột gà nướng.mp3 | 6,44–9,14 giây | [Bắp xào](street/corn.mp3) |
| Bưu điện | Hột gà nướng.mp3 | 0,94–5,49 giây | [Hột gà nướng](street/eggs.mp3) |
| Phố lồng đèn | trống múa lân.mp3 | 0,19–7,74 giây | [Trống múa lân](street/drums.mp3) |

Nguồn hiệu ứng âm thanh miễn phí [TiếngĐộng.com](https://tiengdong.com/). Xem [thông tin bản quyền của nguồn](https://tiengdong.com/copyright).

Tiếng xe máy, nền đường phố, chim, ly và còi xa do dự án tạo bằng Web Audio.

## Nhạc nền và cách phối âm

Tôi tạo *Sunlit Street Stall* bằng [Google Gemini](https://gemini.google.com/) và *Bustling Market Street* bằng [FreeMusic AI](https://www.freemusic.ai/). Game phát hai MP3 nguyên bản. Độ lớn được đo bằng FFmpeg với bộ lọc `ebur128=peak=true`, tham khảo [EBU R128](https://tech.ebu.ch/publications/r128). Mức phối bên dưới do dự án chọn cho game.

| Thứ tự | Bản nhạc | Độ lớn tích hợp | Đỉnh thực | Bù khi phát |
| --- | --- | --- | --- | --- |
| 1 | [Sunlit Street Stall](Sunlit_Street_Stall.mp3) | −11,1 LUFS | +0,1 dBTP | −2 dB |
| 2 | [Bustling Market Street](Bustling%20Market%20Street.mp3) | −13,1 LUFS | −0,4 dBTP | 0 dB |

Mặc định nhạc 55%, hiệu ứng 85%, tiếng phố 65%. Ba thanh dùng đường cong bình phương. Mức nhạc mặc định tương đương khoảng −32 LUFS trước khi trộn. Tiếng rao ve chai, chợ, bắp, trứng và trống đo lần lượt −17,6, −19,8, −14,5, −17,0 và −17,5 LUFS. Điều chỉnh riêng trong StreetAudio, giữ trống nhỏ hơn giọng rao. Khi có đoạn thu đường phố, cảnh báo ô chờ hoặc báo thắng thua, nhạc hạ còn 60% biên độ rồi trở lại từ từ. Bộ nén chung giảm đỉnh khi nhiều tiếng chồng nhau.

- [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/provide-separate-volume-controls-or-mutes-for-effects-speech-and-background-music/) hướng dẫn tách điều khiển âm lượng. Tiếng rao và âm thanh đường phố ở chung một nhóm.
- [MDN Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices) hướng dẫn phát nhạc dài bằng phần tử audio và khởi tạo khi người dùng tương tác.
- [MDN Page Visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) hướng dẫn nhận biết trang bị ẩn. Game dừng nhạc khi ẩn và tiếp tục tại vị trí cũ khi quay lại.
