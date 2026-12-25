/** A lookup model. Nothing here is parsed or executed: the inputs are symbolic strings shown as text. */
export const INPUTS = {
  plain: { label: 'Bình thường', text: 'Sân đẹp, đèn sáng' },
  bold: { label: 'Có thẻ in đậm', text: 'Sân <b>rất đẹp</b>' },
  script: { label: 'Thẻ script', text: '<script>⟨mã của kẻ gian⟩</script>' },
  event: { label: 'Thuộc tính sự kiện', text: '<img src=x onerror=⟨mã của kẻ gian⟩>' },
  breakout: { label: 'Phá dấu nháy', text: '" autofocus onfocus="⟨mã của kẻ gian⟩' },
} as const;
export type Input = keyof typeof INPUTS;
export type Context = 'text' | 'attr' | 'raw';
export type Opts = { encode: boolean; csp: boolean; httpOnly: boolean };
export type Result = 'data' | 'markup' | 'inert' | 'ran' | 'blocked';

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function render(input: Input, context: Context, o: Opts): { html: string; result: Result; cookieRead: boolean; why: string } {
  const value = o.encode ? escape(INPUTS[input].text) : INPUTS[input].text;
  const html = context === 'text' ? `<p>${value}</p>` : context === 'attr' ? `<input title="${value}">` : `box.innerHTML = '${value}'`;
  let result: Result = 'data';
  let why = 'Trình duyệt đọc giá trị này là chữ, đúng như ý bạn.';
  if (o.encode) why = 'Đã mã hóa theo ngữ cảnh: ký tự đặc biệt thành thực thể, nên trình duyệt chỉ hiện chữ.';
  else if (context === 'attr') {
    if (input === 'breakout') {
      result = 'ran';
      why = 'Dấu nháy đóng thuộc tính title sớm. Phần sau thành thuộc tính sự kiện mới.';
    } else why = 'Đang nằm trong dấu nháy và không có dấu nháy nào để thoát ra. Lần này may, đừng dựa vào may.';
  } else if (input === 'bold') {
    result = 'markup';
    why = 'Chuỗi của người dùng đã trở thành thẻ thật. Kẻ gian cũng chèn được link hay form giả như vậy.';
  } else if (input === 'script' && context === 'raw') {
    result = 'inert';
    why = 'innerHTML không chạy thẻ script được chèn vào. Đừng yên tâm: thuộc tính sự kiện thì vẫn chạy.';
  } else if (input === 'script' || input === 'event') {
    result = 'ran';
    why = 'Dữ liệu đã biến thành mã chạy trên trang của bạn, với quyền của người đang xem.';
  }
  if (result === 'ran' && o.csp) {
    result = 'blocked';
    why = "CSP script-src 'self' chặn mã viết thẳng trong trang. Thẻ lạ vẫn lọt vào: CSP là lớp dự phòng, không thay mã hóa.";
  }
  const cookieRead = result === 'ran' && !o.httpOnly;
  if (result === 'ran') why += o.httpOnly ? ' HttpOnly giấu cookie, nhưng mã vẫn gửi được request dưới tên người dùng.' : ' Cookie phiên không có HttpOnly nên mã đọc được.';
  return { html, result, cookieRead, why };
}
