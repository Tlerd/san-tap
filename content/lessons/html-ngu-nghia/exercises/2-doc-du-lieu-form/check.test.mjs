import test from 'node:test';
import assert from 'node:assert/strict';
import { parseForm, readBooking } from './form.mjs';

const plain = (o) => ({ ...o });

test('dấu cộng là dấu cách, %XX là UTF-8', () => {
  assert.deepEqual(plain(parseForm('name=Nguy%E1%BB%85n+An&start=19%3A00')), { name: ['Nguyễn An'], start: ['19:00'] }, 'muốn "Nguyễn An" và "19:00"');
  assert.deepEqual(plain(parseForm('v=1%2B1+%3D+2')), { v: ['1+1 = 2'] }, '%2B phải ra dấu cộng: đổi + thành dấu cách TRƯỚC khi giải mã %XX');
});

test('tách trước, giải mã sau', () => {
  assert.deepEqual(plain(parseForm('note=A%26B%3Dc&x=a=b')), { note: ['A&B=c'], x: ['a=b'] }, '%26 nằm trong giá trị, không được chẻ cặp. Chỉ tách ở dấu = đầu tiên');
});

test('tên lặp lại, cặp thiếu dấu =, đoạn rỗng', () => {
  assert.deepEqual(plain(parseForm('extra=nuoc&&extra=vot&flag&note=')), { extra: ['nuoc', 'vot'], flag: [''], note: [''] }, 'giữ đủ giá trị theo thứ tự, không ghi đè');
  assert.deepEqual(plain(parseForm('')), {}, 'body rỗng cho object rỗng');
});

test('body đúng thành booking, trường lạ bị bỏ', () => {
  assert.deepEqual(readBooking('court=2&phone=0912345678&price=0&admin=true'), { ok: true, booking: { court: 2, phone: '0912345678', remind: false } }, 'chỉ lấy court, phone, remind. Giá do server tính, không nhận từ client');
  assert.equal(readBooking('court=1&phone=0912345678&remind=yes').booking?.remind, true, 'ô tick có mặt thì remind là true');
});

test('server kiểm lại dù form đã có required và pattern', () => {
  assert.deepEqual(readBooking(''), { ok: false, errors: ['court', 'phone'] }, 'thiếu cả hai');
  assert.deepEqual(readBooking('court=9&phone=0912345678'), { ok: false, errors: ['court'] }, 'sân 9 không có trong select, nhưng request tự tạo vẫn gửi được');
  assert.deepEqual(readBooking('court=1&phone=09123456789'), { ok: false, errors: ['phone'] }, '11 chữ số: regex cần ^ và $');
  assert.deepEqual(readBooking('court=1&phone=0912345678&phone=0999999999'), { ok: false, errors: ['phone'] }, 'phone gửi hai lần là bất thường, đừng lặng lẽ lấy một cái');
});
