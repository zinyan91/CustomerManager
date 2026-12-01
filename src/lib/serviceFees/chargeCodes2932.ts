import type { ChargeCodeRow } from './types';

export const PL09_CHARGE_CODES: readonly ChargeCodeRow[] = [
  // A. Dịch vụ tài khoản thanh toán
  { group: 'A.I. Dịch vụ tài khoản thanh toán', stt: '1', name: 'Phí mở tài khoản', chargeCode: 'CN-STD.44-Phi mo tai khoan', accountPseudonym: 'I7199009-7199I' },
  { group: 'A.I. Dịch vụ tài khoản thanh toán', stt: '2', name: 'Phí quản lý TK thấu chi', chargeCode: 'CN-STD.45-Phi quan ly tai khoan TC', accountPseudonym: 'I7199009-7199I' },
  { group: 'A.I. Dịch vụ tài khoản thanh toán', stt: '3', name: 'Phí quản lý TKTT', chargeCode: 'CN-STD.01-Phi quan ly tai khoan', accountPseudonym: 'I7199009-7199I' },
  { group: 'A.I. Dịch vụ tài khoản thanh toán', stt: '4', name: 'Phí đóng/hủy tài khoản', chargeCode: 'CN-STD.46-Phi dong, huy tai khoan', accountPseudonym: 'I7199009-7199I' },
  { group: 'A.I. Dịch vụ tài khoản thanh toán', stt: '5', name: 'Phí tham gia VB 4.0', chargeCode: 'CN-STD.34-Phi tham gia VB 4.0', accountPseudonym: 'I7199009-7199I' },
  { group: 'A.I. Dịch vụ tài khoản thanh toán', stt: '6', name: 'Phí duy trì dịch vụ 4.0', chargeCode: 'CN-STD.35-Phi duy tri dich vu 4.0', accountPseudonym: 'I7199009-7199I' },
  { group: 'A.I. Dịch vụ tài khoản thanh toán', stt: '7', name: 'Phí duy trì dịch vụ 4.0 Ultra', chargeCode: 'CN-STD.42-Phi DTDV Ultra', accountPseudonym: 'I7199009-7199I' },
  { group: 'A.I. Dịch vụ tài khoản thanh toán', stt: '8', name: 'Phí ủy quyền TKTT', chargeCode: 'CN-STD.47-Phi uy quyen TKTT', accountPseudonym: 'I7199009-7199I' },
  { group: 'A.I. Dịch vụ tài khoản thanh toán', stt: '9', name: 'Phí mở số tài khoản theo yêu cầu', chargeCode: 'CN-STD.39-Phi so TK theo y/c', accountPseudonym: 'I7199009-7199I' },
  { group: 'A.I. Dịch vụ tài khoản thanh toán', stt: '10', name: 'Phí mở số tài khoản theo yêu cầu 12 chữ số', chargeCode: 'CN-STD.95-Phi so TK theo y/c 12 so', accountPseudonym: 'I7199001-7199A' },
  { group: 'A.II. Giao dịch tiền mặt TKTT', stt: '1', name: 'Nộp tiền mặt vào TKTT', chargeCode: 'CN-STD.02-Phi nop tien mat TKTT', accountPseudonym: 'I7114001-7114A' },
  { group: 'A.II. Giao dịch tiền mặt TKTT', stt: '2', name: 'Rút tiền từ TKTT', chargeCode: 'CN-STD.03-Phi rut tien mat TKTT', accountPseudonym: 'I7114001-7114A' },

  // B. Dịch vụ tiền gửi
  { group: 'B. Dịch vụ tiền gửi', stt: '1', name: 'Nộp tiền mặt vào TTK', chargeCode: 'CN-STD.51-Phi nop tien mat tien gui', accountPseudonym: 'I7114001-7114A' },
  { group: 'B. Dịch vụ tiền gửi', stt: '2', name: 'Rút tiền mặt từ TTK', chargeCode: 'CN-STD.53-Phi rut tien mat tien gui', accountPseudonym: 'I7114001-7114A' },
  { group: 'B. Dịch vụ tiền gửi', stt: '3', name: 'Phí chuyển giao TTK/HĐTG/CCTG (Sàn chuyển giao)', chargeCode: 'CN-STD.43-Phi Chuyen Nhuong TTK San CG', accountPseudonym: 'I7199001-7199A' },
  { group: 'B. Dịch vụ tiền gửi', stt: '4', name: 'Phí cấp lại TTK/HĐTG/CCTG', chargeCode: 'CN-STD.49-Phi cap lai tien gui', accountPseudonym: 'I7199001-7199A' },
  { group: 'B. Dịch vụ tiền gửi', stt: '5', name: 'Phí chuyển nhượng TTK/HĐTG', chargeCode: 'CN-STD.50-Phi chuyen nhuong tien gui', accountPseudonym: 'I7199001-7199A' },
  { group: 'B. Dịch vụ tiền gửi', stt: '6', name: 'Phí thông báo mất TTK/HĐTG/CCTG', chargeCode: 'CN-STD.48-Phi bao mat tien gui', accountPseudonym: 'I7199001-7199A' },
  { group: 'B. Dịch vụ tiền gửi', stt: '7', name: 'Phí ủy quyền TTK/HĐTG', chargeCode: 'CN-STD.54-Phi uy quyen tien gui', accountPseudonym: 'I7199001-7199A' },
  { group: 'B. Dịch vụ tiền gửi', stt: '8', name: 'Phí SMS biến động số dư TTK/HĐTG/CCTG', chargeCode: 'CN-STD.32-Phi SMS tien gui', accountPseudonym: 'I7199001-7199A' },
  { group: 'B. Dịch vụ tiền gửi', stt: '9', name: 'Phí thực hiện giao dịch khác (Tiền gửi)', chargeCode: 'CN-STD.31-Phi dich vu tien gui', accountPseudonym: 'I7199001-7199A' },

  // C. Nhận tiền, chuyển tiền
  { group: 'C. Dịch vụ nhận tiền, chuyển tiền', stt: 'I.1', name: 'Phí nhận tiền bằng VND', chargeCode: 'CN-STD.05-Phi bao co trong nuoc', accountPseudonym: 'I7112007-7112G' },
  { group: 'C. Dịch vụ nhận tiền, chuyển tiền', stt: 'I.2', name: 'Phí nhận ngoại tệ mặt', chargeCode: 'CN-STD.56-Phi nhan ngoai te mat', accountPseudonym: 'I7114001-7114A' },
  { group: 'C. Dịch vụ nhận tiền, chuyển tiền', stt: 'II.1', name: 'Phí chuyển tiền trong hệ thống', chargeCode: 'CN-STD.06-Phi chuyen tien trong HT', accountPseudonym: 'I7112001-7112A' },
  { group: 'C. Dịch vụ nhận tiền, chuyển tiền', stt: 'II.2a', name: 'Phí chuyển tiền ngoài hệ thống — Thu tự động (Initiate Payment Citad)', chargeCode: 'CN-STD.01.EVENT.VND-Phi chuyen tien ngoai HT', accountPseudonym: 'I7112003-7112C' },
  { group: 'C. Dịch vụ nhận tiền, chuyển tiền', stt: 'II.2b', name: 'Phí chuyển tiền ngoài hệ thống — Thu thủ công', chargeCode: 'CN-STD.07-Phi chuyen tien ngoai HT', accountPseudonym: 'I7112003-7112C' },
  { group: 'C. Dịch vụ nhận tiền, chuyển tiền', stt: 'II.3', name: 'Tra soát/tu chỉnh/hủy lệnh chuyển tiền trong nước', chargeCode: 'CN-STD.08-Phi dich vu chuyen tien khac', accountPseudonym: 'I7112007-7112G' },

  // D. Giao dịch Séc
  { group: 'D. Giao dịch Séc', stt: '1', name: 'Phí cung ứng Séc trắng', chargeCode: 'CN-EVENT.01-Phi cung ung Sec', accountPseudonym: 'I7199011-7199K' },
  { group: 'D. Giao dịch Séc', stt: '2', name: 'Bảo chi Séc', chargeCode: 'CN-STD.09-Phi bao chi Sec', accountPseudonym: 'I7199011-7199K' },
  { group: 'D. Giao dịch Séc', stt: '3', name: 'Thông báo Séc không đủ khả năng thanh toán', chargeCode: 'CN-STD.57-Phi TB Sec khong du kha nang thanh toan', accountPseudonym: 'I7199011-7199K' },
  { group: 'D. Giao dịch Séc', stt: '4', name: 'Thu hộ Séc do NH trong nước phát hành', chargeCode: 'CN-STD.58-Phi thu ho Sec (NNTN)', accountPseudonym: 'I7117001-7117A' },
  { group: 'D. Giao dịch Séc', stt: '5', name: 'Thu hộ Séc do NH nước ngoài phát hành', chargeCode: 'CN-STD.59-Phi thu ho Sec (NNNN)', accountPseudonym: 'I7117001-7117A' },
  { group: 'D. Giao dịch Séc', stt: '6', name: 'Đình chỉ thanh toán Séc', chargeCode: 'CN-STD.60-Phi dinh chi TT Sec', accountPseudonym: 'I7199011-7199K' },
  { group: 'D. Giao dịch Séc', stt: '7', name: 'Thông báo mất Séc', chargeCode: 'CN-STD.61-Phi TB mat Sec', accountPseudonym: 'I7199011-7199K' },
  { group: 'D. Giao dịch Séc', stt: '8', name: 'Thông báo hủy Séc', chargeCode: 'CN-STD.62-Phi TB huy Sec', accountPseudonym: 'I7199011-7199K' },
  { group: 'D. Giao dịch Séc', stt: '9', name: 'Thanh toán Séc', chargeCode: 'CN-STD.63-Phi thanh toan Sec', accountPseudonym: 'I7199011-7199K' },

  // E. Dịch vụ ngân quỹ
  { group: 'E. Dịch vụ ngân quỹ', stt: '1', name: 'Phí kiểm đếm', chargeCode: 'CN-STD.10-Phi kiem dem', accountPseudonym: 'I7131001-7131A' },
  { group: 'E. Dịch vụ ngân quỹ', stt: '2', name: 'Phí đổi tiền mặt', chargeCode: 'CN-STD.11-Phi doi tien', accountPseudonym: 'I7131001-7131A' },
  { group: 'E. Dịch vụ ngân quỹ', stt: '3', name: 'Phí thu đổi ngoại tệ không thể đưa ra lưu thông', chargeCode: 'CN-STD.64-Phi thu doi ngoai te', accountPseudonym: 'I7115001-7115A' },
  { group: 'E. Dịch vụ ngân quỹ', stt: '4', name: 'Dịch vụ gửi – giữ hộ vàng', chargeCode: 'CN-STD.12-Phi giu ho vang', accountPseudonym: 'I7132001-7132A' },
  { group: 'E. Dịch vụ ngân quỹ', stt: '5', name: 'Dịch vụ bảo quản (giữ hộ) giấy tờ', chargeCode: 'CN-STD.13- Phi cung ung DV bao quan tai san, cho thue tu, ket sat', accountPseudonym: 'I7180001-7180A' },
  { group: 'E. Dịch vụ ngân quỹ', stt: '6', name: 'Cấp lại bản sao HĐ BQTS/GTCG/Biên bản giao nhận TS', chargeCode: 'CN-STD.65-Phi cap lai ban sao HD BQTS/GTCG/Bien ban giao nhan TS', accountPseudonym: 'I7199001-7199A' },
  { group: 'E. Dịch vụ ngân quỹ', stt: '7', name: 'Thu tiền mặt tại nơi KH yêu cầu', chargeCode: 'CN-STD.33-Phi thu TM tai noi theo y/c', accountPseudonym: 'I7199001-7199A' },
  { group: 'E. Dịch vụ ngân quỹ', stt: '8', name: 'Phí nộp ngoại tệ mặt đi chuyển tiền quốc tế', chargeCode: 'CN-STD.66-Phi nop ngoai te mat chuyen tien Qte', accountPseudonym: 'I7114001-7114A' },

  // F. Dịch vụ theo yêu cầu KH
  { group: 'F. Dịch vụ theo yêu cầu KH', stt: '1', name: 'Sao kê TK', chargeCode: 'CN-STD.67-Phi sao ke', accountPseudonym: 'I7199001-7199A' },
  { group: 'F. Dịch vụ theo yêu cầu KH', stt: '2', name: 'Sao lục chứng từ', chargeCode: 'CN-STD.68-Phi sao luc', accountPseudonym: 'I7199001-7199A' },
  { group: 'F. Dịch vụ theo yêu cầu KH', stt: '3', name: 'Xác nhận bằng văn bản', chargeCode: 'CN-STD.69-Phi xac nhan bang van ban', accountPseudonym: 'I7199001-7199A' },
  { group: 'F. Dịch vụ theo yêu cầu KH', stt: '4', name: 'Xác nhận thông tin tài khoản', chargeCode: 'CN-STD.94-Phi XN thong tin tai khoan', accountPseudonym: 'I7199001-7199A' },
  { group: 'F. Dịch vụ theo yêu cầu KH', stt: '5', name: 'Phí xử lý chi trả thừa kế', chargeCode: 'CN-STD.55-Phi xu ly thua ke', accountPseudonym: 'I7199001-7199A' },
  { group: 'F. Dịch vụ theo yêu cầu KH', stt: '6', name: 'Phí phong tỏa TK theo yêu cầu KH', chargeCode: 'CN-STD.52-Phi phong toa', accountPseudonym: 'I7199001-7199A' },
  { group: 'F. Dịch vụ theo yêu cầu KH', stt: '7', name: 'Phí cấp lại văn bản xác nhận do mất/hư hỏng', chargeCode: 'CN-STD.70-Phi cap lai VBXN', accountPseudonym: 'I7199001-7199A' },
  { group: 'F. Dịch vụ theo yêu cầu KH', stt: '8', name: 'Cấp giấy xác nhận mang ngoại tệ/đồng VN ra nước ngoài', chargeCode: 'CN-STD.71-Phi xac nhan mang ngoai te ra NN', accountPseudonym: 'I7199001-7199A' },
  { group: 'F. Dịch vụ theo yêu cầu KH', stt: '9', name: 'Fax sổ phụ, chứng từ', chargeCode: 'CN-STD.72-Phi Fax', accountPseudonym: 'I7199001-7199A' },
  { group: 'F. Dịch vụ theo yêu cầu KH', stt: '10', name: 'Kiểm tra bao/túi/hộp/phong bì niêm phong GTCG, vàng', chargeCode: 'CN-STD.92-Phi kiem tra bao bi niem phong', accountPseudonym: 'I7199001-7199A' },
  { group: 'F. Dịch vụ theo yêu cầu KH', stt: '11', name: 'Phí tư vấn chuyển nhượng trái phiếu', chargeCode: 'CN-STD.93-Phi tu van chuyen nhuong trai phieu', accountPseudonym: 'I7199001-7199A' },

  // G. Ngân hàng điện tử
  { group: 'G. Dịch vụ ngân hàng điện tử', stt: '1', name: 'Phí tu chỉnh chuyển tiền, chuyển khoản', chargeCode: 'CN-STD.08-Phi dich vu tien khac', accountPseudonym: 'I7112007-7112G' },

  // H. Tín dụng
  { group: 'H. Phí dịch vụ tín dụng', stt: '1', name: 'Phí trả nợ trước hạn', chargeCode: 'CN-STD.15-Phi tra no truoc han', accountPseudonym: 'I7091001-7091A' },
  { group: 'H. Phí dịch vụ tín dụng', stt: '2', name: 'Phí đóng hạn mức thấu chi trước hạn', chargeCode: 'CN-STD.16-Phi dong han muc thau chi truoc han', accountPseudonym: 'I7091001-7091A' },
  { group: 'H. Phí dịch vụ tín dụng', stt: '3', name: 'Phí cam kết rút vốn', chargeCode: 'CN-STD.17-Phi cam ket rut von', accountPseudonym: 'I7091001-7091A' },
  { group: 'H. Phí dịch vụ tín dụng', stt: '4', name: 'Phí cấp hạn mức tín dụng dự phòng', chargeCode: 'CN-STD.18-Phi cap han muc tin dung du phong', accountPseudonym: 'I7091001-7091A' },
  { group: 'H. Phí dịch vụ tín dụng', stt: '5', name: 'Phí ký kết hợp đồng đồng tài trợ', chargeCode: 'CN-STD.19-Phi ky ket HD dong tai tro', accountPseudonym: 'I7091001-7091A' },

  // K. Các dịch vụ khác
  { group: 'K. Các dịch vụ khác', stt: '1.1', name: 'HĐ cung cấp dịch vụ tư vấn — Sản phẩm tiền gửi & dịch vụ', chargeCode: 'CN-STD.97-Phi dich vu tu van TG&DV', accountPseudonym: 'I7150001-7150A' },
  { group: 'K. Các dịch vụ khác', stt: '1.2', name: 'HĐ cung cấp dịch vụ tư vấn — Sản phẩm khác', chargeCode: 'CN-STD.20-Phi dich vu tu van', accountPseudonym: 'I7150001-7150A' },
  { group: 'K. Các dịch vụ khác', stt: '2', name: 'Phí cho KH mượn TSBĐ', chargeCode: 'CN-STD.73-Phi muon TSBD', accountPseudonym: 'I7199001-7199A' },
  { group: 'K. Các dịch vụ khác', stt: '3', name: 'Xác nhận lưu giữ bản chính giấy tờ có giá', chargeCode: 'CN-STD.74-Phi xac nhan luu giu ban chinh GTCG', accountPseudonym: 'I7199001-7199A' },
  { group: 'K. Các dịch vụ khác', stt: '4', name: 'Xác nhận dư nợ vay bằng tiếng Việt theo mẫu của KH', chargeCode: 'CN-STD.75-Phi xac nhan du no vay (Tieng viet)', accountPseudonym: 'I7199001-7199A' },
  { group: 'K. Các dịch vụ khác', stt: '5', name: 'Xác nhận dư nợ vay bằng tiếng Anh theo mẫu của KH', chargeCode: 'CN-STD.76-Phi xac nhan du no vay (Tieng anh)', accountPseudonym: 'I7199001-7199A' },
  { group: 'K. Các dịch vụ khác', stt: '6', name: 'Trung gian thanh toán', chargeCode: 'CN-STD.77-Phi DV trung gian thanh toan', accountPseudonym: 'I7119003-7119C' },
  { group: 'K. Các dịch vụ khác', stt: '7', name: 'Phí cam kết thu xếp ngoại tệ', chargeCode: 'CN-STD.78-Phi cam ket thu xep ngoai te', accountPseudonym: 'I7199001-7199A' },
  { group: 'K. Các dịch vụ khác', stt: '8', name: 'Phí dịch vụ khác theo yêu cầu của KH', chargeCode: 'CN-STD.04-Phi dich vu khac', accountPseudonym: 'I7199001-7199A' },
  { group: 'K. Các dịch vụ khác', stt: '9', name: 'Phí đổi TSBĐ', chargeCode: 'CN-STD.79-Phi doi TSBD', accountPseudonym: 'I7199001-7199A' },

  // I. Bảo lãnh cá nhân trong nước
  { group: 'I. Dịch vụ bảo lãnh cá nhân trong nước', stt: '1', name: 'Phí phát hành bảo lãnh', chargeCode: 'CN-STD.80-Phi phat hanh BL', accountPseudonym: 'I7040001-7040A' },
  { group: 'I. Dịch vụ bảo lãnh cá nhân trong nước', stt: '2', name: 'Phí tu chỉnh bảo lãnh', chargeCode: 'CN-STD.81-Phi tu chinh BL', accountPseudonym: 'I7040001-7040A' },
  { group: 'I. Dịch vụ bảo lãnh cá nhân trong nước', stt: '3', name: 'Phí xác nhận thư bảo lãnh (1 ngôn ngữ)', chargeCode: 'CN-STD.82-Phi xac nhan thu BL (1 ngon ngu)', accountPseudonym: 'I7040001-7040A' },
  { group: 'I. Dịch vụ bảo lãnh cá nhân trong nước', stt: '4', name: 'Phí phát hành thư bảo lãnh bằng 02 ngôn ngữ', chargeCode: 'CN-STD.83-Phi xac nhan thu BL (2 ngon ngu)', accountPseudonym: 'I7040001-7040A' },
  { group: 'I. Dịch vụ bảo lãnh cá nhân trong nước', stt: '5', name: 'Phí phát hành thư bảo lãnh theo mẫu của KH', chargeCode: 'CN-STD.84-Phi phat hanh thu BL (mau KH)', accountPseudonym: 'I7040001-7040A' },
  { group: 'I. Dịch vụ bảo lãnh cá nhân trong nước', stt: '6', name: 'Phí phát hành thêm bản chính', chargeCode: 'CN-STD.85-Phi phat hanh them ban chinh thu BL', accountPseudonym: 'I7040001-7040A' },
  { group: 'I. Dịch vụ bảo lãnh cá nhân trong nước', stt: '7', name: 'Phí dịch thuật', chargeCode: 'CN-STD.86-Phi dich thuat thu BL', accountPseudonym: 'I7199001-7199A' },
  { group: 'I. Dịch vụ bảo lãnh cá nhân trong nước', stt: '8', name: 'Phí đổi biện pháp bảo đảm', chargeCode: 'CN-STD.87-Phi doi bien phap bao dam', accountPseudonym: 'I7199001-7199A' },
  { group: 'I. Dịch vụ bảo lãnh cá nhân trong nước', stt: '9', name: 'Phí chuyển tiền thực hiện nghĩa vụ theo cam kết BL', chargeCode: 'CN-STD.88-Phi chuyen tien thuc hien BL', accountPseudonym: 'I7112001-7112A' },
  { group: 'I. Dịch vụ bảo lãnh cá nhân trong nước', stt: '10', name: 'Thông báo BL của TCTD khác', chargeCode: 'CN-STD.89-Phi TB BL của TCTD khac', accountPseudonym: 'I7199001-7199A' },
  { group: 'I. Dịch vụ bảo lãnh cá nhân trong nước', stt: '11', name: 'Thông báo tu chỉnh BL của TCTD khác', chargeCode: 'CN-STD.90-Phi TB tu chinh BL cua TCTD khac', accountPseudonym: 'I7199001-7199A' },
  { group: 'I. Dịch vụ bảo lãnh cá nhân trong nước', stt: '12', name: 'Thông báo hủy BL của TCTD khác', chargeCode: 'CN-STD.91-Phi TB huy BL cua TCTD khac', accountPseudonym: 'I7199001-7199A' },
];
