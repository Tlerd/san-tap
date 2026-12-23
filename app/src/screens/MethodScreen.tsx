import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { List } from '@/components/Blocks';
import { Page } from '@/components/Page';
import { Btn, Inline, Txt } from '@/ui';

const STEPS: [string, string][] = [
  ['Đoán', 'Bạn chọn câu trả lời và nói mình chắc tới đâu, trước khi được giải thích. Đoán sai rồi thấy lý do giúp bạn chú ý đúng chỗ mình hiểu lệch.'],
  ['Hiểu', 'Bạn tự tay chạy mô phỏng, làm nó hỏng, rồi đọc cơ chế. Có hình trong đầu trước thì chữ mới có chỗ bám.'],
  ['Làm theo', 'Bạn đi qua một ví dụ đã giải sẵn, từng nhóm dòng một. Người mới học nhanh hơn khi xem lời giải mẫu trước, tự mò sau.'],
  ['Tự code', 'Bạn viết code cho test xanh. Test là người chấm, nên bạn biết ngay mình sai ở đâu.'],
  ['Nhớ lại', 'Bạn trả lời câu hỏi mà không nhìn bài. Lục trí nhớ khó chịu hơn đọc lại, và chính vì thế mà nhớ lâu.'],
  ['Giải thích', 'Bạn viết lại cho một người chưa biết gì. Chỗ viết không ra là chỗ chưa hiểu.'],
];

export function MethodScreen() {
  return (
    <Page title="Cách học" width={800}>
      <View style={{ gap: 28, maxWidth: 720 }}>
        <View style={{ gap: 10 }}>
          <Txt v="title">Cách học trên Sân Tập</Txt>
          <Txt>Đọc xong thấy hiểu, tuần sau quên gần hết. Sân Tập bắt bạn làm nhiều hơn đọc, vì làm mới là thứ giữ lại được.</Txt>
        </View>
        <View style={{ gap: 18 }}>
          <Txt v="h2">Mỗi bài có sáu phần</Txt>
          {STEPS.map(([name, why], i) => (
            <View key={name} style={{ gap: 2 }}>
              <Txt v="h3">
                {i + 1}. {name}
              </Txt>
              <Txt>{why}</Txt>
            </View>
          ))}
        </View>
        <View style={{ gap: 10 }}>
          <Txt v="h2">Sau bài học là ôn cách quãng</Txt>
          <Txt>Nộp phần Nhớ lại xong, các thẻ của bài vào lịch ôn. Nhớ được thì lần sau thẻ quay lại xa hơn. Quên thì thẻ quay lại sớm.</Txt>
        </View>
        <View style={{ gap: 10 }}>
          <Txt v="h2">Vì sao không chỉ đọc lại và tô màu</Txt>
          <Txt>
            <Inline text="Dunlosky và cộng sự xem lại nghiên cứu về mười cách học. Hai cách được xếp loại hữu ích cao là **tự kiểm tra** và **học cách quãng**. Đọc lại và tô màu bị xếp loại thấp. Nguồn: [Dunlosky và cộng sự, 2013](https://doi.org/10.1177/1529100612453266)." />
          </Txt>
        </View>
        <View style={{ gap: 10 }}>
          <Txt v="h2">Nhịp gợi ý cho một tuần</Txt>
          <Txt>Bốn buổi, mỗi buổi 60 tới 90 phút, cách nhau ít nhất một ngày nếu được.</Txt>
          <List
            items={[
              'Mở đầu mỗi buổi bằng 5 tới 10 phút ôn thẻ đến hạn.',
              'Học một bài mới. Mệt thì dừng ở cuối một phần, trang nhớ chỗ cho bạn.',
              'Kết buổi bằng phần Giải thích, dù chỉ vài câu.',
              'Ngày không học bài mới, bạn chỉ cần ôn thẻ.',
            ]}
          />
        </View>
        <Btn kind="primary" label="Về lộ trình" onPress={() => router.navigate('/')} style={{ alignSelf: 'flex-start' }} />
      </View>
    </Page>
  );
}
